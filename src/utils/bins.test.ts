import { describe, it, expect } from 'vitest';
import { calculateGrids } from './gridfinityUtils';
import {
  BIN_HEIGHT_UNIT_MM,
  FOAM_POCKET_DEPTH_MAX_MM,
  FOAM_POCKET_DEPTH_MIN_MM,
  MAX_BIN_HEIGHT,
  MAX_LABEL_LENGTH,
  MIN_BIN_HEIGHT,
  STACKING_LIP_HEIGHT_MM,
  binGroupCount,
  binIssues,
  binOuterSize,
  binSizeLabel,
  binTotalHeight,
  canPlace,
  cellAt,
  clampStackedFootprint,
  dividerPositionsText,
  effectiveDividerPositions,
  effectiveFoamPocketDepthMm,
  evenDividerPositions,
  fillEmpty,
  findFreeSpot,
  fitsBed,
  gridCells,
  groupBins,
  holderLayout,
  indexCells,
  formatMagnetMm,
  isCustomDividerPositions,
  isDefaultMagnetSize,
  magnetPocketDiameterMm,
  maxBinHeight,
  printableStackedLayers,
  rotateBin,
  sanitizeBins,
  sanitizeDividerCount,
  sanitizeDividerPositions,
  sanitizeFoamPocketDepthMm,
  sanitizeMagnetDiameter,
  sanitizeMagnetThickness,
  sanitizeStackedHeight,
  stackedFootprintOf,
  stackedFifthFootprintOf,
  stackedFifthHeightOf,
  stackedFourthFootprintOf,
  stackedFourthHeightOf,
  stackedThirdFootprintOf,
  stackedLayerHeights,
  stackedThirdHeightOf,
  stackedTotalHeightMm,
  snapMove,
  snapResize,
  spanRect,
  tileSize,
} from './bins';
import type { Bin } from '@/types';

const A1 = { x: 256, y: 256, z: 256 };
const fullLayout = calculateGrids({ width: 22.5, height: 16.5 }, A1, false, false).layout;
const halfLayout = calculateGrids({ width: 22.5, height: 16.5 }, A1, true, false).layout;
const gapLayout = calculateGrids({ width: 22.5, height: 16.5 }, A1, false, true).layout;

const bin = (overrides: Partial<Bin> = {}): Bin => ({
  id: 'b1',
  x: 0,
  y: 0,
  width: 42,
  depth: 42,
  height: 3,
  label: '',
  ...overrides,
});

describe('gridCells', () => {
  it('lists every 42 mm cell under the baseplates, row by row', () => {
    const cells = gridCells(fullLayout);
    expect(cells).toHaveLength(13 * 9);
    expect(cells.every((cell) => cell.size === 42)).toBe(true);
    expect(cells.slice(0, 2)).toEqual([
      { x: 0, y: 0, size: 42 },
      { x: 42, y: 0, size: 42 },
    ]);
    expect(cells[13]).toEqual({ x: 0, y: 42, size: 42 });
  });

  it('uses 21 mm cells on a half-size grid', () => {
    const cells = gridCells(halfLayout);
    expect(cells).toHaveLength(27 * 19);
    expect(new Set(cells.map((cell) => cell.size))).toEqual(new Set([21]));
  });

  it('adds 21 mm cells where half-size baseplates fill the gaps', () => {
    const sizes = gridCells(gapLayout).map((cell) => cell.size);
    expect(sizes.filter((size) => size === 42)).toHaveLength(13 * 9);
    expect(sizes.filter((size) => size === 21).length).toBeGreaterThan(0);
  });
});

describe('placing bins', () => {
  const cells = gridCells(fullLayout);
  const index = indexCells(cells);

  it('finds the cell under a point', () => {
    expect(cellAt(index, 50, 10)).toEqual({ x: 42, y: 0, size: 42 });
    expect(cellAt(index, 560, 10)).toBeNull();
  });

  it('only accepts rectangles tiled by whole cells', () => {
    expect(tileSize(index, { x: 0, y: 0, width: 84, depth: 42 })).toBe(42);
    expect(tileSize(index, { x: 21, y: 0, width: 42, depth: 42 })).toBeNull();
    expect(tileSize(index, { x: 504, y: 0, width: 84, depth: 42 })).toBeNull();
    expect(tileSize(index, { x: 0, y: 0, width: 63, depth: 42 })).toBeNull();
  });

  it('allows half-size bins on half-size cells only', () => {
    const gapIndex = indexCells(gridCells(gapLayout));
    expect(tileSize(gapIndex, { x: 546, y: 0, width: 21, depth: 42 })).toBe(21);
    expect(tileSize(gapIndex, { x: 525, y: 0, width: 42, depth: 42 })).toBeNull();
  });

  it('refuses overlaps', () => {
    const placed = [bin({ width: 84 })];
    expect(canPlace({ x: 42, y: 0, width: 42, depth: 42 }, index, placed)).toBe(false);
    expect(canPlace({ x: 84, y: 0, width: 42, depth: 42 }, index, placed)).toBe(true);
    expect(canPlace({ x: 0, y: 0, width: 84, depth: 42 }, index, placed, 'b1')).toBe(true);
  });

  it('flags bins that fall off the grid or overlap an earlier bin', () => {
    const issues = binIssues(
      [bin(), bin({ id: 'b2', x: 0 }), bin({ id: 'b3', x: 546 }), bin({ id: 'b4', x: 42 })],
      index
    );
    expect([...issues]).toEqual([
      ['b2', 'overlap'],
      ['b3', 'off-grid'],
    ]);
  });

  it('accepts bins that fit the bed diagonally', () => {
    const bed = { width: 180, depth: 180 };
    expect(fitsBed({ width: 210, depth: 42 }, bed)).toBe(true);
    expect(fitsBed({ width: 42, depth: 210 }, bed)).toBe(true);
    expect(fitsBed({ width: 252, depth: 42 }, bed)).toBe(false);
    const issues = binIssues([bin({ width: 210 }), bin({ id: 'b2', x: 210, width: 252 })], index, {
      ...bed,
      height: 10,
    });
    expect([...issues]).toEqual([['b2', 'too-big']]);
  });

  it('finds the first free spot, row by row', () => {
    expect(findFreeSpot(cells, index, [bin({ width: 84 })], 42, 42)).toEqual({ x: 84, y: 0 });
    expect(findFreeSpot(cells, index, [bin({ width: 546, depth: 378 })], 42, 42)).toBeNull();
  });

  it('fills the empty cells with copies of a bin', () => {
    let next = 0;
    const added = fillEmpty(
      cells,
      index,
      [bin({ width: 546, depth: 336 })],
      { width: 84, depth: 42, height: 4, label: 'Screws' },
      () => `n${(next += 1)}`
    );
    expect(added).toHaveLength(6);
    expect(added[0]).toEqual({ id: 'n1', x: 0, y: 336, width: 84, depth: 42, height: 4, label: 'Screws' });
    expect(added[added.length - 1]).toMatchObject({ x: 420, y: 336 });
  });

  it('snaps a dragged bin to the nearest cell and says whether it fits', () => {
    const others = [bin({ id: 'other', x: 126 })];
    expect(snapMove(index, others, bin(), 50, 18)).toEqual({ x: 42, y: 0, width: 42, depth: 42, valid: true });
    expect(snapMove(index, others, bin(), 120, 0)).toMatchObject({ x: 126, valid: false });
  });

  it('snaps half-size bins to the 21 mm grid', () => {
    const halfIndex = indexCells(gridCells(halfLayout));
    const small = bin({ width: 21, depth: 21 });
    expect(snapMove(halfIndex, [], small, 30, 12)).toMatchObject({ x: 21, y: 21, valid: true });
  });

  it('resizes in whole cells, never below one cell', () => {
    expect(snapResize(index, [], bin(), 100, 10)).toEqual({ x: 0, y: 0, width: 84, depth: 42, valid: true });
    expect(snapResize(index, [bin({ id: 'other', x: 84 })], bin(), 130, 42)).toMatchObject({ valid: false });
  });

  it('spans two cells in either order', () => {
    const a = { x: 84, y: 42, size: 42 };
    const b = { x: 0, y: 0, size: 42 };
    expect(spanRect(a, b)).toEqual({ x: 0, y: 0, width: 126, depth: 84 });
    expect(spanRect(b, a)).toEqual({ x: 0, y: 0, width: 126, depth: 84 });
  });
});

describe('bin sizes', () => {
  it('names a bin by its grid units', () => {
    expect(binSizeLabel({ width: 84, depth: 42 })).toBe('2 × 1');
    expect(binSizeLabel({ width: 21, depth: 42 })).toBe('0.5 × 1');
  });

  it('adds the stacking lip to the 7 mm units', () => {
    expect(STACKING_LIP_HEIGHT_MM).toBeCloseTo(3.5515, 4);
    expect(binTotalHeight(3)).toBeCloseTo(24.5515, 4);
    expect(binOuterSize({ width: 84, depth: 42, height: 6 })).toEqual({
      width: 83.5,
      depth: 41.5,
      height: binTotalHeight(6),
    });
  });

  it('caps the height by the printer and by the drawer-friendly maximum', () => {
    expect(maxBinHeight(256)).toBe(MAX_BIN_HEIGHT);
    expect(maxBinHeight(50)).toBe(6);
  });

  it('reserves the label-tab allowance above the lip when tabs are on', () => {
    expect(maxBinHeight(50, true)).toBe(4);
    expect(maxBinHeight(256, true)).toBe(MAX_BIN_HEIGHT);
    const index = indexCells(gridCells(fullLayout));
    const bed = { width: 256, depth: 256 };
    const tall = [bin({ height: 6 })];
    expect(binIssues(tall, index, { ...bed, height: maxBinHeight(50) }).size).toBe(0);
    expect([...binIssues(tall, index, { ...bed, height: maxBinHeight(50, true) })]).toEqual([
      ['b1', 'too-tall'],
    ]);
  });
});

