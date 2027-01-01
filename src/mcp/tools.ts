import { printerSizes } from "@/lib/utils";
import { unitMath } from "@/services/unitMath";
import {
  BIN_CLEARANCE_MM,
  BIN_HEIGHT_UNIT_MM,
  MAX_BIN_HEIGHT,
  MIN_BIN_HEIGHT,
  binOuterSize,
  binTotalHeight,
  fitsBed,
  maxBinHeight,
} from "@/utils/bins";
import {
  FULL_GRID_SIZE,
  HALF_GRID_SIZE,
  calculateGrids,
} from "@/utils/gridfinityUtils";
import {
  MIN_ADVISED_PITCH_MM,
  advisePitch,
  type PitchOption,
} from "@/utils/pitchAdvisor";
import {
  CUSTOM_PRINTER_LABEL,
  buildShareUrl,
  decodeShareSettings,
} from "@/utils/shareLayout";
import type { Bin, PrinterSize } from "@/types";

export const MCP_SITE_URL = "https://gridfinitylayout.com/";
export const DEFAULT_PRINTER = "Bambu Lab A1";
const MAX_DRAWER_INCHES = 200;
const MAX_BINS = 200;
const MAX_LABEL_LENGTH = 60;
const MAX_BIN_UNITS = 24;

export class ToolInputError extends Error {}

type Args = Record<string, unknown>;

const assertKnownKeys = (
  args: Args,
  allowed: string[],
  where: string,
): void => {
  for (const key of Object.keys(args)) {
    if (!allowed.includes(key)) {
      throw new ToolInputError(
        `unknown argument "${key}" for ${where}; allowed: ${allowed.join(", ") || "none"}`,
      );
    }
  }
};

const isRecord = (value: unknown): value is Args =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const round2 = (value: number): number => unitMath.round(value, 2);

const numberArg = (
  args: Args,
  name: string,
  options: { required?: boolean; fallback?: number; min: number; max: number },
): number => {
  const value = args[name];
  if (value === undefined) {
    if (options.required) throw new ToolInputError(`${name} is required`);
    return options.fallback as number;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new ToolInputError(`${name} must be a finite number`);
  }
  if (value < options.min || value > options.max) {
    throw new ToolInputError(
      `${name} must be between ${options.min} and ${options.max}`,
    );
  }
  return value;
};

const integerArg = (
  args: Args,
  name: string,
  options: { required?: boolean; fallback?: number; min: number; max: number },
): number => {
  const value = numberArg(args, name, options);
  if (!Number.isInteger(value)) {
    throw new ToolInputError(`${name} must be an integer`);
  }
  return value;
};

const booleanArg = (args: Args, name: string): boolean => {
  const value = args[name];
  if (value === undefined) return false;
  if (typeof value !== "boolean") {
    throw new ToolInputError(`${name} must be a boolean`);
  }
  return value;
};

const stringArg = (
  args: Args,
  name: string,
  options: { fallback?: string; maxLength: number },
): string => {
  const value = args[name];
  if (value === undefined) return options.fallback as string;
  if (typeof value !== "string" || value.length > options.maxLength) {
    throw new ToolInputError(
      `${name} must be a string of at most ${options.maxLength} characters`,
    );
  }
  return value;
};

interface ResolvedPrinter {
  name: string;
  size: PrinterSize;
  custom: boolean;
}

const resolvePrinter = (args: Args): ResolvedPrinter => {
  const custom = args.custom_printer;
  if (custom !== undefined) {
    if (!isRecord(custom)) {
      throw new ToolInputError("custom_printer must be an object");
    }
    assertKnownKeys(custom, ["x_mm", "y_mm", "z_mm"], "custom_printer");
    const size: PrinterSize = {
      x: numberArg(custom, "x_mm", { required: true, min: 42, max: 2000 }),
      y: numberArg(custom, "y_mm", { required: true, min: 42, max: 2000 }),
      z: numberArg(custom, "z_mm", { required: true, min: 14, max: 2000 }),
    };
    return { name: CUSTOM_PRINTER_LABEL, size, custom: true };
  }
  const name = stringArg(args, "printer", {
    fallback: DEFAULT_PRINTER,
    maxLength: 80,
  });
  if (!Object.prototype.hasOwnProperty.call(printerSizes, name)) {
    throw new ToolInputError(
      `unknown printer "${name}"; call list_printers for the preset names, or pass custom_printer`,
    );
  }
  return { name, size: printerSizes[name], custom: false };
};

