import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { GUIDES } from "@/components/guides";
import {
  SHARE_VERSION,
  decodeShareSettings,
  encodeShareSettings,
  type ShareableSettings,
} from "@/utils/shareLayout";
import {
  LAYOUT_FILE_FORMAT,
  LAYOUT_FILE_VERSION,
  parseLayoutFile,
  serializeLayoutFile,
} from "@/utils/layoutFile";
import type { SavedLayoutSnapshot } from "@/utils/savedLayouts";

const llmsTxt = readFileSync(join(process.cwd(), "public/llms.txt"), "utf8");

const decodePayload = (encoded: string): Record<string, unknown> => {
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
};

const rawPayload = (payload: Record<string, unknown>): string => {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const settingsWithBin: ShareableSettings = {
  drawerSize: { width: 15, height: 12 },
  selectedPrinter: "Bambu Lab A1",
  customPrinterSize: null,
  useHalfSize: false,
  preferHalfSize: false,
  preferUniformBaseplates: false,
  numDrawers: 1,
  useMm: true,
  bins: [
    {
      id: "b1",
      x: 0,
      y: 0,
      width: 42,
      depth: 21,
      height: 3,
      label: "Screws",
    },
  ],
};

const snapshot = (): SavedLayoutSnapshot => ({
  drawerSize: { width: 15, height: 12 },
  selectedPrinter: "Bambu Lab A1",
  useHalfSize: false,
  preferHalfSize: false,
  preferUniformBaseplates: false,
  numDrawers: 1,
  useMm: true,
  customPrinterSize: { x: 256, y: 256, z: 256 },
  bins: [
    {
      id: "b1",
      x: 0,
      y: 0,
      width: 84,
      depth: 42,
      height: 3,
      label: "Screws",
      dividerPositions: [0.5],
      holder: "aa",
      foamPocketDepthMm: 25,
      stackedHeight: 6,
      stackedLabel: "More screws",
      stackedThirdHeight: 2,
      stackedThirdLabel: "Even more screws",
      stackedFourthHeight: 3,
      stackedFourthLabel: "Yet more screws",
      stackedFifthHeight: 2,
      stackedFifthLabel: "Pins",
      stackedColumns: 2,
      stackedOffsetX: 1,
      stackedThirdColumns: 1,
      stackedThirdOffsetX: 1,
    },
  ],
  obstacles: [{ id: "o1", x: 42, y: 0, width: 84, depth: 42 }],
  cornerCutouts: [{ corner: "top-left", width: 42, depth: 42 }],
  testFit: false,
  labelTabs: true,
  dividerCount: 1,
  lids: true,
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
  laserCut: true,
  laserThickness: 3,
  foamSheet: true,
  foamThickness: 25,
  estimateSettings: { material: "PLA", priceUsdPerKg: 20, flowMm3PerS: 8 },
});

describe("llms.txt", () => {
  it("lists every guide href from the GUIDES list", () => {
    expect(GUIDES).toHaveLength(8);
    for (const guide of GUIDES) {
      expect(llmsTxt).toContain(`https://gridfinitylayout.com${guide.href}`);
    }
  });

  it("lists the trust pages, the repository, and the MCP endpoint", () => {
    for (const path of ["/privacy/", "/about/", "/contact/"]) {
      expect(llmsTxt).toContain(`https://gridfinitylayout.com${path}`);
    }
    expect(llmsTxt).toContain("https://github.com/ntindle/gridfinity-space-optimizer");
    expect(llmsTxt).toContain("https://gridfinitylayout.com/mcp");
    expect(llmsTxt).toContain("plan_drawer");
    expect(llmsTxt).toContain("advise_pitch");
    expect(llmsTxt).not.toContain("no MCP server");
  });

  it("links only to gridfinitylayout.com and the repository", () => {
    const urls = [...llmsTxt.matchAll(/https:\/\/[^\s)>\]]+/g)].map((match) => match[0]);
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) {
      expect(
        url.startsWith("https://gridfinitylayout.com/") ||
          url === "https://github.com/ntindle/gridfinity-space-optimizer",
      ).toBe(true);
    }
  });

  it("summarizes the share and layout-JSON formats", () => {
    expect(llmsTxt).toContain("?share=");
    expect(llmsTxt).toContain("base64url");
    expect(llmsTxt).toContain("gridfinitylayout");
    expect(llmsTxt).toContain("docs/agent-format.md");
  });
});

describe.skipIf(!existsSync(join(process.cwd(), "dist", "llms.txt")))(
  "llms.txt in dist",
  () => {
    it("is emitted byte-identical to public/llms.txt by the build", () => {
      const built = readFileSync(join(process.cwd(), "dist", "llms.txt"), "utf8");
      expect(built).toBe(llmsTxt);
    });
  },
);

