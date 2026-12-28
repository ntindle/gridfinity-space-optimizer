import { describe, it, expect } from 'vitest';
import { calculateGrids } from '@/utils/gridfinityUtils';
import {
  collectPrintParts,
  mergeTestFitParts,
  TEST_FIT_BASEPLATE_KEY,
  testFitParts,
} from './printParts';
import type { PrintPartSummary } from './printParts';
import { partVolumeMm3 } from './partVolumes';
import type { Bin, DrawerSize, PrinterSize } from '@/types';

const A1: PrinterSize = { x: 256, y: 256, z: 256 };
const drawer: DrawerSize = { width: 8, height: 4 };
const layout = calculateGrids(drawer, A1, false, false).layout;

const bin = (overrides: Partial<Bin>): Bin => ({
  id: 'b',
  x: 0,
  y: 0,
  width: 84,
  depth: 42,
  height: 6,
  label: '',
  ...overrides,
});

describe('collectPrintParts', () => {
  it('groups identical baseplates and multiplies counts by the drawer count', () => {
    const one = collectPrintParts({ layout, bins: [], numDrawers: 1, printerSize: A1 });
    const two = collectPrintParts({ layout, bins: [], numDrawers: 2, printerSize: A1 });
    expect(one.skippedBins).toBe(0);
    expect(one.parts.length).toBeGreaterThan(0);
    expect(two.parts).toHaveLength(one.parts.length);
    for (const part of two.parts) {
      const single = one.parts.find((candidate) => candidate.key === part.key);
      expect(part.count).toBe((single?.count ?? 0) * 2);
    }
    const baseplates = one.parts.filter((part) => part.kind === 'baseplate');
    expect(baseplates.length).toBeGreaterThan(0);
    expect(baseplates[0].swatch === 'baseplate' || baseplates[0].swatch === 'half-size').toBe(true);
    expect(baseplates[0].height).toBe(5);
  });

  it('splits split seams into tabbed and recessed baseplates when connectors are on', () => {
    const example = calculateGrids({ width: 22.5, height: 16.5 }, A1, false, false).layout;
    const off = collectPrintParts({ layout: example, bins: [], numDrawers: 1, printerSize: A1 });
    const on = collectPrintParts({
      layout: example,
      bins: [],
      numDrawers: 1,
      printerSize: A1,
      connectors: true,
    });
    const offBaseplates = off.parts.filter((part) => part.kind === 'baseplate');
    const onBaseplates = on.parts.filter((part) => part.kind === 'baseplate');
    expect(offBaseplates).toHaveLength(4);
    expect(onBaseplates).toHaveLength(6);
    for (const part of onBaseplates) {
      expect(part.gridGeometry?.connectors).toBeDefined();
      expect(part.label).toContain('· connectors');
    }
    expect(new Set(onBaseplates.map((part) => part.stem)).size).toBe(6);
    const corner = onBaseplates.find(
      (part) => part.gridGeometry?.columns === 6 && part.gridGeometry?.rows === 6 && part.gridGeometry?.connectors?.left === undefined
    );
    expect(corner?.gridGeometry?.connectors).toEqual({ right: 'tab', top: 'tab' });
    const middle = onBaseplates.find(
      (part) => part.gridGeometry?.columns === 6 && part.gridGeometry?.rows === 6 && part.gridGeometry?.connectors?.left === 'recess'
    );
    expect(middle?.gridGeometry?.connectors).toEqual({ left: 'recess', right: 'tab', top: 'tab' });
    expect(on.parts.filter((part) => part.kind === 'spacer')).toHaveLength(
      off.parts.filter((part) => part.kind === 'spacer').length
    );
  });

  it('labels spacers with their millimetre size', () => {
    const { parts } = collectPrintParts({ layout, bins: [], numDrawers: 1, printerSize: A1 });
    const spacers = parts.filter((part) => part.kind === 'spacer');
    expect(spacers.length).toBeGreaterThan(0);
    for (const spacer of spacers) {
      expect(spacer.label).toMatch(/^Spacer [\d.]+ × [\d.]+ mm$/);
      expect(spacer.swatch).toBe('spacer');
    }
  });

  it('lists bins first with their spec label, stem, and height', () => {
    const { parts, skippedBins } = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
    });
    expect(skippedBins).toBe(0);
    expect(parts[0].kind).toBe('bin');
    expect(parts[0].label).toBe('Bin 2 × 1 · 6u');
    expect(parts[0].stem).toBe('bin-2x1-6u');
    expect(parts[0].swatch).toBe('bin');
    expect(parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6 });
  });

  it('marks tabbed bins with the tab flag and the taller printed height', () => {
    const plain = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
    });
    const tabbed = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
      labelTabs: true,
    });
    expect(plain.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6 });
    expect(tabbed.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6, labelTab: true });
    expect(tabbed.parts[0].height - plain.parts[0].height).toBeCloseTo(12, 6);
    expect(tabbed.parts[0].key).toBe(plain.parts[0].key);
    expect(tabbed.parts[0].stem).toBe(plain.parts[0].stem);
  });

  it('marks divided bins with the divider count and the same printed height', () => {
    const plain = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
    });
    const divided = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
      dividerCount: 2,
    });
    expect(plain.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6 });
    expect(divided.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6, dividerCount: 2 });
    expect(divided.parts[0].height).toBe(plain.parts[0].height);
    expect(divided.parts[0].key).toBe(plain.parts[0].key);
    expect(divided.parts[0].stem).toBe(plain.parts[0].stem);
  });

  it('marks magnet bins with the magnet flag, label suffix, and magnets stem', () => {
    const plain = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
    });
    const magnet = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
      magnets: true,
    });
    expect(plain.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6 });
    expect(magnet.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6, magnetHoles: true });
    expect(magnet.parts[0].label).toBe('Bin 2 × 1 · 6u · magnet holes');
    expect(magnet.parts[0].stem).toBe('bin-2x1-6u-magnets');
    expect(magnet.parts[0].key).toBe(plain.parts[0].key);
    expect(magnet.parts[0].height).toBe(plain.parts[0].height);
  });

  it('suffixes only a non-default magnet size in label, stem, key, and geometry', () => {
    const custom = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
      magnets: true,
      magnetDiameter: 8,
      magnetThickness: 3,
    });
    expect(custom.parts[0].binGeometry).toEqual({
      columns: 2,
      rows: 1,
      cellSize: 42,
      height: 6,
      magnetHoles: true,
      magnetDiameter: 8,
      magnetThickness: 3,
    });
    expect(custom.parts[0].label).toBe('Bin 2 × 1 · 6u · magnet holes 8 × 3 mm');
    expect(custom.parts[0].stem).toBe('bin-2x1-6u-magnets-8x3');
    expect(custom.parts[0].key).toContain(':magnets-8x3');
    const explicitDefault = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
      magnets: true,
      magnetDiameter: 6,
      magnetThickness: 2,
    });
    expect(explicitDefault.parts[0].label).toBe('Bin 2 × 1 · 6u · magnet holes');
    expect(explicitDefault.parts[0].stem).toBe('bin-2x1-6u-magnets');
    expect(explicitDefault.parts[0].binGeometry).toEqual({
      columns: 2,
      rows: 1,
      cellSize: 42,
      height: 6,
      magnetHoles: true,
    });
    const hostile = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
      magnets: true,
      magnetDiameter: 99,
      magnetThickness: -5,
    });
    expect(hostile.parts[0].stem).toBe('bin-2x1-6u-magnets-8x1');
  });

  it('marks screw bins with the screw flag, label suffix, and screws stem', () => {
    const plain = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
    });
    const screwed = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
      screws: true,
    });
    expect(plain.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6 });
    expect(screwed.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6, screwHoles: true });
    expect(screwed.parts[0].label).toBe('Bin 2 × 1 · 6u · screw holes');
    expect(screwed.parts[0].stem).toBe('bin-2x1-6u-screws');
    expect(screwed.parts[0].key).toBe(plain.parts[0].key);
    expect(screwed.parts[0].height).toBe(plain.parts[0].height);
  });

  it('marks scoop bins with the scoop flag, label suffix, and scoop stem', () => {
    const plain = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
    });
    const scooped = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
      scoop: true,
    });
    expect(plain.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6 });
    expect(scooped.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6, scoop: true });
    expect(scooped.parts[0].label).toBe('Bin 2 × 1 · 6u · scoop');
    expect(scooped.parts[0].stem).toBe('bin-2x1-6u-scoop');
    expect(scooped.parts[0].key).toBe(plain.parts[0].key);
    expect(scooped.parts[0].height).toBe(plain.parts[0].height);
  });

  it('marks vase-mode bins with the vase-mode flag, label suffix, and vase-mode stem', () => {
    const plain = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
    });
    const vased = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
      vaseMode: true,
    });
    expect(plain.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6 });
    expect(vased.parts[0].binGeometry).toEqual({ columns: 2, rows: 1, cellSize: 42, height: 6, vaseMode: true });
    expect(vased.parts[0].label).toBe('Bin 2 × 1 · 6u · vase mode');
    expect(vased.parts[0].stem).toBe('bin-2x1-6u-vase-mode');
    expect(vased.parts[0].key).toBe(plain.parts[0].key);
    expect(vased.parts[0].height).toBe(plain.parts[0].height);
  });

  it('marks magnet and screw bins with both flags, suffixes, and stem parts', () => {
    const plain = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
    });
    const both = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', label: 'Screws' })],
      numDrawers: 1,
      printerSize: A1,
      magnets: true,
      screws: true,
    });
    expect(both.parts[0].binGeometry).toEqual({
      columns: 2,
      rows: 1,
      cellSize: 42,
      height: 6,
      magnetHoles: true,
      screwHoles: true,
    });
    expect(both.parts[0].label).toBe('Bin 2 × 1 · 6u · magnet holes · screw holes');
    expect(both.parts[0].stem).toBe('bin-2x1-6u-magnets-screws');
    expect(both.parts[0].key).toBe(plain.parts[0].key);
    expect(both.parts[0].height).toBe(plain.parts[0].height);
  });

  it('splits same-footprint bins by custom divider positions with distinct files', () => {
    const oneCell = (overrides: Partial<Bin>): Bin => ({
      ...bin(overrides),
      width: 42,
      depth: 42,
    });
    const { parts } = collectPrintParts({
      layout,
      bins: [
        oneCell({ id: 'one' }),
        oneCell({ id: 'two', x: 42, dividerPositions: [0.25] }),
        oneCell({ id: 'three', x: 84, dividerPositions: [0.25] }),
      ],
      numDrawers: 1,
      printerSize: A1,
      dividerCount: 1,
    });
    const bins = parts.filter((part) => part.kind === 'bin');
    expect(bins).toHaveLength(2);
    expect(bins[0].label).toBe('Bin 1 × 1 · 6u');
    expect(bins[0].stem).toBe('bin-1x1-6u');
    expect(bins[0].count).toBe(1);
    expect(bins[0].binGeometry).toEqual({ columns: 1, rows: 1, cellSize: 42, height: 6, dividerCount: 1 });
    expect(bins[1].label).toBe('Bin 1 × 1 · 6u · dividers at 25%');
    expect(bins[1].stem).toBe('bin-1x1-6u-dividers-25');
    expect(bins[1].count).toBe(2);
    expect(bins[1].binGeometry).toEqual({
      columns: 1,
      rows: 1,
      cellSize: 42,
      height: 6,
      dividerCount: 1,
      dividerPositions: [0.25],
    });
    expect(bins[0].key).not.toBe(bins[1].key);
  });

  it('keeps same-footprint bins in one part when positions match the even spacing', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({ id: 'one', width: 42, depth: 42 }),
        bin({ id: 'two', x: 42, width: 42, depth: 42, dividerPositions: [0.5] }),
      ],
      numDrawers: 1,
      printerSize: A1,
      dividerCount: 1,
    });
    const bins = parts.filter((part) => part.kind === 'bin');
    expect(bins).toHaveLength(1);
    expect(bins[0].count).toBe(2);
    expect(bins[0].label).toBe('Bin 1 × 1 · 6u');
    expect(bins[0].binGeometry).toEqual({ columns: 1, rows: 1, cellSize: 42, height: 6, dividerCount: 1 });
  });

  it('skips a tall bin on a short printer only when tabs are on', () => {
    const short: PrinterSize = { x: 256, y: 256, z: 50 };
    const plain = collectPrintParts({
      layout,
      bins: [bin({ id: 'one' })],
      numDrawers: 1,
      printerSize: short,
    });
    const tabbed = collectPrintParts({
      layout,
      bins: [bin({ id: 'one' })],
      numDrawers: 1,
      printerSize: short,
      labelTabs: true,
    });
    expect(plain.skippedBins).toBe(0);
    expect(tabbed.skippedBins).toBe(1);
    expect(tabbed.parts.some((part) => part.kind === 'bin')).toBe(false);
  });

  it('leaves out bins that do not fit and counts them as skipped', () => {
    const { parts, skippedBins } = collectPrintParts({
      layout,
      bins: [bin({ id: 'far', x: 10_000, y: 10_000 })],
      numDrawers: 1,
      printerSize: A1,
    });
    expect(skippedBins).toBe(1);
    expect(parts.some((part) => part.kind === 'bin')).toBe(false);
  });

  it('adds no lid parts when lids are off', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [bin({ id: 'one' })],
      numDrawers: 1,
      printerSize: A1,
    });
    expect(parts.some((part) => part.kind === 'lid')).toBe(false);
  });

  it('adds one lid per bin footprint when lids are on', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [bin({ id: 'one' })],
      numDrawers: 1,
      printerSize: A1,
      lids: true,
    });
    const lids = parts.filter((part) => part.kind === 'lid');
    expect(lids).toHaveLength(1);
    expect(lids[0].label).toBe('Lid 2 × 1');
    expect(lids[0].stem).toBe('lid-2x1');
    expect(lids[0].width).toBeCloseTo(83.5, 6);
    expect(lids[0].depth).toBeCloseTo(41.5, 6);
    expect(lids[0].height).toBe(5.5);
    expect(lids[0].count).toBe(1);
    expect(lids[0].swatch).toBe('bin');
  });

  it('shares one lid across bins with the same footprint but different heights', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [bin({ id: 'one', height: 3 }), bin({ id: 'two', x: 84, height: 6 })],
      numDrawers: 1,
      printerSize: A1,
      lids: true,
    });
    const lids = parts.filter((part) => part.kind === 'lid');
    expect(lids).toHaveLength(1);
    expect(lids[0].count).toBe(2);
    expect(parts.filter((part) => part.kind === 'bin')).toHaveLength(2);
  });

  it('multiplies lid counts by the drawer count and leaves out lids for skipped bins', () => {
    const { parts, skippedBins } = collectPrintParts({
      layout,
      bins: [bin({ id: 'one' }), bin({ id: 'far', x: 10_000, y: 10_000 })],
      numDrawers: 2,
      printerSize: A1,
      lids: true,
    });
    expect(skippedBins).toBe(1);
    const lids = parts.filter((part) => part.kind === 'lid');
    expect(lids).toHaveLength(1);
    expect(lids[0].count).toBe(2);
  });

  it('groups identical bins into one part with a multiplied count', () => {
    const { parts, skippedBins } = collectPrintParts({
      layout,
      bins: [bin({ id: 'a' }), bin({ id: 'b', x: 84 }), bin({ id: 'c', y: 42, height: 3 })],
      numDrawers: 3,
      printerSize: A1,
    });
    expect(skippedBins).toBe(0);
    const summaries = parts.filter((part) => part.kind === 'bin');
    expect(summaries).toHaveLength(2);
    expect(summaries[0].count).toBe(6);
    expect(summaries[0].label).toBe('Bin 2 × 1 · 6u');
    expect(summaries[1].count).toBe(3);
    expect(summaries[1].label).toBe('Bin 2 × 1 · 3u');
  });
});

