import { unitMath } from "@/services/unitMath";

export const TOOL_OUTLINE_STORAGE_KEY = "gridfinity_toolOutline";
export const TOOL_OUTLINE_MAX_POINTS = 200;
export const TOOL_OUTLINE_MAX_COORD = 20000;
export const TOOL_OUTLINE_MIN_DISTANCE_MM = 1;
export const TOOL_OUTLINE_MAX_DISTANCE_MM = 5000;
export const TOOL_OUTLINE_DEFAULT_DISTANCE_MM = 100;
export const TOOL_OUTLINE_BLANK_WIDTH = 800;
export const TOOL_OUTLINE_BLANK_HEIGHT = 600;
export const TOOL_HOLDER_CELL_MM = 42;
export const TOOL_HOLDER_WALL_MM = 3;
export const TOOL_HOLDER_FLOOR_MM = 2;
export const TOOL_HOLDER_MIN_DEPTH_MM = 5;
export const TOOL_HOLDER_MAX_DEPTH_MM = 50;
export const TOOL_HOLDER_DEPTH_STEP_MM = 5;
export const TOOL_HOLDER_DEFAULT_DEPTH_MM = 20;
export const TOOL_AUTO_TRACE_MIN_TOLERANCE = 0;
export const TOOL_AUTO_TRACE_MAX_TOLERANCE = 120;
export const TOOL_AUTO_TRACE_DEFAULT_TOLERANCE = 32;
export const TOOL_AUTO_TRACE_MAX_DIMENSION = 1024;

export interface OutlinePoint {
  x: number;
  y: number;
}

export interface ToolOutlineCalibration {
  points: OutlinePoint[];
  distanceMm: number;
}

export interface ToolOutlineState {
  points: OutlinePoint[];
  calibration: ToolOutlineCalibration;
  holderDepthMm: number;
}

export const emptyToolOutline = (): ToolOutlineState => ({
  points: [],
  calibration: { points: [], distanceMm: TOOL_OUTLINE_DEFAULT_DISTANCE_MM },
  holderDepthMm: TOOL_HOLDER_DEFAULT_DEPTH_MM,
});

export const sampleToolOutline = (): ToolOutlineState => ({
  points: [
    { x: 150, y: 250 },
    { x: 300, y: 180 },
    { x: 550, y: 180 },
    { x: 650, y: 300 },
    { x: 550, y: 420 },
    { x: 300, y: 420 },
  ],
  calibration: {
    points: [
      { x: 150, y: 500 },
      { x: 350, y: 500 },
    ],
    distanceMm: 100,
  },
  holderDepthMm: TOOL_HOLDER_DEFAULT_DEPTH_MM,
});

const clamp = (value: number, min: number, max: number): number =>
  unitMath.min(max, unitMath.max(min, value));

const sanitizePoint = (value: unknown): OutlinePoint | null => {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (typeof record.x !== "number" || !Number.isFinite(record.x)) return null;
  if (typeof record.y !== "number" || !Number.isFinite(record.y)) return null;
  return {
    x: clamp(record.x, 0, TOOL_OUTLINE_MAX_COORD),
    y: clamp(record.y, 0, TOOL_OUTLINE_MAX_COORD),
  };
};

const sanitizePoints = (value: unknown, max: number): OutlinePoint[] => {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, max)
    .map(sanitizePoint)
    .filter((point): point is OutlinePoint => point !== null);
};

export const clampToolHolderDepthMm = (value: number): number => {
  if (!Number.isFinite(value)) return TOOL_HOLDER_DEFAULT_DEPTH_MM;
  const snapped = unitMath.multiply(
    unitMath.round(unitMath.divide(value, TOOL_HOLDER_DEPTH_STEP_MM), 0),
    TOOL_HOLDER_DEPTH_STEP_MM
  );
  return clamp(snapped, TOOL_HOLDER_MIN_DEPTH_MM, TOOL_HOLDER_MAX_DEPTH_MM);
};

