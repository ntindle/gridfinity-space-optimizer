import { describe, expect, it } from "vitest";
import {
  TOOL_OUTLINE_MAX_POINTS,
  calibrationScaleMmPerPx,
  dedupeOutlinePoints,
  outlineAreaMm2,
  outlineBoundsMm,
  outlinePointsMm,
  outlineSelfIntersects,
  parseToolOutline,
  sampleToolOutline,
  sanitizeToolOutline,
  serializeToolOutline,
  toolOutlineDxf,
  clampToolHolderDepthMm,
  toolHolderSize,
  toolOutlineExportable,
  toolOutlineSvg,
  type ToolOutlineState,
} from "@/utils/toolOutline";

const rectangle: ToolOutlineState = {
  points: [
    { x: 100, y: 50 },
    { x: 300, y: 50 },
    { x: 300, y: 150 },
    { x: 100, y: 150 },
  ],
  calibration: {
    points: [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
    ],
    distanceMm: 100,
  },
  holderDepthMm: 20,
};

describe("toolOutline calibration and measurements", () => {
  it("derives millimetres per pixel from two calibration points", () => {
    expect(calibrationScaleMmPerPx(rectangle.calibration)).toBe(0.5);
    expect(
      calibrationScaleMmPerPx({
        points: [
          { x: 0, y: 0 },
          { x: 30, y: 40 },
        ],
        distanceMm: 100,
      })
    ).toBe(2);
  });

  it("returns no scale without two distinct points or a positive distance", () => {
    expect(calibrationScaleMmPerPx({ points: [], distanceMm: 100 })).toBeNull();
    expect(
      calibrationScaleMmPerPx({ points: [{ x: 1, y: 1 }], distanceMm: 100 })
    ).toBeNull();
    expect(
      calibrationScaleMmPerPx({
        points: [
          { x: 5, y: 5 },
          { x: 5, y: 5 },
        ],
        distanceMm: 100,
      })
    ).toBeNull();
    expect(
      calibrationScaleMmPerPx({ ...rectangle.calibration, distanceMm: 0 })
    ).toBeNull();
    expect(
      calibrationScaleMmPerPx({ ...rectangle.calibration, distanceMm: Number.NaN })
    ).toBeNull();
  });

  it("measures bounding box and area of a known rectangle", () => {
    const scale = calibrationScaleMmPerPx(rectangle.calibration) ?? 0;
    expect(outlineBoundsMm(rectangle.points, scale)).toEqual({
      widthMm: 100,
      heightMm: 50,
    });
    expect(outlineAreaMm2(rectangle.points, scale)).toBe(5000);
  });

  it("measures a known triangle and rescales with calibration distance", () => {
    const triangle = [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 0, y: 100 },
    ];
    expect(outlineAreaMm2(triangle, 0.5)).toBe(2500);
    const doubled = calibrationScaleMmPerPx({
      ...rectangle.calibration,
      distanceMm: 200,
    }) ?? 0;
    expect(outlineBoundsMm(rectangle.points, doubled)).toEqual({
      widthMm: 200,
      heightMm: 100,
    });
    expect(outlineAreaMm2(rectangle.points, doubled)).toBe(20000);
  });

  it("normalizes exported points to the bounding-box origin", () => {
    expect(outlinePointsMm(rectangle.points, 0.5)).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 50 },
      { x: 0, y: 50 },
    ]);
  });

  it("sample outline is exportable with a 250 by 120 mm bounding box", () => {
    const sample = sampleToolOutline();
    const scale = calibrationScaleMmPerPx(sample.calibration) ?? 0;
    expect(scale).toBe(0.5);
    expect(outlineBoundsMm(sample.points, scale)).toEqual({
      widthMm: 250,
      heightMm: 120,
    });
    expect(toolOutlineExportable(sample)).toBe(true);
  });
});

