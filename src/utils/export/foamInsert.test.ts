import { describe, expect, it } from "vitest";
import {
  foamInsertDxf,
  foamInsertSvg,
  foamKeepOuts,
  foamPockets,
  foamSheetOutline,
  sanitizeFoamThickness,
  type FoamInsertInput,
} from "./foamInsert";
import type { Bin } from "@/types";

const bin = (overrides: Partial<Bin>): Bin => ({
  id: "b",
  x: 0,
  y: 0,
  width: 84,
  depth: 42,
  height: 6,
  label: "",
  ...overrides,
});

const input = (overrides: Partial<FoamInsertInput> = {}): FoamInsertInput => ({
  drawerWidth: 336,
  drawerHeight: 252,
  bins: [bin({ id: "a", label: "Screws" })],
  foamThickness: 25,
  ...overrides,
});

describe("sanitizeFoamThickness", () => {
  it("steps finite values to 5 mm in 10-50 mm and defaults everything else to 25", () => {
    expect(sanitizeFoamThickness(25)).toBe(25);
    expect(sanitizeFoamThickness(10)).toBe(10);
    expect(sanitizeFoamThickness(50)).toBe(50);
    expect(sanitizeFoamThickness(99)).toBe(50);
    expect(sanitizeFoamThickness(0)).toBe(10);
    expect(sanitizeFoamThickness(27)).toBe(25);
    expect(sanitizeFoamThickness(28)).toBe(30);
    expect(sanitizeFoamThickness(Number.NaN)).toBe(25);
    expect(sanitizeFoamThickness("30")).toBe(25);
    expect(sanitizeFoamThickness(undefined)).toBe(25);
  });
});

describe("foamPockets", () => {
  it("insets each pocket 2 mm inside its bin footprint with the contents label", () => {
    const pockets = foamPockets(
      input({
        bins: [
          bin({ id: "a", x: 42, y: 84, width: 84, depth: 42, label: "Screws" }),
          bin({ id: "b", x: 168, y: 0, width: 42, depth: 42 }),
        ],
      })
    );
    expect(pockets).toHaveLength(2);
    expect(pockets[0]).toMatchObject({
      x: 44,
      y: 86,
      width: 80,
      height: 38,
      label: "Screws",
    });
    expect(pockets[1]).toMatchObject({ x: 170, y: 2, width: 38, height: 38 });
    expect(pockets[1].label.length).toBeGreaterThan(0);
  });

  it("insets half-size bin pockets 2 mm inside the 21 mm footprint", () => {
    const pockets = foamPockets(
      input({ bins: [bin({ id: "h", x: 21, y: 21, width: 21, depth: 21, label: "Bits" })] })
    );
    expect(pockets[0]).toMatchObject({ x: 23, y: 23, width: 17, height: 17, label: "Bits" });
  });

  it("keeps a positive pocket for a bin narrower than twice the inset", () => {
    const pockets = foamPockets(
      input({ bins: [bin({ id: "t", x: 0, y: 0, width: 3, depth: 42 })] })
    );
    expect(pockets[0].width).toBe(1);
    expect(pockets[0].x).toBe(1);
    expect(pockets[0].height).toBe(38);
  });

  it("gives each pocket the bin depth, defaulting to the bin height rounded to 5 mm", () => {
    const pockets = foamPockets(
      input({
        bins: [
          bin({ id: "a", height: 3 }),
          bin({ id: "b", x: 84, height: 6 }),
          bin({ id: "c", x: 168, height: 6, foamPocketDepthMm: 10 }),
        ],
      })
    );
    expect(pockets.map((pocket) => pocket.depthMm)).toEqual([25, 45, 10]);
  });
});

describe("foamSheetOutline", () => {
  it("is the plain drawer rectangle without cutouts", () => {
    expect(foamSheetOutline(input())).toEqual([
      { x: 0, y: 0 },
      { x: 336, y: 0 },
      { x: 336, y: 252 },
      { x: 0, y: 252 },
    ]);
  });

  it("notches the outline at a corner cutout", () => {
    const outline = foamSheetOutline(
      input({ cornerCutouts: [{ corner: "top-left", width: 84, depth: 42 }] })
    );
    expect(outline).toContainEqual({ x: 0, y: 42 });
    expect(outline).toContainEqual({ x: 84, y: 42 });
    expect(outline).toContainEqual({ x: 84, y: 0 });
    expect(outline).not.toContainEqual({ x: 0, y: 0 });
  });
});

describe("foamKeepOuts", () => {
  it("marks obstacles as keep-outs at their drawer position", () => {
    const keepOuts = foamKeepOuts(
      input({ obstacles: [{ id: "o", x: 84, y: 42, width: 42, depth: 84 }] })
    );
    expect(keepOuts).toHaveLength(1);
    expect(keepOuts[0]).toMatchObject({ x: 84, y: 42, width: 42, height: 84 });
  });
});

