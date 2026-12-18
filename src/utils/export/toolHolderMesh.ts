import { unitMath } from "@/services/unitMath";
import {
  TOOL_HOLDER_FLOOR_MM,
  calibrationScaleMmPerPx,
  dedupeOutlinePoints,
  outlineBoundsMm,
  outlinePointsMm,
  toolHolderSize,
  toolOutlineExportable,
  type OutlinePoint,
  type ToolOutlineState,
} from "@/utils/toolOutline";
import { createMeshBuilder, type Mesh, type Vec3 } from "./mesh";
import { meshToStl } from "./stl";

const UP: Vec3 = [0, 0, 1];
const DOWN: Vec3 = [0, 0, -1];

const signedArea2 = (points: OutlinePoint[]): number => {
  let total = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    total += current.x * next.y - next.x * current.y;
  }
  return total;
};

const cross = (a: OutlinePoint, b: OutlinePoint, c: OutlinePoint): number =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

const coincident = (a: OutlinePoint, b: OutlinePoint): boolean =>
  Math.abs(a.x - b.x) <= 1e-9 && Math.abs(a.y - b.y) <= 1e-9;

const stripCollinear = (points: OutlinePoint[], epsilon: number): OutlinePoint[] => {
  let ring = points;
  let changed = true;
  while (changed && ring.length > 3) {
    changed = false;
    const kept: OutlinePoint[] = [];
    for (let index = 0; index < ring.length; index += 1) {
      const previous = ring[(index + ring.length - 1) % ring.length];
      const current = ring[index];
      const next = ring[(index + 1) % ring.length];
      const between =
        (current.x - previous.x) * (current.x - next.x) +
          (current.y - previous.y) * (current.y - next.y) <=
        0;
      if (Math.abs(cross(previous, current, next)) <= epsilon && between) {
        changed = true;
      } else {
        kept.push(current);
      }
    }
    ring = kept;
  }
  return ring;
};

const pointBlocksEar = (
  point: OutlinePoint,
  a: OutlinePoint,
  b: OutlinePoint,
  c: OutlinePoint,
  epsilon: number,
  boundaryBlocks: boolean
): boolean => {
  if (coincident(point, a) || coincident(point, b) || coincident(point, c)) {
    return false;
  }
  const signs = [cross(a, b, point), cross(b, c, point), cross(c, a, point)];
  return boundaryBlocks
    ? signs.every((sign) => sign >= -epsilon)
    : signs.every((sign) => sign > epsilon);
};

const triangulate = (
  ring: OutlinePoint[],
  epsilon: number
): [number, number, number][] | null => {
  if (ring.length < 3 || signedArea2(ring) <= epsilon) return null;
  const remaining = ring.map((_, index) => index);
  const triangles: [number, number, number][] = [];
  const findEar = (boundaryBlocks: boolean): number => {
    for (let position = 0; position < remaining.length; position += 1) {
      const previous = remaining[(position + remaining.length - 1) % remaining.length];
      const current = remaining[position];
      const next = remaining[(position + 1) % remaining.length];
      const a = ring[previous];
      const b = ring[current];
      const c = ring[next];
      if (cross(a, b, c) <= epsilon) continue;
      const blocked = remaining.some(
        (index) =>
          index !== previous &&
          index !== current &&
          index !== next &&
          pointBlocksEar(ring[index], a, b, c, epsilon, boundaryBlocks)
      );
      if (!blocked) return position;
    }
    return -1;
  };
  while (remaining.length > 3) {
    let position = findEar(true);
    if (position < 0) position = findEar(false);
    if (position < 0) return null;
    const previous = remaining[(position + remaining.length - 1) % remaining.length];
    const current = remaining[position];
    const next = remaining[(position + 1) % remaining.length];
    triangles.push([previous, current, next]);
    remaining.splice(position, 1);
  }
  const [a, b, c] = remaining;
  if (cross(ring[a], ring[b], ring[c]) <= epsilon) return null;
  triangles.push([a, b, c]);
  return triangles;
};

