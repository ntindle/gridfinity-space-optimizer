import { createMeshBuilder, type Mesh } from "./mesh";
import { BASEPLATE_HEIGHT_MM } from "@/utils/printParts";
import { unitMath } from "@/services/unitMath";
import {
  BASEPLATE_CORNER_RADIUS,
  BASEPLATE_COUNTERSINK_DEPTH_MM,
  BASEPLATE_COUNTERSINK_DIAMETER_MM,
  CONNECTOR_BAND_HEIGHT_MM,
  CONNECTOR_DEPTH_MM,
  CONNECTOR_PROTRUSION_MM,
  POCKET_PROFILE,
  baseplateSlabHeightMm,
  connectorWidthsMm,
  normalizeBaseplateFloor,
  type BaseplateConnectorKind,
  type BaseplateConnectors,
  type BaseplateFloor,
} from "./gridfinityProfiles";
import {
  MAGNET_DIAMETER_DEFAULT_MM,
  MAGNET_THICKNESS_DEFAULT_MM,
  SCREW_HOLE_DIAMETER_MM,
  magnetPocketDiameterMm,
  sanitizeMagnetThickness,
} from "@/utils/bins";
import {
  ARC_SEGMENTS,
  DOWN,
  SIDE_DIRECTIONS,
  UP,
  arc,
  at,
  holeRing,
  magnetHoleRing,
  midpoint,
  screwHoleRing,
  roundedCorners,
  toward,
  type Point,
} from "./shapes";

export const BASEPLATE_HEIGHT = BASEPLATE_HEIGHT_MM;

const outline = (width: number, depth: number, cellSize: number): Point[] => {
  const r = BASEPLATE_CORNER_RADIUS;
  const columns = Math.round(width / cellSize);
  const rows = Math.round(depth / cellSize);
  const seams = (count: number, place: (step: number) => Point) =>
    Array.from({ length: count - 1 }, (_, index) => place(index + 1));
  const edges: Point[][] = [
    seams(columns, (step) => [step * cellSize, 0]),
    seams(rows, (step) => [width, step * cellSize]),
    seams(columns, (step) => [width - step * cellSize, depth]),
    seams(rows, (step) => [0, depth - step * cellSize]),
  ];
  return roundedCorners(0, 0, width, depth, r).flatMap((corner, index) => [
    ...arc(corner, r),
    ...edges[index].flatMap(([x, y]): Point[] => {
      const [dx, dy] = SIDE_DIRECTIONS[index];
      return [
        [x - r * dx, y - r * dy],
        [x, y],
        [x + r * dx, y + r * dy],
      ];
    }),
  ]);
};

interface EdgeFrame {
  origin: Point;
  tangent: Point;
  inward: Point;
  length: number;
  cells: number;
}

interface ConnectorFrame {
  edge: keyof BaseplateConnectors;
  kind: BaseplateConnectorKind;
  frame: EdgeFrame;
  center: number;
  neck: number;
  head: number;
  depth: number;
  cell: number;
  side: number;
}

type MeshBuilder = ReturnType<typeof createMeshBuilder>;

const framePoint = (frame: EdgeFrame, u: number, v: number): Point => [
  unitMath.add(
    unitMath.add(frame.origin[0], unitMath.multiply(frame.tangent[0], u)),
    unitMath.multiply(frame.inward[0], v)
  ),
  unitMath.add(
    unitMath.add(frame.origin[1], unitMath.multiply(frame.tangent[1], u)),
    unitMath.multiply(frame.inward[1], v)
  ),
];

const frameU = (frame: EdgeFrame, point: Point): number =>
  unitMath.add(
    unitMath.multiply(unitMath.subtract(point[0], frame.origin[0]), frame.tangent[0]),
    unitMath.multiply(unitMath.subtract(point[1], frame.origin[1]), frame.tangent[1])
  );

const frameV = (frame: EdgeFrame, point: Point): number =>
  unitMath.add(
    unitMath.multiply(unitMath.subtract(point[0], frame.origin[0]), frame.inward[0]),
    unitMath.multiply(unitMath.subtract(point[1], frame.origin[1]), frame.inward[1])
  );

