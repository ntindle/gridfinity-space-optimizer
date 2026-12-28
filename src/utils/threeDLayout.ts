import { unitMath } from "@/services/unitMath";
import {
  BIN_HEIGHT_UNIT_MM,
  STACKING_LIP_HEIGHT_MM,
  binTotalHeight,
  gridCells,
  indexCells,
  stackedFootprintOf,
  stackedFifthFootprintOf,
  stackedFourthFootprintOf,
  stackedThirdFootprintOf,
  stackedLayerHeights,
  tileSize,
} from "@/utils/bins";
import { FULL_GRID_SIZE } from "@/utils/gridfinityUtils";
import { OBSTACLE_BLOCK_HEIGHT_MM } from "@/utils/obstacles";
import { previewPieceKey } from "@/utils/previewPieceDetails";
import { BASEPLATE_HEIGHT_MM } from "@/utils/printParts";
import {
  baseplateHeightMm,
  type BaseplateFloor,
} from "@/utils/export/gridfinityProfiles";
import type { Bin, DrawerSize, LayoutItem, Obstacle } from "@/types";

export type ThreeDBoxKind = "baseplate" | "half-size" | "spacer" | "bin" | "obstacle";

export interface ThreeDBox {
  key: string;
  kind: ThreeDBoxKind;
  binId: string | null;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  baseY: number;
  height: number;
}

export const boxForInstance = (
  boxes: ThreeDBox[],
  instanceId: number | undefined
): ThreeDBox | null => {
  if (instanceId === undefined) return null;
  return boxes[instanceId] ?? null;
};

export const CLICK_DRAG_LIMIT_PX = 5;

export const boxForPointerClick = (
  boxes: ThreeDBox[],
  instanceId: number | undefined,
  delta: number | undefined
): ThreeDBox | null => {
  if ((delta ?? 0) > CLICK_DRAG_LIMIT_PX) return null;
  return boxForInstance(boxes, instanceId);
};

export interface ThreeDLayoutOptions {
  labelTabs?: boolean;
  scoop?: boolean;
  baseplateFloor?: BaseplateFloor;
}

export const buildThreeDBoxes = (
  layout: LayoutItem[],
  bins: Bin[],
  drawerMm: DrawerSize,
  binGroupKey: Map<string, string> = new Map(),
  obstacles: Obstacle[] = [],
  options: ThreeDLayoutOptions = {}
): ThreeDBox[] => {
  const center = (position: number, size: number, drawer: number): number =>
    unitMath.subtract(
      unitMath.add(position, unitMath.divide(size, 2)),
      unitMath.divide(drawer, 2)
    );
  const plateHeight = baseplateHeightMm(options.baseplateFloor);
  const boxes: ThreeDBox[] = layout.map((item) => ({
    key: previewPieceKey(item),
    kind: item.type,
    binId: null,
    centerX: center(item.pixelX, item.pixelWidth, drawerMm.width),
    centerZ: center(item.pixelY, item.pixelHeight, drawerMm.height),
    width: item.pixelWidth,
    depth: item.pixelHeight,
    baseY: 0,
    height: item.type === "spacer" ? BASEPLATE_HEIGHT_MM : plateHeight,
  }));
  const stackingEnabled = options.labelTabs !== true && options.scoop !== true;
  const cellIndex = indexCells(gridCells(layout));
  for (const bin of bins) {
    boxes.push({
      key: binGroupKey.get(bin.id) ?? `bin:${bin.id}`,
      kind: "bin",
      binId: bin.id,
      centerX: center(bin.x, bin.width, drawerMm.width),
      centerZ: center(bin.y, bin.depth, drawerMm.height),
      width: bin.width,
      depth: bin.depth,
      baseY: plateHeight,
      height: unitMath.add(
        unitMath.multiply(bin.height, BIN_HEIGHT_UNIT_MM),
        STACKING_LIP_HEIGHT_MM
      ),
    });
    const stackedLayers = stackingEnabled ? stackedLayerHeights(bin) : [];
    const cellSize = tileSize(cellIndex, bin) ?? FULL_GRID_SIZE;
    const secondFootprint = stackedFootprintOf(bin, cellSize);
    const footprints = [
      {
        ...secondFootprint,
        absoluteOffsetXMm: secondFootprint.offsetXMm,
        absoluteOffsetYMm: secondFootprint.offsetYMm,
      },
      stackedThirdFootprintOf(bin, cellSize),
      stackedFourthFootprintOf(bin, cellSize),
      stackedFifthFootprintOf(bin, cellSize),
    ];
    let stackedBaseUnits = bin.height;
    stackedLayers.forEach((stackedHeight, layerIndex) => {
      const footprint = footprints[layerIndex];
      boxes.push({
        key:
          layerIndex === 0
            ? `bin:${bin.id}:stacked`
            : layerIndex === 1
              ? `bin:${bin.id}:stacked-third`
              : layerIndex === 2
                ? `bin:${bin.id}:stacked-fourth`
                : `bin:${bin.id}:stacked-fifth`,
        kind: "bin",
        binId: bin.id,
        centerX: center(
          unitMath.add(bin.x, footprint.absoluteOffsetXMm),
          footprint.width,
          drawerMm.width
        ),
        centerZ: center(
          unitMath.add(bin.y, footprint.absoluteOffsetYMm),
          footprint.depth,
          drawerMm.height
        ),
        width: footprint.width,
        depth: footprint.depth,
        baseY: unitMath.add(
          plateHeight,
          unitMath.add(
            unitMath.multiply(stackedBaseUnits, BIN_HEIGHT_UNIT_MM),
            STACKING_LIP_HEIGHT_MM
          )
        ),
        height: binTotalHeight(stackedHeight),
      });
      stackedBaseUnits = unitMath.add(stackedBaseUnits, stackedHeight);
    });
  }
  for (const obstacle of obstacles) {
    boxes.push({
      key: `obstacle:${obstacle.id}`,
      kind: "obstacle",
      binId: null,
      centerX: center(obstacle.x, obstacle.width, drawerMm.width),
      centerZ: center(obstacle.y, obstacle.depth, drawerMm.height),
      width: obstacle.width,
      depth: obstacle.depth,
      baseY: 0,
      height: OBSTACLE_BLOCK_HEIGHT_MM,
    });
  }
  return boxes;
};