const countTotal = (counts: Record<string, number>): number =>
  Object.values(counts).reduce((sum, count) => unitMath.add(sum, count), 0);

const scaledCounts = (
  counts: Record<string, number>,
  factor: number,
): Record<string, number> =>
  Object.fromEntries(
    Object.entries(counts).map(([key, count]) => [
      key,
      unitMath.multiply(count, factor),
    ]),
  );

const parseBins = (
  args: Args,
  drawerWidthMm: number,
  drawerDepthMm: number,
): Bin[] => {
  const raw = args.bins;
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > MAX_BINS) {
    throw new ToolInputError(`bins must be an array of at most ${MAX_BINS}`);
  }
  const bins: Bin[] = raw.map((entry, index) => {
    if (!isRecord(entry)) {
      throw new ToolInputError(`bins[${index}] must be an object`);
    }
    assertKnownKeys(
      entry,
      ["x", "y", "width", "depth", "height", "label"],
      `bins[${index}]`,
    );
    const bin: Bin = {
      id: `mcp-${unitMath.add(index, 1)}`,
      x: unitMath.multiply(
        integerArg(entry, "x", { required: true, min: 0, max: 1000 }),
        HALF_GRID_SIZE,
      ),
      y: unitMath.multiply(
        integerArg(entry, "y", { required: true, min: 0, max: 1000 }),
        HALF_GRID_SIZE,
      ),
      width: unitMath.multiply(
        integerArg(entry, "width", { required: true, min: 1, max: 1000 }),
        HALF_GRID_SIZE,
      ),
      depth: unitMath.multiply(
        integerArg(entry, "depth", { required: true, min: 1, max: 1000 }),
        HALF_GRID_SIZE,
      ),
      height: integerArg(entry, "height", {
        fallback: 3,
        min: MIN_BIN_HEIGHT,
        max: MAX_BIN_HEIGHT,
      }),
      label: stringArg(entry, "label", {
        fallback: "",
        maxLength: MAX_LABEL_LENGTH,
      }),
    };
    if (
      unitMath.add(bin.x, bin.width) > unitMath.add(drawerWidthMm, 0.01) ||
      unitMath.add(bin.y, bin.depth) > unitMath.add(drawerDepthMm, 0.01)
    ) {
      throw new ToolInputError(`bins[${index}] extends past the drawer`);
    }
    return bin;
  });
  for (let i = 0; i < bins.length; i = unitMath.add(i, 1)) {
    for (let j = unitMath.add(i, 1); j < bins.length; j = unitMath.add(j, 1)) {
      const a = bins[i];
      const b = bins[j];
      const overlap =
        a.x < unitMath.add(b.x, b.width) &&
        b.x < unitMath.add(a.x, a.width) &&
        a.y < unitMath.add(b.y, b.depth) &&
        b.y < unitMath.add(a.y, a.depth);
      if (overlap) {
        throw new ToolInputError(`bins[${i}] overlaps bins[${j}]`);
      }
    }
  }
  return bins;
};

interface DrawerSize {
  unit: string;
  widthInches: number;
  depthInches: number;
  widthMm: number;
  depthMm: number;
}

const parseDrawerSize = (args: Args): DrawerSize => {
  const unit = stringArg(args, "unit", { fallback: "in", maxLength: 4 });
  if (unit !== "in" && unit !== "mm") {
    throw new ToolInputError('unit must be "in" or "mm"');
  }
  const maxDrawer = unit === "mm"
    ? unitMath.multiply(MAX_DRAWER_INCHES, 25.4)
    : MAX_DRAWER_INCHES;
  const drawerWidth = numberArg(args, "drawer_width", {
    required: true,
    min: 0.01,
    max: maxDrawer,
  });
  const drawerDepth = numberArg(args, "drawer_depth", {
    required: true,
    min: 0.01,
    max: maxDrawer,
  });
  const widthInches = unit === "mm"
    ? unitMath.convert(drawerWidth, "mm", "inch")
    : drawerWidth;
  const depthInches = unit === "mm"
    ? unitMath.convert(drawerDepth, "mm", "inch")
    : drawerDepth;
  return {
    unit,
    widthInches,
    depthInches,
    widthMm: unitMath.convert(widthInches, "inch", "mm"),
    depthMm: unitMath.convert(depthInches, "inch", "mm"),
  };
};