export const toolHolderMesh = (state: ToolOutlineState): Mesh | null => {
  if (!toolOutlineExportable(state)) return null;
  const scale = calibrationScaleMmPerPx(state.calibration);
  const size = toolHolderSize(state);
  if (scale === null || size === null) return null;
  const points = dedupeOutlinePoints(state.points);
  const bounds = outlineBoundsMm(points, scale);
  if (bounds === null) return null;
  const offsetX = unitMath.divide(
    unitMath.subtract(size.widthMm, bounds.widthMm),
    2
  );
  const offsetY = unitMath.divide(
    unitMath.subtract(size.depthMm, bounds.heightMm),
    2
  );
  const placed = outlinePointsMm(points, scale).map((point) => ({
    x: unitMath.add(offsetX, point.x),
    y: unitMath.subtract(size.depthMm, unitMath.add(offsetY, point.y)),
  }));
  const epsilon = unitMath.multiply(
    unitMath.multiply(size.widthMm, size.depthMm),
    1e-11
  );
  const deduped = placed.filter(
    (point, index) =>
      index === 0 ||
      Math.abs(point.x - placed[index - 1].x) > 1e-6 ||
      Math.abs(point.y - placed[index - 1].y) > 1e-6
  );
  if (
    deduped.length > 1 &&
    Math.abs(deduped[deduped.length - 1].x - deduped[0].x) <= 1e-6 &&
    Math.abs(deduped[deduped.length - 1].y - deduped[0].y) <= 1e-6
  ) {
    deduped.pop();
  }
  const stripped = stripCollinear(deduped, epsilon);
  if (stripped.length < 3) return null;
  const pocket =
    signedArea2(stripped) > epsilon
      ? stripped
      : signedArea2(stripped) < -epsilon
        ? [...stripped].reverse()
        : null;
  if (pocket === null) return null;
  const width = size.widthMm;
  const depth = size.depthMm;
  const height = size.heightMm;
  const floor = TOOL_HOLDER_FLOOR_MM;
  const outer: OutlinePoint[] = [
    { x: 0, y: 0 },
    { x: width, y: 0 },
    { x: width, y: depth },
    { x: 0, y: depth },
  ];
  const holeClockwise = [...pocket].reverse();
  let bridgeIndex = 0;
  for (let index = 1; index < holeClockwise.length; index += 1) {
    const candidate = holeClockwise[index];
    const best = holeClockwise[bridgeIndex];
    if (candidate.x > best.x || (candidate.x === best.x && candidate.y > best.y)) {
      bridgeIndex = index;
    }
  }
  const corner = outer[2];
  const bridge = holeClockwise[bridgeIndex];
  const holeFromBridge = holeClockwise.map(
    (_, index) => holeClockwise[(bridgeIndex + index) % holeClockwise.length]
  );
  const topRing: OutlinePoint[] = [
    corner,
    outer[3],
    outer[0],
    outer[1],
    corner,
    ...holeFromBridge,
    bridge,
  ];
  const topTriangles = triangulate(topRing, epsilon);
  const floorTriangles = triangulate(pocket, epsilon);
  if (topTriangles === null || floorTriangles === null) return null;
  const builder = createMeshBuilder();
  try {
    builder.quad(
      [0, 0, 0],
      [width, 0, 0],
      [width, depth, 0],
      [0, depth, 0],
      DOWN
    );
    for (let index = 0; index < outer.length; index += 1) {
      const current = outer[index];
      const next = outer[(index + 1) % outer.length];
      builder.quad(
        [current.x, current.y, 0],
        [next.x, next.y, 0],
        [next.x, next.y, height],
        [current.x, current.y, height],
        [next.y - current.y, current.x - next.x, 0]
      );
    }
    for (const [a, b, c] of topTriangles) {
      builder.triangle(
        [topRing[a].x, topRing[a].y, height],
        [topRing[b].x, topRing[b].y, height],
        [topRing[c].x, topRing[c].y, height],
        UP
      );
    }
    for (let index = 0; index < pocket.length; index += 1) {
      const current = pocket[index];
      const next = pocket[(index + 1) % pocket.length];
      builder.quad(
        [current.x, current.y, height],
        [next.x, next.y, height],
        [next.x, next.y, floor],
        [current.x, current.y, floor],
        [current.y - next.y, next.x - current.x, 0]
      );
    }
    for (const [a, b, c] of floorTriangles) {
      builder.triangle(
        [pocket[a].x, pocket[a].y, floor],
        [pocket[b].x, pocket[b].y, floor],
        [pocket[c].x, pocket[c].y, floor],
        UP
      );
    }
  } catch {
    return null;
  }
  return builder.build();
};

export const toolHolderStl = (state: ToolOutlineState): Uint8Array | null => {
  const mesh = toolHolderMesh(state);
  return mesh === null ? null : meshToStl(mesh, "tool holder");
};
