import { describe, it, expect } from 'vitest';
import {
  BASEPLATE_HEIGHT,
  baseplateMesh,
  spacerMesh,
} from './gridfinityMesh';
import { baseplateVolumeMm3 } from '@/utils/partVolumes';
import type { BaseplateConnectors } from '@/utils/export/gridfinityProfiles';
import { meshBounds, meshVolume, triangleCount, type Mesh } from './mesh';

const edgeProblems = (mesh: Mesh): string[] => {
  const directed = new Map<string, number>();
  for (let t = 0; t < mesh.triangles.length; t += 3) {
    const [a, b, c] = mesh.triangles.slice(t, t + 3);
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      const key = `${from}>${to}`;
      directed.set(key, (directed.get(key) ?? 0) + 1);
    }
  }
  const problems: string[] = [];
  for (const [key, count] of directed) {
    const [from, to] = key.split('>');
    if (count !== 1) problems.push(`${key} used ${count} times`);
    if (directed.get(`${to}>${from}`) !== 1) problems.push(`${key} has no opposite edge`);
  }
  return problems;
};

describe('baseplateMesh', () => {
  it.each([
    [1, 1, 42],
    [3, 2, 42],
    [1, 4, 42],
    [2, 5, 21],
    [1, 1, 21],
  ])('builds a closed, outward-facing %i × %i plate on a %i mm grid', (columns, rows, cellSize) => {
    const mesh = baseplateMesh(columns, rows, cellSize);
    expect(edgeProblems(mesh)).toEqual([]);
    expect(meshVolume(mesh)).toBeGreaterThan(0);
  });

  it.each([
    [1, 1, 42],
    [3, 2, 42],
    [2, 5, 21],
  ])('matches the Gridfinity profile volume for %i × %i on %i mm', (columns, rows, cellSize) => {
    const volume = meshVolume(baseplateMesh(columns, rows, cellSize));
    const expected = baseplateVolumeMm3(columns, rows, cellSize);
    expect(Math.abs(volume - expected) / expected).toBeLessThan(1e-6);
  });

  it('is a thin frame: about 1.4 cm³ of plastic for one 42 mm cell', () => {
    expect(meshVolume(baseplateMesh(1, 1, 42))).toBeCloseTo(1382, -1);
  });

  it('spans exactly the plate footprint and the 5 mm baseplate height', () => {
    expect(meshBounds(baseplateMesh(3, 2, 42))).toEqual({
      min: [0, 0, 0],
      max: [126, 84, BASEPLATE_HEIGHT],
    });
    expect(meshBounds(baseplateMesh(2, 5, 21))).toEqual({
      min: [0, 0, 0],
      max: [42, 105, BASEPLATE_HEIGHT],
    });
  });

  it('grows with the number of cells, not with the plate size alone', () => {
    const one = triangleCount(baseplateMesh(1, 1, 42));
    const six = triangleCount(baseplateMesh(3, 2, 42));
    expect(six).toBeGreaterThan(5 * one);
    expect(six).toBeLessThan(7 * one);
  });

  it('rejects plates that are not whole cells', () => {
    expect(() => baseplateMesh(0, 2, 42)).toThrow(/whole number of cells/);
    expect(() => baseplateMesh(1.5, 2, 42)).toThrow(/whole number of cells/);
    expect(() => baseplateMesh(1, 1, 8)).toThrow(/too small/);
  });
});

