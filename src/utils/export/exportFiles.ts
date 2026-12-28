import { unitMath } from "@/services/unitMath";
import { drawerSizeMm, formatDrawerSize, formatSize, pluralize } from "@/utils/format";
import { PLATE_GAP_MM, STACK_GAP_MM, placementMeshOrigin, planPlates, plateStackDepth, usableBed, type Plate } from "@/utils/printPlan";
import { connectorProtrusion } from "./gridfinityProfiles";
import {
  collectPrintParts,
  mergeTestFitParts,
  slug,
  testFitParts,
  type PrintPartSummary,
} from "@/utils/printParts";
import {
  MAGNET_DIAMETER_DEFAULT_MM,
  MAGNET_THICKNESS_DEFAULT_MM,
  formatMagnetMm,
  magnetPocketDiameterMm,
  sanitizeMagnetDiameter,
  sanitizeMagnetThickness,
  sanitizeStackedHeight,
} from "@/utils/bins";
import type { Bin, CornerCutout, DrawerSize, LayoutItem, Obstacle, PrinterSize } from "@/types";
import { baseplateMesh, spacerMesh } from "./gridfinityMesh";
import { layoutDxfPlan } from "./layoutDxf";
import { layoutSvgPlan } from "./layoutSvg";
import {
  laserCutDxf,
  laserCutSvg,
  sanitizeLaserThickness,
  type LaserBinSpec,
} from "./laserCut";
import {
  foamInsertDxf,
  foamInsertSvg,
  sanitizeFoamThickness,
} from "./foamInsert";
import { binMesh } from "./binMesh";
import { lidMesh } from "./lidMesh";
import { meshToStl } from "./stl";
import { meshToStep } from "./step";
import { createThreeMf, eighthTurn, quarterTurn, translation } from "./threeMf";
import { createZip, type ZipEntry } from "./zip";
import type { Mesh } from "./mesh";

export interface ExportRequest {
  layout: LayoutItem[];
  bins: Bin[];
  obstacles?: Obstacle[];
  cornerCutouts?: CornerCutout[];
  numDrawers: number;
  drawerSize: DrawerSize;
  useMm: boolean;
  printerName: string;
  printerSize: PrinterSize;
  testFit?: boolean;
  labelTabs?: boolean;
  dividerCount?: number;
  lids?: boolean;
  magnets?: boolean;
  magnetDiameter?: number;
  magnetThickness?: number;
  screws?: boolean;
  scoop?: boolean;
  vaseMode?: boolean;
  stackBins?: boolean;
  connectors?: boolean;
  baseplateMagnets?: boolean;
  baseplateScrews?: boolean;
  laserCut?: boolean;
  laserThickness?: number;
  foamSheet?: boolean;
  foamThickness?: number;
}

export interface ExportBundle {
  filename: string;
  data: Uint8Array;
  parts: number;
  plates: number;
  prints: number;
  skippedBins: number;
}

const pad = (text: string, width: number): string => text.padEnd(width, " ");

const trim = (value: number): string => String(unitMath.round(value, 2));

const describePlate = (plate: Plate, labels: Map<string, string>): string =>
  plate.parts.map(({ key, count }) => `${count} × ${labels.get(key)}`).join(", ");

