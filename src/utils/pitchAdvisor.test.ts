import { describe, expect, it } from "vitest";
import { advisePitch } from "@/utils/pitchAdvisor";

describe("advisePitch", () => {
  it("finds a lower-waste pitch for a 500 x 400 mm drawer", () => {
    const advice = advisePitch(500, 400);
    expect(advice).not.toBeNull();
    expect(advice?.improves).toBe(true);
    expect(advice?.best.pitchMm).toBe(44.4);
    expect(advice?.best.columns).toBe(11);
    expect(advice?.best.rows).toBe(9);
    expect(advice?.best.leftoverWidthMm).toBeCloseTo(11.6, 6);
    expect(advice?.best.leftoverDepthMm).toBeCloseTo(0.4, 6);
    expect(advice?.best.wastePercent).toBeCloseTo(2.41768, 4);
    expect(advice?.baseline.pitchMm).toBe(42);
    expect(advice?.baseline.columns).toBe(11);
    expect(advice?.baseline.rows).toBe(9);
    expect(advice?.baseline.leftoverWidthMm).toBeCloseTo(38, 6);
    expect(advice?.baseline.leftoverDepthMm).toBeCloseTo(22, 6);
    expect(advice?.baseline.wastePercent).toBeCloseTo(12.682, 3);
  });

  it("keeps 42 mm for a drawer that is an exact multiple of it", () => {
    const advice = advisePitch(378, 294);
    expect(advice?.improves).toBe(false);
    expect(advice?.best.pitchMm).toBe(42);
    expect(advice?.best.columns).toBe(9);
    expect(advice?.best.rows).toBe(7);
    expect(advice?.best.leftoverWidthMm).toBeCloseTo(0, 6);
    expect(advice?.best.leftoverDepthMm).toBeCloseTo(0, 6);
    expect(advice?.best.wastePercent).toBeCloseTo(0, 6);
    expect(advice?.baseline.wastePercent).toBeCloseTo(0, 6);
  });

  it("tolerates inch round-trip noise on an exact-fit drawer", () => {
    const advice = advisePitch(377.99999999999994, 293.99999999999994);
    expect(advice?.best.pitchMm).toBe(42);
    expect(advice?.best.columns).toBe(9);
    expect(advice?.best.rows).toBe(7);
    expect(advice?.improves).toBe(false);
  });

  it("advises a smaller pitch when 42 mm fits no cell at all", () => {
    const advice = advisePitch(40, 40);
    expect(advice?.improves).toBe(true);
    expect(advice?.best.pitchMm).toBe(40);
    expect(advice?.best.columns).toBe(1);
    expect(advice?.best.rows).toBe(1);
    expect(advice?.best.wastePercent).toBeCloseTo(0, 6);
    expect(advice?.baseline.columns).toBe(0);
    expect(advice?.baseline.rows).toBe(0);
    expect(advice?.baseline.wastePercent).toBeCloseTo(100, 6);
  });

  it("returns null when no advised pitch fits one cell", () => {
    expect(advisePitch(38.9, 400)).toBeNull();
    expect(advisePitch(400, 38.9)).toBeNull();
    expect(advisePitch(0, 400)).toBeNull();
    expect(advisePitch(500, -1)).toBeNull();
  });

  it("penalizes deviation from 42 mm enough to keep the standard pitch", () => {
    const advice = advisePitch(210, 360);
    expect(advice?.best.pitchMm).toBe(42);
    expect(advice?.best.columns).toBe(5);
    expect(advice?.best.rows).toBe(8);
    expect(advice?.best.wastePercent).toBeCloseTo(6.667, 3);
    expect(advice?.improves).toBe(false);
  });

  it("returns null for non-finite drawer sizes", () => {
    expect(advisePitch(Number.POSITIVE_INFINITY, 400)).toBeNull();
    expect(advisePitch(500, Number.POSITIVE_INFINITY)).toBeNull();
    expect(advisePitch(Number.NaN, 400)).toBeNull();
    expect(advisePitch(500, Number.NaN)).toBeNull();
  });

  it("never advises outside the 39.0 to 45.0 mm range", () => {
    for (const [width, depth] of [
      [100, 80],
      [571.5, 419.1],
      [1000, 600],
      [85, 85],
    ]) {
      const advice = advisePitch(width, depth);
      expect(advice).not.toBeNull();
      expect(advice?.best.pitchMm).toBeGreaterThanOrEqual(39);
      expect(advice?.best.pitchMm).toBeLessThanOrEqual(45);
    }
  });
});