const connectorFrames = (
  width: number,
  depth: number,
  columns: number,
  rows: number,
  cellSize: number,
  connectors: BaseplateConnectors
): ConnectorFrame[] => {
  const middle = (count: number): number =>
    unitMath.floor(unitMath.divide(unitMath.subtract(count, 1), 2));
  const specs: {
    edge: keyof BaseplateConnectors;
    kind: BaseplateConnectorKind | undefined;
    frame: EdgeFrame;
    side: number;
  }[] = [
    {
      edge: "bottom",
      kind: connectors.bottom,
      frame: { origin: [0, 0], tangent: [1, 0], inward: [0, 1], length: width, cells: columns },
      side: 0,
    },
    {
      edge: "right",
      kind: connectors.right,
      frame: { origin: [width, 0], tangent: [0, 1], inward: [-1, 0], length: depth, cells: rows },
      side: 1,
    },
    {
      edge: "top",
      kind: connectors.top,
      frame: { origin: [width, depth], tangent: [-1, 0], inward: [0, -1], length: width, cells: columns },
      side: 2,
    },
    {
      edge: "left",
      kind: connectors.left,
      frame: { origin: [0, depth], tangent: [0, -1], inward: [1, 0], length: depth, cells: rows },
      side: 3,
    },
  ];
  return specs.flatMap(({ edge, kind, frame, side }) => {
    if (kind === undefined) return [];
    const cell = middle(frame.cells);
    const along = unitMath.multiply(unitMath.add(cell, 0.5), cellSize);
    const forward = edge === "bottom" || edge === "right";
    const center = forward ? along : unitMath.subtract(frame.length, along);
    const { neck, head } = connectorWidthsMm(cellSize, kind);
    const depthValue = kind === "tab" ? -CONNECTOR_PROTRUSION_MM : CONNECTOR_DEPTH_MM;
    return [{ edge, kind, frame, center, neck, head, depth: depthValue, cell, side }];
  });
};

const connectorPoints = (connector: ConnectorFrame): Point[] => [
  framePoint(connector.frame, unitMath.subtract(connector.center, unitMath.divide(connector.neck, 2)), 0),
  framePoint(connector.frame, unitMath.subtract(connector.center, unitMath.divide(connector.head, 2)), connector.depth),
  framePoint(connector.frame, unitMath.add(connector.center, unitMath.divide(connector.head, 2)), connector.depth),
  framePoint(connector.frame, unitMath.add(connector.center, unitMath.divide(connector.neck, 2)), 0),
];

const insertConnectorPoints = (
  points: Point[],
  connector: ConnectorFrame,
  withHead: boolean
): Point[] => {
  const detour = connectorPoints(connector);
  const insert = withHead ? detour : [detour[0], detour[3]];
  const onLine = (point: Point): boolean => Math.abs(frameV(connector.frame, point)) < 1e-9;
  const index = points.findIndex((point, i) => {
    const next = points[(i + 1) % points.length];
    if (!onLine(point) || !onLine(next)) return false;
    const u = frameU(connector.frame, point);
    const nextU = frameU(connector.frame, next);
    return (
      (u < connector.center && connector.center < nextU) ||
      (nextU < connector.center && connector.center < u)
    );
  });
  if (index < 0) throw new Error("Baseplate connector has no seam to sit on");
  return [...points.slice(0, index + 1), ...insert, ...points.slice(index + 1)];
};

const rimBand = (builder: MeshBuilder, points: Point[], z0: number, z1: number): void => {
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    const dx = unitMath.subtract(next[0], point[0]);
    const dy = unitMath.subtract(next[1], point[1]);
    builder.quad(at(point, z0), at(next, z0), at(next, z1), at(point, z1), [dy, -dx, 0]);
  });
};

const SIDE_TANGENTS: Point[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

const SIDE_INWARDS: Point[] = [
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 0],
];

const buildFloorStrip = (
  builder: MeshBuilder,
  origin: Point,
  tangent: Point,
  inward: Point,
  cellSize: number,
  kind: BaseplateConnectorKind
): void => {
  const r = BASEPLATE_CORNER_RADIUS;
  const inset = POCKET_PROFILE[0].inset;
  const { neck, head } = connectorWidthsMm(cellSize, kind);
  const center = unitMath.divide(cellSize, 2);
  const depth = kind === "tab" ? -CONNECTOR_PROTRUSION_MM : CONNECTOR_DEPTH_MM;
  const o1: Point = [r, 0];
  const o2: Point = [unitMath.subtract(cellSize, r), 0];
  const f1: Point = [r, inset];
  const f2: Point = [unitMath.subtract(cellSize, r), inset];
  const p1: Point = [unitMath.subtract(center, unitMath.divide(neck, 2)), 0];
  const p2: Point = [unitMath.subtract(center, unitMath.divide(head, 2)), depth];
  const p3: Point = [unitMath.add(center, unitMath.divide(head, 2)), depth];
  const p4: Point = [unitMath.add(center, unitMath.divide(neck, 2)), 0];
  const n1: Point = [p1[0], inset];
  const n4: Point = [p4[0], inset];
  const point = ([u, v]: Point): Point => [
    unitMath.add(
      unitMath.add(origin[0], unitMath.multiply(tangent[0], u)),
      unitMath.multiply(inward[0], v)
    ),
    unitMath.add(
      unitMath.add(origin[1], unitMath.multiply(tangent[1], u)),
      unitMath.multiply(inward[1], v)
    ),
  ];
  const triangles: Point[][] =
    kind === "tab"
      ? [
          [o1, p1, n1],
          [o1, n1, f1],
          [p1, p4, n4],
          [p1, n4, n1],
          [p4, o2, f2],
          [p4, f2, n4],
        ]
      : [
          [o1, p1, p2],
          [o1, p2, f1],
          [p2, n1, f1],
          [p2, p3, n4],
          [p2, n4, n1],
          [p3, p4, o2],
          [p3, o2, f2],
          [p3, f2, n4],
        ];
  for (const [a, b, c] of triangles) {
    builder.triangle(at(point(a), 0), at(point(b), 0), at(point(c), 0), DOWN);
  }
};

