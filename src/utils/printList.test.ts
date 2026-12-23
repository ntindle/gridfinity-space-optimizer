import { describe, it, expect } from 'vitest';
import { buildPrintListCsv } from './printList';
import type { PrintPartSummary } from './printParts';

const part = (overrides: Partial<PrintPartSummary> = {}): PrintPartSummary => ({
  key: 'bin:42:84x42x6',
  kind: 'bin',
  swatch: 'bin',
  label: 'Bin 2 × 1 · 6u',
  stem: 'bin-2x1-6u',
  width: 83.5,
  depth: 41.5,
  height: 46.4,
  count: 4,
  ...overrides,
});


describe('buildPrintListCsv', () => {
  it('writes the header and one row per part with mm dims and file stem', () => {
    expect(buildPrintListCsv([part()])).toBe(
      '\uFEFFpart,count,width_mm,depth_mm,height_mm,kind,file_stem\r\n' +
        'Bin 2 × 1 · 6u,4,83.5,41.5,46.4,bin,bin-2x1-6u\r\n'
    );
  });

  it('quotes fields containing commas, quotes, or newlines', () => {
    const csv = buildPrintListCsv(
      [part({ label: 'Bin "special", large\nsecond line', stem: 'bin,"x"' })],
    );
    expect(csv).toBe(
      '\uFEFFpart,count,width_mm,depth_mm,height_mm,kind,file_stem\r\n' +
        '"Bin ""special"", large\nsecond line",4,83.5,41.5,46.4,bin,"bin,""x"""\r\n'
    );
  });

  it('starts with a UTF-8 BOM so Excel on Windows reads it as UTF-8', () => {
    const csv = buildPrintListCsv([part()]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.split('\r\n')[0]).toBe(
      '\uFEFFpart,count,width_mm,depth_mm,height_mm,kind,file_stem'
    );
  });

  it('rounds dimensions to two decimals', () => {
    const csv = buildPrintListCsv(
      [part({ width: 19.199999999, depth: 252.004, height: 5 })],
    );
    expect(csv).toContain(',19.2,252,5,bin,');
  });

  it('returns only the header for an empty plan', () => {
    expect(buildPrintListCsv([])).toBe(
      '\uFEFFpart,count,width_mm,depth_mm,height_mm,kind,file_stem\r\n'
    );
  });
});