describe("toolOutline self-intersection", () => {
  it("detects a bowtie outline", () => {
    expect(
      outlineSelfIntersects([
        { x: 0, y: 0 },
        { x: 100, y: 100 },
        { x: 100, y: 0 },
        { x: 0, y: 100 },
      ])
    ).toBe(true);
  });

  it("accepts convex and concave simple outlines", () => {
    expect(outlineSelfIntersects(rectangle.points)).toBe(false);
    expect(
      outlineSelfIntersects([
        { x: 0, y: 0 },
        { x: 100, y: 0 },
        { x: 100, y: 100 },
        { x: 50, y: 50 },
        { x: 0, y: 100 },
      ])
    ).toBe(false);
    expect(outlineSelfIntersects(rectangle.points.slice(0, 3))).toBe(false);
  });

  it("ignores duplicated consecutive and closing points", () => {
    const duplicated = [
      rectangle.points[0],
      rectangle.points[1],
      rectangle.points[1],
      rectangle.points[2],
      rectangle.points[3],
      rectangle.points[0],
    ];
    expect(dedupeOutlinePoints(duplicated)).toEqual(rectangle.points);
    expect(outlineSelfIntersects(duplicated)).toBe(false);
    const state = { ...rectangle, points: duplicated };
    expect(toolOutlineExportable(state)).toBe(true);
    expect(toolOutlineSvg(state)).toContain(
      'points="0,0 100,0 100,50 0,50 0,0"'
    );
    expect(toolOutlineDxf(state)).toMatch(/ 90\n4\n/);
  });

  it("blocks export of degenerate outlines with no area", () => {
    const degenerate: ToolOutlineState[] = [
      {
        ...rectangle,
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
          { x: 200, y: 0 },
        ],
      },
      {
        ...rectangle,
        points: [
          { x: 10, y: 10 },
          { x: 10, y: 10 },
          { x: 10, y: 10 },
        ],
      },
      {
        ...rectangle,
        points: [
          { x: 0, y: 0 },
          { x: 0, y: 100 },
          { x: 0, y: 200 },
        ],
      },
    ];
    for (const state of degenerate) {
      expect(toolOutlineExportable(state)).toBe(false);
      expect(toolOutlineSvg(state)).toBeNull();
      expect(toolOutlineDxf(state)).toBeNull();
    }
  });

  it("blocks export when bounds round to zero at export precision", () => {
    const tiny: ToolOutlineState = {
      points: [
        { x: 0, y: 0 },
        { x: 3, y: 0 },
        { x: 0, y: 3 },
      ],
      calibration: {
        points: [
          { x: 0, y: 0 },
          { x: 800, y: 0 },
        ],
        distanceMm: 1,
      },
      holderDepthMm: 20,
    };
    expect(toolOutlineExportable(tiny)).toBe(false);
    expect(toolOutlineSvg(tiny)).toBeNull();
    expect(toolOutlineDxf(tiny)).toBeNull();
    const smallestExportable: ToolOutlineState = {
      ...tiny,
      points: [
        { x: 0, y: 0 },
        { x: 8, y: 0 },
        { x: 0, y: 8 },
      ],
    };
    expect(toolOutlineExportable(smallestExportable)).toBe(true);
    expect(toolOutlineSvg(smallestExportable)).toContain(
      'viewBox="0 0 0.01 0.01"'
    );
  });

  it("blocks export of self-intersecting and undersized outlines", () => {
    const bowtie: ToolOutlineState = {
      ...rectangle,
      points: [
        { x: 0, y: 0 },
        { x: 100, y: 100 },
        { x: 100, y: 0 },
        { x: 0, y: 100 },
      ],
    };
    expect(toolOutlineExportable(bowtie)).toBe(false);
    expect(toolOutlineSvg(bowtie)).toBeNull();
    expect(toolOutlineDxf(bowtie)).toBeNull();
    expect(
      toolOutlineExportable({ ...rectangle, points: rectangle.points.slice(0, 2) })
    ).toBe(false);
  });
});

describe("toolOutline sanitize", () => {
  it("drops hostile values and clamps coordinates and distance", () => {
    const sanitized = sanitizeToolOutline({
      points: [
        { x: -50, y: 999999 },
        { x: Number.NaN, y: 1 },
        { x: "10", y: 1 },
        null,
        { x: 10, y: 20 },
      ],
      calibration: {
        points: [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 20, y: 0 },
        ],
        distanceMm: 999999,
      },
    });
    expect(sanitized.points).toEqual([
      { x: 0, y: 20000 },
      { x: 10, y: 20 },
    ]);
    expect(sanitized.calibration.points).toHaveLength(2);
    expect(sanitized.calibration.distanceMm).toBe(5000);
  });

  it("caps the point count and defaults invalid shapes", () => {
    const many = Array.from({ length: TOOL_OUTLINE_MAX_POINTS + 50 }, (_, index) => ({
      x: index,
      y: index,
    }));
    expect(sanitizeToolOutline({ points: many }).points).toHaveLength(
      TOOL_OUTLINE_MAX_POINTS
    );
    expect(sanitizeToolOutline(null).points).toEqual([]);
    expect(sanitizeToolOutline("nope").calibration.distanceMm).toBe(100);
    expect(parseToolOutline("{not json").points).toEqual([]);
    expect(parseToolOutline(null).points).toEqual([]);
  });

  it("round-trips through serialization without extra fields", () => {
    const parsed = parseToolOutline(serializeToolOutline(rectangle));
    expect(parsed).toEqual(rectangle);
    expect(Object.keys(JSON.parse(serializeToolOutline(rectangle)))).toEqual([
      "points",
      "calibration",
      "holderDepthMm",
    ]);
  });
});