describe('testFitParts', () => {
  const baseplate = (overrides: Partial<PrintPartSummary> = {}): PrintPartSummary => ({
    key: 'baseplate:84x84',
    kind: 'baseplate',
    swatch: 'baseplate',
    label: 'Baseplate 2 × 2',
    stem: 'baseplate-2x2',
    width: 84,
    depth: 84,
    height: 5,
    count: 2,
    gridGeometry: { columns: 2, rows: 2, cellSize: 42 },
    ...overrides,
  });
  const spacer = (overrides: Partial<PrintPartSummary> = {}): PrintPartSummary => ({
    key: 'spacer:252x41.1',
    kind: 'spacer',
    swatch: 'spacer',
    label: 'Spacer 252 × 41.1 mm',
    stem: 'spacer-252x41.1mm',
    width: 252,
    depth: 41.1,
    height: 5,
    count: 4,
    ...overrides,
  });

  it('returns a 1 × 1 baseplate with spec geometry', () => {
    const [part] = testFitParts([]);
    expect(part.key).toBe(TEST_FIT_BASEPLATE_KEY);
    expect(part.kind).toBe('baseplate');
    expect(part.label).toBe('Baseplate 1 × 1');
    expect(part.width).toBe(42);
    expect(part.depth).toBe(42);
    expect(part.height).toBe(5);
    expect(part.count).toBe(1);
    expect(part.gridGeometry).toEqual({ columns: 1, rows: 1, cellSize: 42 });
  });

  it('adds one edge spacer, the first spacer by key', () => {
    const wide = spacer({ key: 'spacer:252x41.1', count: 4 });
    const narrow = spacer({
      key: 'spacer:35.2x101.6',
      label: 'Spacer 35.2 × 101.6 mm',
      stem: 'spacer-35.2x101.6mm',
      width: 35.2,
      depth: 101.6,
      count: 2,
    });
    const parts = testFitParts([baseplate(), narrow, wide]);
    expect(parts).toHaveLength(2);
    expect(parts[1].key).toBe('spacer:252x41.1');
    expect(parts[1].count).toBe(1);
    expect(parts[1].width).toBe(252);
    expect(parts[1].depth).toBe(41.1);
  });

  it('returns only the baseplate when the layout has no spacer', () => {
    expect(testFitParts([baseplate()])).toHaveLength(1);
  });

  it('does not change the layout spacer count', () => {
    const original = spacer({ count: 4 });
    testFitParts([baseplate(), original]);
    expect(original.count).toBe(4);
  });
});

