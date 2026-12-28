/**
 * @vitest-environment jsdom
 */
import { describe, it, expect } from "vitest";
import { boxForPointerClick, buildThreeDBoxes } from "./threeDLayout";
import { STACKING_LIP_HEIGHT_MM, binTotalHeight } from "@/utils/bins";
import type { Bin, LayoutItem } from "@/types";

const layout: LayoutItem[] = [
  {
    x: 0,
    y: 0,
    width: 3,
    height: 2,
    type: "baseplate",
    pixelX: 0,
    pixelY: 0,
    pixelWidth: 126,
    pixelHeight: 84,
  },
  {
    x: 3,
    y: 0,
    width: 3,
    height: 2,
    type: "half-size",
    pixelX: 126,
    pixelY: 0,
    pixelWidth: 126,
    pixelHeight: 84,
  },
  {
    x: 0,
    y: 2,
    width: 6,
    height: 0.5,
    type: "spacer",
    pixelX: 0,
    pixelY: 84,
    pixelWidth: 252,
    pixelHeight: 21,
  },
];

const bins: Bin[] = [
  { id: "b1", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws" },
  { id: "b2", x: 84, y: 42, width: 42, depth: 42, height: 6, label: "" },
];

const drawerMm = { width: 252, height: 105 };

describe("buildThreeDBoxes", () => {
  it("centers plates on the drawer and gives them the baseplate height", () => {
    const boxes = buildThreeDBoxes(layout, [], drawerMm);
    expect(boxes).toHaveLength(3);
    expect(boxes[0]).toMatchObject({
      key: "baseplate:3x2",
      kind: "baseplate",
      binId: null,
      centerX: -63,
      centerZ: -10.5,
      width: 126,
      depth: 84,
      baseY: 0,
      height: 5,
    });
    expect(boxes[1]).toMatchObject({ kind: "half-size", centerX: 63, height: 5 });
    expect(boxes[2]).toMatchObject({
      kind: "spacer",
      centerX: 0,
      centerZ: 42,
      width: 252,
      depth: 21,
      height: 5,
    });
  });

  it("stacks bins on the baseplates at unit height plus the lip", () => {
    const boxes = buildThreeDBoxes(layout, bins, drawerMm);
    const binBoxes = boxes.filter((box) => box.kind === "bin");
    expect(binBoxes).toHaveLength(2);
    expect(binBoxes[0]).toMatchObject({
      key: "bin:b1",
      binId: "b1",
      centerX: -84,
      centerZ: -31.5,
      width: 84,
      depth: 42,
      baseY: 5,
    });
    expect(binBoxes[0].height).toBeCloseTo(21 + STACKING_LIP_HEIGHT_MM, 9);
    expect(binBoxes[1].height).toBeCloseTo(42 + STACKING_LIP_HEIGHT_MM, 9);
    expect(binBoxes[1].height - binBoxes[0].height).toBeCloseTo(21, 9);
  });

  it("stacks a second box on the base bin top that still selects the base bin", () => {
    const stackedBins: Bin[] = [
      { id: "b1", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", stackedHeight: 2 },
      { id: "b2", x: 84, y: 42, width: 42, depth: 42, height: 6, label: "" },
    ];
    const boxes = buildThreeDBoxes(layout, stackedBins, drawerMm);
    const binBoxes = boxes.filter((box) => box.kind === "bin");
    expect(binBoxes).toHaveLength(3);
    const stacked = binBoxes.find((box) => box.key === "bin:b1:stacked");
    expect(stacked).toMatchObject({
      binId: "b1",
      centerX: -84,
      centerZ: -31.5,
      width: 84,
      depth: 42,
    });
    expect(stacked?.baseY).toBeCloseTo(5 + binTotalHeight(3), 9);
    expect(stacked?.height).toBeCloseTo(binTotalHeight(2), 9);
    const stackedIndex = binBoxes.findIndex((box) => box.key === "bin:b1:stacked");
    expect(boxForPointerClick(binBoxes, stackedIndex, 0)?.binId).toBe("b1");
  });

  it("stacks a third box on the second layer that still selects the base bin", () => {
    const stackedBins: Bin[] = [
      { id: "b1", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", stackedHeight: 3, stackedThirdHeight: 2 },
    ];
    const boxes = buildThreeDBoxes(layout, stackedBins, drawerMm);
    const binBoxes = boxes.filter((box) => box.kind === "bin");
    expect(binBoxes).toHaveLength(3);
    const third = binBoxes.find((box) => box.key === "bin:b1:stacked-third");
    expect(third?.binId).toBe("b1");
    expect(third?.baseY).toBeCloseTo(5 + 6 * 7 + STACKING_LIP_HEIGHT_MM, 9);
    expect(third?.height).toBeCloseTo(binTotalHeight(2), 9);
    const thirdIndex = binBoxes.findIndex((box) => box.key === "bin:b1:stacked-third");
    expect(boxForPointerClick(binBoxes, thirdIndex, 0)?.binId).toBe("b1");
  });


  it("sizes and centers stacked boxes by the smaller footprint and offset", () => {
    const stackedBins: Bin[] = [
      {
        id: "b1",
        x: 0,
        y: 0,
        width: 126,
        depth: 84,
        height: 3,
        label: "Screws",
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedColumns: 1,
        stackedRows: 1,
        stackedOffsetX: 2,
        stackedOffsetY: 1,
      },
    ];
    const boxes = buildThreeDBoxes(layout, stackedBins, drawerMm);
    for (const key of ["bin:b1:stacked", "bin:b1:stacked-third"]) {
      expect(boxes.find((box) => box.key === key)).toMatchObject({
        centerX: -21,
        centerZ: 10.5,
        width: 42,
        depth: 42,
      });
    }
  });

  it("sizes and centers the third box by its own footprint and offset", () => {
    const stackedBins: Bin[] = [
      {
        id: "b1",
        x: 0,
        y: 0,
        width: 126,
        depth: 126,
        height: 3,
        label: "Screws",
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
      },
    ];
    const boxes = buildThreeDBoxes(layout, stackedBins, drawerMm);
    expect(boxes.find((box) => box.key === "bin:b1:stacked")).toMatchObject({
      width: 84,
      depth: 84,
    });
    const third = boxes.find((box) => box.key === "bin:b1:stacked-third");
    const stacked = boxes.find((box) => box.key === "bin:b1:stacked");
    expect(third).toMatchObject({ width: 42, depth: 42 });
    expect((third?.centerX ?? 0) - (stacked?.centerX ?? 0)).toBeCloseTo(21, 9);
    expect((third?.centerZ ?? 0) - (stacked?.centerZ ?? 0)).toBeCloseTo(21, 9);
  });

  it("stacks a fourth box on the third layer at its own footprint and offset", () => {
    const stackedBins: Bin[] = [
      {
        id: "b1",
        x: 0,
        y: 0,
        width: 168,
        depth: 126,
        height: 3,
        label: "Screws",
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedFourthHeight: 4,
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
      },
    ];
    const boxes = buildThreeDBoxes(layout, stackedBins, drawerMm);
    const binBoxes = boxes.filter((box) => box.kind === "bin");
    expect(binBoxes).toHaveLength(4);
    const fourth = binBoxes.find((box) => box.key === "bin:b1:stacked-fourth");
    const third = binBoxes.find((box) => box.key === "bin:b1:stacked-third");
    expect(fourth?.binId).toBe("b1");
    expect(fourth).toMatchObject({ width: 42, depth: 42 });
    expect(fourth?.baseY).toBeCloseTo(5 + 7 * 7 + STACKING_LIP_HEIGHT_MM, 9);
    expect(fourth?.height).toBeCloseTo(binTotalHeight(4), 9);
    expect((fourth?.centerX ?? 0) - (third?.centerX ?? 0)).toBeCloseTo(21, 9);
    expect((fourth?.centerZ ?? 0) - (third?.centerZ ?? 0)).toBeCloseTo(21, 9);
    const fourthIndex = binBoxes.findIndex((box) => box.key === "bin:b1:stacked-fourth");
    expect(boxForPointerClick(binBoxes, fourthIndex, 0)?.binId).toBe("b1");
    const orphan: Bin[] = [
      { id: "b1", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "", stackedHeight: 2, stackedFourthHeight: 2 },
    ];
    expect(
      buildThreeDBoxes(layout, orphan, drawerMm).filter((box) => box.kind === "bin")
    ).toHaveLength(2);
  });

  it("draws a fifth box on a five-layer stack and none for an orphan fifth", () => {
    const stackedBins: Bin[] = [
      {
        id: "b1",
        x: 0,
        y: 0,
        width: 168,
        depth: 84,
        height: 3,
        label: "",
        stackedHeight: 2,
        stackedThirdHeight: 2,
        stackedFourthHeight: 2,
        stackedFifthHeight: 4,
        stackedColumns: 3,
        stackedRows: 2,
        stackedThirdColumns: 2,
        stackedThirdRows: 1,
        stackedFourthColumns: 2,
        stackedFourthRows: 1,
        stackedFifthColumns: 1,
        stackedFifthRows: 1,
        stackedFifthOffsetX: 1,
      },
    ];
    const binBoxes = buildThreeDBoxes(layout, stackedBins, drawerMm).filter(
      (box) => box.kind === "bin"
    );
    expect(binBoxes).toHaveLength(5);
    const fifth = binBoxes.find((box) => box.key === "bin:b1:stacked-fifth");
    const fourth = binBoxes.find((box) => box.key === "bin:b1:stacked-fourth");
    expect(fifth?.binId).toBe("b1");
    expect(fifth?.width).toBe(42);
    expect(fifth?.baseY).toBeGreaterThan(fourth?.baseY ?? 0);
    const orphan: Bin[] = [
      { id: "b1", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "", stackedHeight: 2, stackedThirdHeight: 2, stackedFifthHeight: 2 },
    ];
    expect(
      buildThreeDBoxes(layout, orphan, drawerMm).filter((box) => box.kind === "bin")
    ).toHaveLength(3);
  });

  it("draws no third box for an orphan third layer", () => {
    const stackedBins: Bin[] = [
      { id: "b1", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "", stackedThirdHeight: 2 },
    ];
    const boxes = buildThreeDBoxes(layout, stackedBins, drawerMm);
    expect(boxes.filter((box) => box.kind === "bin")).toHaveLength(1);
  });

  it("draws no stacked box while label tabs or scoop are on", () => {
    const stackedBins: Bin[] = [
      { id: "b1", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "", stackedHeight: 2 },
    ];
    for (const options of [{ labelTabs: true }, { scoop: true }]) {
      const boxes = buildThreeDBoxes(layout, stackedBins, drawerMm, new Map(), [], options);
      expect(boxes.filter((box) => box.kind === "bin")).toHaveLength(1);
    }
  });

  it("uses the bin group key when one is known", () => {
    const boxes = buildThreeDBoxes(layout, bins, drawerMm, new Map([["b1", "bin:2x1-3u"]]));
    expect(boxes.find((box) => box.binId === "b1")?.key).toBe("bin:2x1-3u");
    expect(boxes.find((box) => box.binId === "b2")?.key).toBe("bin:b2");
  });

  it("returns no boxes for an empty layout", () => {
    expect(buildThreeDBoxes([], [], drawerMm)).toEqual([]);
  });
});

describe("boxForPointerClick", () => {
  it("returns the box for a click with no pointer travel", () => {
    const boxes = buildThreeDBoxes(layout, bins, drawerMm);
    const binBoxes = boxes.filter((box) => box.kind === "bin");
    expect(boxForPointerClick(binBoxes, 0, 0)?.binId).toBe("b1");
    expect(boxForPointerClick(binBoxes, 0, undefined)?.binId).toBe("b1");
  });

  it("ignores clicks after an orbit drag", () => {
    const boxes = buildThreeDBoxes(layout, bins, drawerMm);
    const binBoxes = boxes.filter((box) => box.kind === "bin");
    expect(boxForPointerClick(binBoxes, 0, 220)).toBeNull();
    expect(boxForPointerClick(binBoxes, 0, 6)).toBeNull();
    expect(boxForPointerClick(binBoxes, 0, 5)?.binId).toBe("b1");
  });

  it("returns null without an instance", () => {
    const boxes = buildThreeDBoxes(layout, bins, drawerMm);
    expect(boxForPointerClick(boxes, undefined, 0)).toBeNull();
  });
});

describe("buildThreeDBoxes obstacles", () => {
  it("adds a simple block per obstacle", () => {
    const boxes = buildThreeDBoxes(layout, bins, drawerMm, new Map(), [
      { id: "o1", x: 42, y: 0, width: 42, depth: 84 },
    ]);
    const blocks = boxes.filter((box) => box.kind === "obstacle");
    expect(blocks).toHaveLength(1);
    expect(blocks[0]).toMatchObject({
      key: "obstacle:o1",
      binId: null,
      width: 42,
      depth: 84,
      baseY: 0,
      height: 21,
    });
  });
});

describe("buildThreeDBoxes floored baseplates", () => {
  it("raises baseplates and bins by the slab while spacers stay 5 mm", () => {
    const boxes = buildThreeDBoxes(layout, bins, drawerMm, new Map(), [], {
      baseplateFloor: { magnetHoles: true, magnetThickness: 2 },
    });
    expect(boxes[0].height).toBe(7.5);
    expect(boxes[1].height).toBe(7.5);
    expect(boxes[2].height).toBe(5);
    const binBoxes = boxes.filter((box) => box.kind === "bin");
    expect(binBoxes[0].baseY).toBe(7.5);
  });

  it("uses the 2.5 mm screw slab", () => {
    const boxes = buildThreeDBoxes(layout, bins, drawerMm, new Map(), [], {
      baseplateFloor: { screwHoles: true },
    });
    expect(boxes[0].height).toBe(7.5);
    expect(boxes.filter((box) => box.kind === "bin")[0].baseY).toBe(7.5);
  });
});
