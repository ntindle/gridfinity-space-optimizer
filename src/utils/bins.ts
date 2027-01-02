import { unitMath } from "@/services/unitMath";
import { FULL_GRID_SIZE, HALF_GRID_SIZE } from "@/utils/gridfinityUtils";
import type { Bin, GridCell, HolderKind, LayoutItem } from "@/types";

export const BIN_HEIGHT_UNIT_MM = 7;
export const LABEL_TAB_THICKNESS_MM = 1.2;
export const LABEL_TAB_ABOVE_LIP_MM = 12;
export const LABEL_TAB_FUSE_MM = 8;
export const LABEL_TAB_MAX_WIDTH_MM = 36;
export const DIVIDER_THICKNESS_MM = 1.2;
export const MAX_DIVIDER_COUNT = 3;
export const DIVIDER_POSITION_MIN_FRACTION = 0.1;
export const DIVIDER_POSITION_MAX_FRACTION = 0.9;
export const DIVIDER_POSITION_MIN_GAP_FRACTION = 0.05;
export const DIVIDER_POSITION_EPSILON = 0.005;
export const MAGNET_DIAMETER_MIN_MM = 4;
export const MAGNET_DIAMETER_MAX_MM = 8;
export const MAGNET_DIAMETER_STEP_MM = 0.5;
export const MAGNET_DIAMETER_DEFAULT_MM = 6;
export const MAGNET_THICKNESS_MIN_MM = 1;
export const MAGNET_THICKNESS_MAX_MM = 3;
export const MAGNET_THICKNESS_STEP_MM = 0.5;
export const MAGNET_THICKNESS_DEFAULT_MM = 2;
export const MAGNET_POCKET_CLEARANCE_MM = 0.2;
export const MAGNET_HOLE_DIAMETER_MM = 6.2;
export const MAGNET_HOLE_DEPTH_MM = 2;
export const SCREW_HOLE_DIAMETER_MM = 3.2;
export const SCOOP_SPAN_START_FRACTION = 0.25;
export const SCOOP_SPAN_END_FRACTION = 0.75;
export const VASE_MODE_WALL_MM = 0.45;
export const BIN_WALL_MM = 0.95;
export const HOLDER_WALL_MM = 1.2;
export const FOAM_POCKET_DEPTH_MIN_MM = 5;
export const FOAM_POCKET_DEPTH_MAX_MM = 150;
export const FOAM_POCKET_DEPTH_STEP_MM = 5;

export interface HolderPreset {
  kind: HolderKind;
  label: string;
  stem: string;
  pocketMm?: number;
  slotMm?: number;
  minLengthMm?: number;
}

export const HOLDER_PRESETS: HolderPreset[] = [
  { kind: "aa", label: "AA holder", stem: "aa-holder", pocketMm: 16 },
  { kind: "aaa", label: "AAA holder", stem: "aaa-holder", pocketMm: 12 },
  { kind: "18650", label: "18650 holder", stem: "18650-holder", pocketMm: 20 },
  { kind: "21700", label: "21700 holder", stem: "21700-holder", pocketMm: 23 },
  { kind: "bits", label: "¼ in bit holder", stem: "bits-holder", pocketMm: 8 },
  { kind: "pens", label: "Pen holder", stem: "pens-holder", pocketMm: 13.5 },
  { kind: "sd", label: "SD holder", stem: "sd-holder", slotMm: 3.1, minLengthMm: 32 },
  { kind: "microsd", label: "microSD holder", stem: "microsd-holder", slotMm: 2, minLengthMm: 15 },
  { kind: "cards", label: "Card holder", stem: "cards-holder", slotMm: 1.8, minLengthMm: 87 },
  { kind: "cr2032", label: "CR2032 holder", stem: "cr2032-holder", slotMm: 4.2, minLengthMm: 20 },
  { kind: "usb", label: "USB holder", stem: "usb-holder", slotMm: 10, minLengthMm: 25 },
];

export const HOLDER_KINDS: HolderKind[] = HOLDER_PRESETS.map((preset) => preset.kind);

export const holderPreset = (kind: HolderKind): HolderPreset =>
  HOLDER_PRESETS.find((preset) => preset.kind === kind) ?? HOLDER_PRESETS[0];

export const sanitizeHolder = (value: unknown): HolderKind | undefined =>
  typeof value === "string" && HOLDER_KINDS.includes(value as HolderKind)
    ? (value as HolderKind)
    : undefined;

export interface HolderWall {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export interface HolderLayout {
  fits: boolean;
  pocketsX: number;
  pocketsY: number;
  slots: number;
  walls: HolderWall[];
}

const holderInnerSpan = (cells: number, cellSize: number): number =>
  unitMath.subtract(
    unitMath.subtract(unitMath.multiply(cells, cellSize), BIN_CLEARANCE_MM),
    unitMath.multiply(2, BIN_WALL_MM)
  );

const holderCount = (innerSpan: number, openingMm: number): number =>
  unitMath.max(
    0,
    unitMath.floor(
      unitMath.divide(
        unitMath.add(innerSpan, HOLDER_WALL_MM),
        unitMath.add(openingMm, HOLDER_WALL_MM)
      )
    )
  );

const holderWallStarts = (innerSpan: number, openingMm: number, count: number): number[] => {
  const extent = unitMath.subtract(
    unitMath.add(
      unitMath.multiply(count, openingMm),
      unitMath.multiply(count, HOLDER_WALL_MM)
    ),
    HOLDER_WALL_MM
  );
  const start = unitMath.add(
    BIN_WALL_MM,
    unitMath.divide(unitMath.subtract(innerSpan, extent), 2)
  );
  return Array.from({ length: unitMath.max(0, unitMath.subtract(count, 1)) }, (_, index) =>
    unitMath.add(
      start,
      unitMath.add(
        unitMath.multiply(unitMath.add(index, 1), openingMm),
        unitMath.multiply(index, HOLDER_WALL_MM)
      )
    )
  );
};

export const holderLayout = (
  columns: number,
  rows: number,
  cellSize: number,
  holder: HolderKind
): HolderLayout => {
  const preset = holderPreset(holder);
  const innerX = holderInnerSpan(columns, cellSize);
  const innerY = holderInnerSpan(rows, cellSize);
  const outerX = unitMath.subtract(unitMath.multiply(columns, cellSize), BIN_CLEARANCE_MM);
  const outerY = unitMath.subtract(unitMath.multiply(rows, cellSize), BIN_CLEARANCE_MM);
  const farX = unitMath.subtract(outerX, BIN_WALL_MM);
  const farY = unitMath.subtract(outerY, BIN_WALL_MM);
  if (preset.pocketMm !== undefined) {
    const pocketsX = holderCount(innerX, preset.pocketMm);
    const pocketsY = holderCount(innerY, preset.pocketMm);
    const fits = pocketsX >= 1 && pocketsY >= 1;
    if (!fits) return { fits, pocketsX, pocketsY, slots: 0, walls: [] };
    const verticals = holderWallStarts(innerX, preset.pocketMm, pocketsX);
    const horizontals = holderWallStarts(innerY, preset.pocketMm, pocketsY);
    const walls: HolderWall[] = verticals.map((x0) => ({
      x0,
      x1: unitMath.add(x0, HOLDER_WALL_MM),
      y0: BIN_WALL_MM,
      y1: farY,
    }));
    const segmentEdges = [
      BIN_WALL_MM,
      ...verticals.flatMap((x0) => [x0, unitMath.add(x0, HOLDER_WALL_MM)]),
      farX,
    ];
    for (const y0 of horizontals) {
      for (let index = 0; index < segmentEdges.length; index += 2) {
        walls.push({
          x0: segmentEdges[index],
          x1: segmentEdges[index + 1],
          y0,
          y1: unitMath.add(y0, HOLDER_WALL_MM),
        });
      }
    }
    return { fits, pocketsX, pocketsY, slots: 0, walls };
  }
  const slotMm = preset.slotMm ?? 0;
  const alongX = columns >= rows;
  const innerLong = alongX ? innerX : innerY;
  const innerShort = alongX ? innerY : innerX;
  const slots = holderCount(innerShort, slotMm);
  const fits = slots >= 1 && innerLong >= (preset.minLengthMm ?? 0);
  if (!fits) return { fits, pocketsX: 0, pocketsY: 0, slots, walls: [] };
  const starts = holderWallStarts(innerShort, slotMm, slots);
  const walls: HolderWall[] = starts.map((start) =>
    alongX
      ? { x0: BIN_WALL_MM, x1: farX, y0: start, y1: unitMath.add(start, HOLDER_WALL_MM) }
      : { x0: start, x1: unitMath.add(start, HOLDER_WALL_MM), y0: BIN_WALL_MM, y1: farY }
  );
  return { fits, pocketsX: 0, pocketsY: 0, slots, walls };
};

export const cornerHoleCount = (columns: number, rows: number): number =>
  unitMath.multiply(columns > 1 ? 2 : 1, rows > 1 ? 2 : 1);

export const magnetHoleCount = cornerHoleCount;

export const screwHoleCount = cornerHoleCount;

const sanitizeMagnetSize = (
  value: unknown,
  min: number,
  max: number,
  step: number,
  fallback: number
): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const stepped = unitMath.multiply(
    unitMath.round(unitMath.divide(value, step), 0),
    step
  );
  return unitMath.min(max, unitMath.max(min, stepped));
};

