import { unitMath } from "@/services/unitMath";
import type { Bin, CornerCutout, Obstacle } from "@/types";
import { binSizeLabel, effectiveFoamPocketDepthMm } from "@/utils/bins";
import {
  clampCornerCutouts,
  drawerOutlinePoints,
  type OutlinePoint,
} from "@/utils/cornerCutouts";

export const FOAM_THICKNESS_MIN_MM = 10;
export const FOAM_THICKNESS_MAX_MM = 50;
export const FOAM_THICKNESS_STEP_MM = 5;
export const FOAM_THICKNESS_DEFAULT_MM = 25;
export const FOAM_POCKET_INSET_MM = 2;

export const sanitizeFoamThickness = (value: unknown): number => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return FOAM_THICKNESS_DEFAULT_MM;
  }
  const stepped = unitMath.multiply(
    unitMath.round(unitMath.divide(value, FOAM_THICKNESS_STEP_MM), 0),
    FOAM_THICKNESS_STEP_MM
  );
  return unitMath.min(
    FOAM_THICKNESS_MAX_MM,
    unitMath.max(FOAM_THICKNESS_MIN_MM, stepped)
  );
};

export interface FoamInsertInput {
  drawerWidth: number;
  drawerHeight: number;
  bins: Bin[];
  obstacles?: Obstacle[];
  cornerCutouts?: CornerCutout[];
  foamThickness?: number;
}

export interface FoamPocket {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  textHeight: number;
  depthMm: number;
}

export interface FoamKeepOut {
  x: number;
  y: number;
  width: number;
  height: number;
  label: string;
  textHeight: number;
}

const trim = (value: number): string => String(unitMath.round(value, 2));

const textHeightFor = (width: number): number =>
  unitMath.min(6, unitMath.max(2, unitMath.divide(width, 6)));

export const foamSheetOutline = (
  input: FoamInsertInput
): OutlinePoint[] => {
  const drawerMm = { width: input.drawerWidth, height: input.drawerHeight };
  const effective = clampCornerCutouts(input.cornerCutouts ?? [], drawerMm);
  if (effective.length === 0) {
    return [
      { x: 0, y: 0 },
      { x: input.drawerWidth, y: 0 },
      { x: input.drawerWidth, y: input.drawerHeight },
      { x: 0, y: input.drawerHeight },
    ];
  }
  return drawerOutlinePoints(drawerMm, effective);
};

export const foamPockets = (input: FoamInsertInput): FoamPocket[] =>
  input.bins.map((bin) => {
    const width = unitMath.max(
      1,
      unitMath.subtract(bin.width, unitMath.multiply(FOAM_POCKET_INSET_MM, 2))
    );
    const height = unitMath.max(
      1,
      unitMath.subtract(bin.depth, unitMath.multiply(FOAM_POCKET_INSET_MM, 2))
    );
    const label = bin.label.trim().length > 0 ? bin.label : binSizeLabel(bin);
    return {
      x: unitMath.round(
        unitMath.add(bin.x, unitMath.divide(unitMath.subtract(bin.width, width), 2)),
        2
      ),
      y: unitMath.round(
        unitMath.add(bin.y, unitMath.divide(unitMath.subtract(bin.depth, height), 2)),
        2
      ),
      width: unitMath.round(width, 2),
      height: unitMath.round(height, 2),
      label,
      textHeight: textHeightFor(width),
      depthMm: effectiveFoamPocketDepthMm(bin),
    };
  });

export const foamKeepOuts = (input: FoamInsertInput): FoamKeepOut[] =>
  (input.obstacles ?? []).map((obstacle) => ({
    x: obstacle.x,
    y: obstacle.y,
    width: obstacle.width,
    height: obstacle.depth,
    label: "Obstacle",
    textHeight: textHeightFor(obstacle.width),
  }));

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const svgText = (
  x: number,
  y: number,
  width: number,
  height: number,
  textHeight: number,
  label: string
): string => {
  const centerX = unitMath.add(x, unitMath.divide(width, 2));
  const centerY = unitMath.add(y, unitMath.divide(height, 2));
  return `<text x="${trim(centerX)}" y="${trim(centerY)}" font-family="sans-serif" font-size="${trim(textHeight)}" fill="#111827" text-anchor="middle" dominant-baseline="central">${escapeXml(label)}</text>`;
};