export const sanitizeToolOutline = (value: unknown): ToolOutlineState => {
  if (typeof value !== "object" || value === null) return emptyToolOutline();
  const record = value as Record<string, unknown>;
  const calibration =
    typeof record.calibration === "object" && record.calibration !== null
      ? (record.calibration as Record<string, unknown>)
      : {};
  const distanceMm =
    typeof calibration.distanceMm === "number" &&
    Number.isFinite(calibration.distanceMm)
      ? clamp(
          calibration.distanceMm,
          TOOL_OUTLINE_MIN_DISTANCE_MM,
          TOOL_OUTLINE_MAX_DISTANCE_MM
        )
      : TOOL_OUTLINE_DEFAULT_DISTANCE_MM;
  return {
    points: sanitizePoints(record.points, TOOL_OUTLINE_MAX_POINTS),
    calibration: {
      points: sanitizePoints(calibration.points, 2),
      distanceMm,
    },
    holderDepthMm:
      typeof record.holderDepthMm === "number"
        ? clampToolHolderDepthMm(record.holderDepthMm)
        : TOOL_HOLDER_DEFAULT_DEPTH_MM,
  };
};

export const parseToolOutline = (raw: string | null): ToolOutlineState => {
  if (!raw) return emptyToolOutline();
  try {
    return sanitizeToolOutline(JSON.parse(raw) as unknown);
  } catch {
    return emptyToolOutline();
  }
};

export const serializeToolOutline = (state: ToolOutlineState): string =>
  JSON.stringify(sanitizeToolOutline(state));

const distancePx = (a: OutlinePoint, b: OutlinePoint): number =>
  unitMath.sqrt(
    unitMath.add(
      unitMath.pow(unitMath.subtract(b.x, a.x), 2),
      unitMath.pow(unitMath.subtract(b.y, a.y), 2)
    )
  );

export const calibrationScaleMmPerPx = (
  calibration: ToolOutlineCalibration
): number | null => {
  if (calibration.points.length < 2) return null;
  if (!Number.isFinite(calibration.distanceMm) || calibration.distanceMm <= 0) {
    return null;
  }
  const px = distancePx(calibration.points[0], calibration.points[1]);
  if (px <= 0) return null;
  return unitMath.divide(calibration.distanceMm, px);
};

const minCoord = (points: OutlinePoint[], axis: "x" | "y"): number =>
  points.reduce(
    (lowest, point) => unitMath.min(lowest, point[axis]),
    points[0][axis]
  );

const maxCoord = (points: OutlinePoint[], axis: "x" | "y"): number =>
  points.reduce(
    (highest, point) => unitMath.max(highest, point[axis]),
    points[0][axis]
  );

export interface OutlineBoundsMm {
  widthMm: number;
  heightMm: number;
}

export const outlineBoundsMm = (
  points: OutlinePoint[],
  scaleMmPerPx: number
): OutlineBoundsMm | null => {
  if (points.length === 0) return null;
  return {
    widthMm: unitMath.multiply(
      unitMath.subtract(maxCoord(points, "x"), minCoord(points, "x")),
      scaleMmPerPx
    ),
    heightMm: unitMath.multiply(
      unitMath.subtract(maxCoord(points, "y"), minCoord(points, "y")),
      scaleMmPerPx
    ),
  };
};

export const outlinePointsMm = (
  points: OutlinePoint[],
  scaleMmPerPx: number
): OutlinePoint[] => {
  if (points.length === 0) return [];
  const minX = minCoord(points, "x");
  const minY = minCoord(points, "y");
  return points.map((point) => ({
    x: unitMath.multiply(unitMath.subtract(point.x, minX), scaleMmPerPx),
    y: unitMath.multiply(unitMath.subtract(point.y, minY), scaleMmPerPx),
  }));
};