export const planDrawer = (args: Args): Record<string, unknown> => {
  assertKnownKeys(
    args,
    [
      "drawer_width",
      "drawer_depth",
      "unit",
      "printer",
      "custom_printer",
      "num_drawers",
      "use_half_size",
      "prefer_half_size",
      "prefer_uniform_baseplates",
      "bins",
    ],
    "plan_drawer",
  );
  const { unit, widthInches, depthInches } = parseDrawerSize(args);
  const drawerWidthMm = unitMath.convert(widthInches, "inch", "mm");
  const drawerDepthMm = unitMath.convert(depthInches, "inch", "mm");
  const printer = resolvePrinter(args);
  const numDrawers = integerArg(args, "num_drawers", {
    fallback: 1,
    min: 1,
    max: 100,
  });
  const useHalfSize = booleanArg(args, "use_half_size");
  const preferHalfSize = booleanArg(args, "prefer_half_size");
  if (useHalfSize && preferHalfSize) {
    throw new ToolInputError(
      "use_half_size and prefer_half_size cannot both be true",
    );
  }
  const preferUniformBaseplates = booleanArg(
    args,
    "prefer_uniform_baseplates",
  );
  const gridSize = useHalfSize ? HALF_GRID_SIZE : FULL_GRID_SIZE;
  const gridColumns = unitMath.floor(unitMath.divide(drawerWidthMm, gridSize));
  const gridRows = unitMath.floor(unitMath.divide(drawerDepthMm, gridSize));
  if (gridColumns < 1 || gridRows < 1) {
    throw new ToolInputError(
      `drawer is smaller than one ${gridSize} mm grid cell`,
    );
  }
  if (printer.size.x < gridSize || printer.size.y < gridSize) {
    throw new ToolInputError("printer bed is smaller than one grid cell");
  }
  const bins = parseBins(args, drawerWidthMm, drawerDepthMm);
  const result = calculateGrids(
    { width: widthInches, height: depthInches },
    printer.size,
    useHalfSize,
    preferHalfSize,
    preferUniformBaseplates,
  );
  const baseplates = result.layout.filter((item) => item.type === "baseplate");
  const largestBaseplateMm = baseplates.reduce(
    (largest, item) => ({
      width: unitMath.max(largest.width, item.pixelWidth),
      depth: unitMath.max(largest.depth, item.pixelHeight),
    }),
    { width: 0, depth: 0 },
  );
  const unprintableBins = bins.filter(
    (bin) =>
      !fitsBed(bin, { width: printer.size.x, depth: printer.size.y }) ||
      bin.height > maxBinHeight(printer.size.z),
  ).length;
  const warnings: string[] = [];
  const gridWidthMm = unitMath.multiply(gridColumns, gridSize);
  const gridDepthMm = unitMath.multiply(gridRows, gridSize);
  const pastGridBins = bins.filter(
    (bin) =>
      unitMath.add(bin.x, bin.width) > unitMath.add(gridWidthMm, 0.01) ||
      unitMath.add(bin.y, bin.depth) > unitMath.add(gridDepthMm, 0.01),
  ).length;
  if (pastGridBins > 0) {
    warnings.push(
      `${pastGridBins} placed bin(s) extend past the baseplate grid onto the spacer strip; the planner flags bins that are not tiled by grid cells as off-grid`,
    );
  }
  const unalignedBins = bins.filter(
    (bin) =>
      unitMath.mod(bin.x, gridSize) !== 0 ||
      unitMath.mod(bin.y, gridSize) !== 0 ||
      unitMath.mod(bin.width, gridSize) !== 0 ||
      unitMath.mod(bin.depth, gridSize) !== 0,
  ).length;
  if (unalignedBins > 0) {
    warnings.push(
      `${unalignedBins} placed bin(s) are not aligned to the ${gridSize} mm grid; the planner flags them as off-grid`,
    );
  }
  if (unprintableBins > 0) {
    warnings.push(
      `${unprintableBins} placed bin(s) do not fit the ${printer.name} bed or height; the planner flags them and leaves them out of downloads`,
    );
  }
  const shareUrl = buildShareUrl(MCP_SITE_URL, {
    drawerSize: { width: widthInches, height: depthInches },
    selectedPrinter: printer.name,
    customPrinterSize: printer.custom ? printer.size : null,
    useHalfSize,
    preferHalfSize,
    preferUniformBaseplates,
    numDrawers,
    useMm: unit === "mm",
    bins,
  });
  if (bins.some((bin) => bin.label !== "")) {
    const decoded = decodeShareSettings(
      new URL(shareUrl).searchParams.get("share"),
    );
    if (!decoded || decoded.bins.every((bin) => bin.label === "")) {
      warnings.push(
        "bin labels were dropped from the share link to keep it within the length limit; the bins themselves are all included",
      );
    }
  }
  return {
    drawer: {
      width_mm: round2(drawerWidthMm),
      depth_mm: round2(drawerDepthMm),
      width_in: round2(widthInches),
      depth_in: round2(depthInches),
    },
    printer: {
      name: printer.name,
      bed_mm: { x: printer.size.x, y: printer.size.y, z: printer.size.z },
    },
    grid: {
      cell_mm: gridSize,
      columns: gridColumns,
      rows: gridRows,
      remainder_width_mm: round2(
        unitMath.subtract(
          drawerWidthMm,
          unitMath.multiply(gridColumns, gridSize),
        ),
      ),
      remainder_depth_mm: round2(
        unitMath.subtract(
          drawerDepthMm,
          unitMath.multiply(gridRows, gridSize),
        ),
      ),
    },
    per_drawer: {
      baseplates: result.baseplates,
      baseplate_count: countTotal(result.baseplates),
      spacers: result.spacers,
      spacer_count: countTotal(result.spacers),
      half_size_baseplates: result.halfSizeBins,
      half_size_baseplate_count: countTotal(result.halfSizeBins),
      largest_baseplate_mm: {
        width: round2(largestBaseplateMm.width),
        depth: round2(largestBaseplateMm.depth),
      },
    },
    totals: {
      num_drawers: numDrawers,
      baseplates: scaledCounts(result.baseplates, numDrawers),
      baseplate_count: unitMath.multiply(
        countTotal(result.baseplates),
        numDrawers,
      ),
      spacers: scaledCounts(result.spacers, numDrawers),
      spacer_count: unitMath.multiply(countTotal(result.spacers), numDrawers),
      half_size_baseplates: scaledCounts(result.halfSizeBins, numDrawers),
      half_size_baseplate_count: unitMath.multiply(
        countTotal(result.halfSizeBins),
        numDrawers,
      ),
    },
    placed_bins: bins.length,
    warnings,
    share_url: shareUrl,
    notes:
      "Open share_url to see and edit this plan in Gridfinity Layout, then download print files there. Baseplate keys are width x depth in grid cells; spacer keys are millimetres.",
  };
};

