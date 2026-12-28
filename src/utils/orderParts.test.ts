import { describe, expect, it } from "vitest";
import { calculateGrids } from "@/utils/gridfinityUtils";
import { collectPrintParts, type PrintPartSummary } from "@/utils/printParts";
import {
  SLANT_MAX_PART_MM,
  buildOrderPlan,
  orderPlanProblem,
} from "@/utils/orderParts";
import type { PrinterSize } from "@/types";

const A1: PrinterSize = { x: 256, y: 256, z: 256 };

const partsFor = (width: number, height: number): PrintPartSummary[] => {
  const layout = calculateGrids({ width, height }, A1, false, false).layout;
  return collectPrintParts({ layout, bins: [], numDrawers: 1, printerSize: A1 })
    .parts;
};

describe("buildOrderPlan", () => {
  it("splits a 6x6 baseplate into pieces within the 220 mm limit", () => {
    const plan = buildOrderPlan(partsFor(15, 12));
    expect(plan.parts.length).toBeGreaterThan(0);
    for (const part of plan.parts) {
      expect(part.width).toBeLessThanOrEqual(SLANT_MAX_PART_MM);
      expect(part.depth).toBeLessThanOrEqual(SLANT_MAX_PART_MM);
      expect(part.stlBytes).toBeGreaterThan(84);
      expect(part.stlBase64.length).toBeGreaterThan(100);
    }
    expect(plan.warnings.join(" ")).toContain("220 mm");
    const baseplateCells = plan.parts
      .filter((part) => part.label.startsWith("Baseplate"))
      .reduce((sum, part) => {
        const match = /Baseplate (\d+) × (\d+)/.exec(part.label);
        return sum + (match ? Number(match[1]) * Number(match[2]) * part.count : 0);
      }, 0);
    expect(baseplateCells).toBe(63);
  });

  it("dedupes identical split pieces with summed counts", () => {
    const plan = buildOrderPlan(partsFor(15, 12));
    const keys = plan.parts.map((part) => part.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("excludes bins too large to split and warns about vase mode", () => {
    const bigBin: PrintPartSummary = {
      key: "bin:big",
      kind: "bin",
      swatch: "bin",
      label: "Bin 6 × 1 · 3u",
      stem: "bin-6x1-3u",
      width: 251.5,
      depth: 41.5,
      height: 21,
      count: 2,
      binGeometry: { columns: 6, rows: 1, cellSize: 42, height: 3 },
    };
    const vaseBin: PrintPartSummary = {
      ...bigBin,
      key: "bin:vase",
      label: "Bin 1 × 1 · 3u · vase mode",
      stem: "bin-1x1-3u-vase-mode",
      width: 41.5,
      count: 1,
      binGeometry: { columns: 1, rows: 1, cellSize: 42, height: 3, vaseMode: true },
    };
    const plan = buildOrderPlan([bigBin, vaseBin]);
    expect(plan.parts).toHaveLength(1);
    expect(plan.excluded.join(" ")).toContain("cannot be split");
    expect(plan.warnings.join(" ")).toContain("Vase mode");
  });

  it("reserves room for edge extensions when splitting baseplates", () => {
    const extended: PrintPartSummary = {
      key: "baseplate:10x5+ext",
      kind: "baseplate",
      swatch: "baseplate",
      label: "Baseplate 10 × 5 · +20 mm right edge",
      stem: "baseplate-10x5",
      width: 440,
      depth: 210,
      height: 5,
      count: 1,
      gridGeometry: { columns: 10, rows: 5, cellSize: 42, extendRightMm: 20 },
    };
    const plan = buildOrderPlan([extended]);
    expect(plan.excluded).toHaveLength(0);
    for (const part of plan.parts) {
      expect(part.width).toBeLessThanOrEqual(SLANT_MAX_PART_MM);
    }
    const cells = plan.parts.reduce((sum, part) => {
      const match = /Baseplate (\d+) × (\d+)/.exec(part.label);
      return sum + (match ? Number(match[1]) * Number(match[2]) * part.count : 0);
    }, 0);
    expect(cells).toBe(50);
    expect(plan.parts.some((part) => part.stem.includes("ext-r20"))).toBe(true);
  });

  it("caps total parts with an honest problem message", () => {
    const many: PrintPartSummary = {
      key: "bin:many",
      kind: "bin",
      swatch: "bin",
      label: "Bin 1 × 1 · 3u",
      stem: "bin-1x1-3u",
      width: 41.5,
      depth: 41.5,
      height: 21,
      count: 501,
      binGeometry: { columns: 1, rows: 1, cellSize: 42, height: 3 },
    };
    const plan = buildOrderPlan([many]);
    expect(orderPlanProblem(plan)).toContain("500");
    expect(orderPlanProblem(buildOrderPlan([]))).toContain("nothing");
  });
});

describe("buildOrderPlan floored baseplates", () => {
  it("keeps the floor, label, stem, and height on split pieces", () => {
    const layout = calculateGrids({ width: 15, height: 12 }, A1, false, false).layout;
    const parts = collectPrintParts({
      layout,
      bins: [],
      numDrawers: 1,
      printerSize: A1,
      baseplateMagnets: true,
      magnetDiameter: 8,
      magnetThickness: 3,
    }).parts;
    const plan = buildOrderPlan(parts);
    const baseplates = plan.parts.filter((part) => part.label.startsWith("Baseplate"));
    expect(baseplates.length).toBeGreaterThan(1);
    for (const part of baseplates) {
      expect(part.height).toBe(8.5);
      expect(part.label).toContain("magnet holes 8 × 3 mm");
      expect(part.stem).toMatch(/-magnets-8x3$/);
      expect(part.key).toContain("-magnets-8x3");
    }
    const keys = plan.parts.map((part) => part.key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