export const outlineAreaMm2 = (
  points: OutlinePoint[],
  scaleMmPerPx: number
): number => {
  if (points.length < 3) return 0;
  const mm = outlinePointsMm(points, scaleMmPerPx);
  let twiceArea = 0;
  for (let index = 0; index < mm.length; index += 1) {
    const current = mm[index];
    const next = mm[(index + 1) % mm.length];
    twiceArea = unitMath.add(
      twiceArea,
      unitMath.subtract(
        unitMath.multiply(current.x, next.y),
        unitMath.multiply(next.x, current.y)
      )
    );
  }
  return unitMath.divide(unitMath.max(twiceArea, unitMath.multiply(twiceArea, -1)), 2);
};

const orientation = (
  a: OutlinePoint,
  b: OutlinePoint,
  c: OutlinePoint
): number =>
  unitMath.subtract(
    unitMath.multiply(
      unitMath.subtract(b.x, a.x),
      unitMath.subtract(c.y, a.y)
    ),
    unitMath.multiply(
      unitMath.subtract(b.y, a.y),
      unitMath.subtract(c.x, a.x)
    )
  );

const onSegment = (
  a: OutlinePoint,
  b: OutlinePoint,
  c: OutlinePoint
): boolean =>
  b.x >= unitMath.min(a.x, c.x) &&
  b.x <= unitMath.max(a.x, c.x) &&
  b.y >= unitMath.min(a.y, c.y) &&
  b.y <= unitMath.max(a.y, c.y);

const segmentsIntersect = (
  p1: OutlinePoint,
  p2: OutlinePoint,
  p3: OutlinePoint,
  p4: OutlinePoint
): boolean => {
  const d1 = orientation(p3, p4, p1);
  const d2 = orientation(p3, p4, p2);
  const d3 = orientation(p1, p2, p3);
  const d4 = orientation(p1, p2, p4);
  if (
    ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
    ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
  ) {
    return true;
  }
  return (
    (d1 === 0 && onSegment(p3, p1, p4)) ||
    (d2 === 0 && onSegment(p3, p2, p4)) ||
    (d3 === 0 && onSegment(p1, p3, p2)) ||
    (d4 === 0 && onSegment(p1, p4, p2))
  );
};

export const dedupeOutlinePoints = (
  points: OutlinePoint[]
): OutlinePoint[] => {
  const deduped = points.filter(
    (point, index) =>
      index === 0 ||
      point.x !== points[index - 1].x ||
      point.y !== points[index - 1].y
  );
  if (
    deduped.length > 1 &&
    deduped[deduped.length - 1].x === deduped[0].x &&
    deduped[deduped.length - 1].y === deduped[0].y
  ) {
    return deduped.slice(0, -1);
  }
  return deduped;
};

export const outlineSelfIntersects = (rawPoints: OutlinePoint[]): boolean => {
  const points = dedupeOutlinePoints(rawPoints);
  if (points.length < 4) return false;
  for (let first = 0; first < points.length; first += 1) {
    const firstNext = (first + 1) % points.length;
    for (let second = first + 1; second < points.length; second += 1) {
      const secondNext = (second + 1) % points.length;
      const adjacent =
        second === firstNext ||
        first === secondNext ||
        first === second ||
        firstNext === secondNext;
      if (adjacent) continue;
      if (
        segmentsIntersect(
          points[first],
          points[firstNext],
          points[second],
          points[secondNext]
        )
      ) {
        return true;
      }
    }
  }
  return false;
};

export const toolOutlineExportable = (state: ToolOutlineState): boolean => {
  const points = dedupeOutlinePoints(state.points);
  const scale = calibrationScaleMmPerPx(state.calibration);
  if (points.length < 3 || scale === null) return false;
  if (outlineSelfIntersects(points)) return false;
  const bounds = outlineBoundsMm(points, scale);
  if (
    bounds === null ||
    unitMath.round(bounds.widthMm, 2) <= 0 ||
    unitMath.round(bounds.heightMm, 2) <= 0
  ) {
    return false;
  }
  return outlineAreaMm2(points, scale) > 0;
};

export interface ToolHolderSize {
  columns: number;
  rows: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  pocketDepthMm: number;
}