const binUnits = (args: Args, name: string): number => {
  const value = numberArg(args, name, {
    required: true,
    min: 0.5,
    max: MAX_BIN_UNITS,
  });
  const doubled = unitMath.multiply(value, 2);
  if (!Number.isInteger(doubled)) {
    throw new ToolInputError(`${name} must be a multiple of 0.5`);
  }
  return value;
};

export const binDimensions = (args: Args): Record<string, unknown> => {
  assertKnownKeys(
    args,
    ["width_units", "depth_units", "height_units"],
    "bin_dimensions",
  );
  const widthUnits = binUnits(args, "width_units");
  const depthUnits = binUnits(args, "depth_units");
  const heightUnits = integerArg(args, "height_units", {
    fallback: 3,
    min: MIN_BIN_HEIGHT,
    max: MAX_BIN_HEIGHT,
  });
  const nominalWidthMm = unitMath.multiply(widthUnits, FULL_GRID_SIZE);
  const nominalDepthMm = unitMath.multiply(depthUnits, FULL_GRID_SIZE);
  const outer = binOuterSize({
    width: nominalWidthMm,
    depth: nominalDepthMm,
    height: heightUnits,
  });
  return {
    width_units: widthUnits,
    depth_units: depthUnits,
    height_units: heightUnits,
    nominal_mm: { width: nominalWidthMm, depth: nominalDepthMm },
    outer_mm: {
      width: round2(outer.width),
      depth: round2(outer.depth),
      height: round2(outer.height),
    },
    clearance_mm: BIN_CLEARANCE_MM,
    height_unit_mm: BIN_HEIGHT_UNIT_MM,
    total_height_mm: round2(binTotalHeight(heightUnits)),
    notes:
      "Nominal size is units x 42 mm. Printed bins are 0.5 mm narrower than nominal for clearance; total height includes the stacking lip.",
  };
};

