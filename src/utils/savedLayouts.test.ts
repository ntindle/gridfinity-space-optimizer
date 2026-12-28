import { describe, expect, it } from "vitest";
import {
  createSavedLayoutId,
  defaultSavedLayoutName,
  parseSavedLayouts,
  removeSavedLayout,
  serializeSavedLayouts,
  upsertSavedLayout,
  type SavedLayout,
  type SavedLayoutSnapshot,
} from "./savedLayouts";

const snapshot = (): SavedLayoutSnapshot => ({
  drawerSize: { width: 15, height: 12 },
  selectedPrinter: "Bambu Lab A1",
  useHalfSize: false,
  preferHalfSize: false,
  preferUniformBaseplates: false,
  numDrawers: 1,
  useMm: false,
  customPrinterSize: { x: 256, y: 256, z: 256 },
  bins: [{ id: "b1", x: 0, y: 0, width: 2, depth: 1, height: 3, label: "Screws" }],
  obstacles: [],
  cornerCutouts: [],
  testFit: false,
  labelTabs: false,
  dividerCount: 0,
  lids: false,
  magnets: false,
  magnetDiameter: 6,
  magnetThickness: 2,
  screws: false,
  scoop: false,
  vaseMode: false,
  connectors: false,
  baseplateMagnets: false,
  baseplateScrews: false,
  stackBins: false,
    spacerless: false,
    laserCut: false,
    laserThickness: 3,
    foamSheet: false,
    foamThickness: 25,
  estimateSettings: { material: "PLA", priceUsdPerKg: 20, flowMm3PerS: 8 },
});

const entry = (overrides: Partial<SavedLayout> = {}): SavedLayout => ({
  id: "s1",
  name: "Workshop",
  createdAt: "2026-11-03T12:00:00.000Z",
  snapshot: snapshot(),
  ...overrides,
});