describe('baseplateMesh connectors', () => {
  const cases: [number, number, number, BaseplateConnectors][] = [
    [3, 2, 42, { right: 'tab' }],
    [3, 2, 42, { left: 'recess' }],
    [3, 2, 42, { right: 'tab', left: 'recess', top: 'tab', bottom: 'recess' }],
    [1, 1, 42, { right: 'tab', left: 'recess', top: 'tab', bottom: 'recess' }],
    [2, 5, 21, { right: 'tab', left: 'recess' }],
    [1, 1, 21, { right: 'tab', bottom: 'recess' }],
    [4, 2, 42, { top: 'recess' }],
    [2, 4, 42, { left: 'tab' }],
    [4, 3, 42, { right: 'tab', left: 'recess', top: 'tab', bottom: 'recess' }],
  ];

  it.each(cases)(
    'builds a closed %i × %i plate with connectors on a %i mm grid',
    (columns, rows, cellSize, connectors) => {
      const mesh = baseplateMesh(columns, rows, cellSize, connectors);
      expect(edgeProblems(mesh)).toEqual([]);
      expect(meshVolume(mesh)).toBeGreaterThan(0);
    }
  );

  it.each(cases)(
    'matches the analytic connector volume for %i × %i on %i mm',
    (columns, rows, cellSize, connectors) => {
      const volume = meshVolume(baseplateMesh(columns, rows, cellSize, connectors));
      const expected = baseplateVolumeMm3(columns, rows, cellSize, connectors);
      expect(Math.abs(volume - expected) / expected).toBeLessThan(1e-6);
    }
  );

  it('extends the footprint by the tab protrusion and never by a recess', () => {
    expect(meshBounds(baseplateMesh(3, 2, 42, { right: 'tab' }))).toEqual({
      min: [0, 0, 0],
      max: [128, 84, BASEPLATE_HEIGHT],
    });
    expect(meshBounds(baseplateMesh(3, 2, 42, { left: 'recess' }))).toEqual({
      min: [0, 0, 0],
      max: [126, 84, BASEPLATE_HEIGHT],
    });
    expect(meshBounds(baseplateMesh(2, 4, 42, { left: 'tab' }))).toEqual({
      min: [-2, 0, 0],
      max: [84, 168, BASEPLATE_HEIGHT],
    });
  });

  it('cuts the recess 2 mm into the frame and the tab 2 mm out', () => {
    const recessed = baseplateMesh(3, 2, 42, { left: 'recess' });
    const recessXs = recessed.positions.filter((_, index) => index % 3 === 0);
    expect(Math.min(...recessXs)).toBe(0);
    expect(recessXs).toContain(2);
    const tabbed = baseplateMesh(3, 2, 42, { right: 'tab' });
    const tabXs = tabbed.positions.filter((_, index) => index % 3 === 0);
    expect(Math.max(...tabXs)).toBe(128);
  });

  it('leaves the plain mesh untouched when no connectors are given', () => {
    const plain = baseplateMesh(3, 2, 42);
    const empty = baseplateMesh(3, 2, 42, {});
    expect(triangleCount(empty)).toBe(triangleCount(plain));
    expect(meshVolume(empty)).toBe(meshVolume(plain));
  });
});