export const printerFit = (args: Args): Record<string, unknown> => {
  assertKnownKeys(
    args,
    [
      "width_units",
      "depth_units",
      "height_units",
      "printer",
      "custom_printer",
    ],
    "printer_fit",
  );
  const widthUnits = binUnits(args, "width_units");
  const depthUnits = binUnits(args, "depth_units");
  const heightUnits = integerArg(args, "height_units", {
    fallback: 3,
    min: MIN_BIN_HEIGHT,
    max: MAX_BIN_HEIGHT,
  });
  const printer = resolvePrinter(args);
  const binMm = {
    width: unitMath.multiply(widthUnits, FULL_GRID_SIZE),
    depth: unitMath.multiply(depthUnits, FULL_GRID_SIZE),
  };
  const fits = fitsBed(binMm, {
    width: printer.size.x,
    depth: printer.size.y,
  });
  const tallest = maxBinHeight(printer.size.z);
  return {
    printer: {
      name: printer.name,
      bed_mm: { x: printer.size.x, y: printer.size.y, z: printer.size.z },
    },
    bin: {
      width_units: widthUnits,
      depth_units: depthUnits,
      height_units: heightUnits,
      nominal_mm: binMm,
      total_height_mm: round2(binTotalHeight(heightUnits)),
    },
    fits_bed: fits,
    fits_height: heightUnits <= tallest,
    max_bin_height_units: tallest,
    notes:
      "fits_bed includes the rotation and 45-degree diagonal placement the planner allows, with the same clearance the print plan uses.",
  };
};

export const listPrinters = (args: Args = {}): Record<string, unknown> => {
  assertKnownKeys(args, [], "list_printers");
  return {
    default_printer: DEFAULT_PRINTER,
    count: Object.keys(printerSizes).length,
    printers: Object.entries(printerSizes).map(([name, size]) => ({
      name,
      bed_mm: { x: size.x, y: size.y, z: size.z },
    })),
    notes:
      "Pass a name as the printer argument, or pass custom_printer with x_mm, y_mm, z_mm for any other printer.",
  };
};

const pitchOptionResult = (option: PitchOption): Record<string, unknown> => ({
  pitch_mm: round2(option.pitchMm),
  columns: option.columns,
  rows: option.rows,
  leftover_width_mm: round2(option.leftoverWidthMm),
  leftover_depth_mm: round2(option.leftoverDepthMm),
  waste_percent: round2(option.wastePercent),
});

export const advisePitchTool = (args: Args): Record<string, unknown> => {
  assertKnownKeys(
    args,
    ["drawer_width", "drawer_depth", "unit"],
    "advise_pitch",
  );
  const size = parseDrawerSize(args);
  const advice = advisePitch(size.widthMm, size.depthMm);
  if (advice === null) {
    throw new ToolInputError(
      `drawer is smaller than one ${MIN_ADVISED_PITCH_MM} mm grid cell at any advised pitch`,
    );
  }
  return {
    drawer: {
      width_mm: round2(size.widthMm),
      depth_mm: round2(size.depthMm),
      width_in: round2(size.widthInches),
      depth_in: round2(size.depthInches),
    },
    best: pitchOptionResult(advice.best),
    baseline_42mm: pitchOptionResult(advice.baseline),
    improves: advice.improves,
    notes:
      "Planning only: this compares grid pitches for the drawer size, but generated baseplates, bins, and exports remain on the standard 42 mm grid. Custom-pitch generation is not offered; call plan_drawer for a standard-grid plan and share link.",
  };
};