describe('mergeTestFitParts', () => {
  const testBaseplate = (): PrintPartSummary => ({
    key: TEST_FIT_BASEPLATE_KEY,
    kind: 'baseplate',
    swatch: 'baseplate',
    label: 'Baseplate 1 × 1',
    stem: 'baseplate-1x1',
    width: 42,
    depth: 42,
    height: 5,
    count: 1,
    gridGeometry: { columns: 1, rows: 1, cellSize: 42 },
  });
  const layoutSpacer = (count: number): PrintPartSummary => ({
    key: 'spacer:126x10.8',
    kind: 'spacer',
    swatch: 'spacer',
    label: 'Spacer 126 × 10.8 mm',
    stem: 'spacer-126x10.8mm',
    width: 126,
    depth: 10.8,
    height: 5,
    count,
  });

  it('appends the test baseplate when the layout has no 1 × 1 baseplate', () => {
    const merged = mergeTestFitParts([layoutSpacer(2)], [testBaseplate()]);
    expect(merged).toHaveLength(2);
    expect(merged[1].key).toBe(TEST_FIT_BASEPLATE_KEY);
    expect(merged[1].count).toBe(1);
    expect(merged[0].count).toBe(2);
  });

  it('bumps the count instead of duplicating a part with the same stem', () => {
    const layoutBaseplate: PrintPartSummary = {
      ...testBaseplate(),
      key: 'baseplate:42x42',
      count: 3,
    };
    const merged = mergeTestFitParts(
      [layoutBaseplate, layoutSpacer(2)],
      [testBaseplate(), { ...layoutSpacer(2), count: 1 }]
    );
    expect(merged).toHaveLength(2);
    expect(merged[0].key).toBe('baseplate:42x42');
    expect(merged[0].count).toBe(4);
    expect(merged[1].key).toBe('spacer:126x10.8');
    expect(merged[1].count).toBe(3);
    expect(merged.map((part) => part.stem)).toEqual([
      'baseplate-1x1',
      'spacer-126x10.8mm',
    ]);
  });

  it('returns the layout parts unchanged when there are no test parts', () => {
    const parts = [layoutSpacer(2)];
    expect(mergeTestFitParts(parts, [])).toEqual(parts);
  });
});

