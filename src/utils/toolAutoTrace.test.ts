import { describe, expect, it } from "vitest";
import {
  autoTraceOutline,
  type AutoTracePixels,
} from "@/utils/toolAutoTrace";
import {
  TOOL_AUTO_TRACE_DEFAULT_TOLERANCE,
  TOOL_OUTLINE_MAX_POINTS,
  outlineSelfIntersects,
} from "@/utils/toolOutline";

type Rgb = [number, number, number];

const makePixels = (
  width: number,
  height: number,
  background: Rgb,
  paint: (x: number, y: number) => Rgb | null
): AutoTracePixels => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const colour = paint(x, y) ?? background;
      const offset = (y * width + x) * 4;
      data[offset] = colour[0];
      data[offset + 1] = colour[1];
      data[offset + 2] = colour[2];
      data[offset + 3] = 255;
    }
  }
  return { data, width, height };
};

const bounds = (points: { x: number; y: number }[]) => ({
  minX: Math.min(...points.map((point) => point.x)),
  maxX: Math.max(...points.map((point) => point.x)),
  minY: Math.min(...points.map((point) => point.y)),
  maxY: Math.max(...points.map((point) => point.y)),
});

describe("autoTraceOutline", () => {
  it("traces a rectangle on a contrasting background", () => {
    const pixels = makePixels(100, 80, [240, 240, 240], (x, y) =>
      x >= 20 && x < 60 && y >= 15 && y < 55 ? [30, 30, 30] : null
    );
    const result = autoTraceOutline(pixels, { x: 40, y: 35 }, TOOL_AUTO_TRACE_DEFAULT_TOLERANCE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.points).toHaveLength(4);
    expect(bounds(result.points)).toEqual({
      minX: 19.5,
      maxX: 59.5,
      minY: 14.5,
      maxY: 54.5,
    });
    expect(outlineSelfIntersects(result.points)).toBe(false);
    expect(result.regionFraction).toBeCloseTo(0.2, 5);
  });

  it("traces a circle with a bounded point count", () => {
    const pixels = makePixels(120, 120, [255, 255, 255], (x, y) =>
      (x - 60) ** 2 + (y - 60) ** 2 <= 40 ** 2 ? [200, 40, 40] : null
    );
    const result = autoTraceOutline(pixels, { x: 60, y: 60 }, TOOL_AUTO_TRACE_DEFAULT_TOLERANCE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.points.length).toBeGreaterThanOrEqual(8);
    expect(result.points.length).toBeLessThanOrEqual(TOOL_OUTLINE_MAX_POINTS);
    const box = bounds(result.points);
    expect(box.maxX - box.minX).toBeGreaterThan(76);
    expect(box.maxX - box.minX).toBeLessThan(84);
    expect(box.maxY - box.minY).toBeGreaterThan(76);
    expect(box.maxY - box.minY).toBeLessThan(84);
    expect(outlineSelfIntersects(result.points)).toBe(false);
  });

  it("keeps the notch of an L shape", () => {
    const pixels = makePixels(100, 100, [250, 250, 250], (x, y) =>
      (x >= 10 && x < 40 && y >= 10 && y < 90) ||
      (x >= 10 && x < 90 && y >= 60 && y < 90)
        ? [20, 80, 160]
        : null
    );
    const result = autoTraceOutline(pixels, { x: 25, y: 75 }, TOOL_AUTO_TRACE_DEFAULT_TOLERANCE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.points).toHaveLength(6);
    expect(
      result.points.some(
        (point) => Math.abs(point.x - 39.5) < 1 && Math.abs(point.y - 59.5) < 1
      )
    ).toBe(true);
    expect(outlineSelfIntersects(result.points)).toBe(false);
  });

  it("uses tolerance to separate a shaded tool from the background", () => {
    const pixels = makePixels(100, 80, [150, 150, 150], (x, y) => {
      if (x >= 30 && x < 70 && y >= 20 && y < 60) {
        return x < 50 ? [100, 100, 100] : [125, 125, 125];
      }
      return null;
    });
    const narrow = autoTraceOutline(pixels, { x: 40, y: 40 }, 10);
    expect(narrow.ok).toBe(true);
    if (narrow.ok) {
      expect(bounds(narrow.points).maxX).toBeLessThan(55);
    }
    const wide = autoTraceOutline(pixels, { x: 40, y: 40 }, 40);
    expect(wide.ok).toBe(true);
    if (wide.ok) {
      expect(bounds(wide.points).maxX).toBeGreaterThan(65);
    }
    const flooded = autoTraceOutline(pixels, { x: 40, y: 40 }, 120);
    expect(flooded).toEqual({ ok: false, reason: "too-large" });
  });

  it("rejects a seed on the background that floods the photo", () => {
    const pixels = makePixels(100, 80, [240, 240, 240], (x, y) =>
      x >= 40 && x < 60 && y >= 30 && y < 50 ? [30, 30, 30] : null
    );
    expect(
      autoTraceOutline(pixels, { x: 5, y: 5 }, TOOL_AUTO_TRACE_DEFAULT_TOLERANCE)
    ).toEqual({ ok: false, reason: "too-large" });
  });

  it("rejects a background region that reaches every border", () => {
    const pixels = makePixels(100, 80, [240, 240, 240], (x, y) =>
      x >= 25 && x < 75 && y >= 20 && y < 60 ? [30, 30, 30] : null
    );
    expect(
      autoTraceOutline(pixels, { x: 5, y: 5 }, TOOL_AUTO_TRACE_DEFAULT_TOLERANCE)
    ).toEqual({ ok: false, reason: "too-large" });
  });

  it("rejects a too-small region", () => {
    const pixels = makePixels(100, 80, [240, 240, 240], (x, y) =>
      x >= 48 && x < 52 && y >= 38 && y < 42 ? [30, 30, 30] : null
    );
    expect(
      autoTraceOutline(pixels, { x: 50, y: 40 }, TOOL_AUTO_TRACE_DEFAULT_TOLERANCE)
    ).toEqual({ ok: false, reason: "too-small" });
  });

  it("rejects degenerate input", () => {
    const empty: AutoTracePixels = {
      data: new Uint8ClampedArray(0),
      width: 0,
      height: 0,
    };
    expect(autoTraceOutline(empty, { x: 0, y: 0 }, 32)).toEqual({
      ok: false,
      reason: "degenerate",
    });
    const pixels = makePixels(20, 20, [0, 0, 0], () => null);
    expect(autoTraceOutline(pixels, { x: Number.NaN, y: 5 }, 32)).toEqual({
      ok: false,
      reason: "degenerate",
    });
    expect(autoTraceOutline(pixels, { x: 5, y: 5 }, Number.NaN)).toEqual({
      ok: false,
      reason: "degenerate",
    });
  });

  it("traces a region that touches the photo border", () => {
    const pixels = makePixels(100, 80, [240, 240, 240], (x, y) =>
      x < 45 && y >= 20 && y < 60 ? [30, 30, 30] : null
    );
    const result = autoTraceOutline(pixels, { x: 20, y: 40 }, TOOL_AUTO_TRACE_DEFAULT_TOLERANCE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const box = bounds(result.points);
    expect(box.minX).toBeLessThan(0.5);
    expect(box.maxX).toBeCloseTo(44.5, 0);
    expect(outlineSelfIntersects(result.points)).toBe(false);
  });

  it("only follows the connected region around the seed", () => {
    const pixels = makePixels(120, 80, [240, 240, 240], (x, y) =>
      (x >= 10 && x < 40 && y >= 20 && y < 60) ||
      (x >= 80 && x < 110 && y >= 20 && y < 60)
        ? [30, 30, 30]
        : null
    );
    const result = autoTraceOutline(pixels, { x: 25, y: 40 }, TOOL_AUTO_TRACE_DEFAULT_TOLERANCE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(bounds(result.points).maxX).toBeLessThan(45);
  });

  it("averages the seed colour over its neighbourhood", () => {
    const pixels = makePixels(100, 80, [240, 240, 240], (x, y) => {
      if (x === 40 && y === 35) return [190, 190, 190];
      return x >= 20 && x < 60 && y >= 15 && y < 55 ? [30, 30, 30] : null;
    });
    const result = autoTraceOutline(pixels, { x: 40, y: 35 }, 32);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(bounds(result.points).maxX).toBeCloseTo(59.5, 0);
    }
  });

  it("caps a noisy contour at the stored point limit", () => {
    const pixels = makePixels(400, 400, [255, 255, 255], (x, y) => {
      const dx = x - 200;
      const dy = y - 200;
      const radius = 120 + 25 * Math.sin(Math.atan2(dy, dx) * 24);
      return dx * dx + dy * dy <= radius * radius ? [10, 10, 10] : null;
    });
    const result = autoTraceOutline(pixels, { x: 200, y: 200 }, TOOL_AUTO_TRACE_DEFAULT_TOLERANCE);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.points.length).toBeLessThanOrEqual(TOOL_OUTLINE_MAX_POINTS);
    expect(outlineSelfIntersects(result.points)).toBe(false);
  });
});
