import { describe, expect, it } from "vitest";
import {
  laserCutDxf,
  laserCutSvg,
  laserEdgeOffsets,
  laserPanelsForBin,
  laserSegmentCount,
  layoutLaserSheet,
  sanitizeLaserThickness,
  type LaserPanel,
} from "./laserCut";

const panelByName = (panels: LaserPanel[], name: LaserPanel["name"]): LaserPanel => {
  const panel = panels.find((candidate) => candidate.name === name);
  if (!panel) throw new Error(`missing ${name}`);
  return panel;
};

const pointInPanel = (panel: LaserPanel, x: number, y: number): boolean => {
  let inside = false;
  panel.points.forEach((point, index) => {
    const next = panel.points[(index + 1) % panel.points.length];
    const crosses =
      point.y > y !== next.y > y &&
      x < ((next.x - point.x) * (y - point.y)) / (next.y - point.y) + point.x;
    if (crosses) inside = !inside;
  });
  return inside;
};

const shoelaceArea = (panel: LaserPanel): number => {
  let sum = 0;
  panel.points.forEach((point, index) => {
    const next = panel.points[(index + 1) % panel.points.length];
    sum += point.x * next.y - next.x * point.y;
  });
  return Math.abs(sum) / 2;
};

describe("sanitizeLaserThickness", () => {
  it("clamps finite values to 2-6 mm and defaults everything else to 3", () => {
    expect(sanitizeLaserThickness(3)).toBe(3);
    expect(sanitizeLaserThickness(2)).toBe(2);
    expect(sanitizeLaserThickness(6)).toBe(6);
    expect(sanitizeLaserThickness(99)).toBe(6);
    expect(sanitizeLaserThickness(0)).toBe(2);
    expect(sanitizeLaserThickness(Number.NaN)).toBe(3);
    expect(sanitizeLaserThickness("4")).toBe(3);
    expect(sanitizeLaserThickness(undefined)).toBe(3);
  });
});

describe("laserPanelsForBin", () => {
  it("sizes panels to the printed bin outer dims for a 1x1 bin", () => {
    const panels = laserPanelsForBin(
      { widthMm: 41.5, depthMm: 41.5, heightUnits: 6, count: 1 },
      3
    );
    expect(panels).toHaveLength(3);
    const floor = panelByName(panels, "floor");
    expect(floor.width).toBe(41.5);
    expect(floor.height).toBe(41.5);
    expect(floor.nominalWidth).toBe(35.5);
    const longWall = panelByName(panels, "long wall");
    expect(longWall.nominalWidth).toBe(41.5);
    expect(longWall.height).toBe(42);
    const shortWall = panelByName(panels, "short wall");
    expect(shortWall.width).toBe(41.5);
    expect(shortWall.height).toBe(42);
  });

  it("sizes panels to the printed bin outer dims for a 2x1 bin", () => {
    const panels = laserPanelsForBin(
      { widthMm: 83.5, depthMm: 41.5, heightUnits: 3, count: 2 },
      3
    );
    const floor = panelByName(panels, "floor");
    expect(floor.width).toBe(83.5);
    expect(floor.height).toBe(41.5);
    expect(floor.quantity).toBe(2);
    const longWall = panelByName(panels, "long wall");
    expect(longWall.nominalWidth).toBe(83.5);
    expect(longWall.height).toBe(21);
    expect(longWall.quantity).toBe(4);
    const shortWall = panelByName(panels, "short wall");
    expect(shortWall.nominalWidth).toBe(41.5);
    expect(shortWall.quantity).toBe(4);
  });

  it("sizes panels for a half-size bin from its millimetre dims", () => {
    const panels = laserPanelsForBin(
      { widthMm: 20.5, depthMm: 41.5, heightUnits: 2, count: 1 },
      3
    );
    const floor = panelByName(panels, "floor");
    expect(floor.width).toBe(20.5);
    expect(floor.height).toBe(41.5);
    expect(panelByName(panels, "long wall").height).toBe(14);
    expect(floor.label).toContain("0.5");
  });

  it("produces closed polygons with positive area", () => {
    const panels = laserPanelsForBin(
      { widthMm: 83.5, depthMm: 41.5, heightUnits: 6, count: 1 },
      3
    );
    for (const panel of panels) {
      expect(shoelaceArea(panel)).toBeGreaterThan(0);
      panel.points.forEach((point, index) => {
        const next = panel.points[(index + 1) % panel.points.length];
        const dx = next.x - point.x;
        const dy = next.y - point.y;
        expect(dx === 0 || dy === 0).toBe(true);
        expect(dx !== 0 || dy !== 0).toBe(true);
      });
    }
  });
});

describe("laser finger joints", () => {
  it("interlocks mating edges with tab depth equal to the thickness", () => {
    const tabs = laserEdgeOffsets(77.5, 3, "tabs");
    const notches = laserEdgeOffsets(77.5, 3, "notches");
    expect(tabs).toHaveLength(notches.length);
    tabs.forEach((offset, index) => {
      expect(offset).toBe(notches[index] === 0 ? 0 : 3);
      expect(notches[index]).toBe(offset === 0 ? 0 : -3);
    });
    expect(tabs).toContain(3);
    expect(notches).toContain(-3);
  });

  it("tracks the chosen thickness in tab depth", () => {
    expect(laserEdgeOffsets(77.5, 5, "tabs")).toContain(5);
    expect(laserEdgeOffsets(77.5, 5, "tabs")).not.toContain(3);
    expect(laserEdgeOffsets(77.5, 5, "notches")).toContain(-5);
    const panels = laserPanelsForBin(
      { widthMm: 83.5, depthMm: 41.5, heightUnits: 6, count: 1 },
      5
    );
    expect(panelByName(panels, "floor").nominalWidth).toBe(73.5);
    expect(panelByName(panels, "floor").width).toBe(83.5);
  });
});