const extendedOutline = (
  columns: number,
  rows: number,
  cellSize: number,
  extendRightMm: number,
  extendBottomMm: number
): Point[] => {
  const r = BASEPLATE_CORNER_RADIUS;
  const cellWidth = columns * cellSize;
  const cellDepth = rows * cellSize;
  const width = cellWidth + extendRightMm;
  const depth = cellDepth + extendBottomMm;
  const cornerRadius = (extended: boolean): number => (extended ? 0 : r);
  const radiusBottomRight = cornerRadius(extendRightMm > 0);
  const radiusTopRight = cornerRadius(extendRightMm > 0 || extendBottomMm > 0);
  const radiusTopLeft = cornerRadius(extendBottomMm > 0);
  const seamTriple = (at: number, room: number): number[] =>
    room >= r ? [at - r, at, at + r] : [at - r, at];
  const bottomSeams: number[] = [];
  for (let step = 1; step < columns; step += 1) {
    bottomSeams.push(...seamTriple(step * cellSize, cellSize));
  }
  if (extendRightMm > 0) bottomSeams.push(...seamTriple(cellWidth, extendRightMm));
  const rightSeams: number[] = [];
  for (let step = 1; step < rows; step += 1) {
    rightSeams.push(...seamTriple(step * cellSize, cellSize));
  }
  if (extendBottomMm > 0) rightSeams.push(...seamTriple(cellDepth, extendBottomMm));
  const topSeams: number[] = [];
  if (extendRightMm > 0) {
    if (extendRightMm >= r) topSeams.push(cellWidth + r);
    topSeams.push(cellWidth, cellWidth - r);
  }
  for (let step = columns - 1; step >= 1; step -= 1) {
    topSeams.push(step * cellSize + r, step * cellSize, step * cellSize - r);
  }
  const leftSeams: number[] = [];
  if (extendBottomMm > 0) {
    if (extendBottomMm >= r) leftSeams.push(cellDepth + r);
    leftSeams.push(cellDepth, cellDepth - r);
  }
  for (let step = rows - 1; step >= 1; step -= 1) {
    leftSeams.push(step * cellSize + r, step * cellSize, step * cellSize - r);
  }
  const corners = roundedCorners(0, 0, width, depth, r);
  const cornerPoints = (index: number, radius: number): Point[] =>
    radius === 0 ? [corners[index].vertex] : arc(corners[index], radius);
  return [
    ...cornerPoints(0, r),
    ...bottomSeams.map((x): Point => [x, 0]),
    ...cornerPoints(1, radiusBottomRight),
    ...rightSeams.map((y): Point => [width, y]),
    ...cornerPoints(2, radiusTopRight),
    ...topSeams.map((x): Point => [x, depth]),
    ...cornerPoints(3, radiusTopLeft),
    ...leftSeams.map((y): Point => [0, y]),
  ];
};


