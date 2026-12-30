import { describe, expect, it } from "vitest";
import { calculateGrids } from "@/utils/gridfinityUtils";
import {
  MAX_CORNER_CUTOUTS,
  applyCornerCutouts,
  clampCornerCutouts,
  cutoutRect,
  drawerOutlinePoints,
  sanitizeCornerCutouts,
  validateCornerCutout,
} from "@/utils/cornerCutouts";
import { binIssues, canPlace, findFreeSpot, gridCells, indexCells, rotateBin } from "@/utils/bins";
import { collectPrintParts } from "@/utils/printParts";
import type { Bin, CornerCutout } from "@/types";

const PRINTER = { x: 256, y: 256, z: 256 };
const DRAWER = { width: 15, height: 12 };
const DRAWER_MM = { width: 381, height: 304.8 };

const cutout = (overrides: Partial<CornerCutout>): CornerCutout => ({
  corner: "top-left",
  width: 42,
  depth: 42,
  ...overrides,
});

const baseResult = () => calculateGrids(DRAWER, PRINTER, false, false);

const cellKeys = (layout: ReturnType<typeof baseResult>["layout"]): Set<string> =>
  new Set(gridCells(layout).map((cell) => `${cell.x},${cell.y}`));

const spacerAt = (
  layout: ReturnType<typeof baseResult>["layout"],
  pixelX: number,
  pixelY: number
) =>
  layout.find(
    (item) => item.type === "spacer" && item.pixelX === pixelX && item.pixelY === pixelY
  );

describe("sanitizeCornerCutouts", () => {
  it("keeps valid cutouts and rounds to hundredths", () => {
    expect(
      sanitizeCornerCutouts([{ corner: "top-right", width: 30.005, depth: 42 }])
    ).toEqual([{ corner: "top-right", width: 30.01, depth: 42 }]);
  });

  it("drops junk, unknown corners, and duplicate corners", () => {
    const cleaned = sanitizeCornerCutouts([
      null,
      "nope",
      { corner: "middle", width: 42, depth: 42 },
      { corner: "top-left", width: 0, depth: 42 },
      { corner: "top-left", width: Number.NaN, depth: 42 },
      { corner: "top-left", width: 30, depth: 30 },
      { corner: "top-left", width: 84, depth: 84 },
      { corner: "bottom-right", width: 42, depth: 42 },
    ]);
    expect(cleaned).toEqual([
      { corner: "top-left", width: 30, depth: 30 },
      { corner: "bottom-right", width: 42, depth: 42 },
    ]);
    expect(cleaned.length).toBeLessThanOrEqual(MAX_CORNER_CUTOUTS);
  });

  it("returns nothing for non-array input", () => {
    expect(sanitizeCornerCutouts(undefined)).toEqual([]);
    expect(sanitizeCornerCutouts("[]")).toEqual([]);
  });
});

describe("clampCornerCutouts", () => {
  it("clamps a cutout to the drawer edges", () => {
    expect(clampCornerCutouts([cutout({ width: 9999, depth: 9999 })], DRAWER_MM)).toEqual([
      { corner: "top-left", width: 380, depth: 303.8 },
    ]);
  });

  it("clamps overlapping cutouts on one edge to leave a strip", () => {
    const clamped = clampCornerCutouts(
      [cutout({ width: 300 }), cutout({ corner: "top-right", width: 300 })],
      DRAWER_MM
    );
    expect(clamped).toEqual([
      { corner: "top-left", width: 300, depth: 42 },
      { corner: "top-right", width: 80, depth: 42 },
    ]);
  });

  it("drops a cutout with no room left on its edge", () => {
    const clamped = clampCornerCutouts(
      [cutout({ width: 380 }), cutout({ corner: "top-right", width: 10 })],
      DRAWER_MM
    );
    expect(clamped).toEqual([{ corner: "top-left", width: 380, depth: 42 }]);
  });
});