export const sanitizeMagnetDiameter = (value: unknown): number =>
  sanitizeMagnetSize(
    value,
    MAGNET_DIAMETER_MIN_MM,
    MAGNET_DIAMETER_MAX_MM,
    MAGNET_DIAMETER_STEP_MM,
    MAGNET_DIAMETER_DEFAULT_MM
  );

export const sanitizeMagnetThickness = (value: unknown): number =>
  sanitizeMagnetSize(
    value,
    MAGNET_THICKNESS_MIN_MM,
    MAGNET_THICKNESS_MAX_MM,
    MAGNET_THICKNESS_STEP_MM,
    MAGNET_THICKNESS_DEFAULT_MM
  );

export const magnetPocketDiameterMm = (diameterMm: unknown): number =>
  unitMath.add(sanitizeMagnetDiameter(diameterMm), MAGNET_POCKET_CLEARANCE_MM);

export const isDefaultMagnetSize = (diameterMm: unknown, thicknessMm: unknown): boolean =>
  sanitizeMagnetDiameter(diameterMm) === MAGNET_DIAMETER_DEFAULT_MM &&
  sanitizeMagnetThickness(thicknessMm) === MAGNET_THICKNESS_DEFAULT_MM;

export const formatMagnetMm = (value: number): string =>
  String(unitMath.round(value, 2));

export const sanitizeDividerCount = (value: unknown): number => {
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return unitMath.min(
    MAX_DIVIDER_COUNT,
    unitMath.max(0, unitMath.round(value, 0))
  );
};

export const evenDividerPositions = (count: number): number[] =>
  Array.from({ length: unitMath.max(0, count) }, (_, index) =>
    unitMath.divide(index + 1, count + 1)
  );

export const sanitizeDividerPositions = (
  value: unknown,
  count: number
): number[] | undefined => {
  if (!Number.isInteger(count) || count < 1 || count > MAX_DIVIDER_COUNT) return undefined;
  if (!Array.isArray(value) || value.length !== count) return undefined;
  if (value.some((entry) => typeof entry !== "number" || !Number.isFinite(entry))) {
    return undefined;
  }
  const positions = (value as number[])
    .map((entry) =>
      unitMath.round(
        unitMath.min(
          DIVIDER_POSITION_MAX_FRACTION,
          unitMath.max(DIVIDER_POSITION_MIN_FRACTION, entry)
        ),
        2
      )
    )
    .sort((a, b) => a - b);
  for (let index = 1; index < positions.length; index += 1) {
    positions[index] = unitMath.max(
      positions[index],
      unitMath.add(positions[index - 1], DIVIDER_POSITION_MIN_GAP_FRACTION)
    );
  }
  positions[positions.length - 1] = unitMath.min(
    positions[positions.length - 1],
    DIVIDER_POSITION_MAX_FRACTION
  );
  for (let index = positions.length - 2; index >= 0; index -= 1) {
    positions[index] = unitMath.min(
      positions[index],
      unitMath.subtract(positions[index + 1], DIVIDER_POSITION_MIN_GAP_FRACTION)
    );
  }
  return positions;
};

export const effectiveDividerPositions = (bin: Bin, dividerCount: number): number[] =>
  sanitizeDividerPositions(bin.dividerPositions, dividerCount) ??
  evenDividerPositions(dividerCount);

export const isCustomDividerPositions = (bin: Bin, dividerCount: number): boolean => {
  if (dividerCount < 1) return false;
  const effective = effectiveDividerPositions(bin, dividerCount);
  const even = evenDividerPositions(dividerCount);
  return effective.some(
    (position, index) =>
      unitMath.max(
        unitMath.subtract(position, even[index]),
        unitMath.subtract(even[index], position)
      ) > DIVIDER_POSITION_EPSILON
  );
};

export const dividerPositionsText = (positions: number[]): string =>
  positions
    .map((position) => `${unitMath.round(unitMath.multiply(position, 100), 0)}%`)
    .join(", ");
export const LID_THICKNESS_MM = 3;
export const LID_LIP_DEPTH_MM = 2.5;
export const LID_LIP_THICKNESS_MM = 1.2;
export const LID_LIP_CLEARANCE_MM = 0.2;
export const LABEL_TAB_SIDE_MARGIN_MM = 3;
export const MIN_BIN_HEIGHT = 2;
export const MAX_BIN_HEIGHT = 20;
export const DEFAULT_BIN_HEIGHT = 3;
export const BIN_CLEARANCE_MM = 0.5;
export const STACKING_LIP_FILLET_RADIUS = 0.6;
export const STACKING_LIP_HEIGHT_MM = unitMath.subtract(
  4.4,
  unitMath.multiply(STACKING_LIP_FILLET_RADIUS, unitMath.sqrt(2))
);
export const MAX_LABEL_LENGTH = 60;

