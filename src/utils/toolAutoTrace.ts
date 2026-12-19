import { unitMath } from "@/services/unitMath";
import {
  TOOL_AUTO_TRACE_MAX_TOLERANCE,
  TOOL_AUTO_TRACE_MIN_TOLERANCE,
  TOOL_OUTLINE_MAX_POINTS,
  dedupeOutlinePoints,
  type OutlinePoint,
} from "@/utils/toolOutline";

const MIN_REGION_PIXELS = 25;
const MAX_REGION_FRACTION = 0.85;

export interface AutoTracePixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export type AutoTraceFailure = "too-small" | "too-large" | "degenerate";

export type AutoTraceResult =
  | { ok: true; points: OutlinePoint[]; regionFraction: number }
  | { ok: false; reason: AutoTraceFailure };

const floodFillMask = (
  pixels: AutoTracePixels,
  seedX: number,
  seedY: number,
  tolerance: number
): { mask: Uint8Array; regionPixels: number; minX: number; maxX: number; minY: number; maxY: number } => {
  const { data, width, height } = pixels;
  const mask = new Uint8Array(width * height);
  let seedRedTotal = 0;
  let seedGreenTotal = 0;
  let seedBlueTotal = 0;
  let seedSamples = 0;
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const sampleX = seedX + dx;
      const sampleY = seedY + dy;
      if (sampleX < 0 || sampleX >= width || sampleY < 0 || sampleY >= height) {
        continue;
      }
      const offset = (sampleY * width + sampleX) * 4;
      seedRedTotal += data[offset];
      seedGreenTotal += data[offset + 1];
      seedBlueTotal += data[offset + 2];
      seedSamples += 1;
    }
  }
  const seedRed = seedRedTotal / seedSamples;
  const seedGreen = seedGreenTotal / seedSamples;
  const seedBlue = seedBlueTotal / seedSamples;
  const matches = (index: number): boolean => {
    const offset = index * 4;
    return (
      Math.abs(data[offset] - seedRed) <= tolerance &&
      Math.abs(data[offset + 1] - seedGreen) <= tolerance &&
      Math.abs(data[offset + 2] - seedBlue) <= tolerance
    );
  };
  const stack = [seedY * width + seedX];
  mask[stack[0]] = 1;
  let regionPixels = 0;
  let minX = seedX;
  let maxX = seedX;
  let minY = seedY;
  let maxY = seedY;
  while (stack.length > 0) {
    const index = stack.pop() as number;
    regionPixels += 1;
    const x = index % width;
    const y = (index - x) / width;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (x > 0 && mask[index - 1] === 0 && matches(index - 1)) {
      mask[index - 1] = 1;
      stack.push(index - 1);
    }
    if (x < width - 1 && mask[index + 1] === 0 && matches(index + 1)) {
      mask[index + 1] = 1;
      stack.push(index + 1);
    }
    if (y > 0 && mask[index - width] === 0 && matches(index - width)) {
      mask[index - width] = 1;
      stack.push(index - width);
    }
    if (
      y < height - 1 &&
      mask[index + width] === 0 &&
      matches(index + width)
    ) {
      mask[index + width] = 1;
      stack.push(index + width);
    }
  }
  return { mask, regionPixels, minX, maxX, minY, maxY };
};

const SEGMENTS: Record<number, [string, string][]> = {
  1: [["L", "T"]],
  2: [["T", "R"]],
  3: [["L", "R"]],
  4: [["R", "B"]],
  5: [
    ["L", "T"],
    ["R", "B"],
  ],
  6: [["T", "B"]],
  7: [["L", "B"]],
  8: [["B", "L"]],
  9: [["T", "B"]],
  10: [
    ["T", "R"],
    ["B", "L"],
  ],
  11: [["R", "B"]],
  12: [["L", "R"]],
  13: [["T", "R"]],
  14: [["L", "T"]],
};

const edgePoint = (
  edge: string,
  cellX: number,
  cellY: number
): OutlinePoint => {
  if (edge === "T") return { x: cellX + 0.5, y: cellY };
  if (edge === "R") return { x: cellX + 1, y: cellY + 0.5 };
  if (edge === "B") return { x: cellX + 0.5, y: cellY + 1 };
  return { x: cellX, y: cellY + 0.5 };
};

const pointKey = (point: OutlinePoint): string =>
  `${point.x * 2},${point.y * 2}`;