describe('groupBins', () => {
  const index = indexCells(gridCells(fullLayout));

  it('treats a turned bin as the same part and skips bins with problems', () => {
    const groups = groupBins(
      [
        bin({ id: 'a', width: 84 }),
        bin({ id: 'b', x: 84, depth: 84 }),
        bin({ id: 'c', x: 126, height: 6 }),
        bin({ id: 'd', x: 546 }),
      ],
      index
    );
    expect(groups.map((group) => [group.key, group.bins.map((item) => item.id)])).toEqual([
      ['bin:42:84x42x3', ['a', 'b']],
      ['bin:42:42x42x6', ['c']],
    ]);
  });

  it('splits same-footprint bins by custom divider positions and merges identical ones', () => {
    const groups = groupBins(
      [
        bin({ id: 'a', width: 84 }),
        bin({ id: 'b', x: 84, width: 84, dividerPositions: [0.25] }),
        bin({ id: 'c', x: 168, width: 84, dividerPositions: [0.25] }),
        bin({ id: 'd', x: 252, width: 84, dividerPositions: [0.75] }),
      ],
      index,
      undefined,
      1
    );
    expect(groups.map((group) => [group.key, group.bins.map((item) => item.id)])).toEqual([
      ['bin:42:84x42x3', ['a']],
      ['bin:42:84x42x3:25', ['b', 'c']],
      ['bin:42:84x42x3:75', ['d']],
    ]);
    expect(groups[1].dividerPositions).toEqual([0.25]);
    expect(groups[0].dividerPositions).toBeUndefined();
  });

  it('splits same-footprint bins by holder and merges identical holders', () => {
    const groups = groupBins(
      [
        bin({ id: 'a', width: 84 }),
        bin({ id: 'b', x: 84, width: 84, holder: 'aa' }),
        bin({ id: 'c', x: 168, width: 84, holder: 'aa' }),
        bin({ id: 'd', x: 252, width: 84, holder: 'sd' }),
      ],
      index
    );
    expect(groups.map((group) => [group.key, group.bins.map((item) => item.id)])).toEqual([
      ['bin:42:84x42x3', ['a']],
      ['bin:42:84x42x3:holder-aa', ['b', 'c']],
      ['bin:42:84x42x3:holder-sd', ['d']],
    ]);
    expect(groups[1].holder).toBe('aa');
    expect(groups[0].holder).toBeUndefined();
  });

  it('ignores custom divider positions on holder bins when grouping', () => {
    const groups = groupBins(
      [
        bin({ id: 'a', width: 84, holder: 'aa', dividerPositions: [0.25] }),
        bin({ id: 'b', x: 84, width: 84, holder: 'aa' }),
      ],
      index,
      undefined,
      1
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe('bin:42:84x42x3:holder-aa');
    expect(groups[0].bins.map((item) => item.id)).toEqual(['a', 'b']);
    expect(groups[0].dividerPositions).toBeUndefined();
    expect(groups[0].holder).toBe('aa');
  });

  it('keeps default bins in one group when the count is zero', () => {
    const groups = groupBins(
      [
        bin({ id: 'a', width: 84 }),
        bin({ id: 'b', x: 84, width: 84, dividerPositions: [0.25] }),
      ],
      index,
      undefined,
      0
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].bins.map((item) => item.id)).toEqual(['a', 'b']);
  });

  it('ignores foam pocket depths when grouping', () => {
    const groups = groupBins(
      [
        bin({ id: 'a', width: 84 }),
        bin({ id: 'b', x: 84, width: 84, foamPocketDepthMm: 10 }),
        bin({ id: 'c', x: 168, width: 84, foamPocketDepthMm: 60 }),
      ],
      index
    );
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe('bin:42:84x42x3');
    expect(groups[0].bins.map((item) => item.id)).toEqual(['a', 'b', 'c']);
  });

  it('adds one plain stacked bin to the group matching its height and footprint', () => {
    const groups = groupBins(
      [
        bin({ id: 'a', width: 84, stackedHeight: 2 }),
        bin({ id: 'b', x: 84, width: 84, height: 2 }),
      ],
      index
    );
    expect(groups.map((group) => [group.key, group.bins.map((item) => item.id), group.stackedCount])).toEqual([
      ['bin:42:84x42x3', ['a'], undefined],
      ['bin:42:84x42x2', ['b'], 1],
    ]);
    expect(binGroupCount(groups[1])).toBe(2);
  });

  it('creates a stacked-only group when no placed bin matches the stacked height', () => {
    const groups = groupBins([bin({ id: 'a', width: 84, stackedHeight: 2 })], index);
    expect(groups.map((group) => [group.key, group.bins.length, group.stackedCount])).toEqual([
      ['bin:42:84x42x3', 1, undefined],
      ['bin:42:84x42x2', 0, 1],
    ]);
    expect(binGroupCount(groups[1])).toBe(1);
  });

  it('does not inherit the base bin holder or custom divider positions', () => {
    const holderGroups = groupBins(
      [bin({ id: 'a', width: 84, holder: 'aa', stackedHeight: 2 })],
      index
    );
    const stackedHolder = holderGroups.find((group) => group.height === 2);
    expect(stackedHolder?.holder).toBeUndefined();
    expect(stackedHolder?.stackedCount).toBe(1);
    const dividerGroups = groupBins(
      [bin({ id: 'a', width: 84, dividerPositions: [0.25], stackedHeight: 2 })],
      index,
      undefined,
      1
    );
    const stackedDivider = dividerGroups.find((group) => group.height === 2);
    expect(stackedDivider?.key).toBe('bin:42:84x42x2');
    expect(stackedDivider?.dividerPositions).toBeUndefined();
  });

  it('ignores stacked heights while label tabs or scoop are on', () => {
    const bins = [bin({ id: 'a', width: 84, stackedHeight: 2 })];
    for (const options of [{ labelTabs: true }, { scoop: true }]) {
      const groups = groupBins(bins, index, undefined, 0, options);
      expect(groups).toHaveLength(1);
      expect(groups[0].stackedCount).toBeUndefined();
    }
  });

  it('ignores invalid and too-tall stacked heights', () => {
    const invalid = groupBins(
      [bin({ id: 'a', width: 84, stackedHeight: Number.NaN })],
      index
    );
    expect(invalid).toHaveLength(1);
    const tooTall = groupBins(
      [bin({ id: 'a', width: 84, stackedHeight: 5 })],
      index,
      { width: 256, depth: 256, height: 3 }
    );
    expect(tooTall).toHaveLength(1);
    expect(tooTall[0].stackedCount).toBeUndefined();
  });

  it('suppresses layers above a too-tall stacked layer', () => {
    const limits = { width: 256, depth: 256, height: 3 };
    const thirdTooTall = groupBins(
      [
        bin({
          id: 'a',
          width: 168,
          stackedHeight: 2,
          stackedThirdHeight: 20,
          stackedFourthHeight: 2,
          stackedColumns: 3,
          stackedThirdColumns: 2,
          stackedFourthColumns: 1,
        }),
      ],
      index,
      limits
    );
    expect(thirdTooTall.map((group) => group.key)).toEqual([
      'bin:42:168x42x3',
      'bin:42:126x42x2',
    ]);
    const secondTooTall = groupBins(
      [
        bin({
          id: 'a',
          width: 168,
          stackedHeight: 20,
          stackedThirdHeight: 2,
          stackedFourthHeight: 2,
          stackedColumns: 3,
          stackedThirdColumns: 2,
          stackedFourthColumns: 1,
        }),
      ],
      index,
      limits
    );
    expect(secondTooTall.map((group) => group.key)).toEqual(['bin:42:168x42x3']);
    const allFit = groupBins(
      [
        bin({
          id: 'a',
          width: 168,
          stackedHeight: 2,
          stackedThirdHeight: 3,
          stackedFourthHeight: 2,
          stackedColumns: 3,
          stackedThirdColumns: 2,
          stackedFourthColumns: 1,
        }),
      ],
      index,
      limits
    );
    expect(allFit.map((group) => group.key)).toEqual([
      'bin:42:168x42x3',
      'bin:42:126x42x2',
      'bin:42:84x42x3',
      'bin:42:42x42x2',
    ]);
  });

  it('adds both stacked layers of a three-layer stack to their groups', () => {
    const groups = groupBins(
      [bin({ id: 'a', width: 84, stackedHeight: 3, stackedThirdHeight: 2 })],
      index
    );
    expect(groups.map((group) => [group.key, group.bins.length, group.stackedCount])).toEqual([
      ['bin:42:84x42x3', 1, 1],
      ['bin:42:84x42x2', 0, 1],
    ]);
    expect(groups.reduce((sum, group) => sum + binGroupCount(group), 0)).toBe(3);
  });

  it('adds all stacked layers of a four-layer stack to their groups', () => {
    const groups = groupBins(
      [
        bin({
          id: 'a',
          width: 84,
          stackedHeight: 3,
          stackedThirdHeight: 2,
          stackedFourthHeight: 4,
        }),
      ],
      index
    );
    expect(groups.map((group) => [group.key, group.bins.length, group.stackedCount])).toEqual([
      ['bin:42:84x42x4', 0, 1],
      ['bin:42:84x42x3', 1, 1],
      ['bin:42:84x42x2', 0, 1],
    ]);
    expect(groups.reduce((sum, group) => sum + binGroupCount(group), 0)).toBe(4);
    const orphan = groupBins(
      [bin({ id: 'a', width: 84, stackedHeight: 3, stackedFourthHeight: 2 })],
      index
    );
    expect(orphan.reduce((sum, group) => sum + binGroupCount(group), 0)).toBe(2);
    const blocked = groupBins(
      [
        bin({
          id: 'a',
          width: 84,
          stackedHeight: 3,
          stackedThirdHeight: 2,
          stackedFourthHeight: 4,
        }),
      ],
      index,
      undefined,
      0,
      { scoop: true }
    );
    expect(blocked).toHaveLength(1);
    expect(blocked[0].stackedCount).toBeUndefined();
  });

  it('adds all stacked layers of a five-layer stack and drops an orphan fifth', () => {
    const groups = groupBins(
      [
        bin({
          id: 'a',
          width: 84,
          stackedHeight: 3,
          stackedThirdHeight: 2,
          stackedFourthHeight: 4,
          stackedFifthHeight: 5,
        }),
      ],
      index
    );
    expect(groups.reduce((sum, group) => sum + binGroupCount(group), 0)).toBe(5);
    expect(groups.map((group) => group.key)).toContain('bin:42:84x42x5');
    const orphan = groupBins(
      [bin({ id: 'a', width: 84, stackedHeight: 3, stackedThirdHeight: 2, stackedFifthHeight: 2 })],
      index
    );
    expect(orphan.reduce((sum, group) => sum + binGroupCount(group), 0)).toBe(3);
    const fourthTooTall = groupBins(
      [
        bin({
          id: 'a',
          width: 84,
          stackedHeight: 2,
          stackedThirdHeight: 2,
          stackedFourthHeight: 9,
          stackedFifthHeight: 2,
        }),
      ],
      index,
      { width: 256, depth: 256, height: 3 }
    );
    expect(fourthTooTall.reduce((sum, group) => sum + binGroupCount(group), 0)).toBe(3);
  });

  it('drops only the too-tall fourth layer when it exceeds the height limit', () => {
    const groups = groupBins(
      [
        bin({
          id: 'a',
          width: 84,
          stackedHeight: 2,
          stackedThirdHeight: 2,
          stackedFourthHeight: 5,
        }),
      ],
      index,
      { width: 256, depth: 256, height: 3 }
    );
    expect(groups.reduce((sum, group) => sum + binGroupCount(group), 0)).toBe(3);
    expect(groups.map((group) => group.key)).not.toContain('bin:42:84x42x5');
  });

  it('ignores a third layer without a second layer and while stacking is blocked', () => {
    const orphan = groupBins([bin({ id: 'a', width: 84, stackedThirdHeight: 2 })], index);
    expect(orphan).toHaveLength(1);
    expect(orphan[0].stackedCount).toBeUndefined();
    const blocked = groupBins(
      [bin({ id: 'a', width: 84, stackedHeight: 3, stackedThirdHeight: 2 })],
      index,
      undefined,
      0,
      { labelTabs: true }
    );
    expect(blocked).toHaveLength(1);
    expect(blocked[0].stackedCount).toBeUndefined();
  });

  it('drops only the too-tall third layer when it exceeds the height limit', () => {
    const groups = groupBins(
      [bin({ id: 'a', width: 84, stackedHeight: 2, stackedThirdHeight: 5 })],
      index,
      { width: 256, depth: 256, height: 3 }
    );
    expect(groups.map((group) => [group.key, group.stackedCount])).toEqual([
      ['bin:42:84x42x3', undefined],
      ['bin:42:84x42x2', 1],
    ]);
  });

  it('groups stacked bins on half-size grids by their half-grid footprint', () => {
    const halfIndex = indexCells(gridCells(halfLayout));
    const groups = groupBins(
      [bin({ id: 'a', width: 21, depth: 21, stackedHeight: 2 })],
      halfIndex
    );
    expect(groups.map((group) => [group.key, group.cellSize, group.stackedCount])).toEqual([
      ['bin:21:21x21x3', 21, undefined],
      ['bin:21:21x21x2', 21, 1],
    ]);
  });
});

