import { unitMath } from "@/services/unitMath";
import { BIN_CLEARANCE_MM, BIN_HEIGHT_UNIT_MM, binSizeLabel } from "@/utils/bins";

export const LASER_THICKNESS_MIN_MM = 2;
export const LASER_THICKNESS_MAX_MM = 6;
export const LASER_THICKNESS_DEFAULT_MM = 3;

export const sanitizeLaserThickness = (value: unknown): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return LASER_THICKNESS_DEFAULT_MM;
  }
  return unitMath.min(
    LASER_THICKNESS_MAX_MM,
    unitMath.max(LASER_THICKNESS_MIN_MM, unitMath.round(value, 0))
  );
};

export interface LaserBinSpec {
  widthMm: number;
  depthMm: number;
  heightUnits: number;
  count: number;
}

export interface LaserPoint {
  x: number;
  y: number;
}

export type LaserPanelName = "floor" | "long wall" | "short wall";

export interface LaserPanel {
  name: LaserPanelName;
  label: string;
  quantity: number;
  nominalWidth: number;
  nominalHeight: number;
  width: number;
  height: number;
  points: LaserPoint[];
}

export interface PlacedLaserPanel extends LaserPanel {
  x: number;
  y: number;
  placedPoints: LaserPoint[];
  labelX: number;
  labelY: number;
}

export interface LaserSheet {
  width: number;
  height: number;
  panels: PlacedLaserPanel[];
}

type EdgeKind = "straight" | "tabs" | "notches" | "fingers";

interface EdgeSpec {
  kind: EdgeKind;
  inset: number;
}

const SHEET_GAP_MM = 5;
const SHEET_MAX_WIDTH_MM = 600;
const LABEL_TEXT_HEIGHT_MM = 4;

const trim = (value: number): string => String(unitMath.round(value, 2));

export const laserSegmentCount = (length: number, thickness: number): number => {
  const target = unitMath.multiply(thickness, 3);
  let count = unitMath.max(3, unitMath.round(unitMath.divide(length, target), 0));
  if (unitMath.mod(count, 2) === 0) count = unitMath.add(count, 1);
  while (
    count > 3 &&
    unitMath.divide(length, count) < unitMath.multiply(thickness, 1.5)
  ) {
    count = unitMath.subtract(count, 2);
  }
  return count;
};

export const laserEdgeOffsets = (
  length: number,
  thickness: number,
  kind: EdgeKind
): number[] => {
  if (kind === "straight") return [0];
  const count = laserSegmentCount(length, thickness);
  const active = kind === "tabs" ? thickness : unitMath.multiply(thickness, -1);
  return Array.from({ length: count }, (_, index) => {
    const even = unitMath.mod(index, 2) === 0;
    const on = kind === "fingers" ? !even : even;
    return on ? active : 0;
  });
};

interface EdgeRun {
  from: LaserPoint;
  to: LaserPoint;
  outward: LaserPoint;
  spec: EdgeSpec;
}

const edgePoints = (
  run: EdgeRun,
  thickness: number
): LaserPoint[] => {
  const dx = unitMath.subtract(run.to.x, run.from.x);
  const dy = unitMath.subtract(run.to.y, run.from.y);
  const abs = (value: number): number =>
    unitMath.max(value, unitMath.multiply(value, -1));
  const edgeLength = dx !== 0 ? abs(dx) : abs(dy);
  const at = (u: number, offset: number): LaserPoint => ({
    x: unitMath.add(
      run.from.x,
      unitMath.add(
        unitMath.multiply(unitMath.divide(dx, edgeLength), u),
        unitMath.multiply(run.outward.x, offset)
      )
    ),
    y: unitMath.add(
      run.from.y,
      unitMath.add(
        unitMath.multiply(unitMath.divide(dy, edgeLength), u),
        unitMath.multiply(run.outward.y, offset)
      )
    ),
  });
  if (run.spec.kind === "straight") return [at(edgeLength, 0)];
  const spanStart = run.spec.inset;
  const spanLength = unitMath.subtract(edgeLength, unitMath.multiply(run.spec.inset, 2));
  const offsets = laserEdgeOffsets(spanLength, thickness, run.spec.kind);
  const segment = unitMath.divide(spanLength, offsets.length);
  const points: LaserPoint[] = [];
  if (spanStart > 0) points.push(at(spanStart, 0));
  offsets.forEach((offset, index) => {
    const start = unitMath.add(spanStart, unitMath.multiply(segment, index));
    const end = unitMath.add(start, segment);
    points.push(at(start, offset));
    points.push(at(end, offset));
  });
  const spanEnd = unitMath.add(spanStart, spanLength);
  if (spanEnd < edgeLength) points.push(at(spanEnd, 0));
  points.push(at(edgeLength, 0));
  return points;
};

