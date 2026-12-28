import React, { useId } from "react";
import { Switch } from "@/components/ui/switch";
import Stepper from "@/components/Stepper";
import {
  MAGNET_DIAMETER_MAX_MM,
  MAGNET_DIAMETER_MIN_MM,
  MAGNET_DIAMETER_STEP_MM,
  MAGNET_THICKNESS_MAX_MM,
  MAGNET_THICKNESS_MIN_MM,
  MAGNET_THICKNESS_STEP_MM,
  MAX_DIVIDER_COUNT,
  formatMagnetMm,
  magnetPocketDiameterMm,
} from "@/utils/bins";
import {
  LASER_THICKNESS_MAX_MM,
  LASER_THICKNESS_MIN_MM,
} from "@/utils/export/laserCut";
import {
  FOAM_THICKNESS_MAX_MM,
  FOAM_THICKNESS_MIN_MM,
  FOAM_THICKNESS_STEP_MM,
} from "@/utils/export/foamInsert";
import { cn } from "@/lib/utils";

interface BinOptionsProps {
  useHalfSize: boolean;
  setUseHalfSize: (value: boolean) => void;
  preferHalfSize: boolean;
  setPreferHalfSize: (value: boolean) => void;
  preferUniformBaseplates: boolean;
  setPreferUniformBaseplates: (value: boolean) => void;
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
}