describe('stacked bins', () => {
  it('clamps stacked heights to whole units in range and drops non-numbers', () => {
    expect(sanitizeStackedHeight(2)).toBe(MIN_BIN_HEIGHT);
    expect(sanitizeStackedHeight(20)).toBe(MAX_BIN_HEIGHT);
    expect(sanitizeStackedHeight(999)).toBe(MAX_BIN_HEIGHT);
    expect(sanitizeStackedHeight(-5)).toBe(MIN_BIN_HEIGHT);
    expect(sanitizeStackedHeight(3.6)).toBe(4);
    expect(sanitizeStackedHeight(Number.NaN)).toBeUndefined();
    expect(sanitizeStackedHeight(Number.POSITIVE_INFINITY)).toBeUndefined();
    expect(sanitizeStackedHeight('3')).toBeUndefined();
    expect(sanitizeStackedHeight(undefined)).toBeUndefined();
  });

  it('measures the combined stacked height with one stacking lip', () => {
    expect(stackedTotalHeightMm(bin({ height: 3 }))).toBe(binTotalHeight(3));
    expect(stackedTotalHeightMm(bin({ height: 3, stackedHeight: 2 }))).toBeCloseTo(
      5 * BIN_HEIGHT_UNIT_MM + STACKING_LIP_HEIGHT_MM
    );
    expect(stackedTotalHeightMm(bin({ height: 3, stackedHeight: 999 }))).toBeCloseTo(
      23 * BIN_HEIGHT_UNIT_MM + STACKING_LIP_HEIGHT_MM
    );
  });

  it('measures a three-layer stack with one stacking lip', () => {
    expect(
      stackedTotalHeightMm(bin({ height: 3, stackedHeight: 3, stackedThirdHeight: 2 }))
    ).toBeCloseTo(8 * BIN_HEIGHT_UNIT_MM + STACKING_LIP_HEIGHT_MM);
    expect(
      stackedTotalHeightMm(bin({ height: 3, stackedThirdHeight: 2 }))
    ).toBe(binTotalHeight(3));
  });

  it('lists stacked layers only when each layer below is present', () => {
    expect(stackedLayerHeights(bin({}))).toEqual([]);
    expect(stackedLayerHeights(bin({ stackedHeight: 3 }))).toEqual([3]);
    expect(stackedLayerHeights(bin({ stackedHeight: 3, stackedThirdHeight: 2 }))).toEqual([3, 2]);
    expect(stackedLayerHeights(bin({ stackedThirdHeight: 2 }))).toEqual([]);
    expect(stackedThirdHeightOf(bin({ stackedHeight: 3, stackedThirdHeight: 999 }))).toBe(
      MAX_BIN_HEIGHT
    );
    expect(stackedThirdHeightOf(bin({ stackedThirdHeight: 2 }))).toBeUndefined();
    expect(
      stackedLayerHeights(
        bin({ stackedHeight: 3, stackedThirdHeight: 2, stackedFourthHeight: 4 })
      )
    ).toEqual([3, 2, 4]);
    expect(stackedLayerHeights(bin({ stackedHeight: 3, stackedFourthHeight: 4 }))).toEqual([
      3,
    ]);
    expect(
      stackedFourthHeightOf(
        bin({ stackedHeight: 3, stackedThirdHeight: 2, stackedFourthHeight: 999 })
      )
    ).toBe(MAX_BIN_HEIGHT);
    expect(
      stackedFourthHeightOf(bin({ stackedHeight: 3, stackedFourthHeight: 2 }))
    ).toBeUndefined();
    expect(
      stackedTotalHeightMm(
        bin({ height: 3, stackedHeight: 3, stackedThirdHeight: 2, stackedFourthHeight: 4 })
      )
    ).toBeCloseTo(12 * BIN_HEIGHT_UNIT_MM + STACKING_LIP_HEIGHT_MM);
    expect(
      stackedLayerHeights(
        bin({
          stackedHeight: 3,
          stackedThirdHeight: 2,
          stackedFourthHeight: 4,
          stackedFifthHeight: 5,
        })
      )
    ).toEqual([3, 2, 4, 5]);
    expect(
      stackedLayerHeights(bin({ stackedHeight: 3, stackedThirdHeight: 2, stackedFifthHeight: 5 }))
    ).toEqual([3, 2]);
    expect(
      stackedFifthHeightOf(
        bin({
          stackedHeight: 3,
          stackedThirdHeight: 2,
          stackedFourthHeight: 4,
          stackedFifthHeight: 999,
        })
      )
    ).toBe(MAX_BIN_HEIGHT);
    expect(
      stackedFifthHeightOf(bin({ stackedHeight: 3, stackedThirdHeight: 2, stackedFifthHeight: 2 }))
    ).toBeUndefined();
    expect(
      stackedTotalHeightMm(
        bin({
          height: 3,
          stackedHeight: 3,
          stackedThirdHeight: 2,
          stackedFourthHeight: 4,
          stackedFifthHeight: 5,
        })
      )
    ).toBeCloseTo(17 * BIN_HEIGHT_UNIT_MM + STACKING_LIP_HEIGHT_MM);
  });
});

