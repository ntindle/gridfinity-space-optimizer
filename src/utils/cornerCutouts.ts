import { unitMath } from "@/services/unitMath";
import { FULL_GRID_SIZE, HALF_GRID_SIZE, layoutCountKey } from "@/utils/gridfinityUtils";
import { countByKey, subtractRect, type ObstacleRect } from "@/utils/obstacles";
import type { CornerCutout, DrawerCorner, GridfinityResult, LayoutItem } from "@/types";

export const MAX_CORNER_CUTOUTS = 4;

export const DRAWER_CORNERS: { corner: DrawerCorner; label: string }[] = [
  { corner: "top-left", label: "Top left" },
  { corner: "top-right", label: "Top right" },
  { corner: "bottom-left", label: "Bottom left" },
  { corner: "bottom-right", label: "Bottom right" },
];

export interface DrawerMm {
  width: number;
  height: number;
}

const MAX_SIZE_MM = 10000;
const MIN_EDGE_REMAINING_MM = 1;

const CORNER_SET = new Set<string>(DRAWER_CORNERS.map(({ corner }) => corner));

const isValidSize = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value > 0 &&
  value <= MAX_SIZE_MM;

export const sanitizeCornerCutouts = (value: unknown): CornerCutout[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<DrawerCorner>();
  const cutouts: CornerCutout[] = [];
  for (const candidate of value) {
    if (cutouts.length >= MAX_CORNER_CUTOUTS) break;
    if (typeof candidate !== "object" || candidate === null) continue;
    const raw = candidate as Record<string, unknown>;
    if (typeof raw.corner !== "string" || !CORNER_SET.has(raw.corner)) continue;
    const corner = raw.corner as DrawerCorner;
    if (seen.has(corner)) continue;
    if (!isValidSize(raw.width) || !isValidSize(raw.depth)) continue;
    seen.add(corner);
    cutouts.push({
      corner,
      width: unitMath.round(raw.width, 2),
      depth: unitMath.round(raw.depth, 2),
    });
  }
  return cutouts;
};

const horizontalOpposite = (corner: DrawerCorner): DrawerCorner =>
  corner === "top-left"
    ? "top-right"
    : corner === "top-right"
      ? "top-left"
      : corner === "bottom-left"
        ? "bottom-right"
        : "bottom-left";

const verticalOpposite = (corner: DrawerCorner): DrawerCorner =>
  corner === "top-left"
    ? "bottom-left"
    : corner === "bottom-left"
      ? "top-left"
      : corner === "top-right"
        ? "bottom-right"
        : "top-right";

export const clampCornerCutouts = (
  cutouts: CornerCutout[],
  drawerMm: DrawerMm
): CornerCutout[] => {
  const byCorner = new Map(sanitizeCornerCutouts(cutouts).map((cutout) => [cutout.corner, cutout]));
  const accepted = new Map<DrawerCorner, CornerCutout>();
  for (const { corner } of DRAWER_CORNERS) {
    const candidate = byCorner.get(corner);
    if (!candidate) continue;
    const oppositeWidth = accepted.get(horizontalOpposite(corner))?.width ?? 0;
    const oppositeDepth = accepted.get(verticalOpposite(corner))?.depth ?? 0;
    const width = unitMath.round(
      unitMath.min(
        candidate.width,
        unitMath.subtract(drawerMm.width, unitMath.add(oppositeWidth, MIN_EDGE_REMAINING_MM))
      ),
      2
    );
    const depth = unitMath.round(
      unitMath.min(
        candidate.depth,
        unitMath.subtract(drawerMm.height, unitMath.add(oppositeDepth, MIN_EDGE_REMAINING_MM))
      ),
      2
    );
    if (width > 0 && depth > 0) accepted.set(corner, { corner, width, depth });
  }
  return DRAWER_CORNERS.flatMap(({ corner }) => {
    const cutout = accepted.get(corner);
    return cutout ? [cutout] : [];
  });
};

export const validateCornerCutout = (
  candidate: CornerCutout,
  drawerMm: DrawerMm,
  existing: CornerCutout[]
): string | null => {
  const { corner, width, depth } = candidate;
  if (!Number.isFinite(width) || !Number.isFinite(depth)) {
    return "Enter numbers for both fields.";
  }
  if (existing.some((cutout) => cutout.corner === corner)) {
    return "That corner already has a cutout. Delete it to change it.";
  }
  if (width <= 0 || depth <= 0) {
    return "Width and depth must be more than zero.";
  }
  const oppositeWidth =
    existing.find((cutout) => cutout.corner === horizontalOpposite(corner))?.width ?? 0;
  if (unitMath.add(width, oppositeWidth) >= drawerMm.width) {
    return oppositeWidth > 0
      ? "That overlaps the cutout on the other corner."
      : "That takes the whole edge of the drawer.";
  }
  const oppositeDepth =
    existing.find((cutout) => cutout.corner === verticalOpposite(corner))?.depth ?? 0;
  if (unitMath.add(depth, oppositeDepth) >= drawerMm.height) {
    return oppositeDepth > 0
      ? "That overlaps the cutout on the other corner."
      : "That takes the whole edge of the drawer.";
  }
  return null;
};

