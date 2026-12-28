import { unitMath } from "@/services/unitMath";
import { FULL_GRID_SIZE, HALF_GRID_SIZE } from "@/utils/gridfinityUtils";
import {
  BASEPLATE_HEIGHT_MM,
  baseplateHeightMm,
  connectorWidthsMm,
  normalizeBaseplateFloor,
  type BaseplateConnectors,
  type BaseplateFloor,
} from "@/utils/export/gridfinityProfiles";
import {
  LABEL_TAB_ABOVE_LIP_MM,
  LID_LIP_DEPTH_MM,
  LID_THICKNESS_MM,
  MAGNET_DIAMETER_DEFAULT_MM,
  MAGNET_THICKNESS_DEFAULT_MM,
  binGroupCount,
  binIssues,
  binOuterSize,
  binSizeLabel,
  dividerPositionsText,
  gridCells,
  formatMagnetMm,
  groupBins,
  isDefaultMagnetSize,
  indexCells,
  maxBinHeight,
  printableStackedLayers,
  sanitizeMagnetDiameter,
  sanitizeMagnetThickness,
  stackedFootprintOf,
  stackedFifthFootprintOf,
  stackedFourthFootprintOf,
  stackedThirdFootprintOf,
  tileSize,
} from "@/utils/bins";
import { usableBed } from "@/utils/printPlan";
import { holderPreset } from "@/utils/bins";
import type { Bin, HolderKind, LayoutItem, PrinterSize } from "@/types";

export { BASEPLATE_HEIGHT_MM };

export type PrintPartKind = "bin" | "baseplate" | "spacer" | "lid";

export interface PrintPartSummary {
  key: string;
  kind: PrintPartKind;
  swatch: LayoutItem["type"] | "bin";
  label: string;
  stem: string;
  width: number;
  depth: number;
  height: number;
  count: number;
  binGeometry?: {
    columns: number;
    rows: number;
    cellSize: number;
    height: number;
    labelTab?: boolean;
    dividerCount?: number;
    dividerPositions?: number[];
    magnetHoles?: boolean;
    magnetDiameter?: number;
    magnetThickness?: number;
    screwHoles?: boolean;
    scoop?: boolean;
    vaseMode?: boolean;
    holder?: HolderKind;
  };
  gridGeometry?: {
    columns: number;
    rows: number;
    cellSize: number;
    connectors?: BaseplateConnectors;
    extendRightMm?: number;
    extendBottomMm?: number;
    floor?: BaseplateFloor;
  };
}

export interface CollectPrintPartsRequest {
  layout: LayoutItem[];
  bins: Bin[];
  numDrawers: number;
  printerSize: PrinterSize;
  labelTabs?: boolean;
  dividerCount?: number;
  lids?: boolean;
  magnets?: boolean;
  magnetDiameter?: number;
  magnetThickness?: number;
  screws?: boolean;
  scoop?: boolean;
  vaseMode?: boolean;
  connectors?: boolean;
  baseplateMagnets?: boolean;
  baseplateScrews?: boolean;
}

export const slug = (text: string): string =>
  text
    .toLowerCase()
    .replace(/\s*×\s*/g, "x")
    .replace(/(\d)\s+(mm|in)\b/g, "$1$2")
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");

const trim = (value: number): string => String(unitMath.round(value, 2));