const svgDepthText = (pocket: FoamPocket): string => {
  const centerX = unitMath.add(pocket.x, unitMath.divide(pocket.width, 2));
  const centerY = unitMath.add(
    pocket.y,
    unitMath.add(unitMath.divide(pocket.height, 2), pocket.textHeight)
  );
  return `<text x="${trim(centerX)}" y="${trim(centerY)}" font-family="sans-serif" font-size="${trim(pocket.textHeight)}" fill="#111827" text-anchor="middle" dominant-baseline="central">${trim(pocket.depthMm)} mm deep</text>`;
};

const pocketDepths = (pockets: FoamPocket[]): number[] =>
  [...new Set(pockets.map((pocket) => pocket.depthMm))].sort((a, b) =>
    unitMath.subtract(a, b)
  );

const pocketLayer = (depthMm: number): string => `POCKET_${trim(depthMm)}MM`;

export const foamInsertSvg = (input: FoamInsertInput): string => {
  const thickness = sanitizeFoamThickness(input.foamThickness);
  const outline = foamSheetOutline(input);
  const points = outline.map((point) => `${trim(point.x)},${trim(point.y)}`).join(" ");
  const keepOuts = foamKeepOuts(input).map(
    (keepOut) =>
      `<rect x="${trim(keepOut.x)}" y="${trim(keepOut.y)}" width="${trim(keepOut.width)}" height="${trim(keepOut.height)}" fill="#fee2e2" stroke="#b91c1c" stroke-width="1" stroke-dasharray="4 2" />` +
      svgText(keepOut.x, keepOut.y, keepOut.width, keepOut.height, keepOut.textHeight, keepOut.label)
  );
  const allPockets = foamPockets(input);
  const pockets = pocketDepths(allPockets).map((depthMm) => {
    const groupPockets = allPockets
      .filter((pocket) => pocket.depthMm === depthMm)
      .map(
        (pocket) =>
          `<rect x="${trim(pocket.x)}" y="${trim(pocket.y)}" width="${trim(pocket.width)}" height="${trim(pocket.height)}" fill="#dbeafe" stroke="#111827" stroke-width="1" />` +
          svgText(pocket.x, pocket.y, pocket.width, pocket.height, pocket.textHeight, pocket.label) +
          svgDepthText(pocket)
      )
      .join("");
    return `<g data-depth-mm="${trim(depthMm)}">${groupPockets}</g>`;
  });
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${trim(input.drawerWidth)} ${trim(input.drawerHeight)}" width="${trim(input.drawerWidth)}mm" height="${trim(input.drawerHeight)}mm" role="img">`,
    `<title>Gridfinity foam insert sheet</title>`,
    `<desc>Foam sheet for a ${trim(input.drawerWidth)} by ${trim(input.drawerHeight)} mm drawer, cut from ${trim(thickness)} mm foam. Each pocket is inset ${trim(FOAM_POCKET_INSET_MM)} mm inside its bin footprint. All coordinates and sizes are in millimetres.</desc>`,
    `<polygon points="${points}" fill="#ffffff" stroke="#111827" stroke-width="1" />`,
    ...keepOuts,
    ...pockets,
    `</svg>`,
  ].join("\n");
};

const group = (code: number, value: string): string =>
  `${String(code).padStart(3, " ")}\n${value}`;

const escapeDxfText = (value: string): string =>
  value.replace(/%/g, "%%").replace(/[\r\n]+/g, " ").replace(/×/g, "x");

const dxfPolyline = (
  layer: string,
  points: OutlinePoint[],
  drawerHeight: number
): string => {
  const vertices = points.flatMap((point) => [
    group(10, trim(point.x)),
    group(20, trim(unitMath.subtract(drawerHeight, point.y))),
  ]);
  return [
    group(0, "LWPOLYLINE"),
    group(8, layer),
    group(90, String(points.length)),
    group(70, "1"),
    ...vertices,
  ].join("\n");
};