const BinOptions: React.FC<BinOptionsProps> = ({
  useHalfSize,
  setUseHalfSize,
  preferHalfSize,
  setPreferHalfSize,
  preferUniformBaseplates,
  setPreferUniformBaseplates,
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
  setScoop,
  vaseMode,
  setVaseMode,
  connectors,
  setConnectors,
  baseplateMagnets,
  setBaseplateMagnets,
  baseplateScrews,
  setBaseplateScrews,
  stackBins,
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
}) => {
  return (
    <div className="-my-1 divide-y divide-border/70">
      <OptionRow
        id="use-half-size"
        title="Half-size grid"
        description="Lay out on a 21 × 21 mm grid instead of 42 × 42 mm. Bins get 21 mm feet."
        checked={useHalfSize}
        onCheckedChange={setUseHalfSize}
      />
      <OptionRow
        id="prefer-half-size"
        title="Fill gaps with half-size baseplates"
        description={
          useHalfSize
            ? "Not used with a half-size grid — the whole grid is already 21 mm. Turn the half-size grid off to use it again."
            : spacerless
              ? "Not used with spacerless fitting — the edge baseplates already fill the gaps."
              : "Where a spacer would go, use 21 mm baseplate strips that half-size bins fit in."
        }
        checked={preferHalfSize && !useHalfSize && !spacerless}
        disabled={useHalfSize || spacerless}
        onCheckedChange={(checked) => {
          setPreferHalfSize(checked);
          if (checked) setUseHalfSize(false);
        }}
      />
      <OptionRow
        id="prefer-uniform-baseplates"
        title="Uniform baseplates"
        description={
          useHalfSize
            ? "Not used with a half-size grid."
            : "Prefer fewer different baseplate sizes."
        }
        checked={preferUniformBaseplates && !useHalfSize}
        disabled={useHalfSize}
        onCheckedChange={setPreferUniformBaseplates}
      />
      <OptionRow
        id="spacerless-fitting"
        title="Spacerless fitting"
        description="Extend edge baseplates to fill leftover drawer space instead of printing spacers."
        checked={spacerless}
        onCheckedChange={setSpacerless}
      />
      <OptionRow
        id="baseplate-connectors"
        title="Connectors between baseplates"
        description="Where the grid is split for the print bed, each split seam gets a dovetail tab on one side and a matching recess on the other, so the printed pieces slide together and lock. The tab is 2.5 mm tall at the base of the 5 mm frame."
        checked={connectors}
        onCheckedChange={setConnectors}
      />
      <OptionRow
        id="baseplate-magnet-holes"
        title="Magnet holes in baseplates"
        description={`Baseplates get a solid floor under the 5 mm frame with a Ø${formatMagnetMm(magnetPocketDiameterMm(magnetDiameter))} mm magnet pocket, ${formatMagnetMm(magnetThickness)} mm deep, centered under each cell and aligned with the magnet pockets under our bins; press a ${formatMagnetMm(magnetDiameter)} × ${formatMagnetMm(magnetThickness)} mm magnet into each pocket from below. The plate gets taller (${formatMagnetMm(magnetThickness + 5.5)} mm in total) and bins sit that much higher; spacers stay 5 mm. Turning this on turns screw holes in baseplates off.`}
        checked={baseplateMagnets}
        onCheckedChange={setBaseplateMagnets}
      />
      <OptionRow
        id="baseplate-screw-holes"
        title="Screw holes in baseplates"
        description="Baseplates get a solid 2.5 mm floor under the 5 mm frame (7.5 mm in total, so bins sit that much higher; spacers stay 5 mm) with a Ø3.2 mm hole centered in each cell and a Ø6 mm countersink in the pocket floor, so an M3 flat-head screw sits flush and screws the plate down. Turning this on turns magnet holes in baseplates off."
        checked={baseplateScrews}
        onCheckedChange={setBaseplateScrews}
      />
      <OptionRow
        id="label-tabs"
        title="Label tabs on bins"
        description={
          scoop
            ? "Not used with a scoop in bins — the tab would float above the dipped front wall."
            : vaseMode
              ? "Not used with vase-mode bins — a single-wall bin has nothing to hold a tab."
              : stackBins
                ? "Not used with stacked bins — another bin cannot stack on top of a tabbed bin."
                : "Printed bins get a raised tab above the stacking lip for a stuck-on label. Another bin cannot stack on top of a tabbed bin."
        }
        checked={labelTabs}
        disabled={scoop || vaseMode || stackBins}
        onCheckedChange={setLabelTabs}
      />
      <div className="relative flex items-start justify-between gap-4 py-2.5">
        <div className="min-w-0">
          <p className="text-sm font-medium">Dividers in bins</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {vaseMode
              ? "Not used with vase-mode bins — a single-wall bin has no dividers to print."
              : "Every printed bin gets dividers down its long side, from the bin floor up to the top of the bin units, below the stacking lip so bins still stack. Positions start evenly spaced and can be moved per bin in the piece details."}
          </p>
        </div>
        <Stepper
          label="Dividers in bins"
          value={String(dividerCount)}
          canDecrease={dividerCount > 0 && !vaseMode}
          canIncrease={dividerCount < MAX_DIVIDER_COUNT && !vaseMode}
          onDecrease={() => setDividerCount(dividerCount - 1)}
          onIncrease={() => setDividerCount(dividerCount + 1)}
          decreaseLabel="Fewer dividers"
          increaseLabel="More dividers"
        />
      </div>
      <OptionRow
        id="lids"
        title="Lids for bins"
        description="Every printed bin gets a flat 3 mm cover lid with a locating lip that nests inside the bin mouth so the lid stays put; print it lip-up and flip it onto the bin. Lids have no hinge or handle."
        checked={lids}
        onCheckedChange={setLids}
      />
      <OptionRow
        id="magnet-holes"
        title="Magnet holes in bins"
        description={`Every printed bin gets a Ø${formatMagnetMm(magnetPocketDiameterMm(magnetDiameter))} mm magnet pocket, ${formatMagnetMm(magnetThickness)} mm deep, centered under each corner cell; press a ${formatMagnetMm(magnetDiameter)} × ${formatMagnetMm(magnetThickness)} mm magnet into each pocket from below.`}
        checked={magnets}
        onCheckedChange={setMagnets}
      />
      {(magnets || baseplateMagnets) && (
        <div className="relative flex items-start justify-between gap-4 py-2.5">
          <div className="min-w-0">
            <p className="text-sm font-medium">Magnet diameter</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              The magnet size the pockets are sized for, with 0.2 mm of
              clearance added to the pocket.
            </p>
          </div>
          <Stepper
            label="Magnet diameter"
            value={`${formatMagnetMm(magnetDiameter)} mm`}
            canDecrease={magnetDiameter > MAGNET_DIAMETER_MIN_MM}
            canIncrease={magnetDiameter < MAGNET_DIAMETER_MAX_MM}
            onDecrease={() =>
              setMagnetDiameter(magnetDiameter - MAGNET_DIAMETER_STEP_MM)
            }
            onIncrease={() =>
              setMagnetDiameter(magnetDiameter + MAGNET_DIAMETER_STEP_MM)
            }
            decreaseLabel="Smaller magnet diameter"
            increaseLabel="Larger magnet diameter"
          />
        </div>
      )}
      {(magnets || baseplateMagnets) && (
        <div className="relative flex items-start justify-between gap-4 py-2.5">
          <div className="min-w-0">
            <p className="text-sm font-medium">Magnet thickness</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              The magnet thickness the pocket depth matches.
            </p>
          </div>
          <Stepper
            label="Magnet thickness"
            value={`${formatMagnetMm(magnetThickness)} mm`}
            canDecrease={magnetThickness > MAGNET_THICKNESS_MIN_MM}
            canIncrease={magnetThickness < MAGNET_THICKNESS_MAX_MM}
            onDecrease={() =>
              setMagnetThickness(magnetThickness - MAGNET_THICKNESS_STEP_MM)
            }
            onIncrease={() =>
              setMagnetThickness(magnetThickness + MAGNET_THICKNESS_STEP_MM)
            }
            decreaseLabel="Thinner magnet"
            increaseLabel="Thicker magnet"
          />
        </div>
      )}
      <OptionRow
        id="screw-holes"
        title="Screw holes in bins"
        description="Every printed bin gets a Ø3.2 mm hole through the floor under each corner cell for an M3 screw, so you can screw bins down. With magnet holes on, the hole passes through the magnet pocket floor."
        checked={screws}
        onCheckedChange={setScrews}
      />
      <OptionRow
        id="scoop"
        title="Scoop in bins"
        description={
          labelTabs
            ? "Not used with label tabs on bins — the tab would float above the dipped front wall."
            : vaseMode
              ? "Not used with vase-mode bins — a single-wall bin has no wall to dip."
              : "The front wall of every printed bin dips to half its height over the middle half of the front, with vertical step sides, so you can reach in and grab parts. The stacking lip is cut flat at the dip height."
        }
        checked={scoop}
        disabled={labelTabs || vaseMode}
        onCheckedChange={setScoop}
      />
      <OptionRow
        id="vase-mode"
        title="Vase-mode bins"
        description={
          labelTabs
            ? "Not used with label tabs on bins — a single-wall bin has nothing to hold a tab."
            : dividerCount > 0
              ? "Not used with dividers in bins — a single-wall bin has no dividers to print."
              : scoop
                ? "Not used with a scoop in bins — the scoop dip needs a full bin wall."
                : "Every printed bin is a single 0.45 mm wall with no infill or top layers, so it prints fast as one continuous spiral. Slice it with spiralize/vase mode on."
        }
        checked={vaseMode}
        disabled={labelTabs || dividerCount > 0 || scoop}
        onCheckedChange={setVaseMode}
      />
      <OptionRow
        id="laser-cut-bins"
        title="Laser-cut bins"
        description="The download gains flat finger-jointed panels to laser-cut plain bins from sheet material instead of printing them. Laser bins have no stacking lip or baseplate foot."
        checked={laserCut}
        onCheckedChange={setLaserCut}
      />
      <div className="relative flex items-start justify-between gap-4 py-2.5">
        <div className="min-w-0">
          <p className="text-sm font-medium">Laser material thickness</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {laserCut
              ? "The sheet thickness the finger joints are sized for. Test-cut one bin first and adjust for your laser's kerf."
              : "Turn on laser-cut bins to set the sheet thickness."}
          </p>
        </div>
        <Stepper
          label="Laser material thickness"
          value={`${laserThickness} mm`}
          canDecrease={laserCut && laserThickness > LASER_THICKNESS_MIN_MM}
          canIncrease={laserCut && laserThickness < LASER_THICKNESS_MAX_MM}
          onDecrease={() => setLaserThickness(laserThickness - 1)}
          onIncrease={() => setLaserThickness(laserThickness + 1)}
          decreaseLabel="Thinner material"
          increaseLabel="Thicker material"
        />
      </div>
      <OptionRow
        id="foam-insert-sheet"
        title="Foam insert sheet"
        description="The download gains a to-scale sheet to cut from foam: the drawer outline with a pocket for every bin, so bins sit snug in the foam instead of sliding around."
        checked={foamSheet}
        onCheckedChange={setFoamSheet}
      />
      <div className="relative flex items-start justify-between gap-4 py-2.5">
        <div className="min-w-0">
          <p className="text-sm font-medium">Foam thickness</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {foamSheet
              ? "The foam sheet thickness the template is sized for. Glue layers together for pockets deeper than one sheet."
              : "Turn on the foam insert sheet to set the foam thickness."}
          </p>
        </div>
        <Stepper
          label="Foam thickness"
          value={`${foamThickness} mm`}
          canDecrease={foamSheet && foamThickness > FOAM_THICKNESS_MIN_MM}
          canIncrease={foamSheet && foamThickness < FOAM_THICKNESS_MAX_MM}
          onDecrease={() => setFoamThickness(foamThickness - FOAM_THICKNESS_STEP_MM)}
          onIncrease={() => setFoamThickness(foamThickness + FOAM_THICKNESS_STEP_MM)}
          decreaseLabel="Thinner foam"
          increaseLabel="Thicker foam"
        />
      </div>
    </div>
  );
};

interface OptionRowProps {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}

export const OptionRow: React.FC<OptionRowProps> = ({
  id,
  title,
  description,
  checked,
  disabled,
  onCheckedChange,
}) => {
  const descriptionId = useId();
  return (
    <div className="relative flex items-start justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <label
          htmlFor={id}
          className={cn(
            "text-sm font-medium after:absolute after:inset-0 after:content-['']",
            disabled ? "text-muted-foreground" : "cursor-pointer"
          )}
        >
          {title}
        </label>
        <p
          id={descriptionId}
          className="mt-0.5 text-[13px] leading-snug text-muted-foreground"
        >
          {description}
        </p>
      </div>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        aria-describedby={descriptionId}
        className="relative z-10 mt-0.5"
      />
    </div>
  );
};

export default BinOptions;