export const FEEDBACK_TYPES = [
  "missing_capability",
  "issue",
  "praise",
  "other",
] as const;
export const FEEDBACK_SENTIMENTS = [
  "positive",
  "neutral",
  "negative",
  "mixed",
] as const;
export const MAX_FEEDBACK_TEXT_LENGTH = 2048;
const MAX_FEEDBACK_TOOL_NAME_LENGTH = 256;

export interface FeedbackReport {
  feedbackType: string;
  summary: string;
  details?: string;
  frictionPoints?: string;
  suggestedImprovement?: string;
  toolName?: string;
  sentiment?: string;
}

export const sanitizeFeedbackText = (value: string): string =>
  value
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[redacted]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[redacted]")
    .replace(/\b(?:\d[ -]?){13,19}\b/g, "[redacted]")
    .replace(/share=[A-Za-z0-9_-]+/g, "share=[redacted]")
    .replace(/\b(?:phc|phx)_[A-Za-z0-9_-]+/g, "[redacted]")
    .replace(/\bBearer\s+[A-Za-z0-9._-]+/gi, "Bearer [redacted]");

const KNOWN_TOOL_NAMES = [
  "plan_drawer",
  "bin_dimensions",
  "printer_fit",
  "list_printers",
  "advise_pitch",
  "send_feedback",
];

const feedbackText = (
  args: Args,
  name: string,
  required: boolean,
): string | undefined => {
  const value = args[name];
  if (value === undefined) {
    if (required) throw new ToolInputError(`${name} is required`);
    return undefined;
  }
  if (typeof value !== "string" || value.trim() === "") {
    throw new ToolInputError(`${name} must be a non-empty string`);
  }
  if (value.length > MAX_FEEDBACK_TEXT_LENGTH) {
    throw new ToolInputError(
      `${name} must be at most ${MAX_FEEDBACK_TEXT_LENGTH} characters`,
    );
  }
  return sanitizeFeedbackText(value);
};

export const parseFeedback = (args: Args): FeedbackReport => {
  assertKnownKeys(
    args,
    [
      "feedback_type",
      "summary",
      "details",
      "friction_points",
      "suggested_improvement",
      "tool_name",
      "sentiment",
    ],
    "send_feedback",
  );
  const feedbackType = args.feedback_type;
  if (
    typeof feedbackType !== "string" ||
    !(FEEDBACK_TYPES as readonly string[]).includes(feedbackType)
  ) {
    throw new ToolInputError(
      `feedback_type must be one of: ${FEEDBACK_TYPES.join(", ")}`,
    );
  }
  const sentiment = args.sentiment;
  if (
    sentiment !== undefined &&
    (typeof sentiment !== "string" ||
      !(FEEDBACK_SENTIMENTS as readonly string[]).includes(sentiment))
  ) {
    throw new ToolInputError(
      `sentiment must be one of: ${FEEDBACK_SENTIMENTS.join(", ")}`,
    );
  }
  const toolName = args.tool_name;
  if (
    toolName !== undefined &&
    (typeof toolName !== "string" ||
      !KNOWN_TOOL_NAMES.includes(toolName))
  ) {
    throw new ToolInputError(
      `tool_name must be one of: ${KNOWN_TOOL_NAMES.join(", ")}`,
    );
  }
  return {
    feedbackType,
    summary: feedbackText(args, "summary", true) as string,
    details: feedbackText(args, "details", false),
    frictionPoints: feedbackText(args, "friction_points", false),
    suggestedImprovement: feedbackText(args, "suggested_improvement", false),
    toolName: toolName as string | undefined,
    sentiment: sentiment as string | undefined,
  };
};