const triangulateAnnulus = (
  builder: MeshBuilder,
  center: Point,
  ring: Point[],
  hole: Point[],
  holeRadius: number,
  z: number,
  facing: readonly [number, number, number]
): void => {
  const angleOf = (p: Point): number => Math.atan2(p[1] - center[1], p[0] - center[0]);
  const start = angleOf(ring[0]);
  const unwrap = (a: number): number => {
    let value = a - start;
    while (value < 0) value += 2 * Math.PI;
    while (value >= 2 * Math.PI) value -= 2 * Math.PI;
    return start + value;
  };
  const ringAngles = ring.map((p) => unwrap(angleOf(p)));
  const orderedHole = hole
    .map(([hx, hy]): Point => [center[0] + hx, center[1] + hy])
    .map((p) => ({ p, a: unwrap(angleOf(p)) }))
    .sort((x, y) => x.a - y.a);
  const holePoints = orderedHole.map((entry) => entry.p);
  const holeAngles = orderedHole.map((entry) => entry.a);
  const atRing = (index: number): Point => ring[index % ring.length];
  const atHole = (index: number): Point => holePoints[index % holePoints.length];
  const segmentClear = (from: Point, to: Point): boolean => {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const lengthSq = dx * dx + dy * dy;
    const t = Math.max(
      0,
      Math.min(1, ((center[0] - from[0]) * dx + (center[1] - from[1]) * dy) / lengthSq)
    );
    const closestX = from[0] + t * dx;
    const closestY = from[1] + t * dy;
    const distSq = (closestX - center[0]) ** 2 + (closestY - center[1]) ** 2;
    return distSq >= (holeRadius - 1e-9) ** 2;
  };
  const degenerate = (a: Point, b: Point, c: Point): boolean =>
    Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) < 1e-12;
  let i = 0;
  let j = 0;
  while (i < ring.length || j < holePoints.length) {
    const nextRing =
      i < ring.length - 1
        ? ringAngles[i + 1]
        : i === ring.length - 1
          ? start + 2 * Math.PI
          : Infinity;
    const nextHole =
      j < holePoints.length - 1
        ? holeAngles[j + 1]
        : j === holePoints.length - 1
          ? start + 2 * Math.PI
          : Infinity;
    const holeClear = j < holePoints.length && segmentClear(atRing(i), atHole(j + 1));
    const ringClear = i < ring.length && segmentClear(atRing(i + 1), atHole(j));
    if (j >= holePoints.length || (ringClear && (!holeClear || nextRing <= nextHole))) {
      if (!degenerate(atRing(i), atRing(i + 1), atHole(j))) {
        builder.triangle(at(atRing(i), z), at(atRing(i + 1), z), at(atHole(j), z), facing);
      }
      i += 1;
    } else {
      if (!degenerate(atRing(i), atHole(j), atHole(j + 1))) {
        builder.triangle(at(atRing(i), z), at(atHole(j), z), at(atHole(j + 1), z), facing);
      }
      j += 1;
    }
  }
};

const holeWall = (
  builder: MeshBuilder,
  center: Point,
  ring: Point[],
  z0: number,
  z1: number
): void => {
  ring.forEach((current, index) => {
    const next = ring[(index + 1) % ring.length];
    builder.quad(
      at(current, z0),
      at(current, z1),
      at(next, z1),
      at(next, z0),
      toward(midpoint(current, next), center)
    );
  });
};

const orderedHolePoints = (center: Point, hole: Point[]): Point[] =>
  hole
    .map(([hx, hy]): Point => [center[0] + hx, center[1] + hy])
    .sort(
      (a, b) =>
        Math.atan2(a[1] - center[1], a[0] - center[0]) -
        Math.atan2(b[1] - center[1], b[0] - center[0])
    );

const fanFace = (
  builder: MeshBuilder,
  center: Point,
  ring: Point[],
  z: number,
  facing: readonly [number, number, number]
): void => {
  ring.forEach((point, index) => {
    builder.triangle(at(center, z), at(point, z), at(ring[(index + 1) % ring.length], z), facing);
  });
};