describe("parseSavedLayouts", () => {
  it("returns an empty list for missing or corrupt input", () => {
    expect(parseSavedLayouts(null)).toEqual([]);
    expect(parseSavedLayouts("not json")).toEqual([]);
    expect(parseSavedLayouts("[]")).toEqual([]);
    expect(parseSavedLayouts("{}")).toEqual([]);
  });

  it("round-trips through serialize", () => {
    const layouts = [entry()];
    expect(parseSavedLayouts(serializeSavedLayouts(layouts))).toEqual(layouts);
  });

  it("carries bin holders through a snapshot round-trip and drops unknown ones", () => {
    const layouts = [
      entry({
        snapshot: {
          ...snapshot(),
          bins: [
            { id: "b1", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Batteries", holder: "aa" as const },
            { id: "b2", x: 84, y: 0, width: 42, depth: 42, height: 3, label: "", holder: "nope" as never },
          ],
        },
      }),
    ];
    const parsed = parseSavedLayouts(serializeSavedLayouts(layouts));
    expect(parsed[0].snapshot.bins.map((item) => item.holder)).toEqual(["aa", undefined]);
  });

  it("carries foam pocket depths through a snapshot round-trip and drops invalid ones", () => {
    const layouts = [
      entry({
        snapshot: {
          ...snapshot(),
          bins: [
            { id: "b1", x: 0, y: 0, width: 84, depth: 42, height: 3, label: "Screws", foamPocketDepthMm: 60 },
            { id: "b2", x: 84, y: 0, width: 42, depth: 42, height: 3, label: "", foamPocketDepthMm: "deep" as never },
          ],
        },
      }),
    ];
    const parsed = parseSavedLayouts(serializeSavedLayouts(layouts));
    expect(parsed[0].snapshot.bins.map((item) => item.foamPocketDepthMm)).toEqual([60, undefined]);
  });

  it("carries stacked bins through a snapshot round-trip and clamps invalid heights", () => {
    const layouts = [
      entry({
        snapshot: {
          ...snapshot(),
          bins: [
            { id: "b1", x: 0, y: 0, width: 84, depth: 84, height: 3, label: "Screws", stackedHeight: 4, stackedLabel: "Nails", stackedThirdHeight: 999, stackedThirdLabel: "Bolts", stackedColumns: 2, stackedRows: 2, stackedOffsetX: 1, stackedOffsetY: 1, stackedThirdColumns: 1, stackedThirdRows: 1, stackedThirdOffsetX: 1, stackedThirdOffsetY: 1 },
            { id: "b2", x: 84, y: 0, width: 42, depth: 42, height: 3, label: "", stackedHeight: 999 },
            { id: "b3", x: 126, y: 0, width: 42, depth: 42, height: 3, label: "", stackedHeight: "tall" as never },
          ],
        },
      }),
    ];
    const parsed = parseSavedLayouts(serializeSavedLayouts(layouts));
    expect(parsed[0].snapshot.bins.map((item) => item.stackedHeight)).toEqual([4, 20, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedLabel)).toEqual(["Nails", undefined, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedThirdHeight)).toEqual([20, undefined, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedThirdLabel)).toEqual(["Bolts", undefined, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedColumns)).toEqual([2, undefined, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedRows)).toEqual([2, undefined, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedOffsetX)).toEqual([1, undefined, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedOffsetY)).toEqual([1, undefined, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedThirdColumns)).toEqual([1, undefined, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedThirdRows)).toEqual([1, undefined, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedThirdOffsetX)).toEqual([1, undefined, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedThirdOffsetY)).toEqual([1, undefined, undefined]);
  });

  it("keeps the gap-filler setting in a snapshot saved with the half-size grid on", () => {
    const layouts = [
      entry({ snapshot: { ...snapshot(), useHalfSize: true, preferHalfSize: true } }),
    ];
    const parsed = parseSavedLayouts(serializeSavedLayouts(layouts));
    expect(parsed[0].snapshot.useHalfSize).toBe(true);
    expect(parsed[0].snapshot.preferHalfSize).toBe(true);
  });

  it("carries fourth stacked layers through a snapshot round-trip and drops orphans", () => {
    const layouts = [
      entry({
        snapshot: {
          ...snapshot(),
          bins: [
            { id: "b1", x: 0, y: 0, width: 168, depth: 84, height: 3, label: "Screws", stackedHeight: 4, stackedThirdHeight: 2, stackedFourthHeight: 999, stackedFourthLabel: "Washers", stackedColumns: 4, stackedThirdColumns: 2, stackedFourthColumns: 1, stackedFourthOffsetX: 1 },
            { id: "b2", x: 168, y: 0, width: 42, depth: 42, height: 3, label: "", stackedHeight: 2, stackedFourthHeight: 2, stackedFourthLabel: "Orphan" },
          ],
        },
      }),
    ];
    const parsed = parseSavedLayouts(serializeSavedLayouts(layouts));
    expect(parsed[0].snapshot.bins.map((item) => item.stackedFourthHeight)).toEqual([20, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedFourthLabel)).toEqual(["Washers", undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedFourthColumns)).toEqual([1, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedFourthOffsetX)).toEqual([1, undefined]);
  });

  it("carries fifth stacked layers through a snapshot round-trip and drops orphans", () => {
    const layouts = [
      entry({
        snapshot: {
          ...snapshot(),
          bins: [
            { id: "b1", x: 0, y: 0, width: 168, depth: 84, height: 3, label: "Screws", stackedHeight: 4, stackedThirdHeight: 2, stackedFourthHeight: 2, stackedFifthHeight: 999, stackedFifthLabel: "Pins", stackedColumns: 3, stackedThirdColumns: 2, stackedFourthColumns: 2, stackedFifthColumns: 1, stackedFifthOffsetX: 1 },
            { id: "b2", x: 168, y: 0, width: 42, depth: 42, height: 3, label: "", stackedHeight: 2, stackedThirdHeight: 2, stackedFifthHeight: 2, stackedFifthLabel: "Orphan" },
          ],
        },
      }),
    ];
    const parsed = parseSavedLayouts(serializeSavedLayouts(layouts));
    expect(parsed[0].snapshot.bins.map((item) => item.stackedFifthHeight)).toEqual([20, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedFifthLabel)).toEqual(["Pins", undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedFifthColumns)).toEqual([1, undefined]);
    expect(parsed[0].snapshot.bins.map((item) => item.stackedFifthOffsetX)).toEqual([1, undefined]);
  });

  it("defaults magnets to false for a legacy snapshot without the field", () => {
    const legacy = entry({
      snapshot: { ...snapshot(), magnets: undefined } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.magnets).toBe(false);
  });

  it("defaults the magnet size for a legacy snapshot and clamps a hostile one", () => {
    const legacy = [
      entry({
        snapshot: {
          ...snapshot(),
          magnetDiameter: undefined,
          magnetThickness: undefined,
        } as unknown as SavedLayoutSnapshot,
      }),
    ];
    const parsedLegacy = parseSavedLayouts(serializeSavedLayouts(legacy));
    expect(parsedLegacy[0].snapshot.magnetDiameter).toBe(6);
    expect(parsedLegacy[0].snapshot.magnetThickness).toBe(2);
    const hostile = [
      entry({
        snapshot: { ...snapshot(), magnets: true, magnetDiameter: 99, magnetThickness: -5 },
      }),
    ];
    const parsedHostile = parseSavedLayouts(serializeSavedLayouts(hostile));
    expect(parsedHostile[0].snapshot.magnetDiameter).toBe(8);
    expect(parsedHostile[0].snapshot.magnetThickness).toBe(1);
    const custom = [
      entry({
        snapshot: { ...snapshot(), magnets: true, magnetDiameter: 8, magnetThickness: 3 },
      }),
    ];
    const parsedCustom = parseSavedLayouts(serializeSavedLayouts(custom));
    expect(parsedCustom[0].snapshot.magnetDiameter).toBe(8);
    expect(parsedCustom[0].snapshot.magnetThickness).toBe(3);
  });

  it("round-trips a snapshot with magnets on", () => {
    const layouts = [entry({ snapshot: { ...snapshot(), magnets: true } })];
    expect(parseSavedLayouts(serializeSavedLayouts(layouts))).toEqual(layouts);
  });

  it("defaults laser-cut settings for a legacy snapshot without the fields", () => {
    const legacy = entry({
      snapshot: {
        ...snapshot(),
        laserCut: undefined,
        laserThickness: undefined,
      } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.laserCut).toBe(false);
    expect(parsed[0].snapshot.laserThickness).toBe(3);
  });

  it("round-trips a snapshot with laser-cut bins on and clamps hostile thickness", () => {
    const layouts = [
      entry({ snapshot: { ...snapshot(), laserCut: true, laserThickness: 5 } }),
    ];
    expect(parseSavedLayouts(serializeSavedLayouts(layouts))).toEqual(layouts);
    const hostile = entry({
      snapshot: { ...snapshot(), laserThickness: 99 } as unknown as SavedLayoutSnapshot,
    });
    expect(parseSavedLayouts(JSON.stringify([hostile]))[0].snapshot.laserThickness).toBe(6);
  });

  it("defaults foam sheet settings for a legacy snapshot without the fields", () => {
    const legacy = entry({
      snapshot: {
        ...snapshot(),
        foamSheet: undefined,
        foamThickness: undefined,
      } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.foamSheet).toBe(false);
    expect(parsed[0].snapshot.foamThickness).toBe(25);
  });

  it("round-trips a snapshot with the foam sheet on and sanitizes hostile thickness", () => {
    const layouts = [
      entry({ snapshot: { ...snapshot(), foamSheet: true, foamThickness: 35 } }),
    ];
    expect(parseSavedLayouts(serializeSavedLayouts(layouts))).toEqual(layouts);
    const hostile = entry({
      snapshot: { ...snapshot(), foamThickness: 99 } as unknown as SavedLayoutSnapshot,
    });
    expect(parseSavedLayouts(JSON.stringify([hostile]))[0].snapshot.foamThickness).toBe(50);
    const stepped = entry({
      snapshot: { ...snapshot(), foamThickness: 27 } as unknown as SavedLayoutSnapshot,
    });
    expect(parseSavedLayouts(JSON.stringify([stepped]))[0].snapshot.foamThickness).toBe(25);
  });

  it("defaults screws to false for a legacy snapshot without the field", () => {
    const legacy = entry({
      snapshot: { ...snapshot(), screws: undefined } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.screws).toBe(false);
  });

  it("round-trips a snapshot with screws on", () => {
    const layouts = [entry({ snapshot: { ...snapshot(), screws: true } })];
    expect(parseSavedLayouts(serializeSavedLayouts(layouts))).toEqual(layouts);
  });

  it("defaults scoop to false for a legacy snapshot without the field", () => {
    const legacy = entry({
      snapshot: { ...snapshot(), scoop: undefined } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.scoop).toBe(false);
  });

  it("round-trips a snapshot with scoop on", () => {
    const layouts = [entry({ snapshot: { ...snapshot(), scoop: true } })];
    expect(parseSavedLayouts(serializeSavedLayouts(layouts))).toEqual(layouts);
  });

  it("defaults vase mode to false for a legacy snapshot without the field", () => {
    const legacy = entry({
      snapshot: { ...snapshot(), vaseMode: undefined } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.vaseMode).toBe(false);
  });

  it("round-trips a snapshot with vase mode on", () => {
    const layouts = [entry({ snapshot: { ...snapshot(), vaseMode: true } })];
    expect(parseSavedLayouts(serializeSavedLayouts(layouts))).toEqual(layouts);
  });

  it("drops vase mode from a snapshot with scoop and vase mode on", () => {
    const layouts = [
      entry({ snapshot: { ...snapshot(), scoop: true, vaseMode: true } }),
    ];
    const parsed = parseSavedLayouts(serializeSavedLayouts(layouts));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.scoop).toBe(true);
    expect(parsed[0].snapshot.vaseMode).toBe(false);
  });

  it("defaults stack bins to false for a legacy snapshot without the field", () => {
    const legacy = entry({
      snapshot: { ...snapshot(), stackBins: undefined } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.stackBins).toBe(false);
  });

  it("round-trips a snapshot with stack bins on", () => {
    const layouts = [entry({ snapshot: { ...snapshot(), stackBins: true } })];
    expect(parseSavedLayouts(serializeSavedLayouts(layouts))).toEqual(layouts);
  });

  it("round-trips a snapshot with connectors on", () => {
    const layouts = [entry({ snapshot: { ...snapshot(), connectors: true } })];
    expect(parseSavedLayouts(serializeSavedLayouts(layouts))).toEqual(layouts);
  });

  it("defaults baseplate holes to false for a legacy snapshot and round-trips them", () => {
    const legacy = entry({
      snapshot: {
        ...snapshot(),
        baseplateMagnets: undefined,
        baseplateScrews: undefined,
      } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed[0].snapshot.baseplateMagnets).toBe(false);
    expect(parsed[0].snapshot.baseplateScrews).toBe(false);
    const layouts = [entry({ snapshot: { ...snapshot(), baseplateScrews: true } })];
    expect(parseSavedLayouts(serializeSavedLayouts(layouts))).toEqual(layouts);
  });

  it("keeps baseplate magnets and drops screws when a snapshot has both on", () => {
    const layouts = [
      entry({
        snapshot: { ...snapshot(), baseplateMagnets: true, baseplateScrews: true },
      }),
    ];
    const parsed = parseSavedLayouts(serializeSavedLayouts(layouts));
    expect(parsed[0].snapshot.baseplateMagnets).toBe(true);
    expect(parsed[0].snapshot.baseplateScrews).toBe(false);
  });

  it("drops malformed entries and keeps valid ones", () => {
    const raw = JSON.stringify([
      entry(),
      { id: "bad", name: "Bad", createdAt: "2026-11-03T12:00:00.000Z" },
      entry({ id: "s2", name: "Second", createdAt: "not a date" }),
      entry({
        id: "s3",
        name: "Third",
        snapshot: {
          ...snapshot(),
          drawerSize: { width: "wide", height: 12 },
        } as unknown as SavedLayoutSnapshot,
      }),
    ]);
    expect(parseSavedLayouts(raw).map((layout) => layout.name)).toEqual(["Workshop"]);
  });

  it("keeps valid exclusion zones and strips invalid ones on parse", () => {
    const raw = JSON.stringify([
      entry({
        snapshot: {
          ...snapshot(),
          customPrinterSize: {
            x: 256,
            y: 256,
            z: 256,
            exclusionZone: { front: 10, left: "wide", back: -5, right: 2000 },
          },
        } as unknown as SavedLayoutSnapshot,
      }),
      entry({
        id: "s2",
        name: "Zoned",
        snapshot: {
          ...snapshot(),
          customPrinterSize: {
            x: 256,
            y: 256,
            z: 256,
            exclusionZone: { front: 10, back: 20 },
          },
        } as unknown as SavedLayoutSnapshot,
      }),
      entry({
        id: "s3",
        name: "Unzoned",
        snapshot: {
          ...snapshot(),
          customPrinterSize: { x: 256, y: 256, z: 256, exclusionZone: "wide" },
        } as unknown as SavedLayoutSnapshot,
      }),
    ]);
    const parsed = parseSavedLayouts(raw);
    expect(parsed).toHaveLength(3);
    expect(parsed[0].snapshot.customPrinterSize.exclusionZone).toEqual({ front: 10 });
    expect(parsed[1].snapshot.customPrinterSize.exclusionZone).toEqual({
      front: 10,
      back: 20,
    });
    expect(parsed[2].snapshot.customPrinterSize.exclusionZone).toBeUndefined();
  });

  it("sanitizes bins and estimate settings on parse", () => {    const raw = JSON.stringify([
      entry({
        snapshot: {
          ...snapshot(),
          bins: [
            { id: "good", x: 0, y: 0, width: 2, depth: 1, height: 3, label: "Good" },
            { id: "bad", x: -1, y: 0, width: 0, depth: 1, height: 3, label: "Bad" },
          ],
          estimateSettings: {
            material: "Unobtainium",
            priceUsdPerKg: -5,
            flowMm3PerS: 8,
          },
        } as unknown as SavedLayoutSnapshot,
      }),
    ]);
    const parsed = parseSavedLayouts(raw);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.bins.map((bin) => bin.label)).toEqual(["Good"]);
    expect(parsed[0].snapshot.estimateSettings.material).toBe("PLA");
    expect(parsed[0].snapshot.estimateSettings.priceUsdPerKg).toBeGreaterThan(0);
  });
});

describe("upsertSavedLayout", () => {
  it("appends a new name", () => {
    expect(upsertSavedLayout([], entry())).toHaveLength(1);
  });

  it("replaces the entry with the same name", () => {
    const first = entry();
    const second = entry({ id: "s2", snapshot: { ...snapshot(), numDrawers: 2 } });
    const result = upsertSavedLayout([first], second);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("s2");
    expect(result[0].snapshot.numDrawers).toBe(2);
  });
});

describe("removeSavedLayout", () => {
  it("removes only the matching id", () => {
    const result = removeSavedLayout([entry(), entry({ id: "s2", name: "Other" })], "s1");
    expect(result.map((layout) => layout.id)).toEqual(["s2"]);
  });
});

describe("defaultSavedLayoutName", () => {
  it("names the layout after its drawer size", () => {
    expect(defaultSavedLayoutName(snapshot())).toBe("15 × 12 in layout");
  });
});

describe("createSavedLayoutId", () => {
  it("generates distinct ids", () => {
    expect(createSavedLayoutId()).not.toBe(createSavedLayoutId());
  });
});

describe("parseSavedLayouts divider-count migration", () => {
  it("maps a legacy boolean divider snapshot to a count", () => {
    const legacy = entry({
      snapshot: { ...snapshot(), dividerCount: undefined, dividers: true } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.dividerCount).toBe(1);
  });

  it("clamps a legacy numeric divider snapshot to the supported range", () => {
    const legacy = entry({
      snapshot: { ...snapshot(), dividerCount: undefined, dividers: 9 } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.dividerCount).toBe(3);
  });
});

describe("parseSavedLayouts obstacles", () => {
  it("defaults obstacles to empty for legacy snapshots", () => {
    const legacy = entry({
      snapshot: { ...snapshot(), obstacles: undefined } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.obstacles).toEqual([]);
  });

  it("keeps valid obstacles and drops junk entries", () => {
    const withObstacles = entry({
      snapshot: {
        ...snapshot(),
        obstacles: [
          { id: "o1", x: 42, y: 0, width: 84, depth: 42 },
          { id: "bad", x: -5, y: 0, width: 42, depth: 42 },
        ],
      } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([withObstacles]));
    expect(parsed[0].snapshot.obstacles).toEqual([
      { id: "o1", x: 42, y: 0, width: 84, depth: 42 },
    ]);
  });
});

describe("parseSavedLayouts corner cutouts", () => {
  it("defaults corner cutouts to empty for legacy snapshots", () => {
    const legacy = entry({
      snapshot: { ...snapshot(), cornerCutouts: undefined } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([legacy]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].snapshot.cornerCutouts).toEqual([]);
  });

  it("keeps valid cutouts and clamps hostile ones to the drawer", () => {
    const hostile = entry({
      snapshot: {
        ...snapshot(),
        cornerCutouts: [
          { corner: "top-left", width: 9999, depth: 9999 },
          { corner: "top-right", width: 9999, depth: 42 },
          { corner: "middle", width: 42, depth: 42 },
          { corner: "bottom-left", width: -5, depth: 42 },
        ],
      } as unknown as SavedLayoutSnapshot,
    });
    const parsed = parseSavedLayouts(JSON.stringify([hostile]));
    expect(parsed[0].snapshot.cornerCutouts).toEqual([
      { corner: "top-left", width: 380, depth: 303.8 },
    ]);
  });
});