const signedArea = (points: OutlinePoint[]): number => {
  let total = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    total += current.x * next.y - next.x * current.y;
  }
  return total / 2;
};

const marchingSquaresContour = (
  mask: Uint8Array,
  width: number,
  height: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number }
): OutlinePoint[] => {
  const inside = (x: number, y: number): boolean =>
    x >= 0 && x < width && y >= 0 && y < height && mask[y * width + x] === 1;
  const adjacency = new Map<string, { point: OutlinePoint; next: string[] }>();
  const link = (a: OutlinePoint, b: OutlinePoint) => {
    const keyA = pointKey(a);
    const keyB = pointKey(b);
    if (!adjacency.has(keyA)) adjacency.set(keyA, { point: a, next: [] });
    if (!adjacency.has(keyB)) adjacency.set(keyB, { point: b, next: [] });
    adjacency.get(keyA)?.next.push(keyB);
    adjacency.get(keyB)?.next.push(keyA);
  };
  for (let cellY = bounds.minY - 1; cellY <= bounds.maxY; cellY += 1) {
    for (let cellX = bounds.minX - 1; cellX <= bounds.maxX; cellX += 1) {
      const caseIndex =
        (inside(cellX, cellY) ? 1 : 0) +
        (inside(cellX + 1, cellY) ? 2 : 0) +
        (inside(cellX + 1, cellY + 1) ? 4 : 0) +
        (inside(cellX, cellY + 1) ? 8 : 0);
      const segments = SEGMENTS[caseIndex];
      if (!segments) continue;
      for (const [from, to] of segments) {
        link(edgePoint(from, cellX, cellY), edgePoint(to, cellX, cellY));
      }
    }
  }
  const visited = new Set<string>();
  let largest: OutlinePoint[] = [];
  let largestArea = 0;
  for (const startKey of adjacency.keys()) {
    if (visited.has(startKey)) continue;
    const loop: OutlinePoint[] = [];
    let currentKey: string | null = startKey;
    let previousKey: string | null = null;
    while (currentKey !== null && !visited.has(currentKey)) {
      visited.add(currentKey);
      const node = adjacency.get(currentKey);
      if (!node) break;
      loop.push(node.point);
      const nextKey: string | undefined = node.next.find(
        (candidate) => candidate !== previousKey
      );
      previousKey = currentKey;
      currentKey = nextKey ?? null;
    }
    if (loop.length >= 3) {
      const area = Math.abs(signedArea(loop));
      if (area > largestArea) {
        largestArea = area;
        largest = loop;
      }
    }
  }
  return largest;
};

const crossMagnitude = (
  point: OutlinePoint,
  start: OutlinePoint,
  end: OutlinePoint
): number =>
  Math.abs(
    (end.y - start.y) * point.x -
      (end.x - start.x) * point.y +
      end.x * start.y -
      end.y * start.x
  );

const simplifyChain = (
  points: OutlinePoint[],
  epsilon: number
): OutlinePoint[] => {
  if (points.length <= 2) return points;
  const keep = new Array<boolean>(points.length).fill(false);
  keep[0] = true;
  keep[points.length - 1] = true;
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop() as [number, number];
    const dx = points[end].x - points[start].x;
    const dy = points[end].y - points[start].y;
    let farthest = -1;
    let farthestCross = epsilon * Math.sqrt(dx * dx + dy * dy);
    for (let index = start + 1; index < end; index += 1) {
      const cross = crossMagnitude(points[index], points[start], points[end]);
      if (cross > farthestCross) {
        farthestCross = cross;
        farthest = index;
      }
    }
    if (farthest >= 0) {
      keep[farthest] = true;
      stack.push([start, farthest], [farthest, end]);
    }
  }
  return points.filter((_, index) => keep[index]);
};

const simplifyClosed = (
  points: OutlinePoint[],
  epsilon: number
): OutlinePoint[] => {
  if (points.length <= 3) return points;
  let farthestIndex = 0;
  let farthestDistance = -1;
  for (let index = 1; index < points.length; index += 1) {
    const distance =
      (points[index].x - points[0].x) ** 2 +
      (points[index].y - points[0].y) ** 2;
    if (distance > farthestDistance) {
      farthestDistance = distance;
      farthestIndex = index;
    }
  }
  const firstChain = simplifyChain(points.slice(0, farthestIndex + 1), epsilon);
  const secondChain = simplifyChain(
    [...points.slice(farthestIndex), points[0]],
    epsilon
  );
  return dedupeOutlinePoints([
    ...firstChain.slice(0, -1),
    ...secondChain.slice(0, -1),
  ]);
};