const rectPoints = (
  x: number,
  y: number,
  width: number,
  height: number
): OutlinePoint[] => [
  { x, y },
  { x: unitMath.add(x, width), y },
  { x: unitMath.add(x, width), y: unitMath.add(y, height) },
  { x, y: unitMath.add(y, height) },
];

const dxfText = (
  x: number,
  y: number,
  width: number,
  height: number,
  textHeight: number,
  label: string,
  drawerHeight: number
): string => {
  const centerX = unitMath.add(x, unitMath.divide(width, 2));
  const centerY = unitMath.subtract(
    drawerHeight,
    unitMath.add(y, unitMath.divide(height, 2))
  );
  return [
    group(0, "TEXT"),
    group(8, "LABEL"),
    group(10, trim(centerX)),
    group(20, trim(centerY)),
    group(40, trim(textHeight)),
    group(1, escapeDxfText(label)),
    group(72, "1"),
    group(73, "2"),
    group(11, trim(centerX)),
    group(21, trim(centerY)),
  ].join("\n");
};

const layerEntry = (name: string): string =>
  [
    group(0, "LAYER"),
    group(2, name),
    group(70, "0"),
    group(62, "7"),
    group(6, "Continuous"),
  ].join("\n");

export const foamInsertDxf = (input: FoamInsertInput): string => {
  const thickness = sanitizeFoamThickness(input.foamThickness);
  const pockets = foamPockets(input);
  const layerNames = [
    "SHEET",
    ...pocketDepths(pockets).map((depthMm) => pocketLayer(depthMm)),
    "KEEPOUT",
    "LABEL",
  ];
  const entities = [
    dxfPolyline("SHEET", foamSheetOutline(input), input.drawerHeight),
    ...foamKeepOuts(input).flatMap((keepOut) => [
      dxfPolyline(
        "KEEPOUT",
        rectPoints(keepOut.x, keepOut.y, keepOut.width, keepOut.height),
        input.drawerHeight
      ),
      dxfText(
        keepOut.x,
        keepOut.y,
        keepOut.width,
        keepOut.height,
        keepOut.textHeight,
        keepOut.label,
        input.drawerHeight
      ),
    ]),
    ...pockets.flatMap((pocket) => [
      dxfPolyline(
        pocketLayer(pocket.depthMm),
        rectPoints(pocket.x, pocket.y, pocket.width, pocket.height),
        input.drawerHeight
      ),
      dxfText(
        pocket.x,
        pocket.y,
        pocket.width,
        pocket.height,
        pocket.textHeight,
        pocket.label,
        input.drawerHeight
      ),
    ]),
  ];
  return [
    group(0, "SECTION"),
    group(2, "HEADER"),
    group(9, "$ACADVER"),
    group(1, "AC1014"),
    group(9, "$MEASUREMENT"),
    group(70, "1"),
    group(9, "$INSUNITS"),
    group(70, "4"),
    group(
      999,
      `Gridfinity foam insert sheet: all coordinates and sizes are in millimetres, CAD Y-up; cut the SHEET outline from ${trim(thickness)} mm foam and cut each POCKET_<depth>MM layer to that depth in millimetres (a pocket shallower than the sheet is a partial cut, a deeper pocket needs glued foam layers), KEEPOUT areas stay uncut`
    ),
    group(0, "ENDSEC"),
    group(0, "SECTION"),
    group(2, "TABLES"),
    group(0, "TABLE"),
    group(2, "LAYER"),
    group(70, String(layerNames.length)),
    ...layerNames.map((name) => layerEntry(name)),
    group(0, "ENDTAB"),
    group(0, "ENDSEC"),
    group(0, "SECTION"),
    group(2, "ENTITIES"),
    ...entities,
    group(0, "ENDSEC"),
    group(0, "EOF"),
  ].join("\n") + "\n";
};