describe('printableStackedLayers', () => {
  it('returns every layer when all heights fit', () => {
    expect(
      printableStackedLayers(
        bin({ stackedHeight: 3, stackedThirdHeight: 2, stackedFourthHeight: 4 }),
        4
      )
    ).toEqual([3, 2, 4]);
  });

  it('suppresses fitting layers above a too-tall layer', () => {
    expect(
      printableStackedLayers(
        bin({ stackedHeight: 9, stackedThirdHeight: 4, stackedFourthHeight: 2 }),
        8
      )
    ).toEqual([]);
    expect(
      printableStackedLayers(
        bin({ stackedHeight: 3, stackedThirdHeight: 9, stackedFourthHeight: 2 }),
        8
      )
    ).toEqual([3]);
  });

  it('suppresses the fifth layer above a too-tall fourth layer', () => {
    expect(
      printableStackedLayers(
        bin({
          stackedHeight: 3,
          stackedThirdHeight: 2,
          stackedFourthHeight: 9,
          stackedFifthHeight: 2,
        }),
        8
      )
    ).toEqual([3, 2]);
    expect(
      printableStackedLayers(
        bin({
          stackedHeight: 3,
          stackedThirdHeight: 2,
          stackedFourthHeight: 4,
          stackedFifthHeight: 5,
        }),
        8
      )
    ).toEqual([3, 2, 4, 5]);
  });

  it('returns nothing when the first stacked layer is too tall', () => {
    expect(printableStackedLayers(bin({ stackedHeight: 9 }), 8)).toEqual([]);
    expect(printableStackedLayers(bin({}), 8)).toEqual([]);
  });
});


describe('stacked footprint', () => {
  it('defaults to the base footprint at offset zero', () => {
    expect(stackedFootprintOf(bin({ width: 84, depth: 42, stackedHeight: 2 }), 42)).toEqual({
      baseColumns: 2,
      baseRows: 1,
      columns: 2,
      rows: 1,
      offsetX: 0,
      offsetY: 0,
      width: 84,
      depth: 42,
      offsetXMm: 0,
      offsetYMm: 0,
    });
  });

  it('measures a smaller footprint and its offset in cells', () => {
    const footprint = stackedFootprintOf(
      bin({
        width: 126,
        depth: 84,
        stackedHeight: 2,
        stackedColumns: 1,
        stackedRows: 1,
        stackedOffsetX: 2,
        stackedOffsetY: 1,
      }),
      42
    );
    expect([footprint.width, footprint.depth, footprint.offsetXMm, footprint.offsetYMm]).toEqual([
      42, 42, 84, 42,
    ]);
  });

  it('clamps oversize, negative, non-integer, and non-number values', () => {
    const oversize = stackedFootprintOf(
      bin({ width: 84, depth: 84, stackedHeight: 2, stackedColumns: 99, stackedRows: 99, stackedOffsetX: 99, stackedOffsetY: 99 }),
      42
    );
    expect([oversize.columns, oversize.rows, oversize.offsetX, oversize.offsetY]).toEqual([2, 2, 0, 0]);
    const hostile = stackedFootprintOf(
      bin({
        width: 126,
        depth: 84,
        stackedHeight: 2,
        stackedColumns: -3,
        stackedRows: 1.6,
        stackedOffsetX: -1,
        stackedOffsetY: '1' as unknown as number,
      }),
      42
    );
    expect([hostile.columns, hostile.rows, hostile.offsetX, hostile.offsetY]).toEqual([1, 2, 0, 0]);
    const offsetClamp = stackedFootprintOf(
      bin({ width: 84, depth: 42, stackedHeight: 2, stackedColumns: 1, stackedOffsetX: 99 }),
      42
    );
    expect(offsetClamp.offsetX).toBe(1);
    expect(offsetClamp.offsetXMm).toBe(42);
  });

  it('uses half-grid cells on a half-size grid', () => {
    const footprint = stackedFootprintOf(
      bin({ width: 42, depth: 42, stackedHeight: 2, stackedColumns: 1, stackedRows: 1, stackedOffsetX: 1, stackedOffsetY: 1 }),
      21
    );
    expect([footprint.baseColumns, footprint.width, footprint.offsetXMm]).toEqual([2, 21, 21]);
  });

  it('clamps stored fields when the base bin shrinks below the footprint', () => {
    const shrunk = clampStackedFootprint(
      bin({ width: 42, depth: 42, stackedHeight: 2, stackedColumns: 2, stackedRows: 1, stackedOffsetX: 1 }),
      42
    );
    expect(shrunk.stackedColumns).toBeUndefined();
    expect(shrunk.stackedOffsetX).toBeUndefined();
    const kept = clampStackedFootprint(
      bin({ width: 126, depth: 42, stackedHeight: 2, stackedColumns: 1, stackedOffsetX: 99 }),
      42
    );
    expect(kept.stackedColumns).toBe(1);
    expect(kept.stackedOffsetX).toBe(2);
    const orphan = clampStackedFootprint(bin({ width: 84, stackedColumns: 1, stackedOffsetX: 1 }), 42);
    expect(orphan.stackedColumns).toBeUndefined();
    expect(orphan.stackedOffsetX).toBeUndefined();
  });

  it('inherits the stacked footprint for the third layer by default', () => {
    const footprint = stackedThirdFootprintOf(
      bin({
        width: 126,
        depth: 84,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedColumns: 2,
        stackedRows: 1,
        stackedOffsetX: 1,
        stackedOffsetY: 1,
      }),
      42
    );
    expect(footprint).toEqual({
      baseColumns: 2,
      baseRows: 1,
      columns: 2,
      rows: 1,
      offsetX: 0,
      offsetY: 0,
      width: 84,
      depth: 42,
      offsetXMm: 0,
      offsetYMm: 0,
      absoluteOffsetXMm: 42,
      absoluteOffsetYMm: 42,
    });
  });

  it('measures a smaller third footprint offset within the stacked bin', () => {
    const footprint = stackedThirdFootprintOf(
      bin({
        width: 126,
        depth: 126,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedColumns: 2,
        stackedRows: 2,
        stackedOffsetX: 1,
        stackedOffsetY: 1,
        stackedThirdColumns: 1,
        stackedThirdRows: 1,
        stackedThirdOffsetX: 1,
        stackedThirdOffsetY: 1,
      }),
      42
    );
    expect([footprint.width, footprint.depth, footprint.offsetXMm, footprint.offsetYMm]).toEqual([
      42, 42, 42, 42,
    ]);
    expect([footprint.absoluteOffsetXMm, footprint.absoluteOffsetYMm]).toEqual([84, 84]);
  });

  it('clamps the third footprint to the stacked bin, not the base bin', () => {
    const oversize = stackedThirdFootprintOf(
      bin({
        width: 126,
        depth: 84,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedColumns: 2,
        stackedRows: 1,
        stackedThirdColumns: 99,
        stackedThirdRows: 99,
        stackedThirdOffsetX: 99,
        stackedThirdOffsetY: 99,
      }),
      42
    );
    expect([oversize.columns, oversize.rows, oversize.offsetX, oversize.offsetY]).toEqual([
      2, 1, 0, 0,
    ]);
    const hostile = stackedThirdFootprintOf(
      bin({
        width: 126,
        depth: 84,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedColumns: 2,
        stackedThirdColumns: -3,
        stackedThirdRows: 1.6,
        stackedThirdOffsetX: -1,
        stackedThirdOffsetY: '1' as unknown as number,
      }),
      42
    );
    expect([hostile.columns, hostile.rows, hostile.offsetX, hostile.offsetY]).toEqual([
      1, 2, 0, 0,
    ]);
    const offsetClamp = stackedThirdFootprintOf(
      bin({
        width: 126,
        depth: 42,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedColumns: 2,
        stackedThirdColumns: 1,
        stackedThirdOffsetX: 99,
      }),
      42
    );
    expect(offsetClamp.offsetX).toBe(1);
    expect(offsetClamp.absoluteOffsetXMm).toBe(42);
  });

  it('uses half-grid cells for the third footprint on a half-size grid', () => {
    const footprint = stackedThirdFootprintOf(
      bin({
        width: 42,
        depth: 42,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedThirdColumns: 1,
        stackedThirdRows: 1,
        stackedThirdOffsetX: 1,
        stackedThirdOffsetY: 1,
      }),
      21
    );
    expect([footprint.baseColumns, footprint.width, footprint.absoluteOffsetXMm]).toEqual([
      2, 21, 21,
    ]);
  });

  it('clamps stored third fields when the stacked or base bin shrinks', () => {
    const shrunkStacked = clampStackedFootprint(
      bin({
        width: 126,
        depth: 42,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedColumns: 1,
        stackedThirdColumns: 2,
        stackedThirdOffsetX: 1,
      }),
      42
    );
    expect(shrunkStacked.stackedThirdColumns).toBeUndefined();
    expect(shrunkStacked.stackedThirdOffsetX).toBeUndefined();
    const kept = clampStackedFootprint(
      bin({
        width: 126,
        depth: 42,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedColumns: 2,
        stackedThirdColumns: 1,
        stackedThirdOffsetX: 99,
      }),
      42
    );
    expect(kept.stackedThirdColumns).toBe(1);
    expect(kept.stackedThirdOffsetX).toBe(1);
    const noThird = clampStackedFootprint(
      bin({ width: 126, stackedHeight: 2, stackedThirdColumns: 1, stackedThirdOffsetX: 1 }),
      42
    );
    expect(noThird.stackedThirdColumns).toBeUndefined();
    expect(noThird.stackedThirdOffsetX).toBeUndefined();
    const orphan = clampStackedFootprint(
      bin({ width: 126, stackedThirdHeight: 2, stackedThirdColumns: 1, stackedThirdOffsetX: 1 }),
      42
    );
    expect(orphan.stackedThirdColumns).toBeUndefined();
    expect(orphan.stackedThirdOffsetX).toBeUndefined();
  });

  it('inherits the third footprint for the fourth layer by default', () => {
    const footprint = stackedFourthFootprintOf(
      bin({
        width: 168,
        depth: 126,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedFourthHeight: 2,
        stackedColumns: 3,
        stackedRows: 2,
        stackedOffsetX: 1,
        stackedOffsetY: 1,
        stackedThirdColumns: 2,
        stackedThirdRows: 1,
        stackedThirdOffsetX: 1,
        stackedThirdOffsetY: 1,
      }),
      42
    );
    expect(footprint).toEqual({
      baseColumns: 2,
      baseRows: 1,
      columns: 2,
      rows: 1,
      offsetX: 0,
      offsetY: 0,
      width: 84,
      depth: 42,
      offsetXMm: 0,
      offsetYMm: 0,
      absoluteOffsetXMm: 84,
      absoluteOffsetYMm: 84,
    });
  });

  it('clamps the fourth footprint to the third bin, not the stacked or base bin', () => {
    const smaller = stackedFourthFootprintOf(
      bin({
        width: 168,
        depth: 126,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedFourthHeight: 2,
        stackedColumns: 3,
        stackedRows: 2,
        stackedOffsetX: 1,
        stackedOffsetY: 1,
        stackedThirdColumns: 2,
        stackedThirdRows: 2,
        stackedThirdOffsetX: 1,
        stackedFourthColumns: 1,
        stackedFourthRows: 1,
        stackedFourthOffsetX: 1,
        stackedFourthOffsetY: 1,
      }),
      42
    );
    expect([smaller.width, smaller.depth, smaller.offsetXMm, smaller.offsetYMm]).toEqual([
      42, 42, 42, 42,
    ]);
    expect([smaller.absoluteOffsetXMm, smaller.absoluteOffsetYMm]).toEqual([126, 84]);
    const hostile = stackedFourthFootprintOf(
      bin({
        width: 168,
        depth: 84,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedFourthHeight: 2,
        stackedColumns: 3,
        stackedThirdColumns: 2,
        stackedFourthColumns: 99,
        stackedFourthRows: -3,
        stackedFourthOffsetX: 99,
        stackedFourthOffsetY: '1' as unknown as number,
      }),
      42
    );
    expect([hostile.columns, hostile.rows, hostile.offsetX, hostile.offsetY]).toEqual([
      2, 1, 0, 0,
    ]);
    const half = stackedFourthFootprintOf(
      bin({
        width: 84,
        depth: 84,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedFourthHeight: 2,
        stackedThirdColumns: 2,
        stackedThirdRows: 2,
        stackedFourthColumns: 1,
        stackedFourthRows: 1,
        stackedFourthOffsetX: 1,
        stackedFourthOffsetY: 1,
      }),
      21
    );
    expect([half.baseColumns, half.width, half.absoluteOffsetXMm]).toEqual([2, 21, 21]);
  });

  it('clamps stored fourth fields when lower layers shrink or are absent', () => {
    const kept = clampStackedFootprint(
      bin({
        width: 168,
        depth: 42,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedFourthHeight: 2,
        stackedColumns: 3,
        stackedThirdColumns: 2,
        stackedFourthColumns: 1,
        stackedFourthOffsetX: 99,
      }),
      42
    );
    expect(kept.stackedFourthColumns).toBe(1);
    expect(kept.stackedFourthOffsetX).toBe(1);
    const noFourth = clampStackedFootprint(
      bin({
        width: 168,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedFourthColumns: 1,
        stackedFourthOffsetX: 1,
      }),
      42
    );
    expect(noFourth.stackedFourthColumns).toBeUndefined();
    expect(noFourth.stackedFourthOffsetX).toBeUndefined();
    const orphan = clampStackedFootprint(
      bin({
        width: 168,
        stackedHeight: 2,
        stackedFourthHeight: 2,
        stackedFourthColumns: 1,
        stackedFourthOffsetX: 1,
      }),
      42
    );
    expect(orphan.stackedFourthColumns).toBeUndefined();
    expect(orphan.stackedFourthOffsetX).toBeUndefined();
  });

  it('inherits the fourth footprint for the fifth layer and clamps to it', () => {
    const base = {
      width: 168,
      depth: 126,
      stackedHeight: 2,
      stackedThirdHeight: 2,
      stackedFourthHeight: 2,
      stackedFifthHeight: 2,
      stackedColumns: 3,
      stackedRows: 2,
      stackedOffsetX: 1,
      stackedOffsetY: 1,
      stackedThirdColumns: 2,
      stackedThirdRows: 2,
      stackedThirdOffsetX: 1,
      stackedFourthColumns: 2,
      stackedFourthRows: 1,
      stackedFourthOffsetY: 1,
    };
    const inherited = stackedFifthFootprintOf(bin(base), 42);
    expect([inherited.baseColumns, inherited.baseRows, inherited.columns, inherited.rows]).toEqual(
      [2, 1, 2, 1]
    );
    expect([inherited.absoluteOffsetXMm, inherited.absoluteOffsetYMm]).toEqual([84, 84]);
    const smaller = stackedFifthFootprintOf(
      bin({ ...base, stackedFifthColumns: 1, stackedFifthRows: 99, stackedFifthOffsetX: 99 }),
      42
    );
    expect([smaller.columns, smaller.rows, smaller.offsetX, smaller.offsetY]).toEqual([1, 1, 1, 0]);
    expect(smaller.absoluteOffsetXMm).toBe(126);
    const kept = clampStackedFootprint(
      bin({ ...base, stackedFifthColumns: 1, stackedFifthOffsetX: 99 }),
      42
    );
    expect(kept.stackedFifthColumns).toBe(1);
    expect(kept.stackedFifthOffsetX).toBe(1);
    const noFifth = clampStackedFootprint(
      bin({ ...base, stackedFifthHeight: undefined, stackedFifthColumns: 1, stackedFifthOffsetX: 1 }),
      42
    );
    expect(noFifth.stackedFifthColumns).toBeUndefined();
    expect(noFifth.stackedFifthOffsetX).toBeUndefined();
  });

  it('groups the fourth layer by its own footprint, not the third footprint', () => {
    const index = indexCells(gridCells(fullLayout));
    const groups = groupBins(
      [
        bin({
          id: 'a',
          width: 168,
          depth: 42,
          stackedHeight: 2,
          stackedThirdHeight: 3,
          stackedFourthHeight: 4,
          stackedColumns: 3,
          stackedThirdColumns: 2,
          stackedFourthColumns: 1,
          stackedFourthOffsetX: 1,
        }),
      ],
      index
    );
    const stacked = groups.filter((group) => group.bins.length === 0);
    expect(stacked.map((group) => [group.key, group.stackedCount])).toEqual([
      ['bin:42:126x42x2', 1],
      ['bin:42:84x42x3', 1],
      ['bin:42:42x42x4', 1],
    ]);
  });

  it('groups the third layer by its own footprint, not the stacked footprint', () => {
    const index = indexCells(gridCells(fullLayout));
    const groups = groupBins(
      [
        bin({
          id: 'a',
          width: 126,
          depth: 42,
          stackedHeight: 2,
          stackedThirdHeight: 4,
          stackedColumns: 2,
          stackedOffsetX: 1,
          stackedThirdColumns: 1,
          stackedThirdOffsetX: 1,
        }),
        bin({
          id: 'b',
          x: 0,
          y: 42,
          width: 126,
          depth: 42,
          stackedHeight: 5,
          stackedThirdHeight: 4,
          stackedThirdColumns: 1,
        }),
      ],
      index
    );
    const stacked = groups.filter((group) => group.bins.length === 0);
    expect(stacked.map((group) => [group.key, group.stackedCount])).toEqual([
      ['bin:42:126x42x5', 1],
      ['bin:42:84x42x2', 1],
      ['bin:42:42x42x4', 2],
    ]);
    expect(groups.find((group) => group.key === 'bin:42:84x42x2')?.stackedCount).toBe(1);
  });

  it('groups a smaller stacked footprint normalized, without the base holder', () => {
    const index = indexCells(gridCells(fullLayout));
    const groups = groupBins(
      [
        bin({
          id: 'a',
          width: 84,
          depth: 84,
          holder: 'aa',
          stackedHeight: 2,
          stackedThirdHeight: 3,
          stackedColumns: 1,
          stackedRows: 2,
          stackedOffsetX: 1,
        }),
      ],
      index
    );
    const stacked = groups.filter((group) => group.bins.length === 0);
    expect(stacked.map((group) => [group.key, group.width, group.depth, group.stackedCount])).toEqual([
      ['bin:42:84x42x3', 84, 42, 1],
      ['bin:42:84x42x2', 84, 42, 1],
    ]);
    expect(stacked.every((group) => group.holder === undefined)).toBe(true);
  });
});

