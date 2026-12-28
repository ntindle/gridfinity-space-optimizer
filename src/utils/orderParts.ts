import { unitMath } from "@/services/unitMath";
import {
  baseplateFloorLabel,
  baseplateFloorStem,
  type PrintPartSummary,
} from "@/utils/printParts";
import { binMesh } from "@/utils/export/binMesh";
import { lidMesh } from "@/utils/export/lidMesh";
import { baseplateMesh, spacerMesh } from "@/utils/export/gridfinityMesh";
import { meshToStl } from "@/utils/export/stl";
import type { Mesh } from "@/utils/export/mesh";

export const SLANT_MAX_PART_MM = 220;
export const MAX_ORDER_PART_TYPES = 40;
export const MAX_ORDER_TOTAL_PARTS = 500;
export const MAX_ORDER_STL_BYTES = 4_000_000;

export interface OrderPart {
  key: string;
  label: string;
  stem: string;
  count: number;
  width: number;
  depth: number;
  height: number;
  stlBase64: string;
  stlBytes: number;
}

export interface OrderPlan {
  parts: OrderPart[];
  totalParts: number;
  totalStlBytes: number;
  warnings: string[];
  excluded: string[];
}

const splitDimension = (total: number, max: number, lastMax = max): number[] => {
  if (total <= lastMax) return [total];
  let pieces = 2;
  while (
    unitMath.add(unitMath.multiply(unitMath.subtract(pieces, 1), max), lastMax) <
    total
  ) {
    pieces = unitMath.add(pieces, 1);
  }
  const last = unitMath.min(
    lastMax,
    unitMath.subtract(total, unitMath.subtract(pieces, 1))
  );
  const rest = unitMath.subtract(total, last);
  const restPieces = unitMath.subtract(pieces, 1);
  const base = unitMath.floor(unitMath.divide(rest, restPieces));
  const extra = unitMath.subtract(rest, unitMath.multiply(base, restPieces));
  return [
    ...Array.from({ length: restPieces }, (_, index) =>
      index < extra ? unitMath.add(base, 1) : base
    ),
    last,
  ];
};

const splitMm = (total: number, max: number): number[] => {
  if (total <= max) return [total];
  const pieces = unitMath.ceil(unitMath.divide(total, max));
  const each = unitMath.round(unitMath.divide(total, pieces), 2);
  return Array.from({ length: pieces }, (_, index) =>
    index === unitMath.subtract(pieces, 1)
      ? unitMath.round(unitMath.subtract(total, unitMath.multiply(each, index)), 2)
      : each
  );
};

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = "";
  const chunk = 32768;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
};

interface PendingPart {
  key: string;
  label: string;
  stem: string;
  count: number;
  width: number;
  depth: number;
  height: number;
  mesh: () => Mesh;
}

