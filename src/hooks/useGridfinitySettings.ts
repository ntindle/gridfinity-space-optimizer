import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { usePersistedState } from './usePersistedState';
import { migrateLegacySettings } from './useLegacyMigration';
import {
  MAGNET_DIAMETER_DEFAULT_MM,
  MAGNET_THICKNESS_DEFAULT_MM,
  sanitizeBins,
  sanitizeDividerCount,
  sanitizeMagnetDiameter,
  sanitizeMagnetThickness,
} from '@/utils/bins';
import { sanitizeObstacles } from '@/utils/obstacles';
import { sanitizeCornerCutouts } from '@/utils/cornerCutouts';
import {
  DEFAULT_ESTIMATE_SETTINGS,
  sanitizeEstimateSettings,
  type EstimateSettings,
} from '@/utils/partVolumes';
import {
  LASER_THICKNESS_DEFAULT_MM,
  sanitizeLaserThickness,
} from '@/utils/export/laserCut';
import {
  FOAM_THICKNESS_DEFAULT_MM,
  sanitizeFoamThickness,
} from '@/utils/export/foamInsert';
import type { Bin, CornerCutout, DrawerSize, Obstacle, PrinterSize } from '@/types';

export const TEST_FIT_STORAGE_KEY = 'gridfinity_testFit';
export const ESTIMATE_SETTINGS_STORAGE_KEY = 'gridfinity_estimateSettings';
export const LABEL_TABS_STORAGE_KEY = 'gridfinity_labelTabs';
export const DIVIDERS_STORAGE_KEY = 'gridfinity_dividers';
export const LIDS_STORAGE_KEY = 'gridfinity_lids';
export const MAGNETS_STORAGE_KEY = 'gridfinity_magnets';
export const MAGNET_DIAMETER_STORAGE_KEY = 'gridfinity_magnetDiameter';
export const MAGNET_THICKNESS_STORAGE_KEY = 'gridfinity_magnetThickness';
export const SCREWS_STORAGE_KEY = 'gridfinity_screwHoles';
export const SCOOP_STORAGE_KEY = 'gridfinity_scoop';
export const VASE_MODE_STORAGE_KEY = 'gridfinity_vaseMode';
export const CONNECTORS_STORAGE_KEY = 'gridfinity_connectors';
export const BASEPLATE_MAGNETS_STORAGE_KEY = 'gridfinity_baseplateMagnets';
export const BASEPLATE_SCREWS_STORAGE_KEY = 'gridfinity_baseplateScrews';
export const STACK_BINS_STORAGE_KEY = 'gridfinity_stackBins';
export const SPACERLESS_STORAGE_KEY = 'gridfinity_spacerless';
export const OBSTACLES_STORAGE_KEY = 'gridfinity_obstacles';
export const CORNER_CUTOUTS_STORAGE_KEY = 'gridfinity_cornerCutouts';
export const LASER_CUT_STORAGE_KEY = 'gridfinity_laserCut';
export const LASER_THICKNESS_STORAGE_KEY = 'gridfinity_laserThickness';
export const FOAM_SHEET_STORAGE_KEY = 'gridfinity_foamSheet';
export const FOAM_THICKNESS_STORAGE_KEY = 'gridfinity_foamThickness';

const estimateSettingsStorage = {
  deserialize: (value: string): EstimateSettings =>
    sanitizeEstimateSettings(JSON.parse(value)),
};

const binStorage = {
  deserialize: (value: string): Bin[] => sanitizeBins(JSON.parse(value)),
};

const obstacleStorage = {
  deserialize: (value: string): Obstacle[] => sanitizeObstacles(JSON.parse(value)),
};

const cornerCutoutStorage = {
  deserialize: (value: string): CornerCutout[] => sanitizeCornerCutouts(JSON.parse(value)),
};

export interface GridfinitySettings {
  drawerSize: DrawerSize;
  setDrawerSize: (size: DrawerSize) => void;
  