describe('baseplateMesh extensions', () => {
  it.each([
    [2, 2, 42, 23.4, 0],
    [3, 1, 42, 0, 12.5],
    [2, 3, 42, 23.4, 41.1],
    [1, 1, 42, 2, 0],
    [2, 5, 21, 4.5, 9],
    [1, 2, 42, 39, 39],
    [8, 6, 42, 4, 0],
    [8, 6, 42, 0, 4],
    [8, 6, 42, 4, 4],
    [2, 2, 42, 3.9, 4.1],
    [2, 5, 21, 4, 4],
    [1, 1, 21, 4, 0],
  ])(
    'builds a closed %i × %i plate with +%f/+%f mm edges on a %i mm grid',
    (columns, rows, cellSize, extendRight, extendBottom) => {
      const mesh = baseplateMesh(columns, rows, cellSize, undefined, extendRight, extendBottom);
      expect(edgeProblems(mesh)).toEqual([]);
      expect(meshVolume(mesh)).toBeGreaterThan(0);
      const bounds = meshBounds(mesh);
      expect(bounds.min).toEqual([0, 0, 0]);
      expect(bounds.max[0]).toBeCloseTo(columns * cellSize + extendRight, 6);
      expect(bounds.max[1]).toBeCloseTo(rows * cellSize + extendBottom, 6);
      expect(bounds.max[2]).toBe(BASEPLATE_HEIGHT);
    }
  );

  it.each([
    [2, 2, 42, 23.4, 0],
    [2, 3, 42, 23.4, 41.1],
    [2, 5, 21, 4.5, 9],
    [8, 6, 42, 4, 4],
    [2, 5, 21, 4, 0],
  ])(
    'matches the analytic volume for %i × %i with extensions',
    (columns, rows, cellSize, extendRight, extendBottom) => {
      const volume = meshVolume(
        baseplateMesh(columns, rows, cellSize, undefined, extendRight, extendBottom)
      );
      const expected = baseplateVolumeMm3(
        columns,
        rows,
        cellSize,
        undefined,
        extendRight,
        extendBottom
      );
      expect(Math.abs(volume - expected) / expected).toBeLessThan(1e-6);
    }
  );

  it('keeps internal connectors closed beside an extension', () => {
    const mesh = baseplateMesh(2, 2, 42, { left: 'recess', bottom: 'recess' }, 23.4, 0);
    expect(edgeProblems(mesh)).toEqual([]);
    expect(meshVolume(mesh)).toBeGreaterThan(0);
    const exact = baseplateMesh(2, 2, 42, { left: 'recess', bottom: 'recess' }, 4, 4);
    expect(edgeProblems(exact)).toEqual([]);
    expect(meshVolume(exact)).toBeGreaterThan(0);
  });

  it('rejects connectors on an extended edge', () => {
    expect(() => baseplateMesh(2, 2, 42, { right: 'tab' }, 10, 0)).toThrow(/extended edge/);
    expect(() => baseplateMesh(2, 2, 42, { top: 'tab' }, 0, 10)).toThrow(/extended edge/);
  });
});

describe('spacerMesh', () => {
  it('is a closed box with the exact spacer volume', () => {
    const mesh = spacerMesh(25.5, 252);
    expect(edgeProblems(mesh)).toEqual([]);
    expect(triangleCount(mesh)).toBe(12);
    expect(meshVolume(mesh)).toBeCloseTo(25.5 * 252 * BASEPLATE_HEIGHT, 6);
    expect(meshBounds(mesh)).toEqual({ min: [0, 0, 0], max: [25.5, 252, BASEPLATE_HEIGHT] });
  });

  it('rejects empty spacers', () => {
    expect(() => spacerMesh(0, 10)).toThrow(/positive/);
  });
});