const orientationSign = (
  a: OutlinePoint,
  b: OutlinePoint,
  c: OutlinePoint
): number =>
  (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

const segmentsCross = (
  p1: OutlinePoint,
  p2: OutlinePoint,
  p3: OutlinePoint,
  p4: OutlinePoint
): boolean => {
  const d1 = orientationSign(p3, p4, p1);
  const d2 = orientationSign(p3, p4, p2);
  const d3 = orientationSign(p1, p2, p3);
  const d4 = orientationSign(p1, p2, p4);
  return (
    ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
    ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
  );
};

const selfIntersects = (points: OutlinePoint[]): boolean => {
  for (let first = 0; first < points.length; first += 1) {
    const firstNext = (first + 1) % points.length;
    for (let second = first + 1; second < points.length; second += 1) {
      const secondNext = (second + 1) % points.length;
      if (
        second === firstNext ||
        first === secondNext ||
        first === second ||
        firstNext === secondNext
      ) {
        continue;
      }
      if (
        segmentsCross(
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

export const autoTraceOutline = (
  pixels: AutoTracePixels,
  seed: OutlinePoint,
  tolerance: number
): AutoTraceResult => {
  const { width, height, data } = pixels;
  if (
    width <= 0 ||
    height <= 0 ||
    data.length < width * height * 4 ||
    !Number.isFinite(seed.x) ||
    !Number.isFinite(seed.y) ||
    !Number.isFinite(tolerance)
  ) {
    return { ok: false, reason: "degenerate" };
  }
  const clampedTolerance = unitMath.min(
    TOOL_AUTO_TRACE_MAX_TOLERANCE,
    unitMath.max(TOOL_AUTO_TRACE_MIN_TOLERANCE, tolerance)
  );
  const seedX = unitMath.min(
    width - 1,
    unitMath.max(0, unitMath.floor(seed.x))
  );
  const seedY = unitMath.min(
    height - 1,
    unitMath.max(0, unitMath.floor(seed.y))
  );
  const { mask, regionPixels, minX, maxX, minY, maxY } = floodFillMask(
    pixels,
    seedX,
    seedY,
    clampedTolerance
  );
  const regionFraction = unitMath.divide(
    regionPixels,
    unitMath.multiply(width, height)
  );
  if (regionPixels < MIN_REGION_PIXELS) {
    return { ok: false, reason: "too-small" };
  }
  if (
    regionFraction > MAX_REGION_FRACTION ||
    (minX === 0 && maxX === width - 1 && minY === 0 && maxY === height - 1)
  ) {
    return { ok: false, reason: "too-large" };
  }
  const contour = marchingSquaresContour(mask, width, height, {
    minX,
    maxX,
    minY,
    maxY,
  });
  if (contour.length < 3 || Math.abs(signedArea(contour)) <= 0) {
    return { ok: false, reason: "degenerate" };
  }
  let epsilon = unitMath.max(
    1,
    unitMath.divide(unitMath.min(width, height), 300)
  );
  let simplified = simplifyClosed(contour, epsilon);
  for (
    let attempt = 0;
    attempt < 24 && simplified.length > TOOL_OUTLINE_MAX_POINTS;
    attempt += 1
  ) {
    epsilon = unitMath.multiply(epsilon, 1.5);
    simplified = simplifyClosed(contour, epsilon);
  }
  for (
    let attempt = 0;
    attempt < 8 &&
    simplified.length >= 4 &&
    selfIntersects(simplified);
    attempt += 1
  ) {
    epsilon = unitMath.divide(epsilon, 2);
    simplified = simplifyClosed(contour, epsilon);
    if (simplified.length > TOOL_OUTLINE_MAX_POINTS) {
      return { ok: false, reason: "degenerate" };
    }
  }
  const points = dedupeOutlinePoints(
    simplified.map((point) => ({
      x: unitMath.round(point.x, 1),
      y: unitMath.round(point.y, 1),
    }))
  );
  if (
    points.length < 3 ||
    points.length > TOOL_OUTLINE_MAX_POINTS ||
    Math.abs(signedArea(points)) <= 0 ||
    selfIntersects(points)
  ) {
    return { ok: false, reason: "degenerate" };
  }
  return { ok: true, points, regionFraction };
};