  selectedPrinter: string;
  setSelectedPrinter: (printer: string) => void;
  
  useHalfSize: boolean;
  setUseHalfSize: (value: boolean) => void;
  preferHalfSize: boolean;
  setPreferHalfSize: (value: boolean) => void;
  preferUniformBaseplates: boolean;
  setPreferUniformBaseplates: (value: boolean) => void;
  
  numDrawers: number;
  setNumDrawers: (count: number) => void;
  
  useMm: boolean;
  setUseMm: (value: boolean) => void;
  
  customPrinterSize: PrinterSize;
  setCustomPrinterSize: (size: PrinterSize) => void;

  bins: Bin[];
  setBins: Dispatch<SetStateAction<Bin[]>>;

  obstacles: Obstacle[];
  setObstacles: Dispatch<SetStateAction<Obstacle[]>>;

  cornerCutouts: CornerCutout[];
  setCornerCutouts: Dispatch<SetStateAction<CornerCutout[]>>;

  testFit: boolean;
  setTestFit: (value: boolean) => void;

  labelTabs: boolean;
  setLabelTabs: (value: boolean) => void;

  dividerCount: number;
  setDividerCount: (value: number) => void;

  lids: boolean;
  setLids: (value: boolean) => void;

  magnets: boolean;
  setMagnets: (value: boolean) => void;

  magnetDiameter: number;
  setMagnetDiameter: (value: number) => void;

  magnetThickness: number;
  setMagnetThickness: (value: number) => void;

  screws: boolean;
  setScrews: (value: boolean) => void;

  scoop: boolean;
  setScoop: (value: boolean) => void;

  vaseMode: boolean;
  setVaseMode: (value: boolean) => void;

  connectors: boolean;
  setConnectors: (value: boolean) => void;

  baseplateMagnets: boolean;
  setBaseplateMagnets: (value: boolean) => void;

  baseplateScrews: boolean;
  setBaseplateScrews: (value: boolean) => void;

  stackBins: boolean;
  setStackBins: (value: boolean) => void;

  spacerless: boolean;
  setSpacerless: (value: boolean) => void;

  laserCut: boolean;
  setLaserCut: (value: boolean) => void;

  laserThickness: number;
  setLaserThickness: (value: number) => void;

  foamSheet: boolean;
  setFoamSheet: (value: boolean) => void;

  foamThickness: number;
  setFoamThickness: (value: number) => void;

  estimateSettings: EstimateSettings;
  setEstimateSettings: (settings: EstimateSettings) => void;

  resetSettings: () => void;
}