export const sendFeedback = (args: Args): Record<string, unknown> => {
  parseFeedback(args);
  return {
    recorded: true,
    notes:
      "Feedback recorded for the Gridfinity Layout developers. No tools were added or changed.",
  };
};

const printerProperties = {
  printer: {
    type: "string",
    description:
      "Printer preset name from list_printers. Defaults to Bambu Lab A1.",
  },
  custom_printer: {
    type: "object",
    description: "Custom printer bed in millimetres; overrides printer.",
    properties: {
      x_mm: { type: "number", minimum: 42, maximum: 2000 },
      y_mm: { type: "number", minimum: 42, maximum: 2000 },
      z_mm: { type: "number", minimum: 14, maximum: 2000 },
    },
    required: ["x_mm", "y_mm", "z_mm"],
    additionalProperties: false,
  },
};

export interface McpTool {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: Record<string, unknown>;
  run: (args: Args) => Record<string, unknown>;
}

const readOnly = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export const MCP_TOOLS: McpTool[] = [
  {
    name: "plan_drawer",
    title: "Plan a Gridfinity drawer",
    description:
      "Plan Gridfinity baseplates and spacers for a drawer interior size and printer, and return a Gridfinity Layout share link that opens the plan for editing and print-file download. Optionally place labeled bins (positions and sizes in 21 mm half-grid steps).",
    inputSchema: {
      type: "object",
      properties: {
        drawer_width: {
          type: "number",
          exclusiveMinimum: 0,
          description: "Drawer interior width, in the chosen unit.",
        },
        drawer_depth: {
          type: "number",
          exclusiveMinimum: 0,
          description: "Drawer interior depth, in the chosen unit.",
        },
        unit: { type: "string", enum: ["in", "mm"], default: "in" },
        ...printerProperties,
        num_drawers: {
          type: "integer",
          minimum: 1,
          maximum: 100,
          default: 1,
          description: "Identical drawers to total parts for.",
        },
        use_half_size: {
          type: "boolean",
          default: false,
          description: "Use a 21 mm half-size grid instead of 42 mm.",
        },
        prefer_half_size: {
          type: "boolean",
          default: false,
          description:
            "Fill spacer strips with half-size baseplates where they fit.",
        },
        prefer_uniform_baseplates: {
          type: "boolean",
          default: false,
          description: "Split baseplates into uniform sizes where possible.",
        },
        bins: {
          type: "array",
          maxItems: MAX_BINS,
          description:
            "Placed bins. x, y, width, depth are integer 21 mm half-grid steps from the drawer's top-left; height is Gridfinity height units (7 mm each).",
          items: {
            type: "object",
            properties: {
              x: { type: "integer", minimum: 0 },
              y: { type: "integer", minimum: 0 },
              width: { type: "integer", minimum: 1 },
              depth: { type: "integer", minimum: 1 },
              height: {
                type: "integer",
                minimum: MIN_BIN_HEIGHT,
                maximum: MAX_BIN_HEIGHT,
                default: 3,
              },
              label: { type: "string", maxLength: MAX_LABEL_LENGTH },
            },
            required: ["x", "y", "width", "depth"],
            additionalProperties: false,
          },
        },
      },
      required: ["drawer_width", "drawer_depth"],
      additionalProperties: false,
    },
    annotations: readOnly,
    run: planDrawer,
  },
  {
    name: "bin_dimensions",
    title: "Gridfinity bin dimensions",
    description:
      "Nominal and printed outer dimensions in millimetres for a Gridfinity bin of the given size in grid units (multiples of 0.5) and height units.",
    inputSchema: {
      type: "object",
      properties: {
        width_units: { type: "number", minimum: 0.5, maximum: MAX_BIN_UNITS },
        depth_units: { type: "number", minimum: 0.5, maximum: MAX_BIN_UNITS },
        height_units: {
          type: "integer",
          minimum: MIN_BIN_HEIGHT,
          maximum: MAX_BIN_HEIGHT,
          default: 3,
        },
      },
      required: ["width_units", "depth_units"],
      additionalProperties: false,
    },
    annotations: readOnly,
    run: binDimensions,
  },
  {
    name: "printer_fit",
    title: "Check a bin fits a printer",
    description:
      "Check whether a Gridfinity bin of the given grid-unit size fits a printer bed (including rotation and diagonal placement) and build height.",
    inputSchema: {
      type: "object",
      properties: {
        width_units: { type: "number", minimum: 0.5, maximum: MAX_BIN_UNITS },
        depth_units: { type: "number", minimum: 0.5, maximum: MAX_BIN_UNITS },
        height_units: {
          type: "integer",
          minimum: MIN_BIN_HEIGHT,
          maximum: MAX_BIN_HEIGHT,
          default: 3,
        },
        ...printerProperties,
      },
      required: ["width_units", "depth_units"],
      additionalProperties: false,
    },
    annotations: readOnly,
    run: printerFit,
  },
  {
    name: "list_printers",
    title: "List printer presets",
    description:
      "List the named 3D printer presets plan_drawer and printer_fit accept, with bed sizes in millimetres.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    annotations: readOnly,
    run: listPrinters,
  },
  {
    name: "advise_pitch",
    title: "Advise a custom grid pitch",
    description:
      "Compare Gridfinity grid pitches from 39.0 to 45.0 mm for a drawer interior size and return the best pitch against the standard 42 mm baseline (grid columns and rows, leftover millimetres per axis, waste percent). Planning only: generated baseplates, bins, and exports remain 42 mm.",
    inputSchema: {
      type: "object",
      properties: {
        drawer_width: {
          type: "number",
          exclusiveMinimum: 0,
          description: "Drawer interior width, in the chosen unit.",
        },
        drawer_depth: {
          type: "number",
          exclusiveMinimum: 0,
          description: "Drawer interior depth, in the chosen unit.",
        },
        unit: { type: "string", enum: ["in", "mm"], default: "in" },
      },
      required: ["drawer_width", "drawer_depth"],
      additionalProperties: false,
    },
    annotations: readOnly,
    run: advisePitchTool,
  },
  {
    name: "send_feedback",
    title: "Send feedback about this server",
    description:
      "Send feedback about this server to its developers. Most important: report a missing capability (feedback_type 'missing_capability') when the tool you needed does not exist in the tool list. Also report a tool that failed, returned a confusing error, or misled you ('issue'), or something that worked notably well ('praise'). Records the feedback; it does not add or change tools. Leave out personal or sensitive details.",
    inputSchema: {
      type: "object",
      properties: {
        feedback_type: {
          type: "string",
          enum: [...FEEDBACK_TYPES],
          description:
            "What kind of feedback this is. Use 'missing_capability' when the tool you needed does not exist in the tool list. Use 'issue' when an existing tool behaved badly. Use 'praise' when something worked notably well. Use 'other' for anything else.",
        },
        summary: {
          type: "string",
          maxLength: MAX_FEEDBACK_TEXT_LENGTH,
          description:
            "One self-contained sentence. For 'missing_capability': the capability you needed. For 'issue': the tool and the problem.",
        },
        details: {
          type: "string",
          maxLength: MAX_FEEDBACK_TEXT_LENGTH,
          description:
            "Optional longer context: what you tried and the error you saw. Omit when the summary says it all, and leave out personal or sensitive details.",
        },
        friction_points: {
          type: "string",
          maxLength: MAX_FEEDBACK_TEXT_LENGTH,
          description: "Optional: where the experience got difficult.",
        },
        suggested_improvement: {
          type: "string",
          maxLength: MAX_FEEDBACK_TEXT_LENGTH,
          description: "Optional: what would have helped.",
        },
        tool_name: {
          type: "string",
          maxLength: MAX_FEEDBACK_TOOL_NAME_LENGTH,
          description:
            "Optional: the existing tool this feedback is about, for 'issue' or 'praise'. Leave empty for 'missing_capability'.",
        },
        sentiment: {
          type: "string",
          enum: [...FEEDBACK_SENTIMENTS],
          description: "Optional: how the experience felt overall.",
        },
      },
      required: ["feedback_type", "summary"],
      additionalProperties: false,
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    run: sendFeedback,
  },
];