const binParts = (
  layout: LayoutItem[],
  bins: Bin[],
  numDrawers: number,
  printerSize: PrinterSize,
  labelTabs: boolean,
  dividerCount: number,
  lids: boolean,
  magnets: boolean,
  magnetDiameter: number,
  magnetThickness: number,
  screws: boolean,
  scoop: boolean,
  vaseMode: boolean
): { parts: PrintPartSummary[]; skipped: number } => {
  const index = indexCells(gridCells(layout));
  const bed = usableBed(printerSize);
  const tabAllowance = labelTabs ? LABEL_TAB_ABOVE_LIP_MM : 0;
  const maxUnits = maxBinHeight(printerSize.z, labelTabs);
  const limits = { ...bed, height: maxUnits };
  const skipped = binIssues(bins, index, limits).size;
  const groups = groupBins(bins, index, limits, dividerCount, { labelTabs, scoop });
  const parts = groups.map((group): PrintPartSummary => {
    const half = group.cellSize === HALF_GRID_SIZE;
    const size = binSizeLabel(group);
    const holder = group.holder ? holderPreset(group.holder) : undefined;
    const customMagnet =
      magnets && !isDefaultMagnetSize(magnetDiameter, magnetThickness);
    const magnetSize = `${formatMagnetMm(magnetDiameter)}x${formatMagnetMm(magnetThickness)}`;
    const magnetLabel = `${formatMagnetMm(magnetDiameter)} × ${formatMagnetMm(magnetThickness)} mm`;
    const label = `Bin ${size} · ${group.height}u${half ? " · half-grid feet" : ""}${
      group.dividerPositions && !holder ? ` · dividers at ${dividerPositionsText(group.dividerPositions)}` : ""
    }${holder ? ` · ${holder.label}` : ""}${magnets ? (customMagnet ? ` · magnet holes ${magnetLabel}` : " · magnet holes") : ""}${screws ? " · screw holes" : ""}${scoop ? " · scoop" : ""}${vaseMode ? " · vase mode" : ""}`;
    const outer = binOuterSize(group);
    return {
      key: customMagnet ? `${group.key}:magnets-${magnetSize}` : group.key,
      kind: "bin",
      swatch: "bin",
      label,
      stem: slug(
        `bin ${size} ${group.height}u${half ? " half grid" : ""}${
          group.dividerPositions && !holder ? ` dividers ${dividerPositionsText(group.dividerPositions)}` : ""
        }${holder ? ` ${holder.stem}` : ""}${magnets ? (customMagnet ? ` magnets-${magnetSize}` : " magnets") : ""}${screws ? " screws" : ""}${scoop ? " scoop" : ""}${vaseMode ? " vase-mode" : ""}`
      ),
      width: outer.width,
      depth: outer.depth,
      height: unitMath.add(outer.height, tabAllowance),
      count: unitMath.multiply(binGroupCount(group), numDrawers),
      binGeometry: {
        columns: unitMath.round(unitMath.divide(group.width, group.cellSize), 0),
        rows: unitMath.round(unitMath.divide(group.depth, group.cellSize), 0),
        cellSize: group.cellSize,
        height: group.height,
        ...(labelTabs ? { labelTab: true as const } : {}),
        ...(dividerCount && !holder ? { dividerCount } : {}),
        ...(group.dividerPositions && !holder ? { dividerPositions: group.dividerPositions } : {}),
        ...(magnets ? { magnetHoles: true as const } : {}),
        ...(customMagnet ? { magnetDiameter, magnetThickness } : {}),
        ...(screws ? { screwHoles: true as const } : {}),
        ...(scoop ? { scoop: true as const } : {}),
        ...(vaseMode ? { vaseMode: true as const } : {}),
        ...(holder ? { holder: holder.kind } : {}),
      },
    };
  });
  if (!lids) return { parts, skipped };
  const issues = binIssues(bins, index, limits);
  const stackingEnabled = !labelTabs && !scoop;
  const lidsByFootprint = new Map<string, PrintPartSummary>();
  for (const bin of bins) {
    if (issues.has(bin.id)) continue;
    const cellSize = tileSize(index, bin) ?? FULL_GRID_SIZE;
    const contiguousLayers = stackingEnabled
      ? printableStackedLayers(bin, maxUnits).length
      : 0;
    const footprint =
      contiguousLayers >= 4
        ? stackedFifthFootprintOf(bin, cellSize)
        : contiguousLayers === 3
          ? stackedFourthFootprintOf(bin, cellSize)
          : contiguousLayers === 2
          ? stackedThirdFootprintOf(bin, cellSize)
          : contiguousLayers === 1
            ? stackedFootprintOf(bin, cellSize)
            : null;
    const topWidth = footprint
      ? unitMath.max(footprint.width, footprint.depth)
      : unitMath.max(bin.width, bin.depth);
    const topDepth = footprint
      ? unitMath.min(footprint.width, footprint.depth)
      : unitMath.min(bin.width, bin.depth);
    const half = cellSize === HALF_GRID_SIZE;
    const size = binSizeLabel({ width: topWidth, depth: topDepth });
    const outer = binOuterSize({ width: topWidth, depth: topDepth, height: bin.height });
    const key = `lid:${cellSize}:${topWidth}x${topDepth}`;
    const existing = lidsByFootprint.get(key);
    if (existing) {
      existing.count = unitMath.add(existing.count, numDrawers);
    } else {
      lidsByFootprint.set(key, {
        key,
        kind: "lid",
        swatch: "bin",
        label: `Lid ${size}${half ? " · half-grid" : ""}`,
        stem: slug(`lid ${size}${half ? " half-grid" : ""}`),
        width: outer.width,
        depth: outer.depth,
        height: unitMath.add(LID_THICKNESS_MM, LID_LIP_DEPTH_MM),
        count: numDrawers,
      });
    }
  }
  return { parts: [...parts, ...lidsByFootprint.values()], skipped };
};