describe("foamInsertSvg", () => {
  it("draws the sheet, pockets, and keep-outs at true millimetre scale", () => {
    const svg = foamInsertSvg(
      input({
        obstacles: [{ id: "o", x: 168, y: 84, width: 42, depth: 42 }],
        cornerCutouts: [{ corner: "bottom-right", width: 84, depth: 42 }],
      })
    );
    expect(svg).toContain('viewBox="0 0 336 252"');
    expect(svg).toContain('width="336mm"');
    expect(svg).toContain("25 mm foam");
    expect(svg).toContain('<rect x="2" y="2" width="80" height="38"');
    expect(svg).toContain(">Screws</text>");
    expect(svg).toContain('<rect x="168" y="84" width="42" height="42"');
    expect(svg).toContain("252,210");
    expect(svg).toContain("252,252");
  });

  it("escapes bin contents in labels", () => {
    const svg = foamInsertSvg(input({ bins: [bin({ label: "Nuts & bolts <M3>" })] }));
    expect(svg).toContain("Nuts &amp; bolts &lt;M3&gt;");
    expect(svg).not.toContain("Nuts & bolts");
  });

  it("groups pockets by depth with a visible depth line per pocket", () => {
    const svg = foamInsertSvg(
      input({
        bins: [
          bin({ id: "a", height: 3, label: "Screws" }),
          bin({ id: "b", x: 84, height: 6, label: "Tools" }),
          bin({ id: "c", x: 168, height: 3, label: "Nuts" }),
        ],
      })
    );
    expect(svg).toContain('data-depth-mm="25"');
    expect(svg).toContain('data-depth-mm="45"');
    expect(svg).toContain("25 mm deep");
    expect(svg).toContain("45 mm deep");
    const depth25Group = svg.slice(svg.indexOf('data-depth-mm="25"'), svg.indexOf('data-depth-mm="45"'));
    expect(depth25Group).toContain("Screws");
    expect(depth25Group).toContain("Nuts");
    expect(depth25Group).not.toContain("Tools");
  });
});

describe("foamInsertDxf", () => {
  it("writes closed SHEET, POCKET_<depth>MM, and KEEPOUT polylines in millimetres, Y-up", () => {
    const dxf = foamInsertDxf(
      input({
        bins: [bin({ id: "a", x: 42, y: 42, label: "Screws" })],
        obstacles: [{ id: "o", x: 168, y: 84, width: 42, depth: 42 }],
        cornerCutouts: [{ corner: "top-left", width: 84, depth: 42 }],
        foamThickness: 30,
      })
    );
    expect(dxf).toContain("AC1014");
    expect(dxf).toContain("SHEET");
    expect(dxf).toContain("POCKET_45MM");
    expect(dxf).not.toContain("\nPOCKET\n");
    expect(dxf).toContain("KEEPOUT");
    expect(dxf).toContain("LABEL");
    expect(dxf).toContain("Screws");
    expect(dxf).toContain("30 mm foam");
    expect(dxf).toContain(" 20\n210");
    expect(dxf).toContain(" 10\n44");
    expect(dxf).toContain(" 20\n208");
    expect(dxf).toContain(" 10\n168");
    expect(dxf).toContain(" 20\n126");
  });

  it("writes one sorted POCKET_<depth>MM layer per depth with a matching layer count", () => {
    const dxf = foamInsertDxf(
      input({
        bins: [
          bin({ id: "a", height: 6, label: "Tools" }),
          bin({ id: "b", x: 84, height: 3, label: "Screws" }),
          bin({ id: "c", x: 168, height: 3, foamPocketDepthMm: 10, label: "Bits" }),
        ],
      })
    );
    expect(dxf).toContain("POCKET_10MM");
    expect(dxf).toContain("POCKET_25MM");
    expect(dxf).toContain("POCKET_45MM");
    expect(dxf.indexOf("POCKET_10MM")).toBeLessThan(dxf.indexOf("POCKET_25MM"));
    expect(dxf.indexOf("POCKET_25MM")).toBeLessThan(dxf.indexOf("POCKET_45MM"));
    expect(dxf).toContain(" 70\n6");
    expect(dxf).toContain("POCKET_<depth>MM layer to that depth");
    expect(dxf).toContain("partial cut");
  });

  it("writes no pocket layers when there are no bins", () => {
    const dxf = foamInsertDxf(input({ bins: [] }));
    expect(dxf).not.toContain("  2\nPOCKET_");
    expect(dxf).not.toContain("  8\nPOCKET_");
    expect(dxf).toContain(" 70\n3");
  });
});