export const toolHolderSize = (state: ToolOutlineState): ToolHolderSize | null => {
  if (!toolOutlineExportable(state)) return null;
  const scale = calibrationScaleMmPerPx(state.calibration);
  if (scale === null) return null;
  const bounds = outlineBoundsMm(dedupeOutlinePoints(state.points), scale);
  if (bounds === null) return null;
  const wall = unitMath.multiply(TOOL_HOLDER_WALL_MM, 2);
  const columns = unitMath.max(
    1,
    unitMath.ceil(
      unitMath.divide(unitMath.add(bounds.widthMm, wall), TOOL_HOLDER_CELL_MM)
    )
  );
  const rows = unitMath.max(
    1,
    unitMath.ceil(
      unitMath.divide(unitMath.add(bounds.heightMm, wall), TOOL_HOLDER_CELL_MM)
    )
  );
  const pocketDepthMm = clampToolHolderDepthMm(state.holderDepthMm);
  return {
    columns,
    rows,
    widthMm: unitMath.multiply(columns, TOOL_HOLDER_CELL_MM),
    depthMm: unitMath.multiply(rows, TOOL_HOLDER_CELL_MM),
    heightMm: unitMath.add(pocketDepthMm, TOOL_HOLDER_FLOOR_MM),
    pocketDepthMm,
  };
};

const trim = (value: number): string => String(unitMath.round(value, 2));

export const toolOutlineSvg = (state: ToolOutlineState): string | null => {
  const scale = calibrationScaleMmPerPx(state.calibration);
  if (scale === null || !toolOutlineExportable(state)) return null;
  const points = dedupeOutlinePoints(state.points);
  const bounds = outlineBoundsMm(points, scale);
  if (bounds === null) return null;
  const mm = outlinePointsMm(points, scale);
  const closed = [...mm, mm[0]]
    .map((point) => `${trim(point.x)},${trim(point.y)}`)
    .join(" ");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${trim(bounds.widthMm)} ${trim(bounds.heightMm)}" width="${trim(bounds.widthMm)}mm" height="${trim(bounds.heightMm)}mm" role="img">`,
    `<title>Traced tool outline, ${trim(bounds.widthMm)} by ${trim(bounds.heightMm)} millimetres</title>`,
    `<polyline points="${closed}" fill="none" stroke="#000000" stroke-width="0.5"/>`,
    "</svg>",
  ].join("\n") + "\n";
};

const group = (code: number, value: string): string =>
  `${String(code).padStart(3, " ")}\n${value}`;

export const toolOutlineDxf = (state: ToolOutlineState): string | null => {
  const scale = calibrationScaleMmPerPx(state.calibration);
  if (scale === null || !toolOutlineExportable(state)) return null;
  const points = dedupeOutlinePoints(state.points);
  const bounds = outlineBoundsMm(points, scale);
  if (bounds === null) return null;
  const mm = outlinePointsMm(points, scale);
  const vertices = mm.flatMap((point) => [
    group(10, trim(point.x)),
    group(20, trim(unitMath.subtract(bounds.heightMm, point.y))),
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
    group(999, "Traced tool outline: all coordinates and sizes are in millimetres, CAD Y-up"),
    group(0, "ENDSEC"),
    group(0, "SECTION"),
    group(2, "TABLES"),
    group(0, "TABLE"),
    group(2, "LAYER"),
    group(70, "1"),
    group(0, "LAYER"),
    group(2, "OUTLINE"),
    group(70, "0"),
    group(62, "7"),
    group(6, "Continuous"),
    group(0, "ENDTAB"),
    group(0, "ENDSEC"),
    group(0, "SECTION"),
    group(2, "ENTITIES"),
    group(0, "LWPOLYLINE"),
    group(8, "OUTLINE"),
    group(90, String(mm.length)),
    group(70, "1"),
    ...vertices,
    group(0, "ENDSEC"),
    group(0, "EOF"),
  ].join("\n") + "\n";
};