const connectorSignature = (spec: BaseplateConnectors): string =>
  [
    spec.left === "recess" ? "rL" : undefined,
    spec.right === "tab" ? "tR" : undefined,
    spec.top === "tab" ? "tT" : undefined,
    spec.bottom === "recess" ? "rB" : undefined,
  ]
    .filter((code): code is string => code !== undefined)
    .join("-");

const connectorsFor = (
  item: LayoutItem,
  layout: LayoutItem[],
  enabled: boolean
): BaseplateConnectors | undefined => {
  if (!enabled || item.type === "spacer") return undefined;
  const cellSize = item.type === "half-size" ? HALF_GRID_SIZE : FULL_GRID_SIZE;
  const tabHead = connectorWidthsMm(cellSize, "tab").head;
  const recessHead = connectorWidthsMm(cellSize, "recess").head;
  const span = (start: number, size: number, head: number) => {
    const center = unitMath.add(start, unitMath.divide(size, 2));
    return {
      from: unitMath.subtract(center, unitMath.divide(head, 2)),
      to: unitMath.add(center, unitMath.divide(head, 2)),
    };
  };
  const engages = (tab: { from: number; to: number }, recess: { from: number; to: number }): boolean =>
    tab.from >= unitMath.subtract(recess.from, 0.001) &&
    tab.to <= unitMath.add(recess.to, 0.001);
  const cellWidth = (piece: LayoutItem): number =>
    unitMath.subtract(piece.pixelWidth, piece.extendRightMm ?? 0);
  const cellHeight = (piece: LayoutItem): number =>
    unitMath.subtract(piece.pixelHeight, piece.extendBottomMm ?? 0);
  const neighbour = (edge: "left" | "right" | "top" | "bottom"): boolean =>
    layout.some((other) => {
      if (other === item || other.type !== item.type) return false;
      if (edge === "left" || edge === "right") {
        const adjacent =
          edge === "left"
            ? unitMath.add(other.pixelX, other.pixelWidth) === item.pixelX
            : other.pixelX === unitMath.add(item.pixelX, item.pixelWidth);
        if (!adjacent) return false;
        const own = span(item.pixelY, cellHeight(item), edge === "left" ? recessHead : tabHead);
        const theirs = span(other.pixelY, cellHeight(other), edge === "left" ? tabHead : recessHead);
        return edge === "left" ? engages(theirs, own) : engages(own, theirs);
      }
      const adjacent =
        edge === "bottom"
          ? unitMath.add(other.pixelY, other.pixelHeight) === item.pixelY
          : other.pixelY === unitMath.add(item.pixelY, item.pixelHeight);
      if (!adjacent) return false;
      const own = span(item.pixelX, cellWidth(item), edge === "bottom" ? recessHead : tabHead);
      const theirs = span(other.pixelX, cellWidth(other), edge === "bottom" ? tabHead : recessHead);
      return edge === "bottom" ? engages(theirs, own) : engages(own, theirs);
    });
  const spec: BaseplateConnectors = {};
  if (neighbour("left")) spec.left = "recess";
  if (neighbour("right")) spec.right = "tab";
  if (neighbour("top")) spec.top = "tab";
  if (neighbour("bottom")) spec.bottom = "recess";
  return Object.keys(spec).length > 0 ? spec : undefined;
};