const dedupe = (points: LaserPoint[]): LaserPoint[] =>
  points.filter((point, index) => {
    if (index === 0) return true;
    const previous = points[index - 1];
    return point.x !== previous.x || point.y !== previous.y;
  });

const panelPolygon = (
  width: number,
  height: number,
  thickness: number,
  bottom: EdgeSpec,
  right: EdgeSpec,
  top: EdgeSpec,
  left: EdgeSpec
): LaserPoint[] => {
  const runs: EdgeRun[] = [
    { from: { x: 0, y: 0 }, to: { x: width, y: 0 }, outward: { x: 0, y: -1 }, spec: bottom },
    { from: { x: width, y: 0 }, to: { x: width, y: height }, outward: { x: 1, y: 0 }, spec: right },
    { from: { x: width, y: height }, to: { x: 0, y: height }, outward: { x: 0, y: 1 }, spec: top },
    { from: { x: 0, y: height }, to: { x: 0, y: 0 }, outward: { x: -1, y: 0 }, spec: left },
  ];
  const points: LaserPoint[] = [{ x: 0, y: 0 }];
  for (const run of runs) points.push(...edgePoints(run, thickness));
  const cleaned = dedupe(points);
  const last = cleaned[cleaned.length - 1];
  if (last && last.x === 0 && last.y === 0) cleaned.pop();
  return cleaned;
};

const boundsOf = (points: LaserPoint[]) => {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = xs.reduce((acc, value) => unitMath.min(acc, value), xs[0] ?? 0);
  const maxX = xs.reduce((acc, value) => unitMath.max(acc, value), xs[0] ?? 0);
  const minY = ys.reduce((acc, value) => unitMath.min(acc, value), ys[0] ?? 0);
  const maxY = ys.reduce((acc, value) => unitMath.max(acc, value), ys[0] ?? 0);
  return {
    minX: unitMath.round(minX, 2),
    minY: unitMath.round(minY, 2),
    width: unitMath.round(unitMath.subtract(maxX, minX), 2),
    height: unitMath.round(unitMath.subtract(maxY, minY), 2),
  };
};

const makePanel = (
  name: LaserPanelName,
  spec: LaserBinSpec,
  quantity: number,
  nominalWidth: number,
  nominalHeight: number,
  points: LaserPoint[]
): LaserPanel => {
  const bounds = boundsOf(points);
  const size = binSizeLabel({
    width: unitMath.add(spec.widthMm, BIN_CLEARANCE_MM),
    depth: unitMath.add(spec.depthMm, BIN_CLEARANCE_MM),
  });
  return {
    name,
    label: `Bin ${size} · ${spec.heightUnits}u ${name} ×${quantity}`,
    quantity,
    nominalWidth,
    nominalHeight,
    width: bounds.width,
    height: bounds.height,
    points: points.map((point) => ({
      x: unitMath.round(unitMath.subtract(point.x, bounds.minX), 2),
      y: unitMath.round(unitMath.subtract(point.y, bounds.minY), 2),
    })),
  };
};