describe('sanitizeBins', () => {
  it('keeps valid bins and repairs what it can', () => {
    const bins = sanitizeBins([
      bin({ id: 'keep', label: 'x'.repeat(500) }),
      bin({ id: 'keep', x: 42, height: 99 }),
      { id: 'bad', x: -1, y: 0, width: 42, depth: 42 },
      { x: 0, y: 0, width: 0, depth: 42 },
      'nope',
      null,
    ]);
    expect(bins).toHaveLength(2);
    expect(bins[0].label).toHaveLength(60);
    expect(bins[1].id).not.toBe('keep');
    expect(bins[1].height).toBe(MAX_BIN_HEIGHT);
    expect(sanitizeBins('nope')).toEqual([]);
  });

  it('carries known holders and drops unknown ones', () => {
    const bins = sanitizeBins([
      bin({ id: 'a', holder: 'aa' }),
      bin({ id: 'b', holder: 'cr2032' }),
      bin({ id: 'c', holder: 'batteries' as Bin['holder'] }),
      bin({ id: 'd', holder: 42 as unknown as Bin['holder'] }),
      bin({ id: 'e' }),
    ]);
    expect(bins.map((item) => [item.id, item.holder])).toEqual([
      ['a', 'aa'],
      ['b', 'cr2032'],
      ['c', undefined],
      ['d', undefined],
      ['e', undefined],
    ]);
  });

  it('carries valid divider positions and drops invalid ones', () => {
    const bins = sanitizeBins([
      bin({ id: 'a', dividerPositions: [0.25, 0.75] }),
      bin({ id: 'b', dividerPositions: [0, 0.5] }),
      bin({ id: 'c', dividerPositions: [1.5] }),
      bin({ id: 'd', dividerPositions: [0.25, 0.5, 0.75, 0.9] }),
      bin({ id: 'e', dividerPositions: 'half' as unknown as number[] }),
    ]);
    expect(bins.map((item) => [item.id, item.dividerPositions])).toEqual([
      ['a', [0.25, 0.75]],
      ['b', undefined],
      ['c', undefined],
      ['d', undefined],
      ['e', undefined],
    ]);
  });

  it('carries stacked bins, clamping heights and slicing labels, and drops invalid ones', () => {
    const bins = sanitizeBins([
      bin({ id: 'a', stackedHeight: 4, stackedLabel: 'Nails' }),
      bin({ id: 'b', stackedHeight: 999 }),
      bin({ id: 'c', stackedHeight: -5 }),
      bin({ id: 'd', stackedHeight: Number.NaN }),
      bin({ id: 'e', stackedHeight: '3' as unknown as number }),
      bin({ id: 'f', stackedHeight: 2, stackedLabel: 'x'.repeat(500) }),
      bin({ id: 'g', stackedLabel: 42 as unknown as string }),
      bin({ id: 'h' }),
    ]);
    expect(bins.map((item) => [item.id, item.stackedHeight])).toEqual([
      ['a', 4],
      ['b', MAX_BIN_HEIGHT],
      ['c', MIN_BIN_HEIGHT],
      ['d', undefined],
      ['e', undefined],
      ['f', 2],
      ['g', undefined],
      ['h', undefined],
    ]);
    expect(bins[0].stackedLabel).toBe('Nails');
    expect(bins[5].stackedLabel).toHaveLength(MAX_LABEL_LENGTH);
    expect(bins[6].stackedLabel).toBeUndefined();
  });

  it('carries third stacked layers, clamps them, and drops orphans', () => {
    const bins = sanitizeBins([
      bin({ id: 'a', stackedHeight: 3, stackedThirdHeight: 2, stackedThirdLabel: 'Bolts' }),
      bin({ id: 'b', stackedHeight: 3, stackedThirdHeight: 999 }),
      bin({ id: 'c', stackedThirdHeight: 2, stackedThirdLabel: 'Orphan' }),
      bin({ id: 'd', stackedHeight: Number.NaN, stackedThirdHeight: 2 }),
      bin({ id: 'e', stackedHeight: 3, stackedThirdHeight: '2' as unknown as number }),
      bin({ id: 'f', stackedHeight: 3, stackedThirdHeight: 2, stackedThirdLabel: 'x'.repeat(500) }),
      bin({ id: 'g' }),
    ]);
    expect(bins.map((item) => [item.id, item.stackedThirdHeight])).toEqual([
      ['a', 2],
      ['b', MAX_BIN_HEIGHT],
      ['c', undefined],
      ['d', undefined],
      ['e', undefined],
      ['f', 2],
      ['g', undefined],
    ]);
    expect(bins[0].stackedThirdLabel).toBe('Bolts');
    expect(bins[2].stackedThirdLabel).toBeUndefined();
    expect(bins[5].stackedThirdLabel).toHaveLength(MAX_LABEL_LENGTH);
    expect(bins[6].stackedHeight).toBeUndefined();
  });


  it('carries fourth stacked layers, clamps them, and drops orphans', () => {
    const bins = sanitizeBins([
      bin({
        id: 'a',
        width: 168,
        depth: 84,
        stackedHeight: 3,
        stackedThirdHeight: 2,
        stackedFourthHeight: 4,
        stackedFourthLabel: 'Washers',
        stackedColumns: 4,
        stackedThirdColumns: 2,
        stackedFourthColumns: 1,
        stackedFourthOffsetX: 1,
      }),
      bin({ id: 'b', stackedHeight: 3, stackedThirdHeight: 2, stackedFourthHeight: 999 }),
      bin({ id: 'c', stackedHeight: 3, stackedFourthHeight: 2, stackedFourthLabel: 'Orphan' }),
      bin({ id: 'd', stackedFourthHeight: 2, stackedFourthLabel: 'Orphan' }),
      bin({
        id: 'e',
        stackedHeight: 3,
        stackedThirdHeight: 2,
        stackedFourthHeight: '2' as unknown as number,
      }),
      bin({
        id: 'f',
        stackedHeight: 3,
        stackedThirdHeight: 2,
        stackedFourthHeight: 2,
        stackedFourthLabel: 'x'.repeat(500),
      }),
    ]);
    expect(bins.map((item) => [item.id, item.stackedFourthHeight])).toEqual([
      ['a', 4],
      ['b', MAX_BIN_HEIGHT],
      ['c', undefined],
      ['d', undefined],
      ['e', undefined],
      ['f', 2],
    ]);
    expect(bins[0].stackedFourthLabel).toBe('Washers');
    expect(bins[0].stackedFourthColumns).toBe(1);
    expect(bins[0].stackedFourthOffsetX).toBe(1);
    expect(bins[2].stackedFourthLabel).toBeUndefined();
    expect(bins[5].stackedFourthLabel).toHaveLength(MAX_LABEL_LENGTH);
  });

  it('carries fifth stacked layers, clamps them, and drops orphans', () => {
    const bins = sanitizeBins([
      bin({
        id: 'a',
        width: 168,
        depth: 84,
        stackedHeight: 3,
        stackedThirdHeight: 2,
        stackedFourthHeight: 4,
        stackedFifthHeight: 5,
        stackedFifthLabel: 'Pins',
        stackedColumns: 3,
        stackedThirdColumns: 2,
        stackedFourthColumns: 2,
        stackedFifthColumns: 1,
        stackedFifthOffsetX: 1,
      }),
      bin({ id: 'b', stackedHeight: 3, stackedThirdHeight: 2, stackedFourthHeight: 2, stackedFifthHeight: 999 }),
      bin({ id: 'c', stackedHeight: 3, stackedThirdHeight: 2, stackedFifthHeight: 2, stackedFifthLabel: 'Orphan' }),
      bin({ id: 'd', stackedFifthHeight: 2, stackedFifthLabel: 'Orphan' }),
      bin({
        id: 'e',
        stackedHeight: 3,
        stackedThirdHeight: 2,
        stackedFourthHeight: 2,
        stackedFifthHeight: '2' as unknown as number,
      }),
      bin({
        id: 'f',
        stackedHeight: 3,
        stackedThirdHeight: 2,
        stackedFourthHeight: 2,
        stackedFifthHeight: 2,
        stackedFifthLabel: 'x'.repeat(500),
      }),
    ]);
    expect(bins.map((item) => [item.id, item.stackedFifthHeight])).toEqual([
      ['a', 5],
      ['b', MAX_BIN_HEIGHT],
      ['c', undefined],
      ['d', undefined],
      ['e', undefined],
      ['f', 2],
    ]);
    expect(bins[0].stackedFifthLabel).toBe('Pins');
    expect(bins[0].stackedFifthColumns).toBe(1);
    expect(bins[0].stackedFifthOffsetX).toBe(1);
    expect(bins[2].stackedFifthLabel).toBeUndefined();
    expect(bins[5].stackedFifthLabel).toHaveLength(MAX_LABEL_LENGTH);
  });

  it('carries stacked footprint fields, clamping hostile values and dropping orphans', () => {
    const bins = sanitizeBins([
      bin({ id: 'a', width: 84, stackedHeight: 2, stackedColumns: 1, stackedOffsetX: 1 }),
      bin({ id: 'b', width: 84, stackedHeight: 2, stackedColumns: 999, stackedOffsetX: 999 }),
      bin({ id: 'c', width: 84, stackedColumns: 1, stackedOffsetX: 1 }),
      bin({ id: 'd', width: 84, stackedHeight: 2, stackedColumns: 0, stackedOffsetX: -1 }),
      bin({ id: 'e', width: 84, stackedHeight: 2, stackedColumns: '1' as unknown as number }),
      bin({ id: 'f', width: 126, depth: 84, stackedHeight: 2, stackedColumns: 1.6, stackedRows: 1, stackedOffsetY: 0.6 }),
    ]);
    expect(bins[0].stackedColumns).toBe(1);
    expect(bins[0].stackedOffsetX).toBe(1);
    expect(bins[1].stackedColumns).toBeUndefined();
    expect(bins[1].stackedOffsetX).toBeUndefined();
    expect(bins[2].stackedColumns).toBeUndefined();
    expect(bins[2].stackedOffsetX).toBeUndefined();
    expect(bins[3].stackedColumns).toBe(1);
    expect(bins[3].stackedOffsetX).toBeUndefined();
    expect(bins[4].stackedColumns).toBeUndefined();
    expect(bins[5].stackedColumns).toBe(2);
    expect(bins[5].stackedRows).toBe(1);
    expect(bins[5].stackedOffsetY).toBe(1);
  });

  it('carries third footprint fields, clamping hostile values and dropping orphans', () => {
    const bins = sanitizeBins([
      bin({
        id: 'a',
        width: 126,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedColumns: 2,
        stackedThirdColumns: 1,
        stackedThirdOffsetX: 1,
      }),
      bin({
        id: 'b',
        width: 126,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedColumns: 2,
        stackedThirdColumns: 999,
        stackedThirdOffsetX: 999,
      }),
      bin({ id: 'c', width: 126, stackedHeight: 2, stackedThirdColumns: 1, stackedThirdOffsetX: 1 }),
      bin({ id: 'd', width: 126, stackedThirdHeight: 2, stackedThirdColumns: 1 }),
      bin({
        id: 'e',
        width: 126,
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedThirdColumns: '1' as unknown as number,
        stackedThirdOffsetX: -1,
      }),
    ]);
    expect(bins[0].stackedThirdColumns).toBe(1);
    expect(bins[0].stackedThirdOffsetX).toBe(1);
    expect(bins[1].stackedThirdColumns).toBeUndefined();
    expect(bins[1].stackedThirdOffsetX).toBeUndefined();
    expect(bins[2].stackedThirdColumns).toBeUndefined();
    expect(bins[2].stackedThirdOffsetX).toBeUndefined();
    expect(bins[3].stackedThirdColumns).toBeUndefined();
    expect(bins[4].stackedThirdColumns).toBeUndefined();
    expect(bins[4].stackedThirdOffsetX).toBeUndefined();
  });

  it('carries foam pocket depths, stepping and clamping them, and drops non-numbers', () => {
    const bins = sanitizeBins([
      bin({ id: 'a', foamPocketDepthMm: 30 }),
      bin({ id: 'b', foamPocketDepthMm: 27 }),
      bin({ id: 'c', foamPocketDepthMm: 999 }),
      bin({ id: 'd', foamPocketDepthMm: 1 }),
      bin({ id: 'e', foamPocketDepthMm: 'deep' as unknown as number }),
      bin({ id: 'f' }),
    ]);
    expect(bins.map((item) => [item.id, item.foamPocketDepthMm])).toEqual([
      ['a', 30],
      ['b', 25],
      ['c', FOAM_POCKET_DEPTH_MAX_MM],
      ['d', FOAM_POCKET_DEPTH_MIN_MM],
      ['e', undefined],
      ['f', undefined],
    ]);
  });
});