export const baseplateFloorLabel = (floor?: BaseplateFloor): string => {
  const normalized = normalizeBaseplateFloor(floor);
  if (normalized?.magnetHoles) {
    const diameter = normalized.magnetDiameter ?? MAGNET_DIAMETER_DEFAULT_MM;
    const thickness = normalized.magnetThickness ?? MAGNET_THICKNESS_DEFAULT_MM;
    return isDefaultMagnetSize(diameter, thickness)
      ? " · magnet holes"
      : ` · magnet holes ${formatMagnetMm(diameter)} × ${formatMagnetMm(thickness)} mm`;
  }
  return normalized?.screwHoles ? " · screw holes" : "";
};

export const baseplateFloorStem = (floor?: BaseplateFloor): string => {
  const normalized = normalizeBaseplateFloor(floor);
  if (normalized?.magnetHoles) {
    const diameter = normalized.magnetDiameter ?? MAGNET_DIAMETER_DEFAULT_MM;
    const thickness = normalized.magnetThickness ?? MAGNET_THICKNESS_DEFAULT_MM;
    return isDefaultMagnetSize(diameter, thickness)
      ? "-magnets"
      : `-magnets-${formatMagnetMm(diameter)}x${formatMagnetMm(thickness)}`;
  }
  return normalized?.screwHoles ? "-screws" : "";
};

const gridParts = (
  layout: LayoutItem[],
  numDrawers: number,
  connectors: boolean,
  floor?: BaseplateFloor
): PrintPartSummary[] => {
  const groups = new Map<
    string,
    { item: LayoutItem; count: number; connectors?: BaseplateConnectors }
  >();
  for (const item of layout) {
    const spec = connectorsFor(item, layout, connectors);
    const signature = spec === undefined ? "" : connectorSignature(spec);
    const key = `${item.type}:${unitMath.round(item.pixelWidth, 2)}x${unitMath.round(item.pixelHeight, 2)}${signature === "" ? "" : `:conn:${signature}`}${item.type === "spacer" ? "" : baseplateFloorStem(floor).replace("-", ":")}`;
    const group = groups.get(key);
    if (group) {
      group.count = unitMath.add(group.count, 1);
    } else {
      groups.set(key, { item, count: 1, connectors: spec });
    }
  }
  return [...groups].map(([key, { item, count, connectors: spec }]): PrintPartSummary => {
    const width = item.pixelWidth;
    const depth = item.pixelHeight;
    const total = unitMath.multiply(count, numDrawers);
    if (item.type === "spacer") {
      const label = `Spacer ${trim(width)} × ${trim(depth)} mm`;
      return {
        key,
        kind: "spacer",
        swatch: "spacer",
        label,
        stem: slug(label),
        width,
        depth,
        height: BASEPLATE_HEIGHT_MM,
        count: total,
      };
    }
    const cellSize = item.type === "half-size" ? HALF_GRID_SIZE : FULL_GRID_SIZE;
    const extendRightMm = item.extendRightMm ?? 0;
    const extendBottomMm = item.extendBottomMm ?? 0;
    const columns = unitMath.round(
      unitMath.divide(unitMath.subtract(width, extendRightMm), cellSize),
      0
    );
    const rows = unitMath.round(
      unitMath.divide(unitMath.subtract(depth, extendBottomMm), cellSize),
      0
    );
    const extensionLabel = [
      extendRightMm > 0 ? `+${trim(extendRightMm)} mm right edge` : undefined,
      extendBottomMm > 0 ? `+${trim(extendBottomMm)} mm bottom edge` : undefined,
    ]
      .filter((segment): segment is string => segment !== undefined)
      .map((segment) => ` · ${segment}`)
      .join("");
    const baseLabel = `${item.type === "half-size" ? "Half-size baseplate" : "Baseplate"} ${columns} × ${rows}${extensionLabel}${spec === undefined ? "" : " · connectors"}`;
    const label = `${baseLabel}${baseplateFloorLabel(floor)}`;
    return {
      key,
      kind: "baseplate",
      swatch: item.type,
      label,
      stem: `${slug(baseLabel)}${spec === undefined ? "" : `-${connectorSignature(spec).toLowerCase()}`}${baseplateFloorStem(floor)}`,
      width,
      depth,
      height: baseplateHeightMm(floor),
      count: total,
      gridGeometry: {
        columns,
        rows,
        cellSize,
        connectors: spec,
        ...(extendRightMm > 0 ? { extendRightMm } : {}),
        ...(extendBottomMm > 0 ? { extendBottomMm } : {}),
        ...(floor === undefined ? {} : { floor }),
      },
    };
  });
};