export const laserPanelsForBin = (
  spec: LaserBinSpec,
  thickness: number
): LaserPanel[] => {
  const t = sanitizeLaserThickness(thickness);
  const height = unitMath.multiply(spec.heightUnits, BIN_HEIGHT_UNIT_MM);
  const floorWidth = unitMath.subtract(spec.widthMm, unitMath.multiply(t, 2));
  const floorDepth = unitMath.subtract(spec.depthMm, unitMath.multiply(t, 2));
  const floor = makePanel(
    "floor",
    spec,
    spec.count,
    floorWidth,
    floorDepth,
    panelPolygon(
      floorWidth,
      floorDepth,
      t,
      { kind: "tabs", inset: 0 },
      { kind: "tabs", inset: 0 },
      { kind: "tabs", inset: 0 },
      { kind: "tabs", inset: 0 }
    )
  );
  const longWall = makePanel(
    "long wall",
    spec,
    unitMath.multiply(spec.count, 2),
    spec.widthMm,
    height,
    panelPolygon(
      spec.widthMm,
      height,
      t,
      { kind: "notches", inset: t },
      { kind: "fingers", inset: 0 },
      { kind: "straight", inset: 0 },
      { kind: "fingers", inset: 0 }
    )
  );
  const shortWall = makePanel(
    "short wall",
    spec,
    unitMath.multiply(spec.count, 2),
    spec.depthMm,
    height,
    panelPolygon(
      spec.depthMm,
      height,
      t,
      { kind: "notches", inset: t },
      { kind: "notches", inset: 0 },
      { kind: "straight", inset: 0 },
      { kind: "notches", inset: 0 }
    )
  );
  return [floor, longWall, shortWall];
};

export const mergeLaserSpecs = (specs: LaserBinSpec[]): LaserBinSpec[] => {
  const merged = new Map<string, LaserBinSpec>();
  for (const spec of specs) {
    const key = `${trim(spec.widthMm)}x${trim(spec.depthMm)}x${spec.heightUnits}`;
    const existing = merged.get(key);
    if (existing) {
      existing.count = unitMath.add(existing.count, spec.count);
    } else {
      merged.set(key, { ...spec });
    }
  }
  return [...merged.values()].sort(
    (a, b) =>
      unitMath.subtract(
        unitMath.multiply(b.widthMm, b.depthMm),
        unitMath.multiply(a.widthMm, a.depthMm)
      ) ||
      unitMath.subtract(b.heightUnits, a.heightUnits) ||
      trim(a.widthMm).localeCompare(trim(b.widthMm))
  );
};

export const layoutLaserSheet = (
  specs: LaserBinSpec[],
  thickness: number
): LaserSheet => {
  const t = sanitizeLaserThickness(thickness);
  const panels = mergeLaserSpecs(specs)
    .flatMap((spec) => laserPanelsForBin(spec, t))
    .sort(
      (a, b) =>
        unitMath.subtract(b.height, a.height) ||
        unitMath.subtract(b.width, a.width) ||
        a.label.localeCompare(b.label)
    );
  const maxPanelWidth = panels.reduce(
    (acc, panel) => unitMath.max(acc, panel.width),
    0
  );
  const rowLimit = unitMath.max(SHEET_MAX_WIDTH_MM, maxPanelWidth);
  const placed: PlacedLaserPanel[] = [];
  let cursorX = 0;
  let cursorY = 0;
  let rowHeight = 0;
  let sheetWidth = 0;
  for (const panel of panels) {
    if (
      cursorX > 0 &&
      unitMath.add(cursorX, panel.width) > rowLimit
    ) {
      cursorY = unitMath.add(cursorY, unitMath.add(rowHeight, SHEET_GAP_MM));
      cursorX = 0;
      rowHeight = 0;
    }
    placed.push({
      ...panel,
      x: cursorX,
      y: cursorY,
      placedPoints: panel.points.map((point) => ({
        x: unitMath.add(cursorX, point.x),
        y: unitMath.add(cursorY, point.y),
      })),
      labelX: unitMath.add(cursorX, unitMath.divide(panel.width, 2)),
      labelY: unitMath.add(cursorY, unitMath.divide(panel.height, 2)),
    });
    cursorX = unitMath.add(cursorX, unitMath.add(panel.width, SHEET_GAP_MM));
    rowHeight = unitMath.max(rowHeight, panel.height);
    sheetWidth = unitMath.max(sheetWidth, unitMath.subtract(cursorX, SHEET_GAP_MM));
  }
  return {
    width: sheetWidth,
    height: unitMath.add(cursorY, rowHeight),
    panels: placed,
  };
};

