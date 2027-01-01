import { unitMath } from "@/services/unitMath";

export const STANDARD_PITCH_MM = 42;
export const MIN_ADVISED_PITCH_MM = 39;
export const MAX_ADVISED_PITCH_MM = 45;

export interface PitchOption {
  pitchMm: number;
  columns: number;
  rows: number;
  leftoverWidthMm: number;
  leftoverDepthMm: number;
  wastePercent: number;
  score: number;
}

export interface PitchAdvice {
  best: PitchOption;
  baseline: PitchOption;
  improves: boolean;
}

const deviationMm = (pitchMm: number): number =>
  unitMath.max(
    unitMath.subtract(pitchMm, STANDARD_PITCH_MM),
    unitMath.subtract(STANDARD_PITCH_MM, pitchMm)
  );

const optionForPitch = (
  widthMm: number,
  depthMm: number,
  pitchMm: number
): PitchOption => {
  const columns = unitMath.floor(unitMath.divide(widthMm, pitchMm));
  const rows = unitMath.floor(unitMath.divide(depthMm, pitchMm));
  const coveredWidthMm = unitMath.multiply(columns, pitchMm);
  const coveredDepthMm = unitMath.multiply(rows, pitchMm);
  const coveredArea = unitMath.multiply(coveredWidthMm, coveredDepthMm);
  const drawerArea = unitMath.multiply(widthMm, depthMm);
  const wasteFraction = unitMath.subtract(
    1,
    unitMath.divide(coveredArea, drawerArea)
  );
  const deviationPenalty = unitMath.multiply(
    0.5,
    unitMath.divide(deviationMm(pitchMm), STANDARD_PITCH_MM)
  );
  return {
    pitchMm,
    columns,
    rows,
    leftoverWidthMm: unitMath.subtract(widthMm, coveredWidthMm),
    leftoverDepthMm: unitMath.subtract(depthMm, coveredDepthMm),
    wastePercent: unitMath.multiply(wasteFraction, 100),
    score: unitMath.add(wasteFraction, deviationPenalty),
  };
};

const isBetter = (candidate: PitchOption, current: PitchOption): boolean => {
  if (!unitMath.approxEqual(candidate.score, current.score, 0.000000001)) {
    return candidate.score < current.score;
  }
  const candidateDeviation = deviationMm(candidate.pitchMm);
  const currentDeviation = deviationMm(current.pitchMm);
  if (candidateDeviation !== currentDeviation) {
    return candidateDeviation < currentDeviation;
  }
  return candidate.pitchMm < current.pitchMm;
};

export const advisePitch = (
  widthMm: number,
  depthMm: number
): PitchAdvice | null => {
  if (
    !Number.isFinite(widthMm) ||
    !Number.isFinite(depthMm) ||
    !(widthMm > 0) ||
    !(depthMm > 0)
  ) {
    return null;
  }
  const width = unitMath.round(widthMm, 3);
  const depth = unitMath.round(depthMm, 3);
  const baseline = optionForPitch(width, depth, STANDARD_PITCH_MM);
  let best: PitchOption | null = null;
  for (
    let pitchTenths = unitMath.multiply(MIN_ADVISED_PITCH_MM, 10);
    pitchTenths <= unitMath.multiply(MAX_ADVISED_PITCH_MM, 10);
    pitchTenths = unitMath.add(pitchTenths, 1)
  ) {
    const candidate = optionForPitch(
      width,
      depth,
      unitMath.divide(pitchTenths, 10)
    );
    if (candidate.columns < 1 || candidate.rows < 1) {
      continue;
    }
    if (best === null || isBetter(candidate, best)) {
      best = candidate;
    }
  }
  if (best === null) {
    return null;
  }
  return {
    best,
    baseline,
    improves:
      best.pitchMm !== STANDARD_PITCH_MM &&
      best.wastePercent < baseline.wastePercent,
  };
};