export type CellIndex = Map<string, GridCell>;

export type BinIssue = "off-grid" | "overlap" | "too-big" | "too-tall";

export interface BinLimits {
  width: number;
  depth: number;
  height?: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  depth: number;
}

export interface BinGroup {
  key: string;
  width: number;
  depth: number;
  height: number;
  cellSize: number;
  bins: Bin[];
  dividerPositions?: number[];
  holder?: HolderKind;
  stackedCount?: number;
}

const cellKey = (x: number, y: number): string => `${x},${y}`;

const cellSizeOf = (item: LayoutItem): number =>
  item.type === "half-size" ? HALF_GRID_SIZE : FULL_GRID_SIZE;

export const createBinId = (): string =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `bin-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const byPosition = (a: GridCell, b: GridCell): number => {
  if (a.y !== b.y) return a.y < b.y ? -1 : 1;
  if (a.x !== b.x) return a.x < b.x ? -1 : 1;
  return 0;
};

const steps = (start: number, count: number, size: number): number[] =>
  Array.from({ length: count }, (_, step) => unitMath.add(start, unitMath.multiply(step, size)));

const cellCache = new WeakMap<LayoutItem[], GridCell[]>();

export const gridCells = (layout: LayoutItem[]): GridCell[] => {
  const cached = cellCache.get(layout);
  if (cached) return cached;
  const cells: GridCell[] = [];
  for (const item of layout) {
    if (item.type === "spacer") continue;
    const size = cellSizeOf(item);
    const cellWidth = unitMath.subtract(item.pixelWidth, item.extendRightMm ?? 0);
    const cellHeight = unitMath.subtract(item.pixelHeight, item.extendBottomMm ?? 0);
    const xs = steps(item.pixelX, unitMath.round(unitMath.divide(cellWidth, size), 0), size);
    const ys = steps(item.pixelY, unitMath.round(unitMath.divide(cellHeight, size), 0), size);
    for (const y of ys) {
      for (const x of xs) cells.push({ x, y, size });
    }
  }
  cells.sort(byPosition);
  cellCache.set(layout, cells);
  return cells;
};

const indexCache = new WeakMap<GridCell[], CellIndex>();

export const indexCells = (cells: GridCell[]): CellIndex => {
  const cached = indexCache.get(cells);
  if (cached) return cached;
  const index: CellIndex = new Map(cells.map((cell) => [cellKey(cell.x, cell.y), cell]));
  indexCache.set(cells, index);
  return index;
};

export const cellAt = (index: CellIndex, x: number, y: number): GridCell | null => {
  for (const size of [FULL_GRID_SIZE, HALF_GRID_SIZE]) {
    const cell = index.get(
      cellKey(
        unitMath.multiply(unitMath.floor(unitMath.divide(x, size)), size),
        unitMath.multiply(unitMath.floor(unitMath.divide(y, size)), size)
      )
    );
    if (cell && cell.size === size) return cell;
  }
  return null;
};

export const tileSize = (index: CellIndex, rect: Rect): number | null => {
  const origin = index.get(cellKey(rect.x, rect.y));
  if (!origin) return null;
  const columns = unitMath.divide(rect.width, origin.size);
  const rows = unitMath.divide(rect.depth, origin.size);
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 1 || rows < 1) return null;
  const xs = steps(rect.x, columns, origin.size);
  for (const y of steps(rect.y, rows, origin.size)) {
    for (const x of xs) {
      const cell = index.get(cellKey(x, y));
      if (!cell || cell.size !== origin.size) return null;
    }
  }
  return origin.size;
};

interface Edges {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const edgesOf = (rect: Rect): Edges => ({
  left: rect.x,
  top: rect.y,
  right: unitMath.add(rect.x, rect.width),
  bottom: unitMath.add(rect.y, rect.depth),
});

const edgeCache = new WeakMap<Bin, Edges>();

const binEdges = (bin: Bin): Edges => {
  const cached = edgeCache.get(bin);
  if (cached) return cached;
  const edges = edgesOf(bin);
  edgeCache.set(bin, edges);
  return edges;
};

const edgesOverlap = (a: Edges, b: Edges): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

export const overlaps = (a: Rect, b: Rect): boolean => edgesOverlap(edgesOf(a), edgesOf(b));

const tileCache = new WeakMap<CellIndex, WeakMap<Bin, number | null>>();

const binTileSize = (index: CellIndex, bin: Bin): number | null => {
  let sizes = tileCache.get(index);
  if (!sizes) {
    sizes = new WeakMap();
    tileCache.set(index, sizes);
  }
  if (sizes.has(bin)) return sizes.get(bin) ?? null;
  const size = tileSize(index, bin);
  sizes.set(bin, size);
  return size;
};

const covered = (bins: Bin[], x: number, y: number): boolean =>
  bins.some((bin) => {
    const edges = binEdges(bin);
    return x >= edges.left && x < edges.right && y >= edges.top && y < edges.bottom;
  });

export const canPlace = (
  rect: Rect,
  index: CellIndex,
  bins: Bin[],
  ignoreId?: string
): boolean => {
  if (tileSize(index, rect) === null) return false;
  const edges = edgesOf(rect);
  return !bins.some((other) => other.id !== ignoreId && edgesOverlap(binEdges(other), edges));
};

const roomOn = (bed: { width: number; depth: number }) => ({
  width: unitMath.add(bed.width, BIN_CLEARANCE_MM),
  depth: unitMath.add(bed.depth, BIN_CLEARANCE_MM),
});

const diagonalSide = (rect: Pick<Rect, "width" | "depth">): number =>
  unitMath.divide(unitMath.add(rect.width, rect.depth), unitMath.sqrt(2));

const fitsDiagonal = (rect: Pick<Rect, "width" | "depth">, room: { width: number; depth: number }) => {
  const side = diagonalSide(rect);
  return side <= room.width && side <= room.depth;
};

const fitsRoom = (rect: Pick<Rect, "width" | "depth">, room: { width: number; depth: number }) =>
  (rect.width <= room.width && rect.depth <= room.depth) ||
  (rect.depth <= room.width && rect.width <= room.depth) ||
  fitsDiagonal(rect, room);

export const fitsBed = (
  rect: Pick<Rect, "width" | "depth">,
  bed: { width: number; depth: number }
): boolean => fitsRoom(rect, roomOn(bed));

export const binIssues = (
  bins: Bin[],
  index: CellIndex,
  limits?: BinLimits
): Map<string, BinIssue> => {
  const issues = new Map<string, BinIssue>();
  const placed: Edges[] = [];
  const room = limits ? roomOn(limits) : null;
  for (const bin of bins) {
    const edges = binEdges(bin);
    if (binTileSize(index, bin) === null) {
      issues.set(bin.id, "off-grid");
    } else if (room && !fitsRoom(bin, room)) {
      issues.set(bin.id, "too-big");
    } else if (limits?.height !== undefined && bin.height > limits.height) {
      issues.set(bin.id, "too-tall");
    } else if (placed.some((other) => edgesOverlap(other, edges))) {
      issues.set(bin.id, "overlap");
    } else {
      placed.push(edges);
    }
  }
  return issues;
};

export const findFreeSpot = (
  cells: GridCell[],
  index: CellIndex,
  bins: Bin[],
  width: number,
  depth: number
): { x: number; y: number } | null => {
  for (const cell of cells) {
    if (covered(bins, cell.x, cell.y)) continue;
    if (canPlace({ x: cell.x, y: cell.y, width, depth }, index, bins)) {
      return { x: cell.x, y: cell.y };
    }
  }
  return null;
};

export const binStep = (bin: Rect, index: CellIndex, fallback: number = FULL_GRID_SIZE): number =>
  tileSize(index, bin) ?? fallback;

export const placeBin = (
  bin: Bin,
  rect: Rect,
  index: CellIndex,
  bins: Bin[],
  limits?: BinLimits
): Bin | null =>
  canPlace(rect, index, bins, bin.id) && (!limits || fitsBed(rect, limits))
    ? { ...bin, ...rect }
    : null;

const clampStackedCells = (value: unknown, base: number): number =>
  typeof value === "number" && Number.isFinite(value)
    ? unitMath.min(base, unitMath.max(1, unitMath.round(value, 0)))
    : base;

const clampStackedOffset = (value: unknown, room: number): number =>
  typeof value === "number" && Number.isFinite(value)
    ? unitMath.min(room, unitMath.max(0, unitMath.round(value, 0)))
    : 0;

interface StackedLayerFields {
  columns?: number;
  rows?: number;
  offsetX?: number;
  offsetY?: number;
}

interface RotatedStackedLayer {
  fields: StackedLayerFields;
  columns: number;
  rows: number;
}

const rotatedStackedLayer = (
  layer: StackedLayerFields,
  parentColumns: number,
  parentRows: number
): RotatedStackedLayer => {
  const columns = clampStackedCells(layer.columns, parentColumns);
  const rows = clampStackedCells(layer.rows, parentRows);
  const offsetX = clampStackedOffset(
    layer.offsetX,
    unitMath.subtract(parentColumns, columns)
  );
  const offsetY = clampStackedOffset(layer.offsetY, unitMath.subtract(parentRows, rows));
  const rotatedOffsetX = unitMath.subtract(unitMath.subtract(parentRows, offsetY), rows);
  return {
    columns: rows,
    rows: columns,
    fields: {
      columns: layer.rows === undefined ? undefined : rows,
      rows: layer.columns === undefined ? undefined : columns,
      offsetX:
        layer.offsetY === undefined && rotatedOffsetX === 0 ? undefined : rotatedOffsetX,
      offsetY: layer.offsetX === undefined ? undefined : offsetX,
    },
  };
};

const rotatedStackedFields = (bin: Bin, step: number): Partial<Bin> => {
  const baseColumns = unitMath.max(1, unitMath.round(unitMath.divide(bin.width, step), 0));
  const baseRows = unitMath.max(1, unitMath.round(unitMath.divide(bin.depth, step), 0));
  const second = rotatedStackedLayer(
    {
      columns: bin.stackedColumns,
      rows: bin.stackedRows,
      offsetX: bin.stackedOffsetX,
      offsetY: bin.stackedOffsetY,
    },
    baseColumns,
    baseRows
  );
  const third = rotatedStackedLayer(
    {
      columns: bin.stackedThirdColumns,
      rows: bin.stackedThirdRows,
      offsetX: bin.stackedThirdOffsetX,
      offsetY: bin.stackedThirdOffsetY,
    },
    second.rows,
    second.columns
  );
  const fourth = rotatedStackedLayer(
    {
      columns: bin.stackedFourthColumns,
      rows: bin.stackedFourthRows,
      offsetX: bin.stackedFourthOffsetX,
      offsetY: bin.stackedFourthOffsetY,
    },
    third.rows,
    third.columns
  );
  const fifth = rotatedStackedLayer(
    {
      columns: bin.stackedFifthColumns,
      rows: bin.stackedFifthRows,
      offsetX: bin.stackedFifthOffsetX,
      offsetY: bin.stackedFifthOffsetY,
    },
    fourth.rows,
    fourth.columns
  );
  return {
    stackedColumns: second.fields.columns,
    stackedRows: second.fields.rows,
    stackedOffsetX: second.fields.offsetX,
    stackedOffsetY: second.fields.offsetY,
    stackedThirdColumns: third.fields.columns,
    stackedThirdRows: third.fields.rows,
    stackedThirdOffsetX: third.fields.offsetX,
    stackedThirdOffsetY: third.fields.offsetY,
    stackedFourthColumns: fourth.fields.columns,
    stackedFourthRows: fourth.fields.rows,
    stackedFourthOffsetX: fourth.fields.offsetX,
    stackedFourthOffsetY: fourth.fields.offsetY,
    stackedFifthColumns: fifth.fields.columns,
    stackedFifthRows: fifth.fields.rows,
    stackedFifthOffsetX: fifth.fields.offsetX,
    stackedFifthOffsetY: fifth.fields.offsetY,
  };
};

const rotatedDividerPositions = (bin: Bin): number[] | undefined => {
  if (!bin.dividerPositions || bin.dividerPositions.length === 0) {
    return bin.dividerPositions;
  }
  const mapped = bin.dividerPositions
    .map((position) => unitMath.round(unitMath.subtract(1, position), 2))
    .sort((a, b) => a - b);
  return sanitizeDividerPositions(mapped, mapped.length) ?? mapped;
};

export const rotateBin = (
  bin: Bin,
  index: CellIndex,
  bins: Bin[],
  limits?: BinLimits
): Bin | null => {
  const step = binStep(bin, index);
  if (bin.width === bin.depth) {
    const rotated: Bin = {
      ...bin,
      dividerPositions: rotatedDividerPositions(bin),
      ...rotatedStackedFields(bin, step),
    };
    const sameDividers =
      rotated.dividerPositions === bin.dividerPositions ||
      (rotated.dividerPositions !== undefined &&
        bin.dividerPositions !== undefined &&
        rotated.dividerPositions.length === bin.dividerPositions.length &&
        rotated.dividerPositions.every(
          (position, positionIndex) => position === bin.dividerPositions?.[positionIndex]
        ));
    const sameStacked =
      rotated.stackedColumns === bin.stackedColumns &&
      rotated.stackedRows === bin.stackedRows &&
      rotated.stackedOffsetX === bin.stackedOffsetX &&
      rotated.stackedOffsetY === bin.stackedOffsetY &&
      rotated.stackedThirdColumns === bin.stackedThirdColumns &&
      rotated.stackedThirdRows === bin.stackedThirdRows &&
      rotated.stackedThirdOffsetX === bin.stackedThirdOffsetX &&
      rotated.stackedThirdOffsetY === bin.stackedThirdOffsetY &&
      rotated.stackedFourthColumns === bin.stackedFourthColumns &&
      rotated.stackedFourthRows === bin.stackedFourthRows &&
      rotated.stackedFourthOffsetX === bin.stackedFourthOffsetX &&
      rotated.stackedFourthOffsetY === bin.stackedFourthOffsetY &&
      rotated.stackedFifthColumns === bin.stackedFifthColumns &&
      rotated.stackedFifthRows === bin.stackedFifthRows &&
      rotated.stackedFifthOffsetX === bin.stackedFifthOffsetX &&
      rotated.stackedFifthOffsetY === bin.stackedFifthOffsetY;
    return sameDividers && sameStacked ? bin : rotated;
  }
  const columns = unitMath.round(unitMath.divide(bin.width, step), 0);
  const rows = unitMath.round(unitMath.divide(bin.depth, step), 0);
  const reach = unitMath.max(
    columns > rows ? unitMath.subtract(columns, rows) : unitMath.subtract(rows, columns),
    1
  );
  const magnitude = (value: number): number =>
    unitMath.max(value, unitMath.subtract(0, value));
  const distance = (offset: { dx: number; dy: number }): number =>
    unitMath.add(magnitude(offset.dx), magnitude(offset.dy));
  const offsets: { dx: number; dy: number }[] = [];
  for (let dy = unitMath.subtract(0, reach); dy <= reach; dy += 1) {
    for (let dx = unitMath.subtract(0, reach); dx <= reach; dx += 1) {
      if (distance({ dx, dy }) <= reach) offsets.push({ dx, dy });
    }
  }
  offsets.sort((a, b) => {
    const distanceA = distance(a);
    const distanceB = distance(b);
    if (distanceA !== distanceB) return distanceA < distanceB ? -1 : 1;
    const diagonalA = a.dx !== 0 && a.dy !== 0 ? 1 : 0;
    const diagonalB = b.dx !== 0 && b.dy !== 0 ? 1 : 0;
    if (diagonalA !== diagonalB) return diagonalA < diagonalB ? -1 : 1;
    if (a.dy !== b.dy) return a.dy < b.dy ? -1 : 1;
    if (a.dx !== b.dx) return a.dx < b.dx ? -1 : 1;
    return 0;
  });
  for (const { dx, dy } of offsets) {
    const rect = {
      x: unitMath.add(bin.x, unitMath.multiply(dx, step)),
      y: unitMath.add(bin.y, unitMath.multiply(dy, step)),
      width: bin.depth,
      depth: bin.width,
    };
    if (canPlace(rect, index, bins, bin.id) && (!limits || fitsBed(rect, limits))) {
      return {
        ...bin,
        ...rect,
        dividerPositions: rotatedDividerPositions(bin),
        ...rotatedStackedFields(bin, step),
      };
    }
  }
  return null;
};

export const fillEmpty = (
  cells: GridCell[],
  index: CellIndex,
  bins: Bin[],
  template: Pick<Bin, "width" | "depth" | "height" | "label">,
  makeId: () => string = createBinId
): Bin[] => {
  const added: Bin[] = [];
  const taken = [...bins];
  for (const cell of cells) {
    if (covered(taken, cell.x, cell.y)) continue;
    const rect = { x: cell.x, y: cell.y, width: template.width, depth: template.depth };
    if (canPlace(rect, index, taken)) {
      const bin = { ...template, ...rect, id: makeId() };
      added.push(bin);
      taken.push(bin);
    }
  }
  return added;
};

const nearest = (value: number, step: number): number =>
  unitMath.multiply(unitMath.round(unitMath.divide(value, step), 0), step);

export const snapMove = (
  index: CellIndex,
  bins: Bin[],
  bin: Bin,
  x: number,
  y: number
): Rect & { valid: boolean } => {
  const preferred = tileSize(index, bin) ?? FULL_GRID_SIZE;
  const steps = preferred === HALF_GRID_SIZE ? [HALF_GRID_SIZE] : [FULL_GRID_SIZE, HALF_GRID_SIZE];
  const candidates = steps.map((step) => ({
    x: nearest(x, step),
    y: nearest(y, step),
    width: bin.width,
    depth: bin.depth,
  }));
  const fitting = candidates.find((rect) => canPlace(rect, index, bins, bin.id));
  return fitting ? { ...fitting, valid: true } : { ...candidates[0], valid: false };
};

export const snapResize = (
  index: CellIndex,
  bins: Bin[],
  bin: Bin,
  width: number,
  depth: number
): Rect & { valid: boolean } => {
  const step = tileSize(index, bin) ?? FULL_GRID_SIZE;
  const rect = {
    x: bin.x,
    y: bin.y,
    width: unitMath.max(step, nearest(width, step)),
    depth: unitMath.max(step, nearest(depth, step)),
  };
  return { ...rect, valid: canPlace(rect, index, bins, bin.id) };
};

export const spanRect = (from: GridCell, to: GridCell): Rect => {
  const x = unitMath.min(from.x, to.x);
  const y = unitMath.min(from.y, to.y);
  return {
    x,
    y,
    width: unitMath.subtract(unitMath.max(unitMath.add(from.x, from.size), unitMath.add(to.x, to.size)), x),
    depth: unitMath.subtract(unitMath.max(unitMath.add(from.y, from.size), unitMath.add(to.y, to.size)), y),
  };
};

export const formatUnits = (mm: number): string =>
  String(unitMath.round(unitMath.divide(mm, FULL_GRID_SIZE), 2));

export const binSizeLabel = (bin: Pick<Bin, "width" | "depth">): string =>
  `${formatUnits(bin.width)} × ${formatUnits(bin.depth)}`;

export const binTotalHeight = (height: number): number =>
  unitMath.add(unitMath.multiply(height, BIN_HEIGHT_UNIT_MM), STACKING_LIP_HEIGHT_MM);

export const binOuterSize = (bin: Pick<Bin, "width" | "depth" | "height">) => ({
  width: unitMath.subtract(bin.width, BIN_CLEARANCE_MM),
  depth: unitMath.subtract(bin.depth, BIN_CLEARANCE_MM),
  height: binTotalHeight(bin.height),
});

export const maxBinHeight = (printerZ: number, labelTabs = false): number =>
  unitMath.min(
    MAX_BIN_HEIGHT,
    unitMath.floor(
      unitMath.divide(
        unitMath.subtract(
          unitMath.subtract(printerZ, STACKING_LIP_HEIGHT_MM),
          labelTabs ? LABEL_TAB_ABOVE_LIP_MM : 0
        ),
        BIN_HEIGHT_UNIT_MM
      )
    )
  );

const roundFoamPocketDepthMm = (value: number): number =>
  unitMath.min(
    FOAM_POCKET_DEPTH_MAX_MM,
    unitMath.max(
      FOAM_POCKET_DEPTH_MIN_MM,
      unitMath.multiply(
        unitMath.round(unitMath.divide(value, FOAM_POCKET_DEPTH_STEP_MM), 0),
        FOAM_POCKET_DEPTH_STEP_MM
      )
    )
  );

export const sanitizeFoamPocketDepthMm = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value)
    ? roundFoamPocketDepthMm(value)
    : undefined;

export const effectiveFoamPocketDepthMm = (bin: Bin): number =>
  sanitizeFoamPocketDepthMm(bin.foamPocketDepthMm) ??
  roundFoamPocketDepthMm(binTotalHeight(bin.height));

export const sanitizeStackedHeight = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value)
    ? unitMath.min(MAX_BIN_HEIGHT, unitMath.max(MIN_BIN_HEIGHT, unitMath.round(value, 0)))
    : undefined;

export const stackedThirdHeightOf = (bin: Bin): number | undefined =>
  sanitizeStackedHeight(bin.stackedHeight) === undefined
    ? undefined
    : sanitizeStackedHeight(bin.stackedThirdHeight);

export const stackedFourthHeightOf = (bin: Bin): number | undefined =>
  stackedThirdHeightOf(bin) === undefined
    ? undefined
    : sanitizeStackedHeight(bin.stackedFourthHeight);

export const stackedFifthHeightOf = (bin: Bin): number | undefined =>
  stackedFourthHeightOf(bin) === undefined
    ? undefined
    : sanitizeStackedHeight(bin.stackedFifthHeight);

export const stackedLayerHeights = (bin: Bin): number[] => {
  const stacked = sanitizeStackedHeight(bin.stackedHeight);
  if (stacked === undefined) return [];
  const third = sanitizeStackedHeight(bin.stackedThirdHeight);
  if (third === undefined) return [stacked];
  const fourth = sanitizeStackedHeight(bin.stackedFourthHeight);
  if (fourth === undefined) return [stacked, third];
  const fifth = sanitizeStackedHeight(bin.stackedFifthHeight);
  return fifth === undefined ? [stacked, third, fourth] : [stacked, third, fourth, fifth];
};

export const printableStackedLayers = (bin: Bin, maxUnits: number): number[] => {
  const printable: number[] = [];
  for (const height of stackedLayerHeights(bin)) {
    if (height > maxUnits) break;
    printable.push(height);
  }
  return printable;
};

export interface StackedFootprint {
  baseColumns: number;
  baseRows: number;
  columns: number;
  rows: number;
  offsetX: number;
  offsetY: number;
  width: number;
  depth: number;
  offsetXMm: number;
  offsetYMm: number;
}

export const stackedFootprintOf = (bin: Bin, cellSize: number): StackedFootprint => {
  const cell =
    typeof cellSize === "number" && Number.isFinite(cellSize) && cellSize > 0
      ? cellSize
      : FULL_GRID_SIZE;
  const baseColumns = unitMath.max(1, unitMath.round(unitMath.divide(bin.width, cell), 0));
  const baseRows = unitMath.max(1, unitMath.round(unitMath.divide(bin.depth, cell), 0));
  const columns = clampStackedCells(bin.stackedColumns, baseColumns);
  const rows = clampStackedCells(bin.stackedRows, baseRows);
  const offsetX = clampStackedOffset(
    bin.stackedOffsetX,
    unitMath.subtract(baseColumns, columns)
  );
  const offsetY = clampStackedOffset(bin.stackedOffsetY, unitMath.subtract(baseRows, rows));
  return {
    baseColumns,
    baseRows,
    columns,
    rows,
    offsetX,
    offsetY,
    width: unitMath.multiply(columns, cell),
    depth: unitMath.multiply(rows, cell),
    offsetXMm: unitMath.multiply(offsetX, cell),
    offsetYMm: unitMath.multiply(offsetY, cell),
  };
};

export interface StackedThirdFootprint extends StackedFootprint {
  absoluteOffsetXMm: number;
  absoluteOffsetYMm: number;
}

export const stackedThirdFootprintOf = (
  bin: Bin,
  cellSize: number
): StackedThirdFootprint => {
  const host = stackedFootprintOf(bin, cellSize);
  const cell =
    typeof cellSize === "number" && Number.isFinite(cellSize) && cellSize > 0
      ? cellSize
      : FULL_GRID_SIZE;
  const columns = clampStackedCells(bin.stackedThirdColumns, host.columns);
  const rows = clampStackedCells(bin.stackedThirdRows, host.rows);
  const offsetX = clampStackedOffset(
    bin.stackedThirdOffsetX,
    unitMath.subtract(host.columns, columns)
  );
  const offsetY = clampStackedOffset(
    bin.stackedThirdOffsetY,
    unitMath.subtract(host.rows, rows)
  );
  return {
    baseColumns: host.columns,
    baseRows: host.rows,
    columns,
    rows,
    offsetX,
    offsetY,
    width: unitMath.multiply(columns, cell),
    depth: unitMath.multiply(rows, cell),
    offsetXMm: unitMath.multiply(offsetX, cell),
    offsetYMm: unitMath.multiply(offsetY, cell),
    absoluteOffsetXMm: unitMath.add(
      host.offsetXMm,
      unitMath.multiply(offsetX, cell)
    ),
    absoluteOffsetYMm: unitMath.add(
      host.offsetYMm,
      unitMath.multiply(offsetY, cell)
    ),
  };
};

export type StackedFourthFootprint = StackedThirdFootprint;

export const stackedFourthFootprintOf = (
  bin: Bin,
  cellSize: number
): StackedFourthFootprint => {
  const host = stackedThirdFootprintOf(bin, cellSize);
  const cell =
    typeof cellSize === "number" && Number.isFinite(cellSize) && cellSize > 0
      ? cellSize
      : FULL_GRID_SIZE;
  const columns = clampStackedCells(bin.stackedFourthColumns, host.columns);
  const rows = clampStackedCells(bin.stackedFourthRows, host.rows);
  const offsetX = clampStackedOffset(
    bin.stackedFourthOffsetX,
    unitMath.subtract(host.columns, columns)
  );
  const offsetY = clampStackedOffset(
    bin.stackedFourthOffsetY,
    unitMath.subtract(host.rows, rows)
  );
  return {
    baseColumns: host.columns,
    baseRows: host.rows,
    columns,
    rows,
    offsetX,
    offsetY,
    width: unitMath.multiply(columns, cell),
    depth: unitMath.multiply(rows, cell),
    offsetXMm: unitMath.multiply(offsetX, cell),
    offsetYMm: unitMath.multiply(offsetY, cell),
    absoluteOffsetXMm: unitMath.add(
      host.absoluteOffsetXMm,
      unitMath.multiply(offsetX, cell)
    ),
    absoluteOffsetYMm: unitMath.add(
      host.absoluteOffsetYMm,
      unitMath.multiply(offsetY, cell)
    ),
  };
};

export type StackedFifthFootprint = StackedThirdFootprint;

export const stackedFifthFootprintOf = (
  bin: Bin,
  cellSize: number
): StackedFifthFootprint => {
  const host = stackedFourthFootprintOf(bin, cellSize);
  const cell =
    typeof cellSize === "number" && Number.isFinite(cellSize) && cellSize > 0
      ? cellSize
      : FULL_GRID_SIZE;
  const columns = clampStackedCells(bin.stackedFifthColumns, host.columns);
  const rows = clampStackedCells(bin.stackedFifthRows, host.rows);
  const offsetX = clampStackedOffset(
    bin.stackedFifthOffsetX,
    unitMath.subtract(host.columns, columns)
  );
  const offsetY = clampStackedOffset(
    bin.stackedFifthOffsetY,
    unitMath.subtract(host.rows, rows)
  );
  return {
    baseColumns: host.columns,
    baseRows: host.rows,
    columns,
    rows,
    offsetX,
    offsetY,
    width: unitMath.multiply(columns, cell),
    depth: unitMath.multiply(rows, cell),
    offsetXMm: unitMath.multiply(offsetX, cell),
    offsetYMm: unitMath.multiply(offsetY, cell),
    absoluteOffsetXMm: unitMath.add(
      host.absoluteOffsetXMm,
      unitMath.multiply(offsetX, cell)
    ),
    absoluteOffsetYMm: unitMath.add(
      host.absoluteOffsetYMm,
      unitMath.multiply(offsetY, cell)
    ),
  };
};

export const clampStackedFootprint = (bin: Bin, cellSize: number): Bin => {
  if (sanitizeStackedHeight(bin.stackedHeight) === undefined) {
    return {
      ...bin,
      stackedColumns: undefined,
      stackedRows: undefined,
      stackedOffsetX: undefined,
      stackedOffsetY: undefined,
      stackedThirdColumns: undefined,
      stackedThirdRows: undefined,
      stackedThirdOffsetX: undefined,
      stackedThirdOffsetY: undefined,
      stackedFourthColumns: undefined,
      stackedFourthRows: undefined,
      stackedFourthOffsetX: undefined,
      stackedFourthOffsetY: undefined,
      stackedFifthColumns: undefined,
      stackedFifthRows: undefined,
      stackedFifthOffsetX: undefined,
      stackedFifthOffsetY: undefined,
    };
  }
  const footprint = stackedFootprintOf(bin, cellSize);
  const third =
    stackedThirdHeightOf(bin) === undefined
      ? null
      : stackedThirdFootprintOf(bin, cellSize);
  const fourth =
    stackedFourthHeightOf(bin) === undefined
      ? null
      : stackedFourthFootprintOf(bin, cellSize);
  const fifth =
    stackedFifthHeightOf(bin) === undefined
      ? null
      : stackedFifthFootprintOf(bin, cellSize);
  return {
    ...bin,
    stackedColumns:
      footprint.columns < footprint.baseColumns ? footprint.columns : undefined,
    stackedRows: footprint.rows < footprint.baseRows ? footprint.rows : undefined,
    stackedOffsetX: footprint.offsetX > 0 ? footprint.offsetX : undefined,
    stackedOffsetY: footprint.offsetY > 0 ? footprint.offsetY : undefined,
    stackedThirdColumns:
      third && third.columns < third.baseColumns ? third.columns : undefined,
    stackedThirdRows:
      third && third.rows < third.baseRows ? third.rows : undefined,
    stackedThirdOffsetX: third && third.offsetX > 0 ? third.offsetX : undefined,
    stackedThirdOffsetY: third && third.offsetY > 0 ? third.offsetY : undefined,
    stackedFourthColumns:
      fourth && fourth.columns < fourth.baseColumns ? fourth.columns : undefined,
    stackedFourthRows:
      fourth && fourth.rows < fourth.baseRows ? fourth.rows : undefined,
    stackedFourthOffsetX: fourth && fourth.offsetX > 0 ? fourth.offsetX : undefined,
    stackedFourthOffsetY: fourth && fourth.offsetY > 0 ? fourth.offsetY : undefined,
    stackedFifthColumns:
      fifth && fifth.columns < fifth.baseColumns ? fifth.columns : undefined,
    stackedFifthRows:
      fifth && fifth.rows < fifth.baseRows ? fifth.rows : undefined,
    stackedFifthOffsetX: fifth && fifth.offsetX > 0 ? fifth.offsetX : undefined,
    stackedFifthOffsetY: fifth && fifth.offsetY > 0 ? fifth.offsetY : undefined,
  };
};

export const stackedTotalHeightMm = (bin: Bin): number => {
  const layers = stackedLayerHeights(bin);
  if (layers.length === 0) return binTotalHeight(bin.height);
  const totalUnits = layers.reduce(
    (sum, layer) => unitMath.add(sum, layer),
    bin.height
  );
  return unitMath.add(
    unitMath.multiply(totalUnits, BIN_HEIGHT_UNIT_MM),
    STACKING_LIP_HEIGHT_MM
  );
};

export interface GroupBinsOptions {
  labelTabs?: boolean;
  scoop?: boolean;
}

export const binGroupCount = (group: BinGroup): number =>
  unitMath.add(group.bins.length, group.stackedCount ?? 0);

export const groupBins = (
  bins: Bin[],
  index: CellIndex,
  limits?: BinLimits,
  dividerCount = 0,
  options: GroupBinsOptions = {}
): BinGroup[] => {
  const issues = binIssues(bins, index, limits);
  const groups = new Map<string, BinGroup>();
  const stackingEnabled = options.labelTabs !== true && options.scoop !== true;
  for (const bin of bins) {
    if (issues.has(bin.id)) continue;
    const cellSize = binTileSize(index, bin) ?? FULL_GRID_SIZE;
    const width = unitMath.max(bin.width, bin.depth);
    const depth = unitMath.min(bin.width, bin.depth);
    const holder = sanitizeHolder(bin.holder);
    const custom = !holder && isCustomDividerPositions(bin, dividerCount);
    const positions = custom ? effectiveDividerPositions(bin, dividerCount) : undefined;
    const key = `bin:${cellSize}:${width}x${depth}x${bin.height}${
      positions
        ? `:${positions
            .map((position) => unitMath.round(unitMath.multiply(position, 100), 0))
            .join("-")}`
        : ""
    }${holder ? `:holder-${holder}` : ""}`;
    const group = groups.get(key);
    if (group) {
      group.bins.push(bin);
    } else {
      groups.set(key, {
        key,
        width,
        depth,
        height: bin.height,
        cellSize,
        bins: [bin],
        ...(positions ? { dividerPositions: positions } : {}),
        ...(holder ? { holder } : {}),
      });
    }
    const stackedLayers = stackingEnabled
      ? printableStackedLayers(bin, limits?.height ?? MAX_BIN_HEIGHT)
      : [];
    const footprints = [
      stackedFootprintOf(bin, cellSize),
      stackedThirdFootprintOf(bin, cellSize),
      stackedFourthFootprintOf(bin, cellSize),
      stackedFifthFootprintOf(bin, cellSize),
    ];
    for (const [layerIndex, stackedHeight] of stackedLayers.entries()) {
      const footprint = footprints[layerIndex];
      const stackedWidth = unitMath.max(footprint.width, footprint.depth);
      const stackedDepth = unitMath.min(footprint.width, footprint.depth);
      const stackedKey = `bin:${cellSize}:${stackedWidth}x${stackedDepth}x${stackedHeight}`;
      const stackedGroup = groups.get(stackedKey);
      if (stackedGroup) {
        stackedGroup.stackedCount = unitMath.add(stackedGroup.stackedCount ?? 0, 1);
      } else {
        groups.set(stackedKey, {
          key: stackedKey,
          width: stackedWidth,
          depth: stackedDepth,
          height: stackedHeight,
          cellSize,
          bins: [],
          stackedCount: 1,
        });
      }
    }
  }
  return [...groups.values()].sort(
    (a, b) =>
      unitMath.subtract(unitMath.multiply(b.width, b.depth), unitMath.multiply(a.width, a.depth)) ||
      unitMath.subtract(b.height, a.height) ||
      a.key.localeCompare(b.key)
  );
};

export const MAX_BINS = 1000;
const MAX_BIN_STEPS = 1000;
const MAX_BIN_MM = unitMath.multiply(MAX_BIN_STEPS, HALF_GRID_SIZE);

const isBoundedCoordinate = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_BIN_MM;

const isBoundedSize = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 && value <= MAX_BIN_MM;

export const sanitizeBins = (value: unknown): Bin[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const bins: Bin[] = [];
  for (const candidate of value) {
    if (bins.length >= MAX_BINS) break;
    if (typeof candidate !== "object" || candidate === null) continue;
    const raw = candidate as Record<string, unknown>;
    if (!isBoundedCoordinate(raw.x) || !isBoundedCoordinate(raw.y)) continue;
    if (!isBoundedSize(raw.width) || !isBoundedSize(raw.depth)) continue;
    const height =
      typeof raw.height === "number" && Number.isFinite(raw.height)
        ? unitMath.min(MAX_BIN_HEIGHT, unitMath.max(MIN_BIN_HEIGHT, unitMath.round(raw.height, 0)))
        : DEFAULT_BIN_HEIGHT;
    let id = typeof raw.id === "string" && raw.id.length > 0 && raw.id.length <= 64 ? raw.id : createBinId();
    if (seen.has(id)) id = createBinId();
    seen.add(id);
    const foamPocketDepthMm = sanitizeFoamPocketDepthMm(raw.foamPocketDepthMm);
    const stackedHeight = sanitizeStackedHeight(raw.stackedHeight);
    const stackedThirdHeight =
      stackedHeight === undefined ? undefined : sanitizeStackedHeight(raw.stackedThirdHeight);
    const stackedFourthHeight =
      stackedThirdHeight === undefined
        ? undefined
        : sanitizeStackedHeight(raw.stackedFourthHeight);
    const stackedFifthHeight =
      stackedFourthHeight === undefined
        ? undefined
        : sanitizeStackedHeight(raw.stackedFifthHeight);
    const sanitizedBin: Bin = {
      id,
      x: raw.x,
      y: raw.y,
      width: raw.width,
      depth: raw.depth,
      height,
      label: typeof raw.label === "string" ? raw.label.slice(0, MAX_LABEL_LENGTH) : "",
      ...(Array.isArray(raw.dividerPositions) &&
      raw.dividerPositions.length >= 1 &&
      raw.dividerPositions.length <= MAX_DIVIDER_COUNT &&
      raw.dividerPositions.every(
        (entry) => typeof entry === "number" && Number.isFinite(entry) && entry > 0 && entry < 1
      )
        ? { dividerPositions: [...(raw.dividerPositions as number[])] }
        : {}),
      ...(sanitizeHolder(raw.holder) ? { holder: sanitizeHolder(raw.holder) } : {}),
      ...(foamPocketDepthMm !== undefined ? { foamPocketDepthMm } : {}),
      ...(stackedHeight !== undefined ? { stackedHeight } : {}),
      ...(typeof raw.stackedLabel === "string" && raw.stackedLabel.length > 0
        ? { stackedLabel: raw.stackedLabel.slice(0, MAX_LABEL_LENGTH) }
        : {}),
      ...(stackedThirdHeight !== undefined ? { stackedThirdHeight } : {}),
      ...(stackedThirdHeight !== undefined &&
      typeof raw.stackedThirdLabel === "string" &&
      raw.stackedThirdLabel.length > 0
        ? { stackedThirdLabel: raw.stackedThirdLabel.slice(0, MAX_LABEL_LENGTH) }
        : {}),
      ...(stackedFourthHeight !== undefined ? { stackedFourthHeight } : {}),
      ...(stackedFourthHeight !== undefined &&
      typeof raw.stackedFourthLabel === "string" &&
      raw.stackedFourthLabel.length > 0
        ? { stackedFourthLabel: raw.stackedFourthLabel.slice(0, MAX_LABEL_LENGTH) }
        : {}),
      ...(stackedFifthHeight !== undefined ? { stackedFifthHeight } : {}),
      ...(stackedFifthHeight !== undefined &&
      typeof raw.stackedFifthLabel === "string" &&
      raw.stackedFifthLabel.length > 0
        ? { stackedFifthLabel: raw.stackedFifthLabel.slice(0, MAX_LABEL_LENGTH) }
        : {}),
      stackedColumns: raw.stackedColumns as number | undefined,
      stackedRows: raw.stackedRows as number | undefined,
      stackedOffsetX: raw.stackedOffsetX as number | undefined,
      stackedOffsetY: raw.stackedOffsetY as number | undefined,
      stackedThirdColumns: raw.stackedThirdColumns as number | undefined,
      stackedThirdRows: raw.stackedThirdRows as number | undefined,
      stackedThirdOffsetX: raw.stackedThirdOffsetX as number | undefined,
      stackedThirdOffsetY: raw.stackedThirdOffsetY as number | undefined,
      stackedFourthColumns: raw.stackedFourthColumns as number | undefined,
      stackedFourthRows: raw.stackedFourthRows as number | undefined,
      stackedFourthOffsetX: raw.stackedFourthOffsetX as number | undefined,
      stackedFourthOffsetY: raw.stackedFourthOffsetY as number | undefined,
      stackedFifthColumns: raw.stackedFifthColumns as number | undefined,
      stackedFifthRows: raw.stackedFifthRows as number | undefined,
      stackedFifthOffsetX: raw.stackedFifthOffsetX as number | undefined,
      stackedFifthOffsetY: raw.stackedFifthOffsetY as number | undefined,
    };
    bins.push(clampStackedFootprint(sanitizedBin, HALF_GRID_SIZE));
  }
  return bins;
};