describe("validateCornerCutout", () => {
  it("accepts a cutout inside the drawer", () => {
    expect(validateCornerCutout(cutout({}), DRAWER_MM, [])).toBeNull();
  });

  it("rejects bad numbers and empty sizes", () => {
    expect(validateCornerCutout(cutout({ width: Number.NaN }), DRAWER_MM, [])).toMatch(/numbers/);
    expect(validateCornerCutout(cutout({ width: 0 }), DRAWER_MM, [])).toMatch(/more than zero/);
  });

  it("rejects a second cutout on the same corner", () => {
    expect(validateCornerCutout(cutout({}), DRAWER_MM, [cutout({})])).toMatch(/already has/);
  });

  it("rejects cutouts overlapping the opposite corner or taking the whole edge", () => {
    expect(
      validateCornerCutout(cutout({ corner: "top-right", width: 300 }), DRAWER_MM, [
        cutout({ width: 100 }),
      ])
    ).toMatch(/overlaps/);
    expect(validateCornerCutout(cutout({ width: 381 }), DRAWER_MM, [])).toMatch(/whole edge/);
    expect(validateCornerCutout(cutout({ depth: 304.8 }), DRAWER_MM, [])).toMatch(/whole edge/);
  });
});

describe("cutoutRect and drawerOutlinePoints", () => {
  it("anchors each corner rect to its drawer corner", () => {
    expect(cutoutRect(cutout({ width: 30, depth: 20 }), DRAWER_MM)).toEqual({
      x: 0,
      y: 0,
      width: 30,
      depth: 20,
    });
    expect(
      cutoutRect(cutout({ corner: "bottom-right", width: 30, depth: 20 }), DRAWER_MM)
    ).toEqual({ x: 351, y: 284.8, width: 30, depth: 20 });
  });

  it("returns the plain rectangle with no cutouts", () => {
    expect(drawerOutlinePoints(DRAWER_MM, [])).toEqual([
      { x: 0, y: 0 },
      { x: 381, y: 0 },
      { x: 381, y: 304.8 },
      { x: 0, y: 304.8 },
    ]);
  });

  it("notches the outline at millimetre precision", () => {
    expect(drawerOutlinePoints(DRAWER_MM, [cutout({ width: 30, depth: 42 })])).toEqual([
      { x: 0, y: 42 },
      { x: 30, y: 42 },
      { x: 30, y: 0 },
      { x: 381, y: 0 },
      { x: 381, y: 304.8 },
      { x: 0, y: 304.8 },
    ]);
  });

  it("notches all four corners", () => {
    const points = drawerOutlinePoints(DRAWER_MM, [
      cutout({ width: 30, depth: 20 }),
      cutout({ corner: "top-right", width: 40, depth: 50 }),
      cutout({ corner: "bottom-right", width: 60, depth: 70 }),
      cutout({ corner: "bottom-left", width: 80, depth: 90 }),
    ]);
    expect(points).toHaveLength(12);
    expect(points).toContainEqual({ x: 341, y: 50 });
    expect(points).toContainEqual({ x: 80, y: 214.8 });
  });
});

