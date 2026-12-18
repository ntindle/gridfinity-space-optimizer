import { describe, expect, it } from "vitest";
import {
  TOOL_HOLDER_FLOOR_MM,
  TOOL_HOLDER_WALL_MM,
  outlineAreaMm2,
  sampleToolOutline,
  type ToolOutlineState,
} from "@/utils/toolOutline";
import { meshBounds, meshVolume, type Mesh } from "./mesh";
import { toolHolderMesh, toolHolderStl } from "./toolHolderMesh";

const edgeProblems = (mesh: Mesh): string[] => {
  const directed = new Map<string, number>();
  for (let t = 0; t < mesh.triangles.length; t += 3) {
    const [a, b, c] = mesh.triangles.slice(t, t + 3);
    for (const [from, to] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const key = `${from}>${to}`;
      directed.set(key, (directed.get(key) ?? 0) + 1);
    }
  }
  const problems: string[] = [];
  for (const [key, count] of directed) {
    const [from, to] = key.split(">");
    if (count !== 1) problems.push(`${key} used ${count} times`);
    if (directed.get(`${to}>${from}`) !== 1) {
      problems.push(`${key} has no opposite edge`);
    }
  }
  return problems;
};

const stateWith = (
  points: { x: number; y: number }[],
  holderDepthMm = 20
): ToolOutlineState => ({
  points,
  calibration: {
    points: [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ],
    distanceMm: 100,
  },
  holderDepthMm,
});

const expectClosedTray = (
  state: ToolOutlineState,
  widthMm: number,
  depthMm: number,
  heightMm: number,
  pocketAreaMm2: number,
  pocketDepthMm: number
) => {
  const mesh = toolHolderMesh(state);
  expect(mesh).not.toBeNull();
  if (mesh === null) return;
  expect(edgeProblems(mesh)).toEqual([]);
  expect(meshBounds(mesh)).toEqual({
    min: [0, 0, 0],
    max: [widthMm, depthMm, heightMm],
  });
  const expected = widthMm * depthMm * heightMm - pocketAreaMm2 * pocketDepthMm;
  expect(meshVolume(mesh)).toBeGreaterThan(0);
  expect(Math.abs(meshVolume(mesh) - expected) / expected).toBeLessThan(1e-8);
};

const pocketFloorVertices = (mesh: Mesh): [number, number][] => {
  const vertices: [number, number][] = [];
  for (let index = 0; index < mesh.positions.length; index += 3) {
    if (mesh.positions[index + 2] === TOOL_HOLDER_FLOOR_MM) {
      vertices.push([mesh.positions[index], mesh.positions[index + 1]]);
    }
  }
  return vertices.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
};

describe("toolHolderMesh", () => {
  it("builds a closed tray for the sample outline at 7 by 3 cells", () => {
    const sample = sampleToolOutline();
    const area = outlineAreaMm2(sample.points, 0.5);
    expectClosedTray(sample, 294, 126, 22, area, 20);
  });

  it("builds a closed tray for a triangle outline", () => {
    const triangle = stateWith([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 80 },
    ]);
    expectClosedTray(triangle, 126, 126, 22, 4000, 20);
  });

  it("builds a closed tray for a concave outline", () => {
    const concave = stateWith([
      { x: 0, y: 0 },
      { x: 120, y: 0 },
      { x: 120, y: 40 },
      { x: 40, y: 40 },
      { x: 40, y: 100 },
      { x: 0, y: 100 },
    ]);
    expectClosedTray(concave, 126, 126, 22, 7200, 20);
  });

  it("builds a closed tray for a many-point star outline", () => {
    const points = Array.from({ length: 40 }, (_, index) => {
      const angle = (index / 40) * Math.PI * 2;
      const radius = index % 2 === 0 ? 90 : 45;
      return {
        x: 100 + radius * Math.cos(angle),
        y: 100 + radius * Math.sin(angle),
      };
    });
    const star = stateWith(points, 35);
    const area = outlineAreaMm2(points, 1);
    expectClosedTray(star, 210, 210, 37, area, 35);
  });

  it("accepts outlines traced in either direction and with collinear points", () => {
    const clockwise = stateWith([
      { x: 0, y: 0 },
      { x: 0, y: 60 },
      { x: 50, y: 60 },
      { x: 100, y: 60 },
      { x: 100, y: 0 },
    ]);
    expectClosedTray(clockwise, 126, 84, 22, 6000, 20);
  });

  it("clamps the pocket depth into the tray height", () => {
    const deep = stateWith(
      [
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 60 },
        { x: 0, y: 60 },
      ],
      999
    );
    expectClosedTray(deep, 126, 84, 52, 6000, 50);
  });

  it("returns null for non-exportable, self-intersecting, and degenerate outlines", () => {
    expect(toolHolderMesh(stateWith([]))).toBeNull();
    expect(
      toolHolderMesh(
        stateWith([
          { x: 0, y: 0 },
          { x: 100, y: 100 },
          { x: 100, y: 0 },
          { x: 0, y: 100 },
        ])
      )
    ).toBeNull();
    expect(
      toolHolderMesh(
        stateWith([
          { x: 0, y: 0 },
          { x: 100, y: 0 },
          { x: 200, y: 0 },
        ])
      )
    ).toBeNull();
    expect(
      toolHolderMesh({
        ...stateWith([
          { x: 0, y: 0 },
          { x: 100, y: 0 },
          { x: 0, y: 80 },
        ]),
        calibration: { points: [], distanceMm: 100 },
      })
    ).toBeNull();
    expect(toolHolderStl(stateWith([]))).toBeNull();
  });

  it("centers the pocket with the traced orientation and at least the minimum wall", () => {
    const triangle = stateWith([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 80 },
    ]);
    const mesh = toolHolderMesh(triangle);
    expect(mesh).not.toBeNull();
    if (mesh === null) return;
    const vertices = pocketFloorVertices(mesh);
    expect(vertices).toEqual([
      [13, 23],
      [13, 103],
      [113, 103],
    ]);
    const xs = vertices.map(([x]) => x);
    const ys = vertices.map(([, y]) => y);
    const margins = [
      Math.min(...xs),
      126 - Math.max(...xs),
      Math.min(...ys),
      126 - Math.max(...ys),
    ];
    expect(margins).toEqual([13, 13, 23, 23]);
    for (const margin of margins) {
      expect(margin).toBeGreaterThanOrEqual(TOOL_HOLDER_WALL_MM);
    }
    expect(vertices).not.toContainEqual([113, 23]);

    const exactWall = toolHolderMesh(
      stateWith([
        { x: 0, y: 0 },
        { x: 120, y: 0 },
        { x: 0, y: 36 },
      ])
    );
    expect(exactWall).not.toBeNull();
    if (exactWall === null) return;
    expect(pocketFloorVertices(exactWall)).toEqual([
      [3, 3],
      [3, 39],
      [123, 39],
    ]);
  });

  it("exports a binary STL whose triangle count matches the mesh", () => {
    const sample = sampleToolOutline();
    const mesh = toolHolderMesh(sample);
    const stl = toolHolderStl(sample);
    expect(mesh).not.toBeNull();
    expect(stl).not.toBeNull();
    if (mesh === null || stl === null) return;
    const count = new DataView(stl.buffer).getUint32(80, true);
    expect(count).toBe(mesh.triangles.length / 3);
    expect(stl.length).toBe(84 + count * 50);
  });
});
