import { unitMath } from "@/services/unitMath";
import {
  sanitizeBins,
  sanitizeDividerCount,
  sanitizeMagnetDiameter,
  sanitizeMagnetThickness,
} from "@/utils/bins";
import { drawerSizeMm, formatDrawerSize } from "@/utils/format";
import { sanitizeObstacles } from "@/utils/obstacles";
import { clampCornerCutouts, sanitizeCornerCutouts } from "@/utils/cornerCutouts";
import {
  sanitizeEstimateSettings,
  type EstimateSettings,
} from "@/utils/partVolumes";
import { sanitizeLaserThickness } from "@/utils/export/laserCut";
import { sanitizeFoamThickness } from "@/utils/export/foamInsert";
import type { Bin, CornerCutout, DrawerSize, Obstacle, PrinterSize } from "@/types";

export const SAVED_LAYOUTS_KEY = "gridfinity_savedLayouts";

export interface SavedLayoutSnapshot {
  drawerSize: DrawerSize;
  selectedPrinter: string;
  useHalfSize: boolean;
  preferHalfSize: boolean;
  preferUniformBaseplates: boolean;
  numDrawers: number;
  useMm: boolean;
  customPrinterSize: PrinterSize;
  bins: Bin[];
  obstacles: Obstacle[];
  cornerCutouts: CornerCutout[];
  testFit: boolean;
  labelTabs: boolean;
  dividerCount: number;
  lids: boolean;
  magnets: boolean;
  magnetDiameter: number;
  magnetThickness: number;
  screws: boolean;
  scoop: boolean;
  vaseMode: boolean;
  connectors: boolean;
  baseplateMagnets: boolean;
  baseplateScrews: boolean;
  stackBins: boolean;
  spacerless: boolean;
  laserCut: boolean;
  laserThickness: number;
  foamSheet: boolean;
  foamThickness: number;
  estimateSettings: EstimateSettings;
}

export interface SavedLayout {
  id: string;
  name: string;
  createdAt: string;
  snapshot: SavedLayoutSnapshot;
}