describe("applyCornerCutouts", () => {
  it("returns the result unchanged with no cutouts", () => {
    const before = baseResult();
    expect(applyCornerCutouts(before, [], DRAWER_MM)).toBe(before);
  });

  it("removes the cut cell and recomputes counts", () => {
    const result = applyCornerCutouts(baseResult(), [cutout({})], DRAWER_MM);
    const cells = cellKeys(result.layout);
    expect(cells.has("0,0")).toBe(false);
    expect(cells.has("42,0")).toBe(true);
    expect(cells.has("0,42")).toBe(true);
    expect(cells.size).toBe(62);
    const counted = Object.entries(result.baseplates).reduce((sum, [key, count]) => {
      const [w, h] = key.split("x").map(Number);
      return sum + w * h * count;
    }, 0);
    expect(counted).toBe(62);
  });

  it("trims at millimetre precision instead of snapping to whole cells", () => {
    const result = applyCornerCutouts(baseResult(), [cutout({ width: 30, depth: 30 })], DRAWER_MM);
    const cells = cellKeys(result.layout);
    expect(cells.has("0,0")).toBe(false);
    expect(cells.has("42,0")).toBe(true);
    expect(cells.has("0,42")).toBe(true);
    const rightStrip = spacerAt(result.layout, 30, 0);
    expect(rightStrip?.pixelWidth).toBe(12);
    expect(rightStrip?.pixelHeight).toBe(42);
    const bottomStrip = spacerAt(result.layout, 0, 30);
    expect(bottomStrip?.pixelWidth).toBe(30);
    expect(bottomStrip?.pixelHeight).toBe(12);
  });

  it("removes the next cell when the edge passes it by a millimetre", () => {
    const atBoundary = applyCornerCutouts(baseResult(), [cutout({ width: 42, depth: 42 })], DRAWER_MM);
    expect(cellKeys(atBoundary.layout).has("42,0")).toBe(true);
    expect(spacerAt(atBoundary.layout, 42, 0)).toBeUndefined();
    const pastBoundary = applyCornerCutouts(baseResult(), [cutout({ width: 43, depth: 42 })], DRAWER_MM);
    expect(cellKeys(pastBoundary.layout).has("42,0")).toBe(false);
    expect(cellKeys(pastBoundary.layout).has("84,0")).toBe(true);
    const strip = spacerAt(pastBoundary.layout, 43, 0);
    expect(strip?.pixelWidth).toBe(41);
    expect(strip?.pixelHeight).toBe(42);
  });

  it("trims spacers by the raw cutout rect", () => {
    const result = applyCornerCutouts(
      baseResult(),
      [cutout({ corner: "top-right", width: 2, depth: 20 })],
      DRAWER_MM
    );
    expect(cellKeys(result.layout).size).toBe(63);
    const leftStrip = spacerAt(result.layout, 378, 0);
    expect(leftStrip?.pixelWidth).toBe(1);
    expect(leftStrip?.pixelHeight).toBe(252);
    const belowCut = spacerAt(result.layout, 379, 20);
    expect(belowCut?.pixelWidth).toBe(2);
    expect(belowCut?.pixelHeight).toBe(232);
  });

  it("blocks half-size cells on the 21 mm grid with half-size bins on", () => {
    const half = calculateGrids(DRAWER, PRINTER, true, false);
    const result = applyCornerCutouts(half, [cutout({ width: 10, depth: 10 })], DRAWER_MM, 21);
    const cells = cellKeys(result.layout);
    expect(cells.has("0,0")).toBe(false);
    expect(cells.has("21,0")).toBe(true);
    expect(cells.has("0,21")).toBe(true);
    expect(spacerAt(result.layout, 10, 0)?.pixelWidth).toBe(11);
  });

  it("clips spacerless extensions at the cut edge", () => {
    const spacerless = calculateGrids(DRAWER, PRINTER, false, false, false, true);
    const result = applyCornerCutouts(
      spacerless,
      [cutout({ corner: "top-right", width: 20, depth: 42 })],
      DRAWER_MM
    );
    const cells = cellKeys(result.layout);
    expect(cells.has("336,0")).toBe(false);
    expect(cells.has("336,42")).toBe(true);
    const extended = result.layout.find(
      (item) => item.type === "baseplate" && item.pixelX === 126 && item.pixelY === 42
    );
    expect(extended?.extendRightMm).toBe(3);
    expect(extended?.pixelWidth).toBe(255);
    const strip = spacerAt(result.layout, 336, 0);
    expect(strip?.pixelWidth).toBe(25);
    expect(strip?.pixelHeight).toBe(42);
  });

  it("keeps a clipped spacerless extension when only the ledge is cut", () => {
    const spacerless = calculateGrids(DRAWER, PRINTER, false, false, false, true);
    const result = applyCornerCutouts(
      spacerless,
      [cutout({ corner: "top-right", width: 2, depth: 42 })],
      DRAWER_MM
    );
    expect(cellKeys(result.layout).size).toBe(63);
    const extended = result.layout.find(
      (item) => item.type === "baseplate" && item.pixelX === 126 && item.pixelY === 0
    );
    expect(extended?.extendRightMm).toBe(1);
    expect(extended?.pixelWidth).toBe(253);
    expect(spacerAt(result.layout, 379, 42)?.pixelWidth).toBe(2);
  });

  it("applies cutouts on multiple corners", () => {
    const result = applyCornerCutouts(
      baseResult(),
      [cutout({}), cutout({ corner: "bottom-right" })],
      DRAWER_MM
    );
    const cells = cellKeys(result.layout);
    expect(cells.has("0,0")).toBe(false);
    expect(cells.has("336,252")).toBe(false);
    expect(cells.size).toBe(61);
  });

  it("clamps hostile cutouts instead of consuming the drawer", () => {
    const result = applyCornerCutouts(
      baseResult(),
      [cutout({ width: 9999, depth: 9999 }), cutout({ corner: "top-right", width: 9999 })],
      DRAWER_MM
    );
    const cells = cellKeys(result.layout);
    expect(cells.size).toBe(0);
    expect(result.layout.every((item) => item.type === "spacer")).toBe(true);
  });
});