const triangulateFaceWithHole = (
  builder: MeshBuilder,
  center: Point,
  ring: Point[],
  hole: Point[],
  z: number,
  facing: readonly [number, number, number]
): void => {
  const holePoints = orderedHolePoints(center, hole);
  let outerIndex = 0;
  ring.forEach((point, index) => {
    const distance = (point[0] - center[0]) ** 2 + (point[1] - center[1]) ** 2;
    const best =
      (ring[outerIndex][0] - center[0]) ** 2 + (ring[outerIndex][1] - center[1]) ** 2;
    if (distance > best) outerIndex = index;
  });
  const outerPoint = ring[outerIndex];
  let holeIndex = 0;
  holePoints.forEach((point, index) => {
    const score =
      (point[0] - center[0]) * (outerPoint[0] - center[0]) +
      (point[1] - center[1]) * (outerPoint[1] - center[1]);
    const best =
      (holePoints[holeIndex][0] - center[0]) * (outerPoint[0] - center[0]) +
      (holePoints[holeIndex][1] - center[1]) * (outerPoint[1] - center[1]);
    if (score > best) holeIndex = index;
  });
  const holeClockwise = holePoints.map(
    (_, index) => holePoints[(holeIndex - index + holePoints.length * 2) % holePoints.length]
  );
  const polygon: Point[] = [
    ...ring.slice(0, outerIndex + 1),
    ...holeClockwise,
    holeClockwise[0],
    outerPoint,
    ...ring.slice(outerIndex + 1),
  ];
  const remaining = polygon.map((_, index) => index);
  const turn = (a: Point, b: Point, c: Point): number =>
    (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
  const same = (a: Point, b: Point): boolean =>
    Math.abs(a[0] - b[0]) < 1e-12 && Math.abs(a[1] - b[1]) < 1e-12;
  const inTriangle = (p: Point, a: Point, b: Point, c: Point): boolean => {
    const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
    if (d === 0) return false;
    const w0 = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / d;
    const w1 = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / d;
    const w2 = 1 - w0 - w1;
    return w0 > 1e-9 && w1 > 1e-9 && w2 > 1e-9;
  };
  while (remaining.length > 3) {
    let ear = -1;
    let earTurn = 1e-9;
    for (let index = 0; index < remaining.length; index += 1) {
      const count = remaining.length;
      const prev = polygon[remaining[(index - 1 + count) % count]];
      const current = polygon[remaining[index]];
      const next = polygon[remaining[(index + 1) % count]];
      const candidateTurn = turn(prev, current, next);
      if (candidateTurn <= earTurn) continue;
      let blocked = false;
      for (const other of remaining) {
        const vertex = polygon[other];
        if (same(vertex, prev) || same(vertex, current) || same(vertex, next)) continue;
        if (inTriangle(vertex, prev, current, next)) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        ear = index;
        earTurn = candidateTurn;
      }
    }
    if (ear === -1) throw new Error("Baseplate floor face has no ear");
    const count = remaining.length;
    const prev = polygon[remaining[(ear - 1 + count) % count]];
    const current = polygon[remaining[ear]];
    const next = polygon[remaining[(ear + 1) % count]];
    builder.triangle(at(prev, z), at(current, z), at(next, z), facing);
    remaining.splice(ear, 1);
  }
  builder.triangle(
    at(polygon[remaining[0]], z),
    at(polygon[remaining[1]], z),
    at(polygon[remaining[2]], z),
    facing
  );
};

export const baseplateMesh = (
  columns: number,
  rows: number,
  cellSize: number,
  connectors?: BaseplateConnectors,
  extendRightMm: number = 0,
  extendBottomMm: number = 0,
  floor?: BaseplateFloor
): Mesh => {
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 1 || rows < 1) {
    throw new Error("A baseplate needs a whole number of cells");
  }
  if (cellSize <= 2 * BASEPLATE_CORNER_RADIUS) {
    throw new Error("Baseplate cells are too small for the Gridfinity profile");
  }
  if (!(extendRightMm >= 0) || !(extendBottomMm >= 0)) {
    throw new Error("Baseplate extensions cannot be negative");
  }
  if (extendRightMm > 0 && connectors?.right !== undefined) {
    throw new Error("An extended edge cannot carry a connector");
  }
  if (extendBottomMm > 0 && connectors?.top !== undefined) {
    throw new Error("An extended edge cannot carry a connector");
  }

  const normalizedFloor = normalizeBaseplateFloor(floor);
  const slab = baseplateSlabHeightMm(normalizedFloor);
  const builder = createMeshBuilder();
  const width = columns * cellSize + extendRightMm;
  const depth = rows * cellSize + extendBottomMm;
  const top = unitMath.add(slab, BASEPLATE_HEIGHT);
  const isPlateCorner = ([x, y]: Point) => (x === 0 || x === width) && (y === 0 || y === depth);
  const frames =
    connectors === undefined
      ? []
      : connectorFrames(width, depth, columns, rows, cellSize, connectors);
  const stripKinds = new Map<string, BaseplateConnectorKind>();
  const connectorByCellSide = new Map<string, ConnectorFrame>();
  for (const frame of frames) {
    const column = frame.edge === "right" ? columns - 1 : frame.edge === "left" ? 0 : frame.cell;
    const row = frame.edge === "top" ? rows - 1 : frame.edge === "bottom" ? 0 : frame.cell;
    stripKinds.set(`${column},${row},${frame.side}`, frame.kind);
    connectorByCellSide.set(`${column},${row},${frame.side}`, frame);
  }

  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) {
      const x = column * cellSize;
      const y = row * cellSize;
      const center: Point = [x + cellSize / 2, y + cellSize / 2];
      const corners = roundedCorners(x, y, cellSize, cellSize, BASEPLATE_CORNER_RADIUS);
      const rings = POCKET_PROFILE.map(({ inset }) =>
        corners.map((corner) => arc(corner, BASEPLATE_CORNER_RADIUS - inset))
      );
      const edge = corners.map((corner) => arc(corner, BASEPLATE_CORNER_RADIUS));

      const ringWithNeck = (band: number): Point[] => {
        let flat = rings[band].flat();
        const inset = POCKET_PROFILE[band].inset;
        const sides = [2, 1, 0, 3].filter(
          (candidate) => stripKinds.get(`${column},${row},${candidate}`) !== undefined
        );
        for (const side of sides) {
          const sideKind = stripKinds.get(`${column},${row},${side}`);
          if (sideKind === undefined) continue;
          const { neck } = connectorWidthsMm(cellSize, sideKind);
          const centerU = unitMath.divide(cellSize, 2);
          const origin = corners[side].vertex;
          const tangent = SIDE_TANGENTS[side];
          const inward = SIDE_INWARDS[side];
          const neckPoint = (u: number): Point => [
            unitMath.add(
              unitMath.add(origin[0], unitMath.multiply(tangent[0], u)),
              unitMath.multiply(inward[0], inset)
            ),
            unitMath.add(
              unitMath.add(origin[1], unitMath.multiply(tangent[1], u)),
              unitMath.multiply(inward[1], inset)
            ),
          ];
          const p1 = neckPoint(unitMath.subtract(centerU, unitMath.divide(neck, 2)));
          const p4 = neckPoint(unitMath.add(centerU, unitMath.divide(neck, 2)));
          const at = side === 3 ? 0 : (side + 1) * (ARC_SEGMENTS + 1);
          flat = [...flat.slice(0, at), p1, p4, ...flat.slice(at)];
        }
        return flat;
      };

      for (let band = 0; band < POCKET_PROFILE.length - 1; band += 1) {
        const lower = ringWithNeck(band);
        const upper = ringWithNeck(band + 1);
        const lowerZ = unitMath.add(slab, POCKET_PROFILE[band].z);
        const upperZ = unitMath.add(slab, POCKET_PROFILE[band + 1].z);
        lower.forEach((point, index) => {
          const next = (index + 1) % lower.length;
          builder.quad(
            at(point, lowerZ),
            at(lower[next], lowerZ),
            at(upper[next], upperZ),
            at(upper[index], upperZ),
            toward(midpoint(point, lower[next]), center)
          );
        });
      }

      const pocketFloor = rings[0];
      corners.forEach((corner, index) => {
        const inner = pocketFloor[index];
        const outer = edge[index];
        const following = (index + 1) % corners.length;
        if (isPlateCorner(corner.vertex)) {
          if (slab === 0) {
            for (let step = 0; step < ARC_SEGMENTS; step += 1) {
              builder.quad(
                at(outer[step], 0),
                at(outer[step + 1], 0),
                at(inner[step + 1], 0),
                at(inner[step], 0),
                DOWN
              );
            }
          }
        } else {
          if (slab === 0) {
            builder.triangle(at(corner.vertex, 0), at(outer[0], 0), at(inner[0], 0), DOWN);
          }
          for (let step = 0; step < ARC_SEGMENTS; step += 1) {
            if (slab === 0) {
              builder.triangle(at(corner.vertex, 0), at(inner[step], 0), at(inner[step + 1], 0), DOWN);
            }
            builder.triangle(at(corner.vertex, top), at(outer[step], top), at(outer[step + 1], top), UP);
          }
          if (slab === 0) {
            builder.triangle(
              at(corner.vertex, 0),
              at(inner[ARC_SEGMENTS], 0),
              at(outer[ARC_SEGMENTS], 0),
              DOWN
            );
          }
        }
        const stripKind = stripKinds.get(`${column},${row},${index}`);
        if (slab > 0) {
          return;
        } else if (stripKind === undefined) {
          builder.quad(
            at(outer[ARC_SEGMENTS], 0),
            at(edge[following][0], 0),
            at(pocketFloor[following][0], 0),
            at(inner[ARC_SEGMENTS], 0),
            DOWN
          );
        } else {
          buildFloorStrip(
            builder,
            corner.vertex,
            SIDE_TANGENTS[index],
            SIDE_INWARDS[index],
            cellSize,
            stripKind
          );
        }
      });

      if (slab > 0 && normalizedFloor !== undefined) {
        const r = BASEPLATE_CORNER_RADIUS;
        const cellPolygon: Point[] = [];
        corners.forEach((corner, index) => {
          const following = (index + 1) % corners.length;
          const cornerPoints = isPlateCorner(corner.vertex) ? edge[index] : [corner.vertex];
          cellPolygon.push(...cornerPoints);
          const start = corner.vertex;
          const end = corners[following].vertex;
          const tangent = SIDE_TANGENTS[index];
          const alongPoint = (distance: number): Point => [
            unitMath.add(start[0], unitMath.multiply(tangent[0], distance)),
            unitMath.add(start[1], unitMath.multiply(tangent[1], distance)),
          ];
          const connector = connectorByCellSide.get(`${column},${row},${index}`);
          const candidates: Point[] = [
            alongPoint(r),
            ...(connector === undefined ? [] : connectorPoints(connector)),
            alongPoint(unitMath.subtract(cellSize, r)),
          ];
          candidates.forEach((point) => {
              const last = cellPolygon[cellPolygon.length - 1];
              const nextCorner = isPlateCorner(end) ? edge[following][0] : end;
              const near = (other: Point): boolean =>
                Math.abs(point[0] - other[0]) < 1e-9 && Math.abs(point[1] - other[1]) < 1e-9;
              if (!near(last) && !near(nextCorner)) cellPolygon.push(point);
            });
        });
        const hasConnector = [0, 1, 2, 3].some(
          (side) => connectorByCellSide.has(`${column},${row},${side}`)
        );
        const floorRing = ringWithNeck(0);
        if (normalizedFloor.magnetHoles) {
          const diameter =
            normalizedFloor.magnetDiameter ?? MAGNET_DIAMETER_DEFAULT_MM;
          const thickness = sanitizeMagnetThickness(
            normalizedFloor.magnetThickness ?? MAGNET_THICKNESS_DEFAULT_MM
          );
          fanFace(builder, center, floorRing, slab, UP);
          if (hasConnector) {
            triangulateFaceWithHole(builder, center, cellPolygon, magnetHoleRing(diameter), 0, DOWN);
          } else {
            triangulateAnnulus(
              builder,
              center,
              cellPolygon,
              magnetHoleRing(diameter),
              unitMath.divide(magnetPocketDiameterMm(diameter), 2),
              0,
              DOWN
            );
          }
          const pocketPoints = orderedHolePoints(center, magnetHoleRing(diameter));
          holeWall(builder, center, pocketPoints, 0, thickness);
          fanFace(builder, center, pocketPoints, thickness, DOWN);
        } else {
          const countersinkRing = holeRing(
            unitMath.divide(BASEPLATE_COUNTERSINK_DIAMETER_MM, 2)
          );
          triangulateAnnulus(
            builder,
            center,
            floorRing,
            countersinkRing,
            unitMath.divide(BASEPLATE_COUNTERSINK_DIAMETER_MM, 2),
            slab,
            UP
          );
          const countersinkTop = orderedHolePoints(center, countersinkRing);
          const screwPoints = orderedHolePoints(center, screwHoleRing());
          const countersinkBottomZ = unitMath.subtract(
            slab,
            BASEPLATE_COUNTERSINK_DEPTH_MM
          );
          countersinkTop.forEach((point, index) => {
            const next = (index + 1) % countersinkTop.length;
            const mid = midpoint(point, countersinkTop[next]);
            builder.quad(
              at(point, slab),
              at(countersinkTop[next], slab),
              at(screwPoints[next], countersinkBottomZ),
              at(screwPoints[index], countersinkBottomZ),
              [center[0] - mid[0], center[1] - mid[1], 1]
            );
          });
          holeWall(builder, center, screwPoints, 0, countersinkBottomZ);
          if (hasConnector) {
            triangulateFaceWithHole(builder, center, cellPolygon, screwHoleRing(), 0, DOWN);
          } else {
            triangulateAnnulus(
              builder,
              center,
              cellPolygon,
              screwHoleRing(),
              unitMath.divide(SCREW_HOLE_DIAMETER_MM, 2),
              0,
              DOWN
            );
          }
        }
      }
    }
  }

  const baseRim =
    extendRightMm === 0 && extendBottomMm === 0
      ? outline(width, depth, cellSize)
      : extendedOutline(columns, rows, cellSize, extendRightMm, extendBottomMm);
  if (frames.length === 0) {
    if (slab > 0) {
      rimBand(builder, baseRim, 0, slab);
      rimBand(builder, baseRim, slab, top);
    } else {
      const rim = baseRim;
      const plateCenter: Point = [width / 2, depth / 2];
      rim.forEach((point, index) => {
        const next = rim[(index + 1) % rim.length];
        builder.quad(
          at(point, 0),
          at(next, 0),
          at(next, top),
          at(point, top),
          toward(plateCenter, midpoint(point, next))
        );
      });
    }
  } else {
    let straight = baseRim;
    let detoured = baseRim;
    for (const frame of frames) {
      straight = insertConnectorPoints(straight, frame, false);
      detoured = insertConnectorPoints(detoured, frame, true);
    }
    if (slab > 0) rimBand(builder, detoured, 0, slab);
    rimBand(
      builder,
      detoured,
      slab,
      unitMath.add(slab, CONNECTOR_BAND_HEIGHT_MM)
    );
    rimBand(
      builder,
      straight,
      unitMath.add(slab, CONNECTOR_BAND_HEIGHT_MM),
      top
    );
    for (const frame of frames) {
      const [p1, p2, p3, p4] = connectorPoints(frame);
      const ledgeFacing = frame.kind === "tab" ? UP : DOWN;
      const ledgeZ = unitMath.add(slab, CONNECTOR_BAND_HEIGHT_MM);
      builder.triangle(at(p1, ledgeZ), at(p2, ledgeZ), at(p3, ledgeZ), ledgeFacing);
      builder.triangle(at(p1, ledgeZ), at(p3, ledgeZ), at(p4, ledgeZ), ledgeFacing);
      if (frame.kind === "tab" && slab === 0) {
        builder.triangle(at(p1, 0), at(p2, 0), at(p3, 0), DOWN);
        builder.triangle(at(p1, 0), at(p3, 0), at(p4, 0), DOWN);
      }
    }
  }

  if (extendRightMm > 0 || extendBottomMm > 0) {
    const r = BASEPLATE_CORNER_RADIUS;
    const cellWidth = columns * cellSize;
    const cellDepth = rows * cellSize;
    const rimIndex = (x: number, y: number): number =>
      baseRim.findIndex(
        (point) => Math.abs(point[0] - x) < 1e-9 && Math.abs(point[1] - y) < 1e-9
      );
    const ledgeFace = (polygon: Point[], z: number, facing: typeof UP): void => {
      const center: Point = [
        unitMath.divide(
          polygon.reduce((sum, point) => unitMath.add(sum, point[0]), 0),
          polygon.length
        ),
        unitMath.divide(
          polygon.reduce((sum, point) => unitMath.add(sum, point[1]), 0),
          polygon.length
        ),
      ];
      polygon.forEach((point, index) => {
        const next = polygon[(index + 1) % polygon.length];
        builder.triangle(at(center, z), at(point, z), at(next, z), facing);
      });
    };
    if (extendRightMm > 0) {
      const outer = baseRim.slice(rimIndex(cellWidth, 0), rimIndex(cellWidth, depth) + 1);
      const inner: Point[] = [];
      if (extendBottomMm >= r) inner.push([cellWidth, unitMath.add(cellDepth, r)]);
      if (extendBottomMm > 0) inner.push([cellWidth, cellDepth]);
      inner.push([cellWidth, unitMath.subtract(cellDepth, r)]);
      for (let step = rows - 1; step >= 1; step -= 1) {
        inner.push(
          [cellWidth, unitMath.add(unitMath.multiply(step, cellSize), r)],
          [cellWidth, unitMath.multiply(step, cellSize)],
          [cellWidth, unitMath.subtract(unitMath.multiply(step, cellSize), r)]
        );
      }
      inner.push([cellWidth, r]);
      const polygon = [...outer, ...inner];
      ledgeFace(polygon, top, UP);
      ledgeFace(polygon, 0, DOWN);
    }
    if (extendBottomMm > 0) {
      const outer = baseRim.slice(rimIndex(cellWidth, depth), rimIndex(0, depth) + 1);
      const inner: Point[] = [[0, cellDepth], [r, cellDepth]];
      for (let step = 1; step < columns; step += 1) {
        inner.push(
          [unitMath.subtract(unitMath.multiply(step, cellSize), r), cellDepth],
          [unitMath.multiply(step, cellSize), cellDepth],
          [unitMath.add(unitMath.multiply(step, cellSize), r), cellDepth]
        );
      }
      inner.push([unitMath.subtract(cellWidth, r), cellDepth], [cellWidth, cellDepth]);
      const polygon = [
        ...inner,
        ...(extendBottomMm >= r ? [[cellWidth, unitMath.add(cellDepth, r)] as Point] : []),
        ...outer,
        ...(extendBottomMm >= r ? [[0, unitMath.add(cellDepth, r)] as Point] : []),
      ];
      ledgeFace(polygon, top, UP);
      ledgeFace(polygon, 0, DOWN);
    }
  }

  return builder.build();
};

export const spacerMesh = (width: number, depth: number, height: number = BASEPLATE_HEIGHT): Mesh => {
  if (!(width > 0) || !(depth > 0) || !(height > 0)) {
    throw new Error("A spacer needs a positive width, depth, and height");
  }
  const builder = createMeshBuilder();
  const corners: Point[] = [
    [0, 0],
    [width, 0],
    [width, depth],
    [0, depth],
  ];
  const center: Point = [width / 2, depth / 2];
  builder.quad(at(corners[0], 0), at(corners[1], 0), at(corners[2], 0), at(corners[3], 0), DOWN);
  builder.quad(
    at(corners[0], height),
    at(corners[1], height),
    at(corners[2], height),
    at(corners[3], height),
    UP
  );
  corners.forEach((corner, index) => {
    const next = corners[(index + 1) % corners.length];
    builder.quad(
      at(corner, 0),
      at(next, 0),
      at(next, height),
      at(corner, height),
      toward(center, midpoint(corner, next))
    );
  });
  return builder.build();
};
