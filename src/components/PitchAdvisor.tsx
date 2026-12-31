import React from "react";
import { Card } from "@/components/ui/card";
import { unitMath } from "@/services/unitMath";
import type { DrawerSize } from "@/types";
import { drawerSizeMm } from "@/utils/format";
import {
  advisePitch,
  MAX_ADVISED_PITCH_MM,
  MIN_ADVISED_PITCH_MM,
  STANDARD_PITCH_MM,
  type PitchOption,
} from "@/utils/pitchAdvisor";

interface PitchAdvisorProps {
  drawerSize: DrawerSize;
}

const oneDecimal = (value: number): string =>
  unitMath.round(value, 1).toFixed(1);

const describeOption = (option: PitchOption): string =>
  `${option.columns} × ${option.rows} cells, ${oneDecimal(
    option.leftoverWidthMm
  )} × ${oneDecimal(option.leftoverDepthMm)} mm leftover, ${oneDecimal(
    option.wastePercent
  )}% waste`;

const PitchAdvisor: React.FC<PitchAdvisorProps> = ({ drawerSize }) => {
  const { width, height } = drawerSizeMm(drawerSize);
  const advice = advisePitch(width, height);

  return (
    <Card className="p-5 sm:p-6">
      <section aria-labelledby="pitch-advisor-heading">
        <h3
          id="pitch-advisor-heading"
          className="text-base font-semibold tracking-[-0.01em]"
        >
          Custom pitch advisor
        </h3>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
          Planning only — this compares grid pitches for your drawer size. The
          baseplates, bins, and exports generated here remain on the standard{" "}
          {STANDARD_PITCH_MM} mm grid.
        </p>
        {advice === null ? (
          <p className="mt-3 text-sm leading-relaxed">
            This drawer is too small for even one cell at the smallest advised
            pitch ({oneDecimal(MIN_ADVISED_PITCH_MM)} mm), so there is no
            custom pitch to compare.
          </p>
        ) : advice.improves ? (
          <p className="mt-3 text-sm leading-relaxed tabular-nums">
            A {oneDecimal(advice.best.pitchMm)} mm pitch would fit this drawer
            with less leftover space than {oneDecimal(STANDARD_PITCH_MM)} mm:{" "}
            {describeOption(advice.best)}, versus{" "}
            {describeOption(advice.baseline)} at{" "}
            {oneDecimal(STANDARD_PITCH_MM)} mm.
          </p>
        ) : (
          <p className="mt-3 text-sm leading-relaxed tabular-nums">
            The standard {oneDecimal(STANDARD_PITCH_MM)} mm pitch is already
            the best fit for this drawer once closeness to standard Gridfinity
            parts is counted: {describeOption(advice.baseline)}. No pitch in
            the {oneDecimal(MIN_ADVISED_PITCH_MM)}–
            {oneDecimal(MAX_ADVISED_PITCH_MM)} mm range beats it on that
            balance, so there is no improvement to plan around.
          </p>
        )}
      </section>
    </Card>
  );
};

export default PitchAdvisor;