describe("placement against corner cutouts", () => {
  const result = applyCornerCutouts(baseResult(), [cutout({})], DRAWER_MM);
  const cells = gridCells(result.layout);
  const index = indexCells(cells);

  it("refuses to place a bin into a cut cell", () => {
    expect(canPlace({ x: 0, y: 0, width: 42, depth: 42 }, index, [])).toBe(false);
    expect(canPlace({ x: 42, y: 0, width: 42, depth: 42 }, index, [])).toBe(true);
    expect(canPlace({ x: 0, y: 0, width: 84, depth: 42 }, index, [])).toBe(false);
  });

  it("flags an existing bin in a cut cell as off-grid", () => {
    const bins: Bin[] = [
      { id: "hit", x: 0, y: 0, width: 42, depth: 42, height: 3, label: "" },
      { id: "clear", x: 42, y: 0, width: 42, depth: 42, height: 3, label: "" },
    ];
    const issues = binIssues(bins, index);
    expect(issues.get("hit")).toBe("off-grid");
    expect(issues.has("clear")).toBe(false);
  });

  it("finds free spots outside cut cells", () => {
    const spot = findFreeSpot(cells, index, [], 42, 42);
    expect(spot).toEqual({ x: 42, y: 0 });
  });
});

describe("print parts against corner cutouts", () => {
  it("excludes cut area and skips bins in cut cells", () => {
    const result = applyCornerCutouts(baseResult(), [cutout({})], DRAWER_MM);
    const bins: Bin[] = [
      { id: "hit", x: 0, y: 0, width: 42, depth: 42, height: 3, label: "" },
    ];
    const { parts, skippedBins } = collectPrintParts({
      layout: result.layout,
      bins,
      numDrawers: 1,
      printerSize: PRINTER,
    });
    const plateArea = parts
      .filter((part) => part.kind === "baseplate")
      .reduce((sum, part) => sum + part.width * part.depth * part.count, 0);
    expect(plateArea).toBe(62 * 42 * 42);
    expect(skippedBins).toBe(1);
    expect(parts.some((part) => part.kind === "bin")).toBe(false);
  });

  it("prints the millimetre trim strips as spacers", () => {
    const result = applyCornerCutouts(baseResult(), [cutout({ width: 30, depth: 30 })], DRAWER_MM);
    const { parts } = collectPrintParts({
      layout: result.layout,
      bins: [],
      numDrawers: 1,
      printerSize: PRINTER,
    });
    const spacers = parts.filter((part) => part.kind === "spacer");
    expect(spacers.some((part) => part.width === 12 && part.depth === 42)).toBe(true);
    expect(spacers.some((part) => part.width === 30 && part.depth === 12)).toBe(true);
  });

  it("puts no connector tab or recess on a cutout-facing edge", () => {
    const cut = applyCornerCutouts(baseResult(), [cutout({ width: 30, depth: 30 })], DRAWER_MM);
    const { parts } = collectPrintParts({
      layout: cut.layout,
      bins: [],
      numDrawers: 1,
      printerSize: PRINTER,
      connectors: true,
    });
    const plates = parts.filter((part) => part.kind === "baseplate");
    const topStrip = plates.find(
      (part) => part.gridGeometry?.columns === 5 && part.gridGeometry?.rows === 1
    );
    expect(topStrip?.gridGeometry?.connectors?.left).toBeUndefined();
    const clear = collectPrintParts({
      layout: baseResult().layout,
      bins: [],
      numDrawers: 1,
      printerSize: PRINTER,
      connectors: true,
    });
    expect(
      clear.parts.some((part) => part.gridGeometry?.connectors?.right === "tab")
    ).toBe(true);
  });
});

describe("rotating against corner cutouts", () => {
  it("refuses to rotate into cut cells", () => {
    const result = applyCornerCutouts(
      baseResult(),
      [cutout({ corner: "bottom-left", width: 84, depth: 84 })],
      DRAWER_MM
    );
    const index = indexCells(gridCells(result.layout));
    const placed: Bin = { id: "b1", x: 0, y: 168, width: 84, depth: 42, height: 3, label: "" };
    const blocker: Bin = { id: "b2", x: 0, y: 126, width: 42, depth: 42, height: 3, label: "" };
    expect(rotateBin(placed, index, [placed, blocker])).toBeNull();
  });
});