export const buildOrderPlan = (parts: PrintPartSummary[]): OrderPlan => {
  const warnings: string[] = [];
  const excluded: string[] = [];
  const pending = new Map<string, PendingPart>();
  const add = (part: PendingPart) => {
    const existing = pending.get(part.key);
    if (existing) {
      existing.count = unitMath.add(existing.count, part.count);
    } else {
      pending.set(part.key, part);
    }
  };

  for (const part of parts) {
    if (part.kind === "baseplate" && part.gridGeometry) {
      const { columns, rows, cellSize, connectors, extendRightMm, extendBottomMm, floor } =
        part.gridGeometry;
      const maxCells = unitMath.floor(unitMath.divide(SLANT_MAX_PART_MM, cellSize));
      const lastColumnCells = unitMath.max(
        1,
        unitMath.floor(
          unitMath.divide(
            unitMath.subtract(SLANT_MAX_PART_MM, extendRightMm ?? 0),
            cellSize
          )
        )
      );
      const lastRowCells = unitMath.max(
        1,
        unitMath.floor(
          unitMath.divide(
            unitMath.subtract(SLANT_MAX_PART_MM, extendBottomMm ?? 0),
            cellSize
          )
        )
      );
      const columnSplits = splitDimension(columns, maxCells, lastColumnCells);
      const rowSplits = splitDimension(rows, maxCells, lastRowCells);
      const wasSplit = columnSplits.length > 1 || rowSplits.length > 1;
      if (wasSplit && connectors) {
        warnings.push(
          `${part.label} is wider than Slant 3D's 220 mm part limit, so it is split into smaller baseplates without dovetail connectors.`
        );
      } else if (wasSplit) {
        warnings.push(
          `${part.label} is wider than Slant 3D's 220 mm part limit, so it is split into smaller baseplates that tile the same area.`
        );
      }
      columnSplits.forEach((splitColumns, columnIndex) => {
        rowSplits.forEach((splitRows, rowIndex) => {
          const extendRight =
            columnIndex === unitMath.subtract(columnSplits.length, 1)
              ? extendRightMm ?? 0
              : 0;
          const extendBottom =
            rowIndex === unitMath.subtract(rowSplits.length, 1)
              ? extendBottomMm ?? 0
              : 0;
          const width = unitMath.add(unitMath.multiply(splitColumns, cellSize), extendRight);
          const depth = unitMath.add(unitMath.multiply(splitRows, cellSize), extendBottom);
          if (width > SLANT_MAX_PART_MM || depth > SLANT_MAX_PART_MM) {
            excluded.push(
              `${part.label} piece ${splitColumns} × ${splitRows} (${width} × ${depth} mm) exceeds Slant 3D's 220 mm part limit and is not included.`
            );
            return;
          }
          const extensionLabel = [
            extendRight > 0 ? `+${extendRight} mm right edge` : undefined,
            extendBottom > 0 ? `+${extendBottom} mm bottom edge` : undefined,
          ]
            .filter((segment): segment is string => segment !== undefined)
            .map((segment) => ` · ${segment}`)
            .join("");
          const label =
            splitColumns === columns && splitRows === rows
              ? part.label
              : `Baseplate ${splitColumns} × ${splitRows}${cellSize < 42 ? " · half-size" : ""}${extensionLabel}${baseplateFloorLabel(floor)}`;
          add({
            key: `order:${label}:${extendRight}:${extendBottom}:${wasSplit || !connectors ? "plain" : part.key}${baseplateFloorStem(floor)}`,
            label,
            stem: `baseplate-${splitColumns}x${splitRows}${cellSize < 42 ? "-half" : ""}${extendRight > 0 ? `-ext-r${extendRight}` : ""}${extendBottom > 0 ? `-ext-b${extendBottom}` : ""}${!wasSplit && connectors ? "-conn" : ""}${baseplateFloorStem(floor)}`,
            count: part.count,
            width,
            depth,
            height: part.height,
            mesh: () =>
              baseplateMesh(
                splitColumns,
                splitRows,
                cellSize,
                wasSplit ? undefined : connectors,
                extendRight,
                extendBottom,
                floor
              ),
          });
        });
      });
      continue;
    }

    if (part.kind === "spacer") {
      const widthSplits = splitMm(part.width, SLANT_MAX_PART_MM);
      const depthSplits = splitMm(part.depth, SLANT_MAX_PART_MM);
      if (widthSplits.length > 1 || depthSplits.length > 1) {
        warnings.push(
          `${part.label} is longer than Slant 3D's 220 mm part limit, so it is split into shorter spacer pieces.`
        );
      }
      for (const width of widthSplits) {
        for (const depth of depthSplits) {
          add({
            key: `order:spacer:${width}x${depth}`,
            label: `Spacer ${width} × ${depth} mm`,
            stem: `spacer-${width}x${depth}`,
            count: part.count,
            width,
            depth,
            height: part.height,
            mesh: () => spacerMesh(width, depth),
          });
        }
      }
      continue;
    }

    if (
      part.width > SLANT_MAX_PART_MM ||
      part.depth > SLANT_MAX_PART_MM ||
      part.height > SLANT_MAX_PART_MM
    ) {
      excluded.push(
        `${part.label} (${unitMath.round(part.width, 1)} × ${unitMath.round(part.depth, 1)} × ${unitMath.round(part.height, 1)} mm) exceeds Slant 3D's 220 mm part limit and cannot be split, so it is not included.`
      );
      continue;
    }

    if (part.binGeometry?.vaseMode) {
      warnings.push(
        "Vase mode is a slicer setting Slant 3D does not apply; ordered bins print with normal walls."
      );
    }
    add({
      key: `order:${part.key}`,
      label: part.label,
      stem: part.stem,
      count: part.count,
      width: part.width,
      depth: part.depth,
      height: part.height,
      mesh: () =>
        part.binGeometry
          ? binMesh(part.binGeometry)
          : lidMesh(part.width, part.depth),
    });
  }

  const orderParts: OrderPart[] = [...pending.values()].map((part) => {
    const stl = meshToStl(part.mesh(), part.label);
    return {
      key: part.key,
      label: part.label,
      stem: part.stem,
      count: part.count,
      width: part.width,
      depth: part.depth,
      height: part.height,
      stlBase64: bytesToBase64(stl),
      stlBytes: stl.length,
    };
  });

  return {
    parts: orderParts,
    totalParts: orderParts.reduce((sum, part) => unitMath.add(sum, part.count), 0),
    totalStlBytes: orderParts.reduce(
      (sum, part) => unitMath.add(sum, part.stlBytes),
      0
    ),
    warnings: [...new Set(warnings)],
    excluded,
  };
};

export const orderPlanProblem = (plan: OrderPlan): string | null => {
  if (plan.parts.length === 0) {
    return "There is nothing Slant 3D can print in this plan yet.";
  }
  if (plan.parts.length > MAX_ORDER_PART_TYPES) {
    return `This plan has ${plan.parts.length} distinct part types; ordering is capped at ${MAX_ORDER_PART_TYPES} for now. Download the print files instead, or simplify the layout.`;
  }
  if (plan.totalParts > MAX_ORDER_TOTAL_PARTS) {
    return `This plan has ${plan.totalParts} parts; ordering is capped at ${MAX_ORDER_TOTAL_PARTS} for now. Download the print files instead, or reduce the drawer count.`;
  }
  if (plan.totalStlBytes > MAX_ORDER_STL_BYTES) {
    return "The model files for this plan are too large to send for a quote. Download the print files instead, or simplify the layout.";
  }
  return null;
};