describe("laser assembled dims", () => {
  const specs = [
    { widthMm: 41.5, depthMm: 41.5, heightUnits: 6, count: 1 },
    { widthMm: 83.5, depthMm: 41.5, heightUnits: 3, count: 1 },
    { widthMm: 20.5, depthMm: 41.5, heightUnits: 2, count: 1 },
    { widthMm: 41.5, depthMm: 41.5, heightUnits: 12, count: 1 },
  ];

  it("keeps every panel bbox within the bin outer dims at every thickness", () => {
    for (const thickness of [2, 3, 6]) {
      for (const spec of specs) {
        const panels = laserPanelsForBin(spec, thickness);
        const height = spec.heightUnits * 7;
        const floor = panelByName(panels, "floor");
        expect(floor.width).toBe(spec.widthMm);
        expect(floor.height).toBe(spec.depthMm);
        const longWall = panelByName(panels, "long wall");
        expect(longWall.width).toBe(spec.widthMm);
        expect(longWall.height).toBe(height);
        const shortWall = panelByName(panels, "short wall");
        expect(shortWall.width).toBe(spec.depthMm);
        expect(shortWall.height).toBe(height);
        for (const panel of panels) {
          const maxX = Math.max(...panel.points.map((point) => point.x));
          const maxY = Math.max(...panel.points.map((point) => point.y));
          expect(maxX).toBe(panel.width);
          expect(maxY).toBe(panel.height);
        }
      }
    }
  });

  it("composes four walls and the floor to the bin outer W x D x H", () => {
    for (const thickness of [2, 3, 6]) {
      for (const spec of specs) {
        const panels = laserPanelsForBin(spec, thickness);
        const height = spec.heightUnits * 7;
        const floor = panelByName(panels, "floor");
        const longWall = panelByName(panels, "long wall");
        const shortWall = panelByName(panels, "short wall");
        expect(Math.max(floor.width, longWall.width)).toBe(spec.widthMm);
        expect(Math.max(floor.height, shortWall.width)).toBe(spec.depthMm);
        expect(longWall.height).toBe(height);
        expect(shortWall.height).toBe(height);
        const segments = laserSegmentCount(height, thickness);
        for (let index = 0; index < segments; index += 1) {
          const z = ((index + 0.5) * height) / segments;
          const longFillsCorner = pointInPanel(
            longWall,
            spec.widthMm - thickness / 2,
            z
          );
          const shortFillsCorner = pointInPanel(
            shortWall,
            spec.depthMm - thickness / 2,
            z
          );
          expect(longFillsCorner !== shortFillsCorner).toBe(true);
        }
      }
    }
  });
});

describe("layoutLaserSheet", () => {
  it("lays panels out without overlap", () => {
    const sheet = layoutLaserSheet(
      [
        { widthMm: 83.5, depthMm: 41.5, heightUnits: 6, count: 3 },
        { widthMm: 41.5, depthMm: 41.5, heightUnits: 3, count: 1 },
      ],
      3
    );
    expect(sheet.panels).toHaveLength(6);
    sheet.panels.forEach((a, index) => {
      sheet.panels.slice(index + 1).forEach((b) => {
        const overlapX = a.x < b.x + b.width && b.x < a.x + a.width;
        const overlapY = a.y < b.y + b.height && b.y < a.y + a.height;
        expect(overlapX && overlapY).toBe(false);
      });
    });
  });

  it("merges duplicate bin sizes and sums quantities", () => {
    const sheet = layoutLaserSheet(
      [
        { widthMm: 41.5, depthMm: 41.5, heightUnits: 6, count: 2 },
        { widthMm: 41.5, depthMm: 41.5, heightUnits: 6, count: 1 },
      ],
      3
    );
    expect(sheet.panels).toHaveLength(3);
    expect(panelByName(sheet.panels, "floor").quantity).toBe(3);
  });
});

describe("laserCutDxf and laserCutSvg", () => {
  const specs = [{ widthMm: 83.5, depthMm: 41.5, heightUnits: 6, count: 2 }];

  it("emits closed CUT polylines and TEXT labels with quantities in the DXF", () => {
    const dxf = laserCutDxf(specs, 3);
    expect(dxf).toContain("$INSUNITS");
    expect(dxf.match(/LWPOLYLINE/g)).toHaveLength(3);
    expect(dxf.match(/TEXT/g)).toHaveLength(3);
    expect(dxf).toContain("CUT");
    expect(dxf).toContain("Bin 2 x 1 - 6u floor x2");
    expect(dxf).toContain("Bin 2 x 1 - 6u long wall x4");
    expect(dxf).toContain("Bin 2 x 1 - 6u short wall x4");
  });

  it("emits a true-scale SVG with panel labels", () => {
    const svg = laserCutSvg(specs, 3);
    expect(svg).toContain('width="');
    expect(svg).toContain("mm\"");
    expect(svg.match(/<polygon/g)).toHaveLength(3);
    expect(svg).toContain("Bin 2 × 1 · 6u floor ×2");
    expect(svg).toContain("3 mm sheet");
  });
});