describe("agent-format share payload", () => {
  it("emits exactly the documented payload keys", () => {
    const payload = decodePayload(encodeShareSettings(settingsWithBin));
    expect(payload.v).toBe(SHARE_VERSION);
    expect(payload.v).toBe(2);
    expect(Object.keys(payload).sort()).toEqual(
      ["b", "dh", "dw", "hs", "mm", "n", "p", "ph", "ub", "v"].sort(),
    );
    expect(payload.dw).toBe(15);
    expect(payload.dh).toBe(12);
    expect(payload.p).toBe("Bambu Lab A1");
    expect(payload.b).toEqual([[0, 0, 2, 1, 3, "Screws"]]);
  });

  it("rejects payloads that use the wrong field names for required fields", () => {
    expect(
      decodeShareSettings(
        rawPayload({ v: 2, drawerWidth: 15, dh: 12, p: "Bambu Lab A1" }),
      ),
    ).toBeNull();
    expect(
      decodeShareSettings(
        rawPayload({ v: 2, dw: 15, dh: 12, printer: "Bambu Lab A1" }),
      ),
    ).toBeNull();
    expect(
      decodeShareSettings(rawPayload({ version: 2, dw: 15, dh: 12, p: "Bambu Lab A1" })),
    ).toBeNull();
  });

  it("ignores a bins key, proving b is the only bin field", () => {
    const decoded = decodeShareSettings(
      rawPayload({
        v: 2,
        dw: 15,
        dh: 12,
        p: "Bambu Lab A1",
        bins: [[0, 0, 2, 1, 3, "Screws"]],
      }),
    );
    expect(decoded).not.toBeNull();
    expect(decoded?.bins).toEqual([]);
  });

  it("drops share-excluded state carried as extra payload keys", () => {
    const decoded = decodeShareSettings(
      rawPayload({
        v: 2,
        dw: 15,
        dh: 12,
        p: "Bambu Lab A1",
        obstacles: [{ id: "o1", x: 42, y: 0, width: 84, depth: 42 }],
        cornerCutouts: [{ corner: "top-left", width: 42, depth: 42 }],
        foamSheet: true,
        laserCut: true,
      }),
    );
    expect(decoded).not.toBeNull();
    expect(decoded).not.toHaveProperty("obstacles");
    expect(decoded).not.toHaveProperty("cornerCutouts");
    expect(decoded).not.toHaveProperty("foamSheet");
    expect(decoded).not.toHaveProperty("laserCut");
  });
});

describe("agent-format layout JSON", () => {
  it("serializes the documented envelope and full snapshot", () => {
    const text = serializeLayoutFile(snapshot(), "Workshop");
    const parsed = JSON.parse(text) as Record<string, unknown>;
    expect(parsed.format).toBe(LAYOUT_FILE_FORMAT);
    expect(parsed.format).toBe("gridfinitylayout");
    expect(parsed.version).toBe(LAYOUT_FILE_VERSION);
    expect(parsed.version).toBe(1);
    expect(parsed.name).toBe("Workshop");
    const snap = parsed.snapshot as Record<string, unknown>;
    for (const field of [
      "drawerSize",
      "selectedPrinter",
      "useHalfSize",
      "preferHalfSize",
      "preferUniformBaseplates",
      "numDrawers",
      "useMm",
      "customPrinterSize",
      "bins",
      "obstacles",
      "cornerCutouts",
      "testFit",
      "labelTabs",
      "dividerCount",
      "lids",
      "magnets",
      "magnetDiameter",
      "magnetThickness",
      "screws",
      "scoop",
      "vaseMode",
      "connectors",
      "stackBins",
      "spacerless",
      "laserCut",
      "laserThickness",
      "foamSheet",
      "foamThickness",
      "estimateSettings",
    ]) {
      expect(snap).toHaveProperty(field);
    }
    expect(parseLayoutFile(text)).not.toBeNull();
  });

  it("round-trips the per-bin state share links cannot carry", () => {
    const parsed = parseLayoutFile(serializeLayoutFile(snapshot(), "Workshop"));
    expect(parsed).not.toBeNull();
    expect(parsed?.snapshot.bins).toHaveLength(1);
    const bin = parsed?.snapshot.bins[0];
    expect(bin?.dividerPositions).toEqual([0.5]);
    expect(bin?.holder).toBe("aa");
    expect(bin?.foamPocketDepthMm).toBe(25);
    expect(bin?.stackedHeight).toBe(6);
    expect(bin?.stackedLabel).toBe("More screws");
    expect(bin?.stackedThirdHeight).toBe(2);
    expect(bin?.stackedThirdLabel).toBe("Even more screws");
    expect(bin?.stackedFourthHeight).toBe(3);
    expect(bin?.stackedFourthLabel).toBe("Yet more screws");
    expect(bin?.stackedFifthHeight).toBe(2);
    expect(bin?.stackedFifthLabel).toBe("Pins");
    expect(bin?.stackedColumns).toBe(2);
    expect(bin?.stackedOffsetX).toBe(1);
    expect(bin?.stackedThirdColumns).toBe(1);
    expect(bin?.stackedThirdOffsetX).toBe(1);
    expect(parsed?.snapshot.obstacles).toHaveLength(1);
    expect(parsed?.snapshot.cornerCutouts).toHaveLength(1);
    expect(parsed?.snapshot.laserCut).toBe(true);
    expect(parsed?.snapshot.foamSheet).toBe(true);
  });
});