describe('collectPrintParts holders', () => {
  it('splits holder bins into their own part with holder stem, label, and geometry', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [bin({ id: 'a' }), bin({ id: 'b', x: 84, holder: 'aa' })],
      numDrawers: 1,
      printerSize: A1,
      dividerCount: 1,
    });
    const bins = parts.filter((part) => part.kind === 'bin');
    expect(bins).toHaveLength(2);
    const holder = bins.find((part) => part.binGeometry?.holder === 'aa');
    const plain = bins.find((part) => part.binGeometry?.holder === undefined);
    expect(holder?.stem).toBe('bin-2x1-6u-aa-holder');
    expect(holder?.label).toContain('AA holder');
    expect(holder?.binGeometry?.dividerCount).toBeUndefined();
    expect(plain?.binGeometry?.dividerCount).toBe(1);
    expect(partVolumeMm3(holder as PrintPartSummary)).toBeGreaterThan(
      partVolumeMm3({ ...(holder as PrintPartSummary), binGeometry: { ...(holder as PrintPartSummary).binGeometry, holder: undefined } })
    );
  });

  it('merges holder bins with legacy divider positions into one part with a unique stem', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({ id: 'a', holder: 'aa', dividerPositions: [0.25] }),
        bin({ id: 'b', x: 84, holder: 'aa' }),
      ],
      numDrawers: 1,
      printerSize: A1,
      dividerCount: 1,
    });
    const bins = parts.filter((part) => part.kind === 'bin');
    expect(bins).toHaveLength(1);
    expect(bins[0].stem).toBe('bin-2x1-6u-aa-holder');
    expect(bins[0].count).toBe(2);
    expect(bins[0].binGeometry?.dividerPositions).toBeUndefined();
    const stems = parts.map((part) => part.stem);
    expect(new Set(stems).size).toBe(stems.length);
  });

  it('prints one extra plain bin for a stacked bin without duplicating stems', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [bin({ id: 'a', height: 3, stackedHeight: 2 })],
      numDrawers: 1,
      printerSize: A1,
    });
    const bins = parts.filter((part) => part.kind === 'bin');
    expect(bins.map((part) => [part.stem, part.count])).toEqual([
      ['bin-2x1-3u', 1],
      ['bin-2x1-2u', 1],
    ]);
    const stems = parts.map((part) => part.stem);
    expect(new Set(stems).size).toBe(stems.length);
  });

  it('merges a stacked bin into a placed bin of the same size and multiplies by drawers', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({ id: 'a', height: 3, stackedHeight: 2 }),
        bin({ id: 'b', x: 84, height: 2 }),
      ],
      numDrawers: 2,
      printerSize: A1,
    });
    const bins = parts.filter((part) => part.kind === 'bin');
    expect(bins.map((part) => [part.stem, part.count])).toEqual([
      ['bin-2x1-3u', 2],
      ['bin-2x1-2u', 4],
    ]);
  });

  it('keeps one lid per stack when stacked bins are present', () => {
    const plain = collectPrintParts({
      layout,
      bins: [bin({ id: 'a', height: 3 })],
      numDrawers: 1,
      printerSize: A1,
      lids: true,
    }).parts.filter((part) => part.kind === 'lid');
    const stacked = collectPrintParts({
      layout,
      bins: [bin({ id: 'a', height: 3, stackedHeight: 2 })],
      numDrawers: 1,
      printerSize: A1,
      lids: true,
    }).parts.filter((part) => part.kind === 'lid');
    expect(stacked.map((part) => [part.stem, part.count])).toEqual(
      plain.map((part) => [part.stem, part.count])
    );
    expect(stacked[0].count).toBe(1);
    const mixed = collectPrintParts({
      layout,
      bins: [
        bin({ id: 'a', height: 3, stackedHeight: 2 }),
        bin({ id: 'b', x: 84, height: 2 }),
      ],
      numDrawers: 1,
      printerSize: A1,
      lids: true,
    }).parts;
    expect(mixed.filter((part) => part.kind === 'lid')[0].count).toBe(2);
    expect(
      mixed.filter((part) => part.kind === 'bin').reduce((sum, part) => sum + part.count, 0)
    ).toBe(3);
  });

  it('prints both stacked layers of a three-layer stack with one lid', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [bin({ id: 'a', height: 3, stackedHeight: 3, stackedThirdHeight: 2 })],
      numDrawers: 1,
      printerSize: A1,
      lids: true,
    });
    expect(parts.filter((part) => part.kind === 'bin').map((part) => [part.stem, part.count])).toEqual([
      ['bin-2x1-3u', 2],
      ['bin-2x1-2u', 1],
    ]);
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-2x1', 1],
    ]);
  });


  it('prints all stacked layers of a four-layer stack with one lid sized to the fourth', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({
          id: 'a',
          width: 168,
          depth: 84,
          height: 3,
          stackedHeight: 2,
          stackedThirdHeight: 4,
          stackedFourthHeight: 5,
          stackedColumns: 3,
          stackedRows: 2,
          stackedThirdColumns: 2,
          stackedThirdRows: 1,
          stackedFourthColumns: 1,
          stackedFourthRows: 1,
          stackedFourthOffsetX: 1,
        }),
      ],
      numDrawers: 2,
      printerSize: A1,
      lids: true,
    });
    expect(parts.filter((part) => part.kind === 'bin').map((part) => [part.stem, part.count])).toEqual([
      ['bin-4x2-3u', 2],
      ['bin-3x2-2u', 2],
      ['bin-2x1-4u', 2],
      ['bin-1x1-5u', 2],
    ]);
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-1x1', 2],
    ]);
  });

  it('prints all stacked layers of a five-layer stack with one lid sized to the fifth', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({
          id: 'a',
          width: 168,
          depth: 84,
          height: 3,
          stackedHeight: 2,
          stackedThirdHeight: 4,
          stackedFourthHeight: 5,
          stackedFifthHeight: 6,
          stackedColumns: 3,
          stackedRows: 2,
          stackedThirdColumns: 2,
          stackedThirdRows: 1,
          stackedFourthColumns: 2,
          stackedFourthRows: 1,
          stackedFifthColumns: 1,
          stackedFifthRows: 1,
          stackedFifthOffsetX: 1,
        }),
      ],
      numDrawers: 1,
      printerSize: A1,
      lids: true,
    });
    expect(parts.filter((part) => part.kind === 'bin').map((part) => [part.stem, part.count])).toEqual([
      ['bin-4x2-3u', 1],
      ['bin-3x2-2u', 1],
      ['bin-2x1-5u', 1],
      ['bin-2x1-4u', 1],
      ['bin-1x1-6u', 1],
    ]);
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-1x1', 1],
    ]);
  });

  it('suppresses the fifth layer and sizes the lid to the third when the fourth is too tall', () => {
    const shortPrinter: PrinterSize = { x: 256, y: 256, z: 30 };
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({
          id: 'a',
          width: 168,
          depth: 42,
          height: 3,
          stackedHeight: 2,
          stackedThirdHeight: 2,
          stackedFourthHeight: 20,
          stackedFifthHeight: 2,
          stackedColumns: 3,
          stackedThirdColumns: 2,
          stackedFourthColumns: 1,
          stackedFifthColumns: 1,
        }),
      ],
      numDrawers: 1,
      printerSize: shortPrinter,
      lids: true,
    });
    expect(parts.filter((part) => part.kind === 'bin').map((part) => part.stem)).toEqual([
      'bin-4x1-3u',
      'bin-3x1-2u',
      'bin-2x1-2u',
    ]);
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-2x1', 1],
    ]);
  });

  it('sizes the lid to the third layer when only the fourth layer is too tall', () => {
    const shortPrinter: PrinterSize = { x: 256, y: 256, z: 30 };
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({
          id: 'a',
          width: 168,
          depth: 42,
          height: 3,
          stackedHeight: 2,
          stackedThirdHeight: 2,
          stackedFourthHeight: 20,
          stackedColumns: 3,
          stackedThirdColumns: 2,
          stackedFourthColumns: 1,
        }),
      ],
      numDrawers: 1,
      printerSize: shortPrinter,
      lids: true,
    });
    expect(parts.filter((part) => part.kind === 'bin').map((part) => part.stem)).not.toContain(
      'bin-1x1-20u'
    );
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-2x1', 1],
    ]);
  });

  it('prints a smaller stacked footprint with a normalized stem and a top-sized lid', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({
          id: 'a',
          width: 84,
          depth: 84,
          height: 3,
          holder: 'aa',
          stackedHeight: 2,
          stackedThirdHeight: 4,
          stackedColumns: 1,
          stackedRows: 2,
          stackedOffsetX: 1,
        }),
      ],
      numDrawers: 2,
      printerSize: A1,
      lids: true,
      magnets: true,
    });
    const bins = parts.filter((part) => part.kind === 'bin');
    expect(bins.map((part) => [part.stem, part.count])).toEqual([
      ['bin-2x2-3u-aa-holder-magnets', 2],
      ['bin-2x1-4u-magnets', 2],
      ['bin-2x1-2u-magnets', 2],
    ]);
    expect(bins.filter((part) => part.stem.startsWith('bin-2x1')).every((part) => part.binGeometry?.holder === undefined)).toBe(true);
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-2x1', 2],
    ]);
  });

  it('prints the third layer at its own footprint with a top-sized lid', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({
          id: 'a',
          width: 126,
          depth: 84,
          height: 3,
          stackedHeight: 2,
          stackedThirdHeight: 4,
          stackedColumns: 2,
          stackedRows: 2,
          stackedOffsetX: 1,
          stackedThirdColumns: 1,
          stackedThirdRows: 1,
          stackedThirdOffsetX: 1,
          stackedThirdOffsetY: 1,
        }),
      ],
      numDrawers: 2,
      printerSize: A1,
      lids: true,
    });
    const bins = parts.filter((part) => part.kind === 'bin');
    expect(bins.map((part) => [part.stem, part.count])).toEqual([
      ['bin-3x2-3u', 2],
      ['bin-2x2-2u', 2],
      ['bin-1x1-4u', 2],
    ]);
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-1x1', 2],
    ]);
  });

  it('sizes the lid to the stacked bin when only the smaller third layer is too tall', () => {
    const shortPrinter: PrinterSize = { x: 256, y: 256, z: 30 };
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({
          id: 'a',
          width: 126,
          depth: 42,
          height: 3,
          stackedHeight: 2,
          stackedThirdHeight: 20,
          stackedColumns: 2,
          stackedThirdColumns: 1,
        }),
      ],
      numDrawers: 1,
      printerSize: shortPrinter,
      lids: true,
    });
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-2x1', 1],
    ]);
  });

  it('sizes the lid to the base when every stacked layer is too tall to print', () => {
    const shortPrinter: PrinterSize = { x: 256, y: 256, z: 30 };
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({
          id: 'a',
          height: 3,
          stackedHeight: 20,
          stackedThirdHeight: 20,
          stackedColumns: 1,
          stackedOffsetX: 1,
        }),
      ],
      numDrawers: 1,
      printerSize: shortPrinter,
      lids: true,
    });
    expect(parts.filter((part) => part.kind === 'bin').map((part) => part.stem)).toEqual(['bin-2x1-3u']);
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-2x1', 1],
    ]);
  });

  it('sizes the lid to the stacked footprint when only the third layer is too tall', () => {
    const shortPrinter: PrinterSize = { x: 256, y: 256, z: 30 };
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({
          id: 'a',
          height: 3,
          stackedHeight: 2,
          stackedThirdHeight: 20,
          stackedColumns: 1,
          stackedOffsetX: 1,
        }),
      ],
      numDrawers: 1,
      printerSize: shortPrinter,
      lids: true,
    });
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-1x1', 1],
    ]);
  });

  it('suppresses the fourth layer and sizes the lid to the second when the third is too tall', () => {
    const shortPrinter: PrinterSize = { x: 256, y: 256, z: 30 };
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({
          id: 'a',
          width: 168,
          depth: 42,
          height: 3,
          stackedHeight: 2,
          stackedThirdHeight: 20,
          stackedFourthHeight: 2,
          stackedColumns: 3,
          stackedThirdColumns: 2,
          stackedFourthColumns: 1,
        }),
      ],
      numDrawers: 1,
      printerSize: shortPrinter,
      lids: true,
    });
    expect(parts.filter((part) => part.kind === 'bin').map((part) => part.stem)).toEqual([
      'bin-4x1-3u',
      'bin-3x1-2u',
    ]);
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-3x1', 1],
    ]);
  });

  it('suppresses every stacked layer and sizes the lid to the base when the second is too tall', () => {
    const shortPrinter: PrinterSize = { x: 256, y: 256, z: 30 };
    const { parts } = collectPrintParts({
      layout,
      bins: [
        bin({
          id: 'a',
          width: 168,
          depth: 42,
          height: 3,
          stackedHeight: 20,
          stackedThirdHeight: 2,
          stackedFourthHeight: 2,
          stackedColumns: 3,
          stackedThirdColumns: 2,
          stackedFourthColumns: 1,
        }),
      ],
      numDrawers: 1,
      printerSize: shortPrinter,
      lids: true,
    });
    expect(parts.filter((part) => part.kind === 'bin').map((part) => part.stem)).toEqual([
      'bin-4x1-3u',
    ]);
    expect(parts.filter((part) => part.kind === 'lid').map((part) => [part.stem, part.count])).toEqual([
      ['lid-4x1', 1],
    ]);
  });

  it('sizes the lid to the base while stacking is blocked', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [bin({ id: 'a', height: 3, stackedHeight: 2, stackedColumns: 1, stackedOffsetX: 1 })],
      numDrawers: 1,
      printerSize: A1,
      lids: true,
      scoop: true,
    });
    expect(parts.filter((part) => part.kind === 'lid').map((part) => part.stem)).toEqual(['lid-2x1']);
  });

  it('ignores stacked bins while label tabs or scoop are on', () => {
    for (const flags of [{ labelTabs: true }, { scoop: true }]) {
      const { parts } = collectPrintParts({
        layout,
        bins: [bin({ id: 'a', height: 3, stackedHeight: 2 })],
        numDrawers: 1,
        printerSize: A1,
        ...flags,
      });
      const bins = parts.filter((part) => part.kind === 'bin');
      expect(bins).toHaveLength(1);
      expect(bins[0].count).toBe(1);
    }
  });

  it('applies global magnet, screw, and vase flags to the stacked bin part', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [bin({ id: 'a', height: 3, stackedHeight: 2, holder: 'aa' })],
      numDrawers: 1,
      printerSize: A1,
      magnets: true,
      screws: true,
    });
    const stacked = parts.find((part) => part.stem.startsWith('bin-2x1-2u'));
    expect(stacked?.binGeometry?.magnetHoles).toBe(true);
    expect(stacked?.binGeometry?.screwHoles).toBe(true);
    expect(stacked?.binGeometry?.holder).toBeUndefined();
    const vase = collectPrintParts({
      layout,
      bins: [bin({ id: 'a', height: 3, stackedHeight: 2 })],
      numDrawers: 1,
      printerSize: A1,
      vaseMode: true,
    }).parts.find((part) => part.stem.startsWith('bin-2x1-2u'));
    expect(vase?.binGeometry?.vaseMode).toBe(true);
  });

  it('adds no holder volume in vase mode', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [bin({ id: 'b', holder: 'aa' })],
      numDrawers: 1,
      printerSize: A1,
      vaseMode: true,
    });
    const holder = parts.find((part) => part.binGeometry?.holder === 'aa') as PrintPartSummary;
    const plainVase = collectPrintParts({
      layout,
      bins: [bin({ id: 'a' })],
      numDrawers: 1,
      printerSize: A1,
      vaseMode: true,
    }).parts.find((part) => part.kind === 'bin') as PrintPartSummary;
    expect(partVolumeMm3(holder)).toBeCloseTo(partVolumeMm3(plainVase), 6);
  });
});

