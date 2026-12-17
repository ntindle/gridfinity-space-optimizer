import { describe, expect, it } from "vitest";
import { printerSizes } from "@/lib/utils";

const legacyPresets = {
  "Anycubic Mega S": { x: 210, y: 210, z: 205 },
  "Anycubic Vyper": { x: 245, y: 245, z: 260 },
  "Bambu Lab A1 Mini": { x: 180, y: 180, z: 180 },
  "Bambu Lab A1": { x: 256, y: 256, z: 256 },
  "Bambu Lab P1S": { x: 256, y: 256, z: 256 },
  "Bambu Lab P1P": { x: 256, y: 256, z: 256 },
  "Bambu Lab X1C": { x: 256, y: 256, z: 256 },
  "Creality Ender 3": { x: 220, y: 220, z: 250 },
  "Creality Ender 5 Plus": { x: 350, y: 350, z: 400 },
  "Flashforge Adventurer 3": { x: 150, y: 150, z: 150 },
  "Prusa i3 MK3": { x: 250, y: 210, z: 200 },
  "Prusa i3 MK3S+": { x: 250, y: 210, z: 210 },
  "Prusa MK4": { x: 250, y: 210, z: 220 },
  "Ultimaker S5": { x: 330, y: 240, z: 300 },
  "Voron 2.4 (300mm)": { x: 300, y: 300, z: 300 },
  "Voron 2.4 (350mm)": { x: 350, y: 350, z: 350 },
};

const addedPresets = {
  "Anycubic Kobra 3": { x: 250, y: 250, z: 260 },
  "Anycubic Kobra S1": { x: 250, y: 250, z: 250 },
  "Bambu Lab A2L": { x: 330, y: 320, z: 325 },
  "Bambu Lab H2C": { x: 325, y: 320, z: 320 },
  "Bambu Lab H2D": { x: 325, y: 320, z: 325 },
  "Bambu Lab H2S": { x: 340, y: 320, z: 340 },
  "Bambu Lab P2S": { x: 256, y: 256, z: 256 },
  "Bambu Lab X2D": { x: 256, y: 256, z: 260 },
  "Creality Ender-3 V3 SE": { x: 220, y: 220, z: 250 },
  "Creality Hi": { x: 260, y: 260, z: 300 },
  "Creality K1 Max": { x: 300, y: 300, z: 300 },
  "Creality K1C": { x: 220, y: 220, z: 250 },
  "Creality K2": { x: 260, y: 260, z: 260 },
  "Creality K2 Plus": { x: 350, y: 350, z: 350 },
  "Elegoo Centauri Carbon": { x: 256, y: 256, z: 256 },
  "Elegoo Neptune 4 Pro": { x: 225, y: 225, z: 265 },
  "Flashforge Adventurer 5M": { x: 220, y: 220, z: 220 },
  "Prusa CORE One": { x: 250, y: 220, z: 270 },
  "Prusa CORE One L": { x: 300, y: 300, z: 330 },
  "Prusa MINI+": { x: 180, y: 180, z: 180 },
  "Prusa MK4S": { x: 250, y: 210, z: 220 },
  "Prusa XL": { x: 360, y: 360, z: 360 },
  "Qidi Plus4": { x: 305, y: 305, z: 280 },
  "Qidi Q1 Pro": { x: 245, y: 245, z: 240 },
  "Snapmaker U1": { x: 270, y: 270, z: 270 },
  "Sovol SV08": { x: 350, y: 350, z: 345 },
};

describe("printerSizes", () => {
  it("keeps every pre-existing preset name and size unchanged", () => {
    for (const [name, size] of Object.entries(legacyPresets)) {
      expect(printerSizes[name], name).toEqual(size);
    }
  });

  it("adds the modern presets at their manufacturer build volumes", () => {
    for (const [name, size] of Object.entries(addedPresets)) {
      expect(printerSizes[name], name).toEqual(size);
    }
    expect(Object.keys(printerSizes)).toHaveLength(42);
  });

  it("gives every preset positive integer dimensions with at least 100 mm of Z", () => {
    for (const [name, size] of Object.entries(printerSizes)) {
      for (const value of [size.x, size.y, size.z]) {
        expect(Number.isInteger(value), name).toBe(true);
        expect(value, name).toBeGreaterThan(0);
      }
      expect(size.z, name).toBeGreaterThanOrEqual(100);
    }
  });
});