export const cutoutRect = (cutout: CornerCutout, drawerMm: DrawerMm): ObstacleRect => ({
  x:
    cutout.corner === "top-right" || cutout.corner === "bottom-right"
      ? unitMath.subtract(drawerMm.width, cutout.width)
      : 0,
  y:
    cutout.corner === "bottom-left" || cutout.corner === "bottom-right"
      ? unitMath.subtract(drawerMm.height, cutout.depth)
      : 0,
  width: cutout.width,
  depth: cutout.depth,
});

export interface OutlinePoint {
  x: number;
  y: number;
}

export const drawerOutlinePoints = (
  drawerMm: DrawerMm,
  cutouts: CornerCutout[]
): OutlinePoint[] => {
  const effective = clampCornerCutouts(cutouts, drawerMm);
  const at = (corner: DrawerCorner): CornerCutout | undefined =>
    effective.find((cutout) => cutout.corner === corner);
  const topLeft = at("top-left");
  const topRight = at("top-right");
  const bottomRight = at("bottom-right");
  const bottomLeft = at("bottom-left");
  const points: OutlinePoint[] = [];
  if (topLeft) {
    points.push({ x: 0, y: topLeft.depth }, { x: topLeft.width, y: topLeft.depth }, { x: topLeft.width, y: 0 });
  } else {
    points.push({ x: 0, y: 0 });
  }
  if (topRight) {
    const x = unitMath.subtract(drawerMm.width, topRight.width);
    points.push({ x, y: 0 }, { x, y: topRight.depth }, { x: drawerMm.width, y: topRight.depth });
  } else {
    points.push({ x: drawerMm.width, y: 0 });
  }
  if (bottomRight) {
    const x = unitMath.subtract(drawerMm.width, bottomRight.width);
    const y = unitMath.subtract(drawerMm.height, bottomRight.depth);
    points.push({ x: drawerMm.width, y }, { x, y }, { x, y: drawerMm.height });
  } else {
    points.push({ x: drawerMm.width, y: drawerMm.height });
  }
  if (bottomLeft) {
    const y = unitMath.subtract(drawerMm.height, bottomLeft.depth);
    points.push({ x: bottomLeft.width, y: drawerMm.height }, { x: bottomLeft.width, y }, { x: 0, y });
  } else {
    points.push({ x: 0, y: drawerMm.height });
  }
  return points;
};

const spacerItem = (rect: ObstacleRect, gridSize: number): LayoutItem => ({
  type: "spacer",
  x: unitMath.divide(rect.x, gridSize),
  y: unitMath.divide(rect.y, gridSize),
  width: unitMath.round(unitMath.divide(rect.width, gridSize), 2),
  height: unitMath.round(unitMath.divide(rect.depth, gridSize), 2),
  pixelX: rect.x,
  pixelY: rect.y,
  pixelWidth: rect.width,
  pixelHeight: rect.depth,
});

interface CellRect {
  startColumn: number;
  endColumn: number;
  startRow: number;
  endRow: number;
}

const rectsOverlap = (a: ObstacleRect, b: ObstacleRect): boolean =>
  a.x < unitMath.add(b.x, b.width) &&
  b.x < unitMath.add(a.x, a.width) &&
  a.y < unitMath.add(b.y, b.depth) &&
  b.y < unitMath.add(a.y, a.depth);

const survivingCellRects = (
  item: LayoutItem,
  cuts: ObstacleRect[],
  cellSize: number,
  columnsTotal: number,
  rowsTotal: number
): CellRect[] => {
  const survives = (column: number, row: number): boolean => {
    const cell: ObstacleRect = {
      x: unitMath.add(item.pixelX, unitMath.multiply(column, cellSize)),
      y: unitMath.add(item.pixelY, unitMath.multiply(row, cellSize)),
      width: cellSize,
      depth: cellSize,
    };
    return !cuts.some((cut) => rectsOverlap(cell, cut));
  };
  const rects: CellRect[] = [];
  const open = new Map<string, CellRect>();
  for (let row = 0; row < rowsTotal; row += 1) {
    let column = 0;
    while (column < columnsTotal) {
      if (!survives(column, row)) {
        column += 1;
        continue;
      }
      const startColumn = column;
      while (column < columnsTotal && survives(column, row)) column += 1;
      const key = `${startColumn}-${column}`;
      const existing = open.get(key);
      if (existing && existing.endRow === row) {
        existing.endRow = row + 1;
      } else {
        const rect: CellRect = {
          startColumn,
          endColumn: column,
          startRow: row,
          endRow: row + 1,
        };
        rects.push(rect);
        open.set(key, rect);
      }
    }
  }
  return rects;
};

const subtractCuts = (rect: ObstacleRect, cuts: ObstacleRect[]): ObstacleRect[] =>
  cuts.reduce<ObstacleRect[]>(
    (rects, cut) => rects.flatMap((piece) => subtractRect(piece, cut)),
    [rect]
  );