export const useGridfinitySettings = (): GridfinitySettings => {
  useState(migrateLegacySettings);

  const [drawerSize, setDrawerSize] = usePersistedState<DrawerSize>(
    'gridfinity_drawerSize',
    { width: 22.5, height: 16.5 }
  );

  const [selectedPrinter, setSelectedPrinter] = usePersistedState<string>(
    'gridfinity_selectedPrinter',
    'Bambu Lab A1'
  );

  const [useHalfSize, setUseHalfSize] = usePersistedState<boolean>(
    'gridfinity_useHalfSize',
    false
  );

  const [preferHalfSize, setPreferHalfSize] = usePersistedState<boolean>(
    'gridfinity_preferHalfSize',
    false
  );

  const [preferUniformBaseplates, setPreferUniformBaseplates] = usePersistedState<boolean>(
    'gridfinity_preferUniformBaseplates',
    false
  );

  const [numDrawers, setNumDrawers] = usePersistedState<number>(
    'gridfinity_numDrawers',
    1
  );

  const [useMm, setUseMm] = usePersistedState<boolean>(
    'gridfinity_useMm',
    false
  );

  const [customPrinterSize, setCustomPrinterSize] = usePersistedState<PrinterSize>(
    'gridfinity_customPrinterSize',
    { x: 200, y: 200, z: 200 }
  );

  const [bins, setBins] = usePersistedState<Bin[]>('gridfinity_bins', [], binStorage);

  const [obstacles, setObstacles] = usePersistedState<Obstacle[]>(
    OBSTACLES_STORAGE_KEY,
    [],
    obstacleStorage
  );

  const [cornerCutouts, setCornerCutouts] = usePersistedState<CornerCutout[]>(
    CORNER_CUTOUTS_STORAGE_KEY,
    [],
    cornerCutoutStorage
  );

  const [testFit, setTestFit] = usePersistedState<boolean>(TEST_FIT_STORAGE_KEY, false);

  const [labelTabs, setLabelTabs] = usePersistedState<boolean>(LABEL_TABS_STORAGE_KEY, false);

  const [dividerCount, setDividerCount] = usePersistedState<number>(
    DIVIDERS_STORAGE_KEY,
    0,
    { deserialize: (value: string): number => sanitizeDividerCount(JSON.parse(value)) }
  );

  const [lids, setLids] = usePersistedState<boolean>(LIDS_STORAGE_KEY, false);

  const [magnets, setMagnets] = usePersistedState<boolean>(MAGNETS_STORAGE_KEY, false);

  const [magnetDiameter, setMagnetDiameterState] = usePersistedState<number>(
    MAGNET_DIAMETER_STORAGE_KEY,
    MAGNET_DIAMETER_DEFAULT_MM,
    { deserialize: (value: string): number => sanitizeMagnetDiameter(JSON.parse(value)) }
  );

  const setMagnetDiameter = (value: number) => {
    setMagnetDiameterState(sanitizeMagnetDiameter(value));
  };

  const [magnetThickness, setMagnetThicknessState] = usePersistedState<number>(
    MAGNET_THICKNESS_STORAGE_KEY,
    MAGNET_THICKNESS_DEFAULT_MM,
    { deserialize: (value: string): number => sanitizeMagnetThickness(JSON.parse(value)) }
  );

  const setMagnetThickness = (value: number) => {
    setMagnetThicknessState(sanitizeMagnetThickness(value));
  };

  const [screws, setScrews] = usePersistedState<boolean>(SCREWS_STORAGE_KEY, false);

  const [scoop, setScoop] = usePersistedState<boolean>(SCOOP_STORAGE_KEY, false);

  const [vaseMode, setVaseMode] = usePersistedState<boolean>(VASE_MODE_STORAGE_KEY, false);

  const [connectors, setConnectors] = usePersistedState<boolean>(CONNECTORS_STORAGE_KEY, false);

  const [baseplateMagnets, setBaseplateMagnetsState] = usePersistedState<boolean>(
    BASEPLATE_MAGNETS_STORAGE_KEY,
    false
  );

  const [baseplateScrews, setBaseplateScrewsState] = usePersistedState<boolean>(
    BASEPLATE_SCREWS_STORAGE_KEY,
    false
  );

  const [stackBins, setStackBins] = usePersistedState<boolean>(STACK_BINS_STORAGE_KEY, false);

  const [spacerless, setSpacerless] = usePersistedState<boolean>(SPACERLESS_STORAGE_KEY, false);

  const [laserCut, setLaserCut] = usePersistedState<boolean>(LASER_CUT_STORAGE_KEY, false);

  const [laserThickness, setLaserThicknessState] = usePersistedState<number>(
    LASER_THICKNESS_STORAGE_KEY,
    LASER_THICKNESS_DEFAULT_MM,
    { deserialize: (value: string): number => sanitizeLaserThickness(JSON.parse(value)) }
  );

  const setLaserThickness = (value: number) => {
    setLaserThicknessState(sanitizeLaserThickness(value));
  };

  const [foamSheet, setFoamSheet] = usePersistedState<boolean>(FOAM_SHEET_STORAGE_KEY, false);

  const [foamThickness, setFoamThicknessState] = usePersistedState<number>(
    FOAM_THICKNESS_STORAGE_KEY,
    FOAM_THICKNESS_DEFAULT_MM,
    { deserialize: (value: string): number => sanitizeFoamThickness(JSON.parse(value)) }
  );

  const setFoamThickness = (value: number) => {
    setFoamThicknessState(sanitizeFoamThickness(value));
  };

  const [estimateSettings, setEstimateSettings] = usePersistedState<EstimateSettings>(
    ESTIMATE_SETTINGS_STORAGE_KEY,
    DEFAULT_ESTIMATE_SETTINGS,
    estimateSettingsStorage
  );

  const handleUseHalfSizeChange = (value: boolean) => {
    setUseHalfSize(value);
  };

  const handlePreferHalfSizeChange = (value: boolean) => {
    setPreferHalfSize(value);
    if (value) setUseHalfSize(false);
  };

  const handleScoopChange = (value: boolean) => {
    setScoop(value);
    if (value) setVaseMode(false);
  };

  const handleVaseModeChange = (value: boolean) => {
    setVaseMode(value);
    if (value) setScoop(false);
  };

  useEffect(() => {
    if (scoop && vaseMode) setVaseMode(false);
  }, [scoop, vaseMode, setVaseMode]);

  const handleBaseplateMagnetsChange = (value: boolean) => {
    setBaseplateMagnetsState(value);
    if (value) setBaseplateScrewsState(false);
  };

  const handleBaseplateScrewsChange = (value: boolean) => {
    setBaseplateScrewsState(value);
    if (value) setBaseplateMagnetsState(false);
  };

  useEffect(() => {
    if (baseplateMagnets && baseplateScrews) setBaseplateScrewsState(false);
  }, [baseplateMagnets, baseplateScrews, setBaseplateScrewsState]);

  const resetSettings = () => {
    setDrawerSize({ width: 22.5, height: 16.5 });
    setSelectedPrinter('Bambu Lab A1');
    setUseHalfSize(false);
    setPreferHalfSize(false);
    setPreferUniformBaseplates(false);
    setNumDrawers(1);
    setUseMm(false);
    setCustomPrinterSize({ x: 200, y: 200, z: 200 });
    setBins([]);
  };

  return {
    drawerSize,
    setDrawerSize,
    
    selectedPrinter,
    setSelectedPrinter,
    
    useHalfSize,
    setUseHalfSize: handleUseHalfSizeChange,
    preferHalfSize,
    setPreferHalfSize: handlePreferHalfSizeChange,
    preferUniformBaseplates,
    setPreferUniformBaseplates,
    
    numDrawers,
    setNumDrawers,
    
    useMm,
    setUseMm,
    
    customPrinterSize,
    setCustomPrinterSize,

    bins,
    setBins,

    obstacles,
    setObstacles,

    cornerCutouts,
    setCornerCutouts,

    testFit,
    setTestFit,

    labelTabs,
    setLabelTabs,

    dividerCount,
    setDividerCount,

    lids,
    setLids,

    magnets,
    setMagnets,

    magnetDiameter,
    setMagnetDiameter,

    magnetThickness,
    setMagnetThickness,

    screws,
    setScrews,

    scoop,
    setScoop: handleScoopChange,

    vaseMode,
    setVaseMode: handleVaseModeChange,

    connectors,
    setConnectors,

    baseplateMagnets,
    setBaseplateMagnets: handleBaseplateMagnetsChange,

    baseplateScrews,
    setBaseplateScrews: handleBaseplateScrewsChange,

    stackBins,
    setStackBins,

    spacerless,
    setSpacerless,

    laserCut,
    setLaserCut,

    laserThickness,
    setLaserThickness,

    foamSheet,
    setFoamSheet,

    foamThickness,
    setFoamThickness,

    estimateSettings,
    setEstimateSettings,

    resetSettings,
  };
};