describe('foam pocket depths', () => {
  it('steps finite depths to 5 mm in 5-150 mm and rejects everything else', () => {
    expect(sanitizeFoamPocketDepthMm(25)).toBe(25);
    expect(sanitizeFoamPocketDepthMm(5)).toBe(5);
    expect(sanitizeFoamPocketDepthMm(150)).toBe(150);
    expect(sanitizeFoamPocketDepthMm(999)).toBe(150);
    expect(sanitizeFoamPocketDepthMm(0)).toBe(5);
    expect(sanitizeFoamPocketDepthMm(27)).toBe(25);
    expect(sanitizeFoamPocketDepthMm(28)).toBe(30);
    expect(sanitizeFoamPocketDepthMm(Number.NaN)).toBeUndefined();
    expect(sanitizeFoamPocketDepthMm('30')).toBeUndefined();
    expect(sanitizeFoamPocketDepthMm(undefined)).toBeUndefined();
  });

  it('defaults to the bin total height rounded to 5 mm', () => {
    expect(effectiveFoamPocketDepthMm(bin({ height: 3 }))).toBe(25);
    expect(effectiveFoamPocketDepthMm(bin({ height: 2 }))).toBe(20);
    expect(effectiveFoamPocketDepthMm(bin({ height: 6 }))).toBe(45);
    expect(effectiveFoamPocketDepthMm(bin({ height: 20 }))).toBe(145);
  });

  it('uses the sanitized per-bin override when present', () => {
    expect(effectiveFoamPocketDepthMm(bin({ height: 3, foamPocketDepthMm: 10 }))).toBe(10);
    expect(effectiveFoamPocketDepthMm(bin({ height: 3, foamPocketDepthMm: 27 }))).toBe(25);
    expect(effectiveFoamPocketDepthMm(bin({ height: 3, foamPocketDepthMm: 999 }))).toBe(150);
  });
});