export const createPrintFiles = (request: ExportRequest): ExportBundle => {
  const { parts, skippedBins } = collectPrintParts({
    layout: request.layout,
    bins: request.bins,
    numDrawers: request.numDrawers,
    printerSize: request.printerSize,
    labelTabs: request.labelTabs,
    dividerCount: request.dividerCount,
    lids: request.lids,
    magnets: request.magnets,
    magnetDiameter: request.magnetDiameter,
    magnetThickness: request.magnetThickness,
    screws: request.screws,
    scoop: request.scoop,
    vaseMode: request.vaseMode,
    connectors: request.connectors,
    baseplateMagnets: request.baseplateMagnets,
    baseplateScrews: request.baseplateScrews,
  });
  if (parts.length === 0) throw new Error("There is nothing to print yet");

  const testParts = request.testFit ? testFitParts(parts) : [];
  const exportParts = mergeTestFitParts(parts, testParts);
  const testMembers = testParts.flatMap((testPart) => {
    const merged = exportParts.find((part) => part.stem === testPart.stem);
    return merged
      ? [{ key: merged.key, width: merged.width, depth: merged.depth, count: 1 }]
      : [];
  });
  const testPlate =
    testMembers.length > 0
      ? (planPlates(testMembers, request.printerSize)[0] ?? null)
      : null;

  const meshes = new Map<string, Mesh>();
  const meshFor = (part: PrintPartSummary): Mesh => {
    const cached = meshes.get(part.key);
    if (cached) return cached;
    let mesh: Mesh;
    if (part.binGeometry) {
      mesh = binMesh(part.binGeometry);
    } else if (part.kind === "lid") {
      mesh = lidMesh(part.width, part.depth);
    } else if (part.kind === "spacer") {
      mesh = spacerMesh(part.width, part.depth);
    } else if (part.gridGeometry) {
      mesh = baseplateMesh(
        part.gridGeometry.columns,
        part.gridGeometry.rows,
        part.gridGeometry.cellSize,
        part.gridGeometry.connectors,
        part.gridGeometry.extendRightMm ?? 0,
        part.gridGeometry.extendBottomMm ?? 0,
        part.gridGeometry.floor
      );
    } else {
      throw new Error(`No geometry for ${part.key}`);
    }
    meshes.set(part.key, mesh);
    return mesh;
  };

  const entries: ZipEntry[] = [];
  const files = new Map<string, string>();
  for (const part of exportParts) {
    const file = `stl/${part.stem}-x${part.count}.stl`;
    files.set(part.key, file);
    entries.push([file, meshToStl(meshFor(part), part.label)]);
    entries.push([`step/${part.stem}-x${part.count}.step`, meshToStep(meshFor(part), part.stem)]);
  }

  const byKey = new Map(exportParts.map((part) => [part.key, part]));
  const labels = new Map(exportParts.map((part) => [part.key, part.label]));
  const stackBins = request.stackBins === true && request.labelTabs !== true;
  const plan = (kind: "grid" | "bin" | "lid", members: PrintPartSummary[]) =>
    planPlates(
      members.map(({ key, width, depth, height, count, gridGeometry }) => ({
        key,
        width,
        depth,
        height,
        stackable: kind === "bin",
        count,
        protrusion: connectorProtrusion(gridGeometry?.connectors),
      })),
      request.printerSize,
      { stackBins }
    ).map((plate) => ({ kind, plate }));
  const grid = parts.filter((part) => part.kind === "baseplate" || part.kind === "spacer");
  const bins = parts.filter((part) => part.kind === "bin");
  const lids = parts.filter((part) => part.kind === "lid");
  const customDividerPositions = bins.some((part) => part.binGeometry?.dividerPositions);
  const mainPlates = [...plan("grid", grid), ...plan("bin", bins), ...plan("lid", lids)];
  const plates = [
    ...(testPlate ? [{ kind: "grid" as const, plate: testPlate, number: 0 }] : []),
    ...mainPlates.map((entry, index) => ({
      ...entry,
      number: unitMath.add(index, 1),
    })),
  ];

  const plateLines: string[] = [];
  plates.forEach(({ kind, plate, number }) => {
    const copies = plate.copies > 1 ? `-x${plate.copies}` : "";
    const file =
      number === 0
        ? "3mf/plate-0-test-fit.3mf"
        : `3mf/plate-${number}-${kind === "bin" ? "bins" : kind === "lid" ? "lids" : "baseplates"}${copies}.3mf`;
    const members = plate.parts.flatMap(({ key }) => {
      const part = byKey.get(key);
      return part ? [part] : [];
    });
    const keys = members.map((part) => part.key);
    const objects = members.map((part) => ({ name: part.label, mesh: meshFor(part) }));
    const items = plate.placements.map((placement) => {
      const part = byKey.get(placement.key);
      const protrusion = connectorProtrusion(part?.gridGeometry?.connectors);
      const origin = placementMeshOrigin(placement, protrusion);
      const diagonalCos = unitMath.divide(unitMath.sqrt(2), 2);
      const diagonalX = unitMath.add(
        placement.x,
        unitMath.multiply(
          diagonalCos,
          unitMath.add(
            unitMath.add(protrusion.left ?? 0, part?.depth ?? placement.depth),
            protrusion.top ?? 0
          )
        )
      );
      const diagonalY = unitMath.add(
        placement.y,
        unitMath.multiply(
          diagonalCos,
          unitMath.add(protrusion.left ?? 0, protrusion.bottom ?? 0)
        )
      );
      return {
        object: keys.indexOf(placement.key),
        transform: placement.diagonal
          ? eighthTurn(diagonalX, diagonalY, placement.z ?? 0)
          : placement.rotated
            ? quarterTurn(
                unitMath.add(origin.x, part?.depth ?? placement.width),
                origin.y,
                placement.z ?? 0
              )
            : translation(origin.x, origin.y, placement.z ?? 0),
      };
    });
    entries.push([
      file,
      createThreeMf({
        title:
          number === 0
            ? "Gridfinity test fit plate"
            : `Gridfinity plate ${number} of ${plates.length}`,
        objects,
        items,
      }),
      { store: true },
    ]);
    plateLines.push(
      `  ${pad(file, 36)} ${pad(plate.copies === 1 ? "print once" : `print ${plate.copies} times`, 16)} ${describePlate(plate, labels)}${plateStackDepth(plate) > 1 ? ` · stacks up to ${plateStackDepth(plate)} high` : ""}${plate.placements.some((placement) => placement.diagonal) ? " · diagonal" : ""}`
    );
  });

  const magnetDiameter = sanitizeMagnetDiameter(
    request.magnetDiameter ?? MAGNET_DIAMETER_DEFAULT_MM
  );
  const magnetThickness = sanitizeMagnetThickness(
    request.magnetThickness ?? MAGNET_THICKNESS_DEFAULT_MM
  );
  const drawer = drawerSizeMm(request.drawerSize);
  const prints = plates.reduce((sum, { plate }) => unitMath.add(sum, plate.copies), 0);
  const drawers =
    request.numDrawers > 1 ? `${request.numDrawers} identical drawers` : "1 drawer";
  const bed = usableBed(request.printerSize);
  const partLines = exportParts.map((part) => {
    const size = `${formatSize(part.width, part.depth, true).replace(/ mm$/, "")} × ${trim(part.height)} mm`;
    return `  ${pad(String(part.count), 6)} ${pad(part.label, 36)} ${pad(size, 26)} ${files.get(part.key)}`;
  });
  const notes = [
    request.baseplateMagnets
      ? `- Baseplates follow the Gridfinity spec: 42 mm grid, ${trim(unitMath.add(magnetThickness, 5.5))} mm tall — the 5 mm frame sits on a solid floor with a Ø${formatMagnetMm(magnetPocketDiameterMm(magnetDiameter))} × ${formatMagnetMm(magnetThickness)} mm magnet pocket centered under each cell, aligned with the magnet pockets under our bins (not the standard 8 mm magnet positions); press a ${formatMagnetMm(magnetDiameter)} × ${formatMagnetMm(magnetThickness)} mm magnet into each pocket from below. Bins sit ${trim(unitMath.add(magnetThickness, 0.5))} mm higher than on a plain baseplate; spacers stay 5 mm.`
      : request.baseplateScrews
        ? "- Baseplates follow the Gridfinity spec: 42 mm grid, 7.5 mm tall — the 5 mm frame sits on a solid 2.5 mm floor with a Ø3.2 mm hole centered in each cell and a Ø6 mm countersink 1.4 mm deep in the pocket floor, so an M3 flat-head screw sits flush and screws the plate down. Bins sit 2.5 mm higher than on a plain baseplate; spacers stay 5 mm."
        : "- Baseplates follow the Gridfinity spec: 42 mm grid, 5 mm tall, open frame, no magnet holes.",
    grid.some((part) => part.label.startsWith("Half-size")) &&
      "- Half-size baseplates are the same frame on a 21 mm grid.",
    grid.some((part) => part.kind === "spacer") &&
      "- Spacers are solid 5 mm blocks that fill the gap between the grid and the drawer wall.",
    grid.some(
      (part) =>
        (part.gridGeometry?.extendRightMm ?? 0) > 0 ||
        (part.gridGeometry?.extendBottomMm ?? 0) > 0
    ) &&
      "- Spacerless fitting: edge baseplates extend to the drawer wall with a solid ledge at frame height instead of separate spacers; the grid sockets stay on whole cells, so bins sit as usual and the ledge fills the leftover millimetres.",
    grid.some((part) => part.gridGeometry?.connectors !== undefined) &&
      "- Baseplate connectors: split baseplates join by vertical drop-in with a dovetail tab on one side of each split seam and a matching recess on the other, 2.5 mm tall at the base of the 5 mm frame, 2 mm deep with 0.4 mm clearance; lift one plate and lower its recess onto the tab.",
    bins.length > 0 &&
      (request.magnets
        ? `- Bins follow the Gridfinity spec: 7 mm height units plus a stacking lip, ${request.vaseMode ? "a single 0.45 mm wall" : "0.95 mm walls"}, with a Ø${formatMagnetMm(magnetPocketDiameterMm(magnetDiameter))} × ${formatMagnetMm(magnetThickness)} mm magnet pocket centered under each corner cell; press a ${formatMagnetMm(magnetDiameter)} × ${formatMagnetMm(magnetThickness)} mm magnet into each pocket from below.`
        : `- Bins follow the Gridfinity spec: 7 mm height units plus a stacking lip, ${request.vaseMode ? "a single 0.45 mm wall" : "0.95 mm walls"}, no magnet holes.`),
    bins.length > 0 &&
      request.screws &&
      (request.magnets
        ? "- Screw holes: every bin has a Ø3.2 mm hole through the floor under each corner cell for an M3 screw; the hole passes through the magnet pocket floor, so each corner holds either a magnet or a screw."
        : "- Screw holes: every bin has a Ø3.2 mm hole through the floor under each corner cell for an M3 screw, so you can screw bins down."),
    bins.length > 0 &&
      request.scoop &&
      "- Scoop: the front wall of every bin dips to half its height over the middle half of the front, with vertical step sides, so you can reach in and grab parts; the stacking lip is cut flat at the dip height.",
    bins.length > 0 &&
      request.vaseMode &&
      "- Vase mode: every bin is a single wall with no infill or top layers, so it prints fast as one continuous spiral; slice it with spiralize/vase mode on, one perimeter, and no top layers.",
    bins.length > 0 &&
      stackBins &&
      `- Stacked bins: identical bins print stacked in Z, nested on the stacking lip with a ${STACK_GAP_MM} mm separation gap, up to the printer's Z height, so fewer plates print; pull the stacked bins apart after printing.`,
    bins.length > 0 &&
      request.labelTabs !== true &&
      request.scoop !== true &&
      request.bins.some((bin) => sanitizeStackedHeight(bin.stackedHeight) !== undefined) &&
      "- Stacked bins on top: each bin with stacked bins prints one extra plain bin for each stacked layer that fits the printer, up to the first layer that doesn't, of that layer's height, to sit on the stacking lip below it (up to five layers total); a stacked bin can be smaller than the bin below and sit at an offset on its lip, where it can slide, and the third, fourth, and fifth layers can each be smaller than the layer below and offset within it the same way; each stack gets one lid sized to its top printed bin, each printed stacked bin gets its own label, and bins left out of the print plan get no label.",
    bins.length > 0 &&
      request.labelTabs &&
      "- Label tabs: every bin has a raised tab above the stacking lip for a stuck-on label; another bin cannot stack on top of a tabbed bin.",
    bins.length > 0 &&
      (request.dividerCount ?? 0) > 0 &&
      (customDividerPositions
        ? `- Dividers: every bin has ${request.dividerCount === 1 ? "one divider" : `${request.dividerCount} dividers`} down its long side, from the bin floor up to the top of the bin units, below the stacking lip so bins still stack; bins with custom positions print with the dividers at the positions set in the piece details panel.`
        : `- Dividers: every bin has ${request.dividerCount === 1 ? "one divider down the middle" : `${request.dividerCount} evenly spaced dividers`} of its long side, from the bin floor up to the top of the bin units, below the stacking lip so bins still stack.`),
    bins.some((part) => part.binGeometry?.holder !== undefined) &&
      "- Specialty holders: bins marked with a holder print with 1.2 mm interior walls forming pockets (AA, AAA, 18650, 21700, ¼ in bits, pens) or slots (SD, microSD, cards, CR2032, USB) from the bin floor up to the top of the bin units, below the stacking lip so bins still stack; a holder replaces dividers in that bin and is not printed in vase mode. Pick a bin height at least the item length so items sit below the lip, and note a holder wall can sit over a corner screw hole, so leave screw holes off for holder bins you plan to screw down.",
    lids.length > 0 &&
      "- Lids: every stack gets one flat 3 mm cover lid, sized to its top bin, with a locating lip that nests inside the bin mouth so the lid stays put; print the lid lip-up and flip it onto the bin; lids have no hinge or handle.",
    bins.some((part) => part.label.includes("half-grid")) &&
      "- Bins marked half-grid feet sit on half-size baseplates.",
    skippedBins > 0 &&
      `- ${pluralize(skippedBins, "bin")} that ${skippedBins === 1 ? "doesn't" : "don't"} fit the grid or the printer ${skippedBins === 1 ? "was" : "were"} left out.`,
    testPlate &&
      `- Test fit first: print the test-fit plate first (${describePlate(testPlate, labels)}) to check the fit before the rest.`,
    (request.obstacles?.length ?? 0) > 0 &&
      `- Drawer obstacles: ${pluralize(request.obstacles?.length ?? 0, "keep-out area")} marked in the drawer ${request.obstacles?.length === 1 ? "is" : "are"} left empty — no baseplate, spacer, or bin is printed for that space, and the layout plan shows it.`,
    (request.cornerCutouts?.length ?? 0) > 0 &&
      `- Drawer corner cutouts: ${pluralize(request.cornerCutouts?.length ?? 0, "corner")} of the drawer ${request.cornerCutouts?.length === 1 ? "is" : "are"} cut away — baseplates and spacers are trimmed to the notched outline, no bin is printed for the cut cells, and the layout plan shows the notch.`,
    `- Layout plan: layout.svg and layout.dxf are to-scale top views of this drawer (baseplates${grid.some((part) => part.kind === "spacer") ? ", spacers," : ""} and bins, including any bins left out of the print files) in millimetres, for laser or cutting workflows.`,
    "- STEP files: the step/ folder holds one .step file per distinct part next to its STL, an AP214 faceted solid in millimetres made from the same closed mesh; the faces are flat triangles, not editable parametric features.",
    "- Print the bin labels from the Bin labels section of the page.",
  ].filter(Boolean);

  const foamThickness = sanitizeFoamThickness(request.foamThickness);

  const laserThickness = sanitizeLaserThickness(request.laserThickness);
  const laserSpecs: LaserBinSpec[] =
    request.laserCut === true
      ? bins.flatMap((part) =>
          part.binGeometry
            ? [
                {
                  widthMm: part.width,
                  depthMm: part.depth,
                  heightUnits: part.binGeometry.height,
                  count: part.count,
                },
              ]
            : []
        )
      : [];

  const readme = [
    "Gridfinity Layout: print files",
    "",
    `Drawer: ${formatDrawerSize(request.drawerSize, false)} (${formatSize(drawer.width, drawer.height, true)}), ${drawers}`,
    `Printer: ${request.printerName}, ${trim(bed.width)} × ${trim(bed.depth)} mm printable area, ${request.printerSize.z} mm tall`,
    "",
    `Parts for ${drawers}. The STL file names end with how many to print.`,
    "",
    `  ${pad("Count", 6)} ${pad("Part", 36)} ${pad("Size", 26)} STL file`,
    ...partLines,
    "",
    `Print plates (3MF): ${pluralize(plates.length, "file")}, ${pluralize(prints, "print")} in total, laid out for the ${request.printerName} with ${PLATE_GAP_MM} mm between parts.`,
    "",
    ...plateLines,
    "",
    "Notes",
    ...notes,
    ...(laserSpecs.length > 0
      ? [
          "",
          "Laser-cut bins",
          `laser/laser-cut-bins.dxf and laser/laser-cut-bins.svg hold flat finger-jointed panels (a floor plus four walls per distinct bin size) at true millimetre scale for ${trim(laserThickness)} mm sheet; cut the CUT layer in the DXF, and cut each panel the number of times its label says (quantities include every drawer).`,
          "Assembly: fit the floor tabs into the bottom of the four walls first, then finger the long and short walls together at the corners and glue the joints.",
          "Laser bins are plain bins: they have no stacking lip and no baseplate foot, so they do not stack or lock into baseplates, and printed-bin options (dividers, holders, lids, magnet or screw holes, scoop, label tabs, vase mode) do not apply to them.",
          "Test-cut one bin first and adjust for your laser's kerf before cutting the whole set.",
        ]
      : []),
    ...(request.foamSheet === true
      ? [
          "",
          "Foam insert sheet",
          `foam/foam-insert.dxf and foam/foam-insert.svg hold a foam sheet template for this drawer at true millimetre scale, sized for ${trim(foamThickness)} mm foam; cut the sheet outline (including any corner cutouts) and one pocket per bin, each pocket inset 2 mm inside its bin footprint and labelled with the bin contents.`,
          "Each pocket has its own depth, set per bin in the piece details while the foam sheet is on (by default the bin height rounded to 5 mm). In the DXF, cut each POCKET_<depth>MM layer to that depth in millimetres; in the SVG, every pocket is labelled with its depth.",
          `A pocket shallower than the ${trim(foamThickness)} mm sheet is a partial cut that leaves foam under the bin; for pockets deeper than one foam sheet, glue layers of foam together and cut through the stack.`,
          "Marked obstacle areas are keep-outs: leave that foam uncut, or trim the sheet around the obstacle before cutting the pockets.",
        ]
      : []),
    "",
    "Made with Gridfinity Layout, https://gridfinitylayout.com/",
    "",
  ].join("\n");

  entries.push([
    "layout.svg",
    layoutSvgPlan({
      drawerWidth: drawer.width,
      drawerHeight: drawer.height,
      layout: request.layout,
      bins: request.bins,
      obstacles: request.obstacles,
      cornerCutouts: request.cornerCutouts,
    }),
  ]);

  entries.push([
    "layout.dxf",
    layoutDxfPlan({
      drawerWidth: drawer.width,
      drawerHeight: drawer.height,
      layout: request.layout,
      bins: request.bins,
      obstacles: request.obstacles,
      cornerCutouts: request.cornerCutouts,
    }),
  ]);

  if (laserSpecs.length > 0) {
    entries.push(["laser/laser-cut-bins.dxf", laserCutDxf(laserSpecs, laserThickness)]);
    entries.push(["laser/laser-cut-bins.svg", laserCutSvg(laserSpecs, laserThickness)]);
  }

  if (request.foamSheet === true) {
    const foamInput = {
      drawerWidth: drawer.width,
      drawerHeight: drawer.height,
      bins: request.bins,
      obstacles: request.obstacles,
      cornerCutouts: request.cornerCutouts,
      foamThickness,
    };
    entries.push(["foam/foam-insert.dxf", foamInsertDxf(foamInput)]);
    entries.push(["foam/foam-insert.svg", foamInsertSvg(foamInput)]);
  }

  const drawerSlug = slug(formatDrawerSize(request.drawerSize, request.useMm));
  return {
    filename: `gridfinity-${drawerSlug}${request.numDrawers > 1 ? `-x${request.numDrawers}` : ""}.zip`,
    data: createZip([["README.txt", readme], ...entries]),
    parts: exportParts.length,
    plates: plates.length,
    prints,
    skippedBins,
  };
};