describe('collectPrintParts baseplate floor', () => {
  it('suffixes floored baseplates and raises their height while spacers stay 5 mm', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [],
      numDrawers: 1,
      printerSize: A1,
      baseplateMagnets: true,
    });
    const baseplates = parts.filter((part) => part.kind === 'baseplate');
    expect(baseplates.length).toBeGreaterThan(0);
    for (const part of baseplates) {
      expect(part.height).toBe(7.5);
      expect(part.label).toContain('· magnet holes');
      expect(part.stem).toMatch(/-magnets$/);
      expect(part.key).toContain(':magnets');
      expect(part.gridGeometry?.floor).toEqual({
        magnetHoles: true,
        magnetDiameter: 6,
        magnetThickness: 2,
      });
    }
    for (const spacer of parts.filter((part) => part.kind === 'spacer')) {
      expect(spacer.height).toBe(5);
      expect(spacer.stem).not.toContain('magnets');
    }
  });

  it('suffixes a non-default magnet size and screw floors, with magnets winning', () => {
    const custom = collectPrintParts({
      layout,
      bins: [],
      numDrawers: 1,
      printerSize: A1,
      baseplateMagnets: true,
      baseplateScrews: true,
      magnetDiameter: 8,
      magnetThickness: 3,
    });
    const customPlate = custom.parts.find((part) => part.kind === 'baseplate');
    expect(customPlate?.height).toBe(8.5);
    expect(customPlate?.label).toContain('· magnet holes 8 × 3 mm');
    expect(customPlate?.stem).toMatch(/-magnets-8x3$/);
    expect(customPlate?.key).toContain(':magnets-8x3');

    const screws = collectPrintParts({
      layout,
      bins: [],
      numDrawers: 1,
      printerSize: A1,
      baseplateScrews: true,
    });
    const screwPlate = screws.parts.find((part) => part.kind === 'baseplate');
    expect(screwPlate?.height).toBe(7.5);
    expect(screwPlate?.label).toContain('· screw holes');
    expect(screwPlate?.stem).toMatch(/-screws$/);
    expect(screwPlate?.gridGeometry?.floor).toEqual({ screwHoles: true });
  });

  it('carries the floor into the test-fit baseplate', () => {
    const { parts } = collectPrintParts({
      layout,
      bins: [],
      numDrawers: 1,
      printerSize: A1,
      baseplateScrews: true,
    });
    const testParts = testFitParts(parts);
    expect(testParts[0].key).toBe(TEST_FIT_BASEPLATE_KEY);
    expect(testParts[0].label).toBe('Baseplate 1 × 1 · screw holes');
    expect(testParts[0].stem).toBe('baseplate-1x1-screws');
    expect(testParts[0].height).toBe(7.5);
    expect(testParts[0].gridGeometry?.floor).toEqual({ screwHoles: true });
  });
});