describe("toolOutline exports", () => {
  it("builds a true-millimetre closed SVG at the bounding-box origin", () => {
    const svg = toolOutlineSvg(rectangle) ?? "";
    expect(svg).toContain('viewBox="0 0 100 50"');
    expect(svg).toContain('width="100mm"');
    expect(svg).toContain('height="50mm"');
    expect(svg).toContain('points="0,0 100,0 100,50 0,50 0,0"');
  });

  it("builds a closed millimetre DXF on the OUTLINE layer with Y flipped", () => {
    const dxf = toolOutlineDxf(rectangle) ?? "";
    expect(dxf).toContain("$INSUNITS");
    expect(dxf).toContain("LWPOLYLINE");
    expect(dxf).toContain("OUTLINE");
    expect(dxf).toMatch(/ 70\n1\n 10\n0\n 20\n50/);
    expect(dxf).toMatch(/ 10\n100\n 20\n0/);
    expect(dxf.trimEnd().endsWith("EOF")).toBe(true);
  });

  it("returns no export without calibration", () => {
    const uncalibrated: ToolOutlineState = {
      points: rectangle.points,
      calibration: { points: [], distanceMm: 100 },
      holderDepthMm: 20,
    };
    expect(toolOutlineSvg(uncalibrated)).toBeNull();
    expect(toolOutlineDxf(uncalibrated)).toBeNull();
  });
});

describe("tool holder depth and size", () => {
  it("clamps and snaps the holder depth to 5 mm steps", () => {
    expect(clampToolHolderDepthMm(20)).toBe(20);
    expect(clampToolHolderDepthMm(22)).toBe(20);
    expect(clampToolHolderDepthMm(23)).toBe(25);
    expect(clampToolHolderDepthMm(1)).toBe(5);
    expect(clampToolHolderDepthMm(999)).toBe(50);
    expect(clampToolHolderDepthMm(Number.NaN)).toBe(20);
    expect(clampToolHolderDepthMm(Number.POSITIVE_INFINITY)).toBe(20);
  });

  it("defaults the holder depth for legacy stored outlines", () => {
    const legacy = JSON.stringify({
      points: rectangle.points,
      calibration: rectangle.calibration,
    });
    expect(parseToolOutline(legacy).holderDepthMm).toBe(20);
    expect(sanitizeToolOutline({ holderDepthMm: "deep" }).holderDepthMm).toBe(20);
    expect(sanitizeToolOutline({ holderDepthMm: 37 }).holderDepthMm).toBe(35);
    expect(sanitizeToolOutline({ holderDepthMm: 500 }).holderDepthMm).toBe(50);
  });

  it("sizes the sample holder to whole 42 mm cells with a 2 mm floor", () => {
    expect(toolHolderSize(sampleToolOutline())).toEqual({
      columns: 7,
      rows: 3,
      widthMm: 294,
      depthMm: 126,
      heightMm: 22,
      pocketDepthMm: 20,
    });
    expect(
      toolHolderSize({ ...sampleToolOutline(), holderDepthMm: 35 })?.heightMm
    ).toBe(37);
  });

  it("keeps at least a 3 mm wall around the outline", () => {
    const exact: ToolOutlineState = {
      points: [
        { x: 0, y: 0 },
        { x: 72, y: 0 },
        { x: 72, y: 72 },
        { x: 0, y: 72 },
      ],
      calibration: {
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 0 },
        ],
        distanceMm: 100,
      },
      holderDepthMm: 20,
    };
    expect(toolHolderSize(exact)).toMatchObject({ columns: 2, rows: 2 });
    const wider: ToolOutlineState = {
      ...exact,
      points: exact.points.map((point) =>
        point.x === 72 ? { ...point, x: 79 } : point
      ),
    };
    expect(toolHolderSize(wider)).toMatchObject({ columns: 3, rows: 2 });
  });

  it("returns no holder size for a non-exportable outline", () => {
    expect(toolHolderSize({ ...rectangle, points: [] })).toBeNull();
    expect(
      toolHolderSize({
        ...rectangle,
        points: [
          { x: 0, y: 0 },
          { x: 100, y: 100 },
          { x: 100, y: 0 },
          { x: 0, y: 100 },
        ],
      })
    ).toBeNull();
  });
});