const plateForCellRect = (
  item: LayoutItem,
  cellRect: CellRect,
  cuts: ObstacleRect[],
  cellSize: number,
  columnsTotal: number,
  rowsTotal: number
): LayoutItem => {
  const columns = unitMath.subtract(cellRect.endColumn, cellRect.startColumn);
  const rows = unitMath.subtract(cellRect.endRow, cellRect.startRow);
  const cellX = unitMath.add(item.pixelX, unitMath.multiply(cellRect.startColumn, cellSize));
  const cellY = unitMath.add(item.pixelY, unitMath.multiply(cellRect.startRow, cellSize));
  const cellWidth = unitMath.subtract(item.pixelWidth, item.extendRightMm ?? 0);
  const cellHeight = unitMath.subtract(item.pixelHeight, item.extendBottomMm ?? 0);
  const cellAreaRight = unitMath.add(item.pixelX, cellWidth);
  const cellAreaBottom = unitMath.add(item.pixelY, cellHeight);
  const originalRight = item.extendRightMm ?? 0;
  const originalBottom = item.extendBottomMm ?? 0;
  let extendRight = 0;
  if (cellRect.endColumn === columnsTotal && originalRight > 0) {
    const depth = unitMath.add(unitMath.multiply(rows, cellSize), originalBottom);
    const anchored = subtractCuts(
      { x: cellAreaRight, y: cellY, width: originalRight, depth },
      cuts
    ).find((piece) => piece.x === cellAreaRight && piece.y === cellY && piece.depth === depth);
    extendRight = anchored?.width ?? 0;
  }
  let extendBottom = 0;
  if (cellRect.endRow === rowsTotal && originalBottom > 0) {
    const width = unitMath.add(unitMath.multiply(columns, cellSize), extendRight);
    const anchored = subtractCuts(
      { x: cellX, y: cellAreaBottom, width, depth: originalBottom },
      cuts
    ).find((piece) => piece.y === cellAreaBottom && piece.x === cellX && piece.width === width);
    extendBottom = anchored?.depth ?? 0;
  }
  return {
    type: item.type,
    x: unitMath.divide(cellX, cellSize),
    y: unitMath.divide(cellY, cellSize),
    width: columns,
    height: rows,
    pixelX: cellX,
    pixelY: cellY,
    pixelWidth: unitMath.add(unitMath.multiply(columns, cellSize), extendRight),
    pixelHeight: unitMath.add(unitMath.multiply(rows, cellSize), extendBottom),
    ...(extendRight > 0 ? { extendRightMm: extendRight } : {}),
    ...(extendBottom > 0 ? { extendBottomMm: extendBottom } : {}),
  };
};

const subtractCutoutsFromItem = (
  item: LayoutItem,
  cuts: ObstacleRect[],
  gridSize: number
): LayoutItem[] => {
  const itemRect: ObstacleRect = {
    x: item.pixelX,
    y: item.pixelY,
    width: item.pixelWidth,
    depth: item.pixelHeight,
  };
  const rects = subtractCuts(itemRect, cuts);
  if (rects.length === 0) return [];
  if (item.type === "spacer") return rects.map((rect) => spacerItem(rect, gridSize));
  const cellSize = item.type === "baseplate" ? FULL_GRID_SIZE : HALF_GRID_SIZE;
  const cellWidth = unitMath.subtract(item.pixelWidth, item.extendRightMm ?? 0);
  const cellHeight = unitMath.subtract(item.pixelHeight, item.extendBottomMm ?? 0);
  const columnsTotal = unitMath.round(unitMath.divide(cellWidth, cellSize), 0);
  const rowsTotal = unitMath.round(unitMath.divide(cellHeight, cellSize), 0);
  const plates = survivingCellRects(item, cuts, cellSize, columnsTotal, rowsTotal).map(
    (cellRect) => plateForCellRect(item, cellRect, cuts, cellSize, columnsTotal, rowsTotal)
  );
  const leftover = plates.reduce<ObstacleRect[]>(
    (remaining, plate) =>
      remaining.flatMap((rect) =>
        subtractRect(rect, {
          x: plate.pixelX,
          y: plate.pixelY,
          width: plate.pixelWidth,
          depth: plate.pixelHeight,
        })
      ),
    rects
  );
  return [...plates, ...leftover.map((rect) => spacerItem(rect, gridSize))];
};

export const applyCornerCutouts = (
  result: GridfinityResult,
  cutouts: CornerCutout[],
  drawerMm: DrawerMm,
  gridSize: number = FULL_GRID_SIZE
): GridfinityResult => {
  const effective = clampCornerCutouts(cutouts, drawerMm);
  if (effective.length === 0) return result;
  const cuts = effective.map((cutout) => cutoutRect(cutout, drawerMm));
  const layout = result.layout.flatMap((item) => subtractCutoutsFromItem(item, cuts, gridSize));
  return {
    baseplates: countByKey(layout, "baseplate", layoutCountKey),
    spacers: countByKey(
      layout,
      "spacer",
      (item) =>
        `${unitMath.round(unitMath.multiply(item.width, gridSize), 2)}mm x ${unitMath.round(
          unitMath.multiply(item.height, gridSize),
          2
        )}mm`
    ),
    halfSizeBins: countByKey(layout, "half-size", layoutCountKey),
    layout,
  };
};