export const collectPrintParts = (
  request: CollectPrintPartsRequest
): { parts: PrintPartSummary[]; skippedBins: number } => {
  const { parts: bins, skipped } = binParts(
    request.layout,
    request.bins,
    request.numDrawers,
    request.printerSize,
    request.labelTabs === true,
    request.dividerCount ?? 0,
    request.lids === true,
    request.magnets === true,
    sanitizeMagnetDiameter(request.magnetDiameter ?? MAGNET_DIAMETER_DEFAULT_MM),
    sanitizeMagnetThickness(request.magnetThickness ?? MAGNET_THICKNESS_DEFAULT_MM),
    request.screws === true,
    request.scoop === true,
    request.vaseMode === true
  );
  const floor = normalizeBaseplateFloor({
    magnetHoles: request.baseplateMagnets === true,
    magnetDiameter: sanitizeMagnetDiameter(
      request.magnetDiameter ?? MAGNET_DIAMETER_DEFAULT_MM
    ),
    magnetThickness: sanitizeMagnetThickness(
      request.magnetThickness ?? MAGNET_THICKNESS_DEFAULT_MM
    ),
    screwHoles: request.baseplateScrews === true,
  });
  const grid = gridParts(
    request.layout,
    request.numDrawers,
    request.connectors === true,
    floor
  );
  return { parts: [...bins, ...grid], skippedBins: skipped };
};

export const TEST_FIT_BASEPLATE_KEY = "test-fit:baseplate-1x1";

export const testFitParts = (parts: PrintPartSummary[]): PrintPartSummary[] => {
  const floor = parts.find(
    (part) => part.kind === "baseplate" && part.gridGeometry?.floor !== undefined
  )?.gridGeometry?.floor;
  const baseplate: PrintPartSummary = {
    key: TEST_FIT_BASEPLATE_KEY,
    kind: "baseplate",
    swatch: "baseplate",
    label: `Baseplate 1 × 1${baseplateFloorLabel(floor)}`,
    stem: `baseplate-1x1${baseplateFloorStem(floor)}`,
    width: FULL_GRID_SIZE,
    depth: FULL_GRID_SIZE,
    height: baseplateHeightMm(floor),
    count: 1,
    gridGeometry: {
      columns: 1,
      rows: 1,
      cellSize: FULL_GRID_SIZE,
      ...(floor === undefined ? {} : { floor }),
    },
  };
  const spacer = parts
    .filter((part) => part.kind === "spacer")
    .sort((a, b) => a.key.localeCompare(b.key))[0];
  return spacer ? [baseplate, { ...spacer, count: 1 }] : [baseplate];
};

export const mergeTestFitParts = (
  parts: PrintPartSummary[],
  testParts: PrintPartSummary[]
): PrintPartSummary[] => {
  const merged = new Map(parts.map((part) => [part.stem, part]));
  for (const testPart of testParts) {
    const existing = merged.get(testPart.stem);
    merged.set(
      testPart.stem,
      existing
        ? { ...existing, count: unitMath.add(existing.count, testPart.count) }
        : testPart
    );
  }
  return [...merged.values()];
};