describe('holderLayout', () => {
  it('centers the pocket grid and keeps walls inside the bin interior', () => {
    const layout = holderLayout(2, 1, 42, 'aa');
    expect(layout.fits).toBe(true);
    const verticals = layout.walls.filter(
      (wall) => Math.abs(wall.x1 - wall.x0 - 1.2) < 1e-9 && wall.y1 - wall.y0 > 1.2
    );
    expect(verticals).toHaveLength(3);
    expect(verticals[0].x0).toBeCloseTo(0.95 + (81.6 - (4 * 16 + 3 * 1.2)) / 2 + 16, 6);
    for (const wall of layout.walls) {
      expect(wall.x0).toBeGreaterThanOrEqual(0.95);
      expect(wall.x1).toBeLessThanOrEqual(83.5 - 0.95 + 1e-9);
      expect(wall.y0).toBeGreaterThanOrEqual(0.95);
      expect(wall.y1).toBeLessThanOrEqual(41.5 - 0.95 + 1e-9);
    }
  });

  it('needs the card length along the long side for slot holders', () => {
    expect(holderLayout(2, 1, 42, 'cards').fits).toBe(false);
    expect(holderLayout(3, 1, 42, 'cards').fits).toBe(true);
    expect(holderLayout(1, 3, 42, 'cards').fits).toBe(true);
  });

  it('fits a single pocket with no interior walls', () => {
    const layout = holderLayout(1, 1, 42, '21700');
    expect(layout.fits).toBe(true);
    expect(layout.pocketsX).toBe(1);
    expect(layout.walls).toEqual([]);
  });
});

describe('sanitizeDividerCount', () => {
  it("maps legacy booleans and clamps numbers to the supported range", () => {
    expect(sanitizeDividerCount(true)).toBe(1);
    expect(sanitizeDividerCount(false)).toBe(0);
    expect(sanitizeDividerCount(2)).toBe(2);
    expect(sanitizeDividerCount(9)).toBe(3);
    expect(sanitizeDividerCount(-1)).toBe(0);
    expect(sanitizeDividerCount("two")).toBe(0);
    expect(sanitizeDividerCount(Number.NaN)).toBe(0);
  });
});

describe('sanitizeDividerPositions', () => {
  it('rejects anything that is not a matching-length list of fractions', () => {
    expect(sanitizeDividerPositions([0.5], 0)).toBeUndefined();
    expect(sanitizeDividerPositions('half', 1)).toBeUndefined();
    expect(sanitizeDividerPositions([0.25, 0.75], 1)).toBeUndefined();
    expect(sanitizeDividerPositions([0.5, Number.NaN], 2)).toBeUndefined();
    expect(sanitizeDividerPositions([0.5, 'x'], 2)).toBeUndefined();
  });

  it('clamps to the wall clearance, sorts, and keeps dividers apart', () => {
    expect(sanitizeDividerPositions([0.02, 0.5], 2)).toEqual([0.1, 0.5]);
    expect(sanitizeDividerPositions([0.75, 0.25], 2)).toEqual([0.25, 0.75]);
    expect(sanitizeDividerPositions([0.5, 0.52], 2)).toEqual([0.5, 0.55]);
    expect(sanitizeDividerPositions([0.89, 0.9, 0.9], 3)).toEqual([0.8, 0.85, 0.9]);
    expect(sanitizeDividerPositions([0.5], 1)).toEqual([0.5]);
  });

  it('canonicalizes stored positions to two decimals', () => {
    expect(sanitizeDividerPositions([0.251, 0.254], 2)).toEqual([0.25, 0.3]);
    expect(sanitizeDividerPositions([0.333, 0.667], 2)).toEqual([0.33, 0.67]);
  });
});

describe('divider positions', () => {
  it('spaces dividers evenly by default', () => {
    expect(evenDividerPositions(0)).toEqual([]);
    expect(evenDividerPositions(1)).toEqual([0.5]);
    expect(evenDividerPositions(2)).toEqual([1 / 3, 2 / 3]);
    expect(evenDividerPositions(3)).toEqual([0.25, 0.5, 0.75]);
  });

  it('uses stored positions when they match the count and falls back otherwise', () => {
    expect(effectiveDividerPositions(bin({ dividerPositions: [0.25] }), 1)).toEqual([0.25]);
    expect(effectiveDividerPositions(bin({}), 1)).toEqual([0.5]);
    expect(effectiveDividerPositions(bin({ dividerPositions: [0.25, 0.75] }), 1)).toEqual([0.5]);
    expect(effectiveDividerPositions(bin({ dividerPositions: [0.02] }), 1)).toEqual([0.1]);
  });

  it('calls a bin custom only when a position moves off the even spacing', () => {
    expect(isCustomDividerPositions(bin({}), 1)).toBe(false);
    expect(isCustomDividerPositions(bin({ dividerPositions: [0.5] }), 1)).toBe(false);
    expect(isCustomDividerPositions(bin({ dividerPositions: [0.25] }), 1)).toBe(true);
    expect(isCustomDividerPositions(bin({ dividerPositions: [0.25, 0.75] }), 1)).toBe(false);
    expect(isCustomDividerPositions(bin({ dividerPositions: [0.25] }), 0)).toBe(false);
  });

  it('formats positions as whole percents', () => {
    expect(dividerPositionsText([0.25, 0.75])).toBe('25%, 75%');
    expect(dividerPositionsText([1 / 3])).toBe('33%');
  });
});