export const createSavedLayoutId = (): string =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `saved-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isDrawerSize = (value: unknown): value is DrawerSize => {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return isFiniteNumber(record.width) && isFiniteNumber(record.height);
};

const isPrinterSize = (value: unknown): value is PrinterSize => {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    isFiniteNumber(record.x) && isFiniteNumber(record.y) && isFiniteNumber(record.z)
  );
};

const isSnapshot = (value: unknown): value is SavedLayoutSnapshot => {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    isDrawerSize(record.drawerSize) &&
    typeof record.selectedPrinter === "string" &&
    typeof record.useHalfSize === "boolean" &&
    typeof record.preferHalfSize === "boolean" &&
    typeof record.preferUniformBaseplates === "boolean" &&
    isFiniteNumber(record.numDrawers) &&
    typeof record.useMm === "boolean" &&
    isPrinterSize(record.customPrinterSize) &&
    Array.isArray(record.bins) &&
    typeof record.testFit === "boolean" &&
    typeof record.labelTabs === "boolean" &&
    (isFiniteNumber(record.dividerCount) ||
      typeof record.dividers === "boolean" ||
      isFiniteNumber(record.dividers)) &&
    typeof record.lids === "boolean"
  );
};

const MAX_DRAWER_INCHES = 200;
const MAX_PRINTER_MM = 2000;

const sanitizeDrawerSize = (value: unknown): DrawerSize | null => {
  if (!isDrawerSize(value)) return null;
  if (value.width <= 0 || value.height <= 0) return null;
  return {
    width: unitMath.min(MAX_DRAWER_INCHES, value.width),
    height: unitMath.min(MAX_DRAWER_INCHES, value.height),
  };
};

const sanitizeNumDrawers = (value: number): number =>
  unitMath.min(100, unitMath.max(1, unitMath.round(value, 0)));

const sanitizePrinterSize = (value: unknown): PrinterSize | null => {
  if (!isPrinterSize(value)) return null;
  if (value.x <= 0 || value.y <= 0 || value.z <= 0) return null;
  const printer: PrinterSize = {
    x: unitMath.min(MAX_PRINTER_MM, value.x),
    y: unitMath.min(MAX_PRINTER_MM, value.y),
    z: unitMath.min(MAX_PRINTER_MM, value.z),
  };
  const zone = (value as unknown as Record<string, unknown>).exclusionZone;
  if (typeof zone === "object" && zone !== null && !Array.isArray(zone)) {
    const record = zone as Record<string, unknown>;
    const parsed: NonNullable<PrinterSize["exclusionZone"]> = {};
    for (const side of ["front", "back", "left", "right"] as const) {
      const sideValue = record[side];
      if (isFiniteNumber(sideValue) && sideValue >= 0 && sideValue <= 1000) {
        parsed[side] = sideValue;
      }
    }
    printer.exclusionZone = parsed;
  }
  return printer;
};

export const sanitizeSnapshot = (value: unknown): SavedLayoutSnapshot | null => {
  if (!isSnapshot(value)) return null;
  const drawerSize = sanitizeDrawerSize(value.drawerSize);
  if (drawerSize === null) return null;
  const printerSize = sanitizePrinterSize(value.customPrinterSize);
  if (printerSize === null) return null;
  const baseplateMagnets =
    typeof value.baseplateMagnets === "boolean" ? value.baseplateMagnets : false;
  const baseplateScrews = baseplateMagnets
    ? false
    : typeof value.baseplateScrews === "boolean"
      ? value.baseplateScrews
      : false;
  const scoop = typeof value.scoop === "boolean" ? value.scoop : false;
  const vaseMode = scoop
    ? false
    : typeof value.vaseMode === "boolean"
      ? value.vaseMode
      : false;
  return {
    drawerSize,
    selectedPrinter: value.selectedPrinter,
    useHalfSize: value.useHalfSize,
    preferHalfSize: value.preferHalfSize,
    preferUniformBaseplates: value.preferUniformBaseplates,
    numDrawers: sanitizeNumDrawers(value.numDrawers),
    useMm: value.useMm,
    customPrinterSize: printerSize,
    bins: sanitizeBins(value.bins),
    obstacles: sanitizeObstacles(
      (value as unknown as Record<string, unknown>).obstacles
    ),
    cornerCutouts: clampCornerCutouts(
      sanitizeCornerCutouts((value as unknown as Record<string, unknown>).cornerCutouts),
      drawerSizeMm(drawerSize)
    ),
    testFit: value.testFit,
    labelTabs: value.labelTabs,
    dividerCount: sanitizeDividerCount(
      isFiniteNumber(value.dividerCount)
        ? value.dividerCount
        : (value as unknown as Record<string, unknown>).dividers
    ),
    lids: value.lids,
    magnets: typeof value.magnets === "boolean" ? value.magnets : false,
    magnetDiameter: sanitizeMagnetDiameter(value.magnetDiameter),
    magnetThickness: sanitizeMagnetThickness(value.magnetThickness),
    screws: typeof value.screws === "boolean" ? value.screws : false,
    scoop,
    vaseMode,
    connectors: typeof value.connectors === "boolean" ? value.connectors : false,
    baseplateMagnets,
    baseplateScrews,
    stackBins: typeof value.stackBins === "boolean" ? value.stackBins : false,
    spacerless: typeof value.spacerless === "boolean" ? value.spacerless : false,
    laserCut: typeof value.laserCut === "boolean" ? value.laserCut : false,
    laserThickness: sanitizeLaserThickness(value.laserThickness),
    foamSheet: typeof value.foamSheet === "boolean" ? value.foamSheet : false,
    foamThickness: sanitizeFoamThickness(value.foamThickness),
    estimateSettings: sanitizeEstimateSettings(value.estimateSettings),
  };
};

const parseSavedLayout = (value: unknown): SavedLayout | null => {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    record.id.length === 0 ||
    typeof record.name !== "string" ||
    record.name.length === 0 ||
    typeof record.createdAt !== "string" ||
    Number.isNaN(Date.parse(record.createdAt))
  ) {
    return null;
  }
  const snapshot = sanitizeSnapshot(record.snapshot);
  if (snapshot === null) return null;
  return {
    id: record.id,
    name: record.name,
    createdAt: record.createdAt,
    snapshot,
  };
};

export const parseSavedLayouts = (raw: string | null): SavedLayout[] => {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const layouts: SavedLayout[] = [];
    for (const candidate of parsed) {
      const layout = parseSavedLayout(candidate);
      if (layout !== null) layouts.push(layout);
    }
    return layouts;
  } catch {
    return [];
  }
};

export const serializeSavedLayouts = (layouts: SavedLayout[]): string =>
  JSON.stringify(layouts);

export const upsertSavedLayout = (
  layouts: SavedLayout[],
  entry: SavedLayout
): SavedLayout[] => {
  const index = layouts.findIndex((layout) => layout.name === entry.name);
  if (index === -1) return [...layouts, entry];
  return layouts.map((layout, i) => (i === index ? entry : layout));
};

export const removeSavedLayout = (
  layouts: SavedLayout[],
  id: string
): SavedLayout[] => layouts.filter((layout) => layout.id !== id);

export const defaultSavedLayoutName = (snapshot: SavedLayoutSnapshot): string =>
  `${formatDrawerSize(snapshot.drawerSize, snapshot.useMm)} layout`;