describe('baseplateMesh floored magnet and screw holes', () => {
  it.each([
    [1, 1, 42, undefined, 0, 0, { magnetHoles: true }],
    [2, 2, 42, undefined, 0, 0, { magnetHoles: true }],
    [2, 5, 21, undefined, 0, 0, { magnetHoles: true, magnetDiameter: 8, magnetThickness: 3 }],
    [1, 1, 42, undefined, 0, 0, { screwHoles: true }],
    [3, 2, 42, undefined, 0, 0, { screwHoles: true }],
    [2, 5, 21, undefined, 0, 0, { screwHoles: true }],
    [3, 2, 42, { right: 'tab', left: 'recess', top: 'tab', bottom: 'recess' }, 0, 0, { magnetHoles: true }],
    [1, 1, 42, { right: 'tab', left: 'recess', top: 'tab', bottom: 'recess' }, 0, 0, { screwHoles: true }],
    [2, 2, 42, undefined, 10.8, 3, { magnetHoles: true }],
    [2, 2, 42, undefined, 3, 10.8, { screwHoles: true }],
    [8, 6, 42, undefined, 4, 4, { magnetHoles: true }],
    [8, 6, 42, undefined, 4, 0, { screwHoles: true }],
    [2, 5, 21, undefined, 4, 4, { magnetHoles: true }],
    [3, 2, 42, { left: 'recess', bottom: 'recess' }, 10, 0, { magnetHoles: true }],
    [3, 2, 42, { left: 'tab', bottom: 'recess' }, 0, 7, { screwHoles: true }],
  ] as const)(
    'builds a closed floored %i × %i plate on a %i mm grid matching analytic volume',
    (columns, rows, cellSize, connectors, extendRight, extendBottom, floor) => {
      const mesh = baseplateMesh(columns, rows, cellSize, connectors, extendRight, extendBottom, floor);
      expect(edgeProblems(mesh)).toEqual([]);
      const expected = baseplateVolumeMm3(columns, rows, cellSize, connectors, extendRight, extendBottom, floor);
      expect(Math.abs(meshVolume(mesh) - expected) / expected).toBeLessThan(1e-6);
    }
  );

  it('adds the slab height and keeps the footprint', () => {
    expect(meshBounds(baseplateMesh(2, 2, 42, undefined, 0, 0, { magnetHoles: true }))).toEqual({
      min: [0, 0, 0],
      max: [84, 84, 7.5],
    });
    expect(meshBounds(baseplateMesh(1, 1, 21, undefined, 0, 0, { magnetHoles: true, magnetDiameter: 4, magnetThickness: 1 })).max[2]).toBe(6.5);
    expect(meshBounds(baseplateMesh(1, 1, 42, undefined, 0, 0, { screwHoles: true })).max[2]).toBe(7.5);
  });

  it('puts the magnet pocket ceiling at the magnet thickness with a 0.5 mm ceiling', () => {
    const mesh = baseplateMesh(1, 1, 42, undefined, 0, 0, { magnetHoles: true });
    const ceiling = mesh.positions.filter((_, index) => index % 3 === 2 && mesh.positions[index] === 2);
    expect(ceiling.length).toBeGreaterThan(0);
    const radii = new Set<string>();
    for (let index = 0; index < mesh.positions.length; index += 3) {
      const [x, y, z] = mesh.positions.slice(index, index + 3);
      if (z === 0 || z === 2) {
        const radius = Math.hypot(x - 21, y - 21);
        if (radius > 0 && radius < 5) radii.add(radius.toFixed(3));
      }
    }
    expect([...radii]).toEqual(['3.100']);
  });

  it('countersinks the screw hole from Ø6 at the pocket floor to Ø3.2', () => {
    const mesh = baseplateMesh(1, 1, 42, undefined, 0, 0, { screwHoles: true });
    const radiiAt = (z: number): string[] => {
      const radii = new Set<string>();
      for (let index = 0; index < mesh.positions.length; index += 3) {
        const [x, y, vertexZ] = mesh.positions.slice(index, index + 3);
        if (vertexZ === z) {
          const radius = Math.hypot(x - 21, y - 21);
          if (radius < 5) radii.add(radius.toFixed(3));
        }
      }
      return [...radii].sort();
    };
    expect(radiiAt(2.5)).toEqual(['3.000']);
    expect(radiiAt(1.1)).toEqual(['1.600']);
    expect(radiiAt(0)).toEqual(['1.600']);
  });

  it('leaves the plain mesh byte-identical when the floor is off and magnets win when both are on', () => {
    const plain = baseplateMesh(2, 2, 42);
    const off = baseplateMesh(2, 2, 42, undefined, 0, 0, { magnetHoles: false, screwHoles: false });
    expect(off.positions).toEqual(plain.positions);
    expect(off.triangles).toEqual(plain.triangles);
    const both = baseplateMesh(1, 1, 42, undefined, 0, 0, { magnetHoles: true, screwHoles: true });
    const magnetsOnly = baseplateMesh(1, 1, 42, undefined, 0, 0, { magnetHoles: true });
    expect(both.positions).toEqual(magnetsOnly.positions);
    expect(both.triangles).toEqual(magnetsOnly.triangles);
  });
});