describe('magnet size', () => {
  it('defaults to the 6 x 2 mm magnet with a 6.2 mm pocket', () => {
    expect(sanitizeMagnetDiameter(undefined)).toBe(6);
    expect(sanitizeMagnetThickness(undefined)).toBe(2);
    expect(magnetPocketDiameterMm(6)).toBe(6.2);
    expect(isDefaultMagnetSize(6, 2)).toBe(true);
    expect(isDefaultMagnetSize(8, 2)).toBe(false);
    expect(isDefaultMagnetSize(6, 3)).toBe(false);
  });

  it('steps to 0.5 mm and clamps hostile values', () => {
    expect(sanitizeMagnetDiameter(8)).toBe(8);
    expect(sanitizeMagnetDiameter(4.5)).toBe(4.5);
    expect(sanitizeMagnetDiameter(99)).toBe(8);
    expect(sanitizeMagnetDiameter(-5)).toBe(4);
    expect(sanitizeMagnetDiameter('wide')).toBe(6);
    expect(sanitizeMagnetDiameter(Number.NaN)).toBe(6);
    expect(sanitizeMagnetThickness(3)).toBe(3);
    expect(sanitizeMagnetThickness(99)).toBe(3);
    expect(sanitizeMagnetThickness(0)).toBe(1);
    expect(sanitizeMagnetThickness(null)).toBe(2);
    expect(magnetPocketDiameterMm(8)).toBe(8.2);
    expect(magnetPocketDiameterMm(99)).toBe(8.2);
    expect(formatMagnetMm(6.2)).toBe('6.2');
    expect(formatMagnetMm(2)).toBe('2');
  });
});

describe('rotateBin', () => {
  const index = indexCells(gridCells(fullLayout));

  it('swaps width and depth at the same top-left anchor', () => {
    const placed = bin({ width: 126, depth: 42, label: 'Screws' });
    const rotated = rotateBin(placed, index, [placed], { width: 256, depth: 256 });
    expect(rotated).toMatchObject({ x: 0, y: 0, width: 42, depth: 126, label: 'Screws' });
  });

  it('shifts the anchor by whole steps to stay on the grid at the right edge', () => {
    const placed = bin({ x: 504, width: 42, depth: 168 });
    const rotated = rotateBin(placed, index, [placed]);
    expect(rotated).toMatchObject({ x: 378, y: 0, width: 168, depth: 42 });
  });

  it('shifts the anchor up to stay on the grid at the bottom edge', () => {
    const placed = bin({ y: 336, width: 168, depth: 42 });
    const rotated = rotateBin(placed, index, [placed]);
    expect(rotated).toMatchObject({ x: 0, y: 210, width: 42, depth: 168 });
  });

  it('refuses when every nearby spot overlaps another bin', () => {
    const placed = bin({ width: 84, depth: 42 });
    const blockers = [
      bin({ id: 'b2', x: 0, y: 42 }),
      bin({ id: 'b3', x: 42, y: 42 }),
    ];
    expect(rotateBin(placed, index, [placed, ...blockers])).toBeNull();
  });

  it('leaves a square bin untouched', () => {
    const placed = bin({ width: 84, depth: 84 });
    expect(rotateBin(placed, index, [placed])).toBe(placed);
  });

  it('rotates on half-size cells', () => {
    const halfIndex = indexCells(gridCells(halfLayout));
    const placed = bin({ width: 63, depth: 21 });
    const rotated = rotateBin(placed, halfIndex, [placed]);
    expect(rotated).toMatchObject({ x: 0, y: 0, width: 21, depth: 63 });
  });

  it('turns stacked footprint columns, rows, and offsets clockwise on every layer', () => {
    const placed = bin({
      width: 126,
      depth: 84,
      stackedHeight: 2,
      stackedColumns: 1,
      stackedRows: 2,
      stackedOffsetX: 2,
      stackedThirdHeight: 2,
      stackedThirdColumns: 1,
      stackedThirdOffsetY: 1,
      stackedFourthHeight: 2,
      stackedFourthRows: 1,
      stackedFourthOffsetX: 1,
      stackedFifthHeight: 2,
      stackedFifthColumns: 2,
      stackedFifthOffsetY: 2,
    });
    const rotated = rotateBin(placed, index, [placed]);
    expect(rotated).toMatchObject({
      width: 84,
      depth: 126,
      stackedColumns: 2,
      stackedRows: 1,
      stackedOffsetY: 2,
      stackedThirdRows: 1,
      stackedThirdOffsetX: 0,
      stackedFourthColumns: 1,
      stackedFourthOffsetX: 1,
      stackedFourthOffsetY: 0,
      stackedFifthRows: 1,
      stackedFifthOffsetX: 0,
    });
    expect(rotated?.stackedOffsetX).toBeUndefined();
    expect(rotated?.stackedThirdColumns).toBeUndefined();
    expect(rotated?.stackedThirdOffsetY).toBeUndefined();
    expect(rotated?.stackedFourthRows).toBeUndefined();
    expect(rotated?.stackedFifthColumns).toBeUndefined();
    expect(rotated?.stackedFifthOffsetY).toBeUndefined();
  });

  it('keeps an absent stacked footprint absent so it inherits the rotated bin', () => {
    const placed = bin({ width: 126, depth: 42, stackedHeight: 2 });
    const rotated = rotateBin(placed, index, [placed]);
    expect(rotated?.stackedColumns).toBeUndefined();
    expect(rotated?.stackedRows).toBeUndefined();
    expect(stackedFootprintOf(rotated as Bin, 42)).toMatchObject({
      baseColumns: 1,
      baseRows: 3,
      columns: 1,
      rows: 3,
    });
  });

  it('complements divider positions so compartments rotate with the bin', () => {
    const placed = bin({ width: 126, depth: 42, dividerPositions: [0.2, 0.55] });
    const rotated = rotateBin(placed, index, [placed]);
    expect(rotated?.dividerPositions).toEqual([0.45, 0.8]);
    const group = groupBins([rotated as Bin], index, undefined, 2)[0];
    expect(group.dividerPositions).toEqual([0.45, 0.8]);
    expect(group.key).toContain(':45-80');
    const back = rotateBin(rotated as Bin, index, [rotated as Bin]);
    expect(back?.dividerPositions).toEqual([0.2, 0.55]);
  });

  it('moves a corner stacked layer clockwise instead of transposing it', () => {
    const placed = bin({
      width: 126,
      depth: 84,
      stackedHeight: 2,
      stackedColumns: 1,
      stackedRows: 1,
      stackedOffsetX: 2,
      stackedOffsetY: 0,
    });
    const rotated = rotateBin(placed, index, [placed]);
    expect(rotated).toMatchObject({
      width: 84,
      depth: 126,
      stackedColumns: 1,
      stackedRows: 1,
      stackedOffsetX: 1,
      stackedOffsetY: 2,
    });
  });

  it('materializes the clockwise offset when the source offset was absent', () => {
    const placed = bin({
      width: 42,
      depth: 126,
      stackedHeight: 2,
      stackedColumns: 1,
      stackedRows: 1,
    });
    const rotated = rotateBin(placed, index, [placed]);
    expect(rotated).toMatchObject({
      width: 126,
      depth: 42,
      stackedColumns: 1,
      stackedRows: 1,
      stackedOffsetX: 2,
    });
    expect(rotated?.stackedOffsetY).toBeUndefined();
  });

  it('turns a nested third layer clockwise within the smaller second layer', () => {
    const placed = bin({
      width: 126,
      depth: 84,
      stackedHeight: 2,
      stackedColumns: 2,
      stackedRows: 2,
      stackedOffsetX: 1,
      stackedOffsetY: 0,
      stackedThirdHeight: 2,
      stackedThirdColumns: 1,
      stackedThirdRows: 1,
      stackedThirdOffsetX: 1,
      stackedThirdOffsetY: 0,
    });
    const rotated = rotateBin(placed, index, [placed]);
    expect(rotated).toMatchObject({
      width: 84,
      depth: 126,
      stackedColumns: 2,
      stackedRows: 2,
      stackedOffsetX: 0,
      stackedOffsetY: 1,
      stackedThirdColumns: 1,
      stackedThirdRows: 1,
      stackedThirdOffsetX: 1,
      stackedThirdOffsetY: 1,
    });
  });

  it('rotates asymmetric internals of a square bin in place', () => {
    const placed = bin({
      x: 42,
      y: 42,
      width: 84,
      depth: 84,
      stackedHeight: 2,
      stackedColumns: 1,
      stackedRows: 1,
      stackedOffsetX: 0,
      stackedOffsetY: 0,
    });
    const rotated = rotateBin(placed, index, [placed]);
    expect(rotated).not.toBe(placed);
    expect(rotated).toMatchObject({
      x: 42,
      y: 42,
      width: 84,
      depth: 84,
      stackedOffsetX: 1,
      stackedOffsetY: 0,
    });
    let current = rotated as Bin;
    for (let turn = 0; turn < 3; turn += 1) {
      current = rotateBin(current, index, [current]) as Bin;
    }
    expect(current).toEqual(placed);
  });

  it('complements divider positions of a square bin', () => {
    const placed = bin({ width: 84, depth: 84, dividerPositions: [0.3] });
    const rotated = rotateBin(placed, index, [placed]);
    expect(rotated).not.toBe(placed);
    expect(rotated?.dividerPositions).toEqual([0.7]);
  });

  it('leaves a symmetric square bin untouched', () => {
    const placed = bin({
      width: 84,
      depth: 84,
      dividerPositions: [0.5],
      stackedHeight: 2,
    });
    expect(rotateBin(placed, index, [placed])).toBe(placed);
  });

  it('turns internals 180 degrees on a double rotate and restores them on four', () => {
    const placed = bin({
      width: 126,
      depth: 84,
      stackedHeight: 2,
      stackedColumns: 1,
      stackedRows: 1,
      stackedOffsetX: 2,
      stackedOffsetY: 0,
    });
    const once = rotateBin(placed, index, [placed]) as Bin;
    const twice = rotateBin(once, index, [once]);
    expect(twice).toMatchObject({
      width: 126,
      depth: 84,
      stackedOffsetX: 0,
      stackedOffsetY: 1,
    });
    const thrice = rotateBin(twice as Bin, index, [twice as Bin]) as Bin;
    const fourTimes = rotateBin(thrice, index, [thrice]);
    expect(fourTimes).toEqual(placed);
  });
});