const group = (code: number, value: string): string =>
  `${String(code).padStart(3, " ")}\n${value}`;

const escapeDxfText = (value: string): string =>
  value
    .replace(/%/g, "%%")
    .replace(/[\r\n]+/g, " ")
    .replace(/×/g, "x")
    .replace(/·/g, "-");

const dxfPolyline = (panel: PlacedLaserPanel, sheetHeight: number): string => {
  const vertices = panel.placedPoints.flatMap((point) => [
    group(10, trim(point.x)),
    group(20, trim(unitMath.subtract(sheetHeight, point.y))),
  ]);
  return [
    group(0, "LWPOLYLINE"),
    group(8, "CUT"),
    group(90, String(panel.placedPoints.length)),
    group(70, "1"),
    ...vertices,
  ].join("\n");
};

const dxfText = (panel: PlacedLaserPanel, sheetHeight: number): string => {
  const y = unitMath.subtract(sheetHeight, panel.labelY);
  return [
    group(0, "TEXT"),
    group(8, "LABEL"),
    group(10, trim(panel.labelX)),
    group(20, trim(y)),
    group(40, trim(LABEL_TEXT_HEIGHT_MM)),
    group(1, escapeDxfText(panel.label)),
    group(72, "1"),
    group(73, "2"),
    group(11, trim(panel.labelX)),
    group(21, trim(y)),
  ].join("\n");
};

const layerEntry = (name: string): string =>
  [
    group(0, "LAYER"),
    group(2, name),
    group(70, "0"),
    group(62, "7"),
    group(6, "Continuous"),
  ].join("\n");

export const laserCutDxf = (specs: LaserBinSpec[], thickness: number): string => {
  const sheet = layoutLaserSheet(specs, thickness);
  const entities = sheet.panels.flatMap((panel) => [
    dxfPolyline(panel, sheet.height),
    dxfText(panel, sheet.height),
  ]);
  return [
    group(0, "SECTION"),
    group(2, "HEADER"),
    group(9, "$ACADVER"),
    group(1, "AC1014"),
    group(9, "$MEASUREMENT"),
    group(70, "1"),
    group(9, "$INSUNITS"),
    group(70, "4"),
    group(999, "Gridfinity laser-cut bin panels: all coordinates and sizes are in millimetres, CAD Y-up; cut the CUT layer"),
    group(0, "ENDSEC"),
    group(0, "SECTION"),
    group(2, "TABLES"),
    group(0, "TABLE"),
    group(2, "LAYER"),
    group(70, "2"),
    layerEntry("CUT"),
    layerEntry("LABEL"),
    group(0, "ENDTAB"),
    group(0, "ENDSEC"),
    group(0, "SECTION"),
    group(2, "ENTITIES"),
    ...entities,
    group(0, "ENDSEC"),
    group(0, "EOF"),
  ].join("\n") + "\n";
};

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

export const laserCutSvg = (specs: LaserBinSpec[], thickness: number): string => {
  const sheet = layoutLaserSheet(specs, thickness);
  const t = sanitizeLaserThickness(thickness);
  const shapes = sheet.panels.map((panel) => {
    const points = panel.placedPoints
      .map((point) => `${trim(point.x)},${trim(point.y)}`)
      .join(" ");
    return `<polygon points="${points}" fill="none" stroke="#111827" stroke-width="0.5" /><text x="${trim(panel.labelX)}" y="${trim(panel.labelY)}" font-family="sans-serif" font-size="${trim(LABEL_TEXT_HEIGHT_MM)}" fill="#111827" text-anchor="middle" dominant-baseline="central">${escapeXml(panel.label)}</text>`;
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${trim(sheet.width)} ${trim(sheet.height)}" width="${trim(sheet.width)}mm" height="${trim(sheet.height)}mm" role="img">`,
    `<title>Gridfinity laser-cut bin panels</title>`,
    `<desc>Finger-jointed flat panels for plain Gridfinity bins in ${trim(t)} mm sheet. All coordinates and sizes are in millimetres.</desc>`,
    ...shapes,
    `</svg>`,
  ].join("\n");
};
