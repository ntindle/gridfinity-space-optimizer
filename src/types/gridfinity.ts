
export interface DrawerSize {
  width: number;
  height: number;
}

export interface PrinterSize {
  x: number;
  y: number;
  z: number;
  exclusionZone?: {
    front?: number;
    back?: number;
    left?: number;
    right?: number;
  };
}

export interface LayoutItem {
  x: number;
  y: number;
  width: number;
  height: number;
  type: 'baseplate' | 'spacer' | 'half-size';
  pixelX: number;
  pixelY: number;
  pixelWidth: number;
  pixelHeight: number;
  extendRightMm?: number;
  extendBottomMm?: number;
}

export type HolderKind =
  | 'aa'
  | 'aaa'
  | '18650'
  | '21700'
  | 'bits'
  | 'pens'
  | 'sd'
  | 'microsd'
  | 'cards'
  | 'cr2032'
  | 'usb';

export interface Bin {
  id: string;
  x: number;
  y: number;
  width: number;
  depth: number;
  height: number;
  label: string;
  dividerPositions?: number[];
  holder?: HolderKind;
  foamPocketDepthMm?: number;
  stackedHeight?: number;
  stackedLabel?: string;
  stackedThirdHeight?: number;
  stackedThirdLabel?: string;
  stackedFourthHeight?: number;
  stackedFourthLabel?: string;
  stackedFifthHeight?: number;
  stackedFifthLabel?: string;
  stackedColumns?: number;
  stackedRows?: number;
  stackedOffsetX?: number;
  stackedOffsetY?: number;
  stackedThirdColumns?: number;
  stackedThirdRows?: number;
  stackedThirdOffsetX?: number;
  stackedThirdOffsetY?: number;
  stackedFourthColumns?: number;
  stackedFourthRows?: number;
  stackedFourthOffsetX?: number;
  stackedFourthOffsetY?: number;
  stackedFifthColumns?: number;
  stackedFifthRows?: number;
  stackedFifthOffsetX?: number;
  stackedFifthOffsetY?: number;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  width: number;
  depth: number;
}

export type DrawerCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface CornerCutout {
  corner: DrawerCorner;
  width: number;
  depth: number;
}

export interface GridCell {
  x: number;
  y: number;
  size: number;
}

export interface GridfinityResult {
  baseplates: Record<string, number>;
  spacers: Record<string, number>;
  halfSizeBins: Record<string, number>;
  layout: LayoutItem[];
}

export interface Settings {
  drawerSize: DrawerSize;
  selectedPrinter: string;
  customPrinterSize: PrinterSize;
  useHalfSize: boolean;
  preferHalfSize: boolean;
  numDrawers: number;
  useMm: boolean;
}

export interface CalculationParams {
  drawerSize: DrawerSize;
  printerSize: PrinterSize;
  useHalfSize: boolean;
  preferHalfSize: boolean;
}

export interface PersistOptions<T = unknown> {
  syncTabs?: boolean;
  serialize?: (value: T) => string;
  deserialize?: (value: string) => T;
}

export type PrinterPresets = Record<string, PrinterSize>;

export type Unit = 'mm' | 'inch' | 'inches';

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export interface CustomPrinterState {
  dimensions: PrinterSize;
  errors: {
    x?: string;
    y?: string;
    z?: string;
  };
}