import React, { useId } from "react";
import { Copy, RotateCw, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import Stepper from "@/components/Stepper";
import BinContentsInput from "@/components/BinContentsInput";
import { unitMath } from "@/services/unitMath";
import { formatLength, formatSize } from "@/utils/format";
import {
  DIVIDER_POSITION_MAX_FRACTION,
  DIVIDER_POSITION_MIN_FRACTION,
  DIVIDER_POSITION_MIN_GAP_FRACTION,
  FOAM_POCKET_DEPTH_MAX_MM,
  FOAM_POCKET_DEPTH_MIN_MM,
  FOAM_POCKET_DEPTH_STEP_MM,
  HOLDER_PRESETS,
  MAX_BIN_HEIGHT,
  MIN_BIN_HEIGHT,
  binOuterSize,
  binSizeLabel,
  clampStackedFootprint,
  effectiveDividerPositions,
  effectiveFoamPocketDepthMm,
  formatUnits,
  holderLayout,
  sanitizeDividerPositions,
  sanitizeHolder,
  sanitizeStackedHeight,
  stackedFootprintOf,
  stackedFifthFootprintOf,
  stackedFifthHeightOf,
  stackedFourthFootprintOf,
  stackedFourthHeightOf,
  stackedThirdFootprintOf,
  stackedThirdHeightOf,
  stackedTotalHeightMm,
  type BinIssue,
} from "@/utils/bins";
import { BASEPLATE_HEIGHT_MM } from "@/utils/printParts";
import { sanitizeFoamThickness } from "@/utils/export/foamInsert";
import type { Bin, HolderKind } from "@/types";

const ISSUE_TEXT: Record<BinIssue, string> = {
  "off-grid": "This bin no longer sits on whole grid cells. Move it or delete it.",
  overlap: "This bin overlaps another bin. Move it or make it smaller.",
  "too-big": "This bin is bigger than the printer bed. Make it smaller to print it.",
  "too-tall": "This bin is taller than the printer can print. Lower it.",
};

interface BinDetailsProps {
  bin: Bin;
  issue?: BinIssue;
  step: number;
  maxHeight: number;
  useMm: boolean;
  dividerCount: number;
  vaseMode?: boolean;
  labelTabs?: boolean;
  scoop?: boolean;
  foamSheet?: boolean;
  foamThickness?: number;
  baseplateHeightMm?: number;
  canResize: (width: number, depth: number) => boolean;
  onChange: (bin: Bin) => void;
  onRotate: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onClose: () => void;
}

const BinDetails: React.FC<BinDetailsProps> = ({
  bin,
  issue,
  step,
  maxHeight,
  useMm,
  dividerCount,
  vaseMode = false,
  labelTabs = false,
  scoop = false,
  foamSheet = false,
  foamThickness,
  baseplateHeightMm = BASEPLATE_HEIGHT_MM,
  canResize,
  onChange,
  onRotate,
  onDuplicate,
  onDelete,
  onClose,
}) => {
  const titleId = useId();
  const outer = binOuterSize(bin);
  const wider = unitMath.add(bin.width, step);
  const narrower = unitMath.subtract(bin.width, step);
  const deeper = unitMath.add(bin.depth, step);
  const shallower = unitMath.subtract(bin.depth, step);
  const dividerPositions = effectiveDividerPositions(bin, dividerCount);
  const dividerReferenceEdge =
    bin.width >= bin.depth ? "the label-tab edge" : "the left edge in the preview";
  const setDividerPosition = (index: number, next: number) => {
    const updated = dividerPositions.map((position, current) =>
      current === index ? next : position
    );
    const normalized = sanitizeDividerPositions(updated, dividerCount);
    if (normalized) onChange({ ...bin, dividerPositions: normalized });
  };
  const holder = sanitizeHolder(bin.holder);
  const holderFit = holder
    ? holderLayout(
        unitMath.round(unitMath.divide(bin.width, step), 0),
        unitMath.round(unitMath.divide(bin.depth, step), 0),
        step,
        holder
      )
    : undefined;
  const setHolder = (value: string) => {
    const next = sanitizeHolder(value) as HolderKind | undefined;
    onChange(next ? { ...bin, holder: next } : { ...bin, holder: undefined });
  };
  const foamDepth = effectiveFoamPocketDepthMm(bin);
  const sheetThickness = sanitizeFoamThickness(foamThickness);
  const foamHint =
    foamDepth < sheetThickness
      ? `Shallower than the ${sheetThickness} mm sheet — this pocket is a partial cut, leaving foam beneath the bin.`
      : foamDepth > sheetThickness
        ? `Deeper than one ${sheetThickness} mm sheet — glue layers of foam together and cut through the stack.`
        : `Matches the ${sheetThickness} mm sheet — cut through one sheet.`;
  const stackedHeight = sanitizeStackedHeight(bin.stackedHeight);
  const stackedThirdHeight = stackedThirdHeightOf(bin);
  const stackedFourthHeight = stackedFourthHeightOf(bin);
  const stackedFifthHeight = stackedFifthHeightOf(bin);
  const stackedFootprint = stackedFootprintOf(bin, step);
  const stackedSmaller =
    stackedFootprint.columns < stackedFootprint.baseColumns ||
    stackedFootprint.rows < stackedFootprint.baseRows;
  const stackedThirdFootprint = stackedThirdFootprintOf(bin, step);
  const stackedThirdSmaller =
    stackedThirdFootprint.columns < stackedThirdFootprint.baseColumns ||
    stackedThirdFootprint.rows < stackedThirdFootprint.baseRows;
  const stackedFourthFootprint = stackedFourthFootprintOf(bin, step);
  const stackedFourthSmaller =
    stackedFourthFootprint.columns < stackedFourthFootprint.baseColumns ||
    stackedFourthFootprint.rows < stackedFourthFootprint.baseRows;
  const stackedFifthFootprint = stackedFifthFootprintOf(bin, step);
  const stackedFifthSmaller =
    stackedFifthFootprint.columns < stackedFifthFootprint.baseColumns ||
    stackedFifthFootprint.rows < stackedFifthFootprint.baseRows;
  const setStackedFootprint = (patch: Partial<Bin>) =>
    onChange(clampStackedFootprint({ ...bin, ...patch }, step));
  const stackingBlocked = labelTabs || scoop;
  const stackedMax = unitMath.min(MAX_BIN_HEIGHT, unitMath.max(maxHeight, MIN_BIN_HEIGHT));
  const stackedHint = labelTabs
    ? "Not used with label tabs — a tabbed bin can't have another bin stacked on top of it."
    : scoop
      ? "Not used with scoop bins — the dipped front wall leaves no stacking lip to hold another bin."
      : stackedHeight !== undefined &&
          stackedThirdHeight !== undefined &&
          stackedFourthHeight !== undefined &&
          stackedFifthHeight !== undefined
        ? `Plain ${stackedHeight}u, ${stackedThirdHeight}u, ${stackedFourthHeight}u and ${stackedFifthHeight}u bins stack on this bin's lip. Together they stand ${formatLength(unitMath.add(stackedTotalHeightMm(bin), baseplateHeightMm), useMm)} tall on the baseplate.`
        : stackedHeight !== undefined &&
            stackedThirdHeight !== undefined &&
            stackedFourthHeight !== undefined
          ? `Plain ${stackedHeight}u, ${stackedThirdHeight}u and ${stackedFourthHeight}u bins stack on this bin's lip. Together they stand ${formatLength(unitMath.add(stackedTotalHeightMm(bin), baseplateHeightMm), useMm)} tall on the baseplate.`
        : stackedHeight !== undefined && stackedThirdHeight !== undefined
          ? `Plain ${stackedHeight}u and ${stackedThirdHeight}u bins stack on this bin's lip. Together they stand ${formatLength(unitMath.add(stackedTotalHeightMm(bin), baseplateHeightMm), useMm)} tall on the baseplate.`
        : stackedHeight !== undefined
          ? `A plain ${stackedHeight}u bin stacks on this bin's lip. Together they stand ${formatLength(unitMath.add(stackedTotalHeightMm(bin), baseplateHeightMm), useMm)} tall on the baseplate. You can add a third layer on top of it.`
          : "Add a plain bin stacked on this bin's lip, with its own height and contents.";
  const stackedHintText =
    stackedHeight !== undefined && !stackingBlocked && stackedSmaller
      ? `${stackedHint} The smaller stacked bin (${binSizeLabel({ width: stackedFootprint.width, depth: stackedFootprint.depth })}) sits on the lip at the chosen offset and can slide — nothing locks it in place.`
      : stackedHint;
  const stackedThirdHintText =
    stackedThirdHeight !== undefined && stackedThirdSmaller
      ? `A plain ${stackedThirdHeight}u bin stacks on the stacked bin's lip, three layers in total. The smaller third bin (${binSizeLabel({ width: stackedThirdFootprint.width, depth: stackedThirdFootprint.depth })}) sits on the stacked bin's lip at the chosen offset and can slide — nothing locks it in place.`
      : stackedThirdHeight !== undefined
        ? `A plain ${stackedThirdHeight}u bin stacks on the stacked bin's lip, three layers in total. You can add a fourth layer on top of it.`
        : "Add a third plain bin on the stacked bin's lip, with its own height and contents.";
  const stackedFourthHintText =
    stackedFourthHeight !== undefined && stackedFourthSmaller
      ? `A plain ${stackedFourthHeight}u bin stacks on the third bin's lip, four layers in total. The smaller fourth bin (${binSizeLabel({ width: stackedFourthFootprint.width, depth: stackedFourthFootprint.depth })}) sits on the third bin's lip at the chosen offset and can slide — nothing locks it in place.`
      : stackedFourthHeight !== undefined
        ? `A plain ${stackedFourthHeight}u bin stacks on the third bin's lip, four layers in total. You can add a fifth layer on top of it.`
        : "Add a fourth plain bin on the third bin's lip, with its own height and contents.";
  const stackedFifthHintText =
    stackedFifthHeight !== undefined && stackedFifthSmaller
      ? `A plain ${stackedFifthHeight}u bin stacks on the fourth bin's lip, five layers in total. The smaller fifth bin (${binSizeLabel({ width: stackedFifthFootprint.width, depth: stackedFifthFootprint.depth })}) sits on the fourth bin's lip at the chosen offset and can slide — nothing locks it in place.`
      : stackedFifthHeight !== undefined
        ? `A plain ${stackedFifthHeight}u bin stacks on the fourth bin's lip, five layers in total.`
        : "Add a fifth plain bin on the fourth bin's lip, with its own height and contents.";

  return (
    <section
      aria-labelledby={titleId}
      className="rounded-lg border bg-muted/50 px-3 pb-4 pt-3 duration-200 ease-out animate-in fade-in-0 slide-in-from-top-1 motion-reduce:slide-in-from-top-0 sm:px-4"
    >
      <div className="flex items-center justify-between gap-4">
        <h4 id={titleId} className="text-[13px] font-semibold tabular-nums">
          Bin {binSizeLabel(bin)} · {bin.height}u
        </h4>
        <button
          type="button"
          onClick={onClose}
          aria-label="Done with this bin"
          title="Done"
          className="-mr-1 grid size-8 place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11"
        >
          <X className="size-4" />
        </button>
      </div>
      {issue ? (
        <p className="mt-1 text-[13px] text-destructive">{ISSUE_TEXT[issue]}</p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
        <Stepper
          label="Width"
          value={formatUnits(bin.width)}
          canDecrease={narrower >= step && canResize(narrower, bin.depth)}
          canIncrease={canResize(wider, bin.depth)}
          onDecrease={() => onChange(clampStackedFootprint({ ...bin, width: narrower }, step))}
          onIncrease={() => onChange(clampStackedFootprint({ ...bin, width: wider }, step))}
          decreaseLabel="Narrower"
          increaseLabel="Wider"
        />
        <Stepper
          label="Depth"
          value={formatUnits(bin.depth)}
          canDecrease={shallower >= step && canResize(bin.width, shallower)}
          canIncrease={canResize(bin.width, deeper)}
          onDecrease={() => onChange(clampStackedFootprint({ ...bin, depth: shallower }, step))}
          onIncrease={() => onChange(clampStackedFootprint({ ...bin, depth: deeper }, step))}
          decreaseLabel="Shallower"
          increaseLabel="Deeper"
        />
        <Stepper
          label="Height"
          value={`${bin.height}u`}
          canDecrease={bin.height > MIN_BIN_HEIGHT}
          canIncrease={bin.height < maxHeight}
          onDecrease={() => onChange({ ...bin, height: unitMath.subtract(bin.height, 1) })}
          onIncrease={() => onChange({ ...bin, height: unitMath.add(bin.height, 1) })}
          decreaseLabel="Lower"
          increaseLabel="Taller"
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground tabular-nums">
        {formatSize(outer.width, outer.depth, useMm)} · {formatLength(outer.height, useMm)} tall
        with the stacking lip
      </p>
      <div className="mt-3">
        <BinContentsInput
          value={bin.label}
          inputId={`bin-contents-${bin.id}`}
          hint="Printed on this bin's label."
          onCommit={(label) => onChange({ ...bin, label })}
        />
      </div>
      <div className="mt-3">
        <label htmlFor={`bin-holder-${bin.id}`} className="text-[13px] font-medium">
          Holder
        </label>
        <select
          id={`bin-holder-${bin.id}`}
          value={holder ?? ""}
          disabled={vaseMode}
          onChange={(event) => setHolder(event.target.value)}
          className="mt-1 flex h-9 w-full min-w-0 rounded-md border border-input bg-card px-3 py-1 text-base shadow-xs transition-[border-color,box-shadow] duration-150 ease-out hover:border-foreground/25 focus-visible:border-ring focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:h-11 md:pointer-fine:text-sm"
        >
          <option value="">None</option>
          {HOLDER_PRESETS.map((preset) => (
            <option key={preset.kind} value={preset.kind}>
              {preset.label}
            </option>
          ))}
        </select>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {vaseMode
            ? "Not used with vase-mode bins — a single-wall bin has no holder walls to print."
            : holder && holderFit && !holderFit.fits
              ? "This holder needs a larger bin — nothing fits this footprint, so it prints as a plain bin."
              : holder && holderFit
                ? holderFit.slots > 0
                  ? `${holderFit.slots} slots print inside this bin, replacing its dividers. Pick a bin height at least the item length.`
                  : `${holderFit.pocketsX} × ${holderFit.pocketsY} pockets print inside this bin, replacing its dividers. Pick a bin height at least the item length.`
                : "Printed walls inside this bin form pockets or slots for batteries, bits, pens, or cards, replacing its dividers."}
        </p>
      </div>
      <div className="mt-3">
        <Stepper
          label="Stacked bin"
          value={stackedHeight !== undefined ? `${stackedHeight}u` : "Off"}
          canDecrease={!stackingBlocked && stackedHeight !== undefined}
          canIncrease={
            !stackingBlocked &&
            (stackedHeight === undefined || stackedHeight < stackedMax)
          }
          onDecrease={() =>
            onChange({
              ...bin,
              stackedHeight:
                stackedHeight === MIN_BIN_HEIGHT
                  ? undefined
                  : unitMath.subtract(stackedHeight ?? MIN_BIN_HEIGHT, 1),
              ...(stackedHeight === MIN_BIN_HEIGHT
                ? {
                    stackedThirdHeight: undefined,
                    stackedThirdLabel: undefined,
                    stackedFourthHeight: undefined,
                    stackedFourthLabel: undefined,
                    stackedFifthHeight: undefined,
                    stackedFifthLabel: undefined,
                    stackedColumns: undefined,
                    stackedRows: undefined,
                    stackedOffsetX: undefined,
                    stackedOffsetY: undefined,
                    stackedThirdColumns: undefined,
                    stackedThirdRows: undefined,
                    stackedThirdOffsetX: undefined,
                    stackedThirdOffsetY: undefined,
                    stackedFourthColumns: undefined,
                    stackedFourthRows: undefined,
                    stackedFourthOffsetX: undefined,
                    stackedFourthOffsetY: undefined,
                    stackedFifthColumns: undefined,
                    stackedFifthRows: undefined,
                    stackedFifthOffsetX: undefined,
                    stackedFifthOffsetY: undefined,
                  }
                : {}),
            })
          }
          onIncrease={() =>
            onChange({
              ...bin,
              stackedHeight:
                stackedHeight === undefined
                  ? MIN_BIN_HEIGHT
                  : unitMath.min(stackedMax, unitMath.add(stackedHeight, 1)),
            })
          }
          decreaseLabel="Lower stacked bin"
          increaseLabel="Taller stacked bin"
        />
        <p className="mt-0.5 text-xs text-muted-foreground">{stackedHintText}</p>
        {stackedHeight !== undefined && !stackingBlocked ? (
          <div className="mt-3">
            <BinContentsInput
              value={bin.stackedLabel ?? ""}
              inputId={`bin-stacked-contents-${bin.id}`}
              label="Stacked bin contents"
              hint="Printed on the stacked bin's label."
              onCommit={(label) =>
                onChange({ ...bin, stackedLabel: label === "" ? undefined : label })
              }
            />
          </div>
        ) : null}
        {stackedHeight !== undefined && !stackingBlocked ? (
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
            {stackedFootprint.baseColumns > 1 ? (
              <Stepper
                label="Stacked width"
                value={formatUnits(stackedFootprint.width)}
                canDecrease={stackedFootprint.columns > 1}
                canIncrease={stackedFootprint.columns < stackedFootprint.baseColumns}
                onDecrease={() =>
                  setStackedFootprint({
                    stackedColumns: unitMath.subtract(stackedFootprint.columns, 1),
                  })
                }
                onIncrease={() =>
                  setStackedFootprint({
                    stackedColumns: unitMath.add(stackedFootprint.columns, 1),
                  })
                }
                decreaseLabel="Narrower stacked bin"
                increaseLabel="Wider stacked bin"
              />
            ) : null}
            {stackedFootprint.baseRows > 1 ? (
              <Stepper
                label="Stacked depth"
                value={formatUnits(stackedFootprint.depth)}
                canDecrease={stackedFootprint.rows > 1}
                canIncrease={stackedFootprint.rows < stackedFootprint.baseRows}
                onDecrease={() =>
                  setStackedFootprint({
                    stackedRows: unitMath.subtract(stackedFootprint.rows, 1),
                  })
                }
                onIncrease={() =>
                  setStackedFootprint({
                    stackedRows: unitMath.add(stackedFootprint.rows, 1),
                  })
                }
                decreaseLabel="Shallower stacked bin"
                increaseLabel="Deeper stacked bin"
              />
            ) : null}
            {stackedFootprint.columns < stackedFootprint.baseColumns ? (
              <Stepper
                label="Stacked offset across"
                value={formatUnits(stackedFootprint.offsetXMm)}
                canDecrease={stackedFootprint.offsetX > 0}
                canIncrease={
                  stackedFootprint.offsetX <
                  unitMath.subtract(
                    stackedFootprint.baseColumns,
                    stackedFootprint.columns
                  )
                }
                onDecrease={() =>
                  setStackedFootprint({
                    stackedOffsetX: unitMath.subtract(stackedFootprint.offsetX, 1),
                  })
                }
                onIncrease={() =>
                  setStackedFootprint({
                    stackedOffsetX: unitMath.add(stackedFootprint.offsetX, 1),
                  })
                }
                decreaseLabel="Move stacked bin left"
                increaseLabel="Move stacked bin right"
              />
            ) : null}
            {stackedFootprint.rows < stackedFootprint.baseRows ? (
              <Stepper
                label="Stacked offset down"
                value={formatUnits(stackedFootprint.offsetYMm)}
                canDecrease={stackedFootprint.offsetY > 0}
                canIncrease={
                  stackedFootprint.offsetY <
                  unitMath.subtract(stackedFootprint.baseRows, stackedFootprint.rows)
                }
                onDecrease={() =>
                  setStackedFootprint({
                    stackedOffsetY: unitMath.subtract(stackedFootprint.offsetY, 1),
                  })
                }
                onIncrease={() =>
                  setStackedFootprint({
                    stackedOffsetY: unitMath.add(stackedFootprint.offsetY, 1),
                  })
                }
                decreaseLabel="Move stacked bin up"
                increaseLabel="Move stacked bin down"
              />
            ) : null}
          </div>
        ) : null}
        {stackedHeight !== undefined && !stackingBlocked ? (
          <div className="mt-3">
            <Stepper
              label="Third stacked bin"
              value={stackedThirdHeight !== undefined ? `${stackedThirdHeight}u` : "Off"}
              canDecrease={stackedThirdHeight !== undefined}
              canIncrease={
                stackedThirdHeight === undefined || stackedThirdHeight < stackedMax
              }
              onDecrease={() =>
                onChange({
                  ...bin,
                  stackedThirdHeight:
                    stackedThirdHeight === MIN_BIN_HEIGHT
                      ? undefined
                      : unitMath.subtract(stackedThirdHeight ?? MIN_BIN_HEIGHT, 1),
                  ...(stackedThirdHeight === MIN_BIN_HEIGHT
                    ? {
                        stackedThirdLabel: undefined,
                        stackedFourthHeight: undefined,
                        stackedFourthLabel: undefined,
                        stackedFifthHeight: undefined,
                        stackedFifthLabel: undefined,
                        stackedThirdColumns: undefined,
                        stackedThirdRows: undefined,
                        stackedThirdOffsetX: undefined,
                        stackedThirdOffsetY: undefined,
                        stackedFourthColumns: undefined,
                        stackedFourthRows: undefined,
                        stackedFourthOffsetX: undefined,
                        stackedFourthOffsetY: undefined,
                        stackedFifthColumns: undefined,
                        stackedFifthRows: undefined,
                        stackedFifthOffsetX: undefined,
                        stackedFifthOffsetY: undefined,
                      }
                    : {}),
                })
              }
              onIncrease={() =>
                onChange({
                  ...bin,
                  stackedThirdHeight:
                    stackedThirdHeight === undefined
                      ? MIN_BIN_HEIGHT
                      : unitMath.min(stackedMax, unitMath.add(stackedThirdHeight, 1)),
                })
              }
              decreaseLabel="Lower third stacked bin"
              increaseLabel="Taller third stacked bin"
            />
            <p className="mt-0.5 text-xs text-muted-foreground">
              {stackedThirdHintText}
            </p>
            {stackedThirdHeight !== undefined ? (
              <div className="mt-3">
                <BinContentsInput
                  value={bin.stackedThirdLabel ?? ""}
                  inputId={`bin-stacked-third-contents-${bin.id}`}
                  label="Third stacked bin contents"
                  hint="Printed on the third stacked bin's label."
                  onCommit={(label) =>
                    onChange({
                      ...bin,
                      stackedThirdLabel: label === "" ? undefined : label,
                    })
                  }
                />
              </div>
            ) : null}
            {stackedThirdHeight !== undefined ? (
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
                {stackedThirdFootprint.baseColumns > 1 ? (
                  <Stepper
                    label="Third stacked width"
                    value={formatUnits(stackedThirdFootprint.width)}
                    canDecrease={stackedThirdFootprint.columns > 1}
                    canIncrease={
                      stackedThirdFootprint.columns < stackedThirdFootprint.baseColumns
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedThirdColumns: unitMath.subtract(
                          stackedThirdFootprint.columns,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedThirdColumns: unitMath.add(
                          stackedThirdFootprint.columns,
                          1
                        ),
                      })
                    }
                    decreaseLabel="Narrower third stacked bin"
                    increaseLabel="Wider third stacked bin"
                  />
                ) : null}
                {stackedThirdFootprint.baseRows > 1 ? (
                  <Stepper
                    label="Third stacked depth"
                    value={formatUnits(stackedThirdFootprint.depth)}
                    canDecrease={stackedThirdFootprint.rows > 1}
                    canIncrease={
                      stackedThirdFootprint.rows < stackedThirdFootprint.baseRows
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedThirdRows: unitMath.subtract(
                          stackedThirdFootprint.rows,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedThirdRows: unitMath.add(stackedThirdFootprint.rows, 1),
                      })
                    }
                    decreaseLabel="Shallower third stacked bin"
                    increaseLabel="Deeper third stacked bin"
                  />
                ) : null}
                {stackedThirdFootprint.columns < stackedThirdFootprint.baseColumns ? (
                  <Stepper
                    label="Third stacked offset across"
                    value={formatUnits(stackedThirdFootprint.offsetXMm)}
                    canDecrease={stackedThirdFootprint.offsetX > 0}
                    canIncrease={
                      stackedThirdFootprint.offsetX <
                      unitMath.subtract(
                        stackedThirdFootprint.baseColumns,
                        stackedThirdFootprint.columns
                      )
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedThirdOffsetX: unitMath.subtract(
                          stackedThirdFootprint.offsetX,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedThirdOffsetX: unitMath.add(
                          stackedThirdFootprint.offsetX,
                          1
                        ),
                      })
                    }
                    decreaseLabel="Move third stacked bin left"
                    increaseLabel="Move third stacked bin right"
                  />
                ) : null}
                {stackedThirdFootprint.rows < stackedThirdFootprint.baseRows ? (
                  <Stepper
                    label="Third stacked offset down"
                    value={formatUnits(stackedThirdFootprint.offsetYMm)}
                    canDecrease={stackedThirdFootprint.offsetY > 0}
                    canIncrease={
                      stackedThirdFootprint.offsetY <
                      unitMath.subtract(
                        stackedThirdFootprint.baseRows,
                        stackedThirdFootprint.rows
                      )
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedThirdOffsetY: unitMath.subtract(
                          stackedThirdFootprint.offsetY,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedThirdOffsetY: unitMath.add(
                          stackedThirdFootprint.offsetY,
                          1
                        ),
                      })
                    }
                    decreaseLabel="Move third stacked bin up"
                    increaseLabel="Move third stacked bin down"
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
        {stackedThirdHeight !== undefined && !stackingBlocked ? (
          <div className="mt-3">
            <Stepper
              label="Fourth stacked bin"
              value={stackedFourthHeight !== undefined ? `${stackedFourthHeight}u` : "Off"}
              canDecrease={stackedFourthHeight !== undefined}
              canIncrease={
                stackedFourthHeight === undefined || stackedFourthHeight < stackedMax
              }
              onDecrease={() =>
                onChange({
                  ...bin,
                  stackedFourthHeight:
                    stackedFourthHeight === MIN_BIN_HEIGHT
                      ? undefined
                      : unitMath.subtract(stackedFourthHeight ?? MIN_BIN_HEIGHT, 1),
                  ...(stackedFourthHeight === MIN_BIN_HEIGHT
                    ? {
                        stackedFourthLabel: undefined,
                        stackedFifthHeight: undefined,
                        stackedFifthLabel: undefined,
                        stackedFourthColumns: undefined,
                        stackedFourthRows: undefined,
                        stackedFourthOffsetX: undefined,
                        stackedFourthOffsetY: undefined,
                        stackedFifthColumns: undefined,
                        stackedFifthRows: undefined,
                        stackedFifthOffsetX: undefined,
                        stackedFifthOffsetY: undefined,
                      }
                    : {}),
                })
              }
              onIncrease={() =>
                onChange({
                  ...bin,
                  stackedFourthHeight:
                    stackedFourthHeight === undefined
                      ? MIN_BIN_HEIGHT
                      : unitMath.min(stackedMax, unitMath.add(stackedFourthHeight, 1)),
                })
              }
              decreaseLabel="Lower fourth stacked bin"
              increaseLabel="Taller fourth stacked bin"
            />
            <p className="mt-0.5 text-xs text-muted-foreground">
              {stackedFourthHintText}
            </p>
            {stackedFourthHeight !== undefined ? (
              <div className="mt-3">
                <BinContentsInput
                  value={bin.stackedFourthLabel ?? ""}
                  inputId={`bin-stacked-fourth-contents-${bin.id}`}
                  label="Fourth stacked bin contents"
                  hint="Printed on the fourth stacked bin's label."
                  onCommit={(label) =>
                    onChange({
                      ...bin,
                      stackedFourthLabel: label === "" ? undefined : label,
                    })
                  }
                />
              </div>
            ) : null}
            {stackedFourthHeight !== undefined ? (
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
                {stackedFourthFootprint.baseColumns > 1 ? (
                  <Stepper
                    label="Fourth stacked width"
                    value={formatUnits(stackedFourthFootprint.width)}
                    canDecrease={stackedFourthFootprint.columns > 1}
                    canIncrease={
                      stackedFourthFootprint.columns < stackedFourthFootprint.baseColumns
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedFourthColumns: unitMath.subtract(
                          stackedFourthFootprint.columns,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedFourthColumns: unitMath.add(
                          stackedFourthFootprint.columns,
                          1
                        ),
                      })
                    }
                    decreaseLabel="Narrower fourth stacked bin"
                    increaseLabel="Wider fourth stacked bin"
                  />
                ) : null}
                {stackedFourthFootprint.baseRows > 1 ? (
                  <Stepper
                    label="Fourth stacked depth"
                    value={formatUnits(stackedFourthFootprint.depth)}
                    canDecrease={stackedFourthFootprint.rows > 1}
                    canIncrease={
                      stackedFourthFootprint.rows < stackedFourthFootprint.baseRows
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedFourthRows: unitMath.subtract(
                          stackedFourthFootprint.rows,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedFourthRows: unitMath.add(stackedFourthFootprint.rows, 1),
                      })
                    }
                    decreaseLabel="Shallower fourth stacked bin"
                    increaseLabel="Deeper fourth stacked bin"
                  />
                ) : null}
                {stackedFourthFootprint.columns < stackedFourthFootprint.baseColumns ? (
                  <Stepper
                    label="Fourth stacked offset across"
                    value={formatUnits(stackedFourthFootprint.offsetXMm)}
                    canDecrease={stackedFourthFootprint.offsetX > 0}
                    canIncrease={
                      stackedFourthFootprint.offsetX <
                      unitMath.subtract(
                        stackedFourthFootprint.baseColumns,
                        stackedFourthFootprint.columns
                      )
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedFourthOffsetX: unitMath.subtract(
                          stackedFourthFootprint.offsetX,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedFourthOffsetX: unitMath.add(
                          stackedFourthFootprint.offsetX,
                          1
                        ),
                      })
                    }
                    decreaseLabel="Move fourth stacked bin left"
                    increaseLabel="Move fourth stacked bin right"
                  />
                ) : null}
                {stackedFourthFootprint.rows < stackedFourthFootprint.baseRows ? (
                  <Stepper
                    label="Fourth stacked offset down"
                    value={formatUnits(stackedFourthFootprint.offsetYMm)}
                    canDecrease={stackedFourthFootprint.offsetY > 0}
                    canIncrease={
                      stackedFourthFootprint.offsetY <
                      unitMath.subtract(
                        stackedFourthFootprint.baseRows,
                        stackedFourthFootprint.rows
                      )
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedFourthOffsetY: unitMath.subtract(
                          stackedFourthFootprint.offsetY,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedFourthOffsetY: unitMath.add(
                          stackedFourthFootprint.offsetY,
                          1
                        ),
                      })
                    }
                    decreaseLabel="Move fourth stacked bin up"
                    increaseLabel="Move fourth stacked bin down"
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
        {stackedFourthHeight !== undefined && !stackingBlocked ? (
          <div className="mt-3">
            <Stepper
              label="Fifth stacked bin"
              value={stackedFifthHeight !== undefined ? `${stackedFifthHeight}u` : "Off"}
              canDecrease={stackedFifthHeight !== undefined}
              canIncrease={
                stackedFifthHeight === undefined || stackedFifthHeight < stackedMax
              }
              onDecrease={() =>
                onChange({
                  ...bin,
                  stackedFifthHeight:
                    stackedFifthHeight === MIN_BIN_HEIGHT
                      ? undefined
                      : unitMath.subtract(stackedFifthHeight ?? MIN_BIN_HEIGHT, 1),
                  ...(stackedFifthHeight === MIN_BIN_HEIGHT
                    ? {
                        stackedFifthLabel: undefined,
                        stackedFifthColumns: undefined,
                        stackedFifthRows: undefined,
                        stackedFifthOffsetX: undefined,
                        stackedFifthOffsetY: undefined,
                      }
                    : {}),
                })
              }
              onIncrease={() =>
                onChange({
                  ...bin,
                  stackedFifthHeight:
                    stackedFifthHeight === undefined
                      ? MIN_BIN_HEIGHT
                      : unitMath.min(stackedMax, unitMath.add(stackedFifthHeight, 1)),
                })
              }
              decreaseLabel="Lower fifth stacked bin"
              increaseLabel="Taller fifth stacked bin"
            />
            <p className="mt-0.5 text-xs text-muted-foreground">
              {stackedFifthHintText}
            </p>
            {stackedFifthHeight !== undefined ? (
              <div className="mt-3">
                <BinContentsInput
                  value={bin.stackedFifthLabel ?? ""}
                  inputId={`bin-stacked-fifth-contents-${bin.id}`}
                  label="Fifth stacked bin contents"
                  hint="Printed on the fifth stacked bin's label."
                  onCommit={(label) =>
                    onChange({
                      ...bin,
                      stackedFifthLabel: label === "" ? undefined : label,
                    })
                  }
                />
              </div>
            ) : null}
            {stackedFifthHeight !== undefined ? (
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-3">
                {stackedFifthFootprint.baseColumns > 1 ? (
                  <Stepper
                    label="Fifth stacked width"
                    value={formatUnits(stackedFifthFootprint.width)}
                    canDecrease={stackedFifthFootprint.columns > 1}
                    canIncrease={
                      stackedFifthFootprint.columns < stackedFifthFootprint.baseColumns
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedFifthColumns: unitMath.subtract(
                          stackedFifthFootprint.columns,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedFifthColumns: unitMath.add(
                          stackedFifthFootprint.columns,
                          1
                        ),
                      })
                    }
                    decreaseLabel="Narrower fifth stacked bin"
                    increaseLabel="Wider fifth stacked bin"
                  />
                ) : null}
                {stackedFifthFootprint.baseRows > 1 ? (
                  <Stepper
                    label="Fifth stacked depth"
                    value={formatUnits(stackedFifthFootprint.depth)}
                    canDecrease={stackedFifthFootprint.rows > 1}
                    canIncrease={
                      stackedFifthFootprint.rows < stackedFifthFootprint.baseRows
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedFifthRows: unitMath.subtract(
                          stackedFifthFootprint.rows,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedFifthRows: unitMath.add(stackedFifthFootprint.rows, 1),
                      })
                    }
                    decreaseLabel="Shallower fifth stacked bin"
                    increaseLabel="Deeper fifth stacked bin"
                  />
                ) : null}
                {stackedFifthFootprint.columns < stackedFifthFootprint.baseColumns ? (
                  <Stepper
                    label="Fifth stacked offset across"
                    value={formatUnits(stackedFifthFootprint.offsetXMm)}
                    canDecrease={stackedFifthFootprint.offsetX > 0}
                    canIncrease={
                      stackedFifthFootprint.offsetX <
                      unitMath.subtract(
                        stackedFifthFootprint.baseColumns,
                        stackedFifthFootprint.columns
                      )
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedFifthOffsetX: unitMath.subtract(
                          stackedFifthFootprint.offsetX,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedFifthOffsetX: unitMath.add(
                          stackedFifthFootprint.offsetX,
                          1
                        ),
                      })
                    }
                    decreaseLabel="Move fifth stacked bin left"
                    increaseLabel="Move fifth stacked bin right"
                  />
                ) : null}
                {stackedFifthFootprint.rows < stackedFifthFootprint.baseRows ? (
                  <Stepper
                    label="Fifth stacked offset down"
                    value={formatUnits(stackedFifthFootprint.offsetYMm)}
                    canDecrease={stackedFifthFootprint.offsetY > 0}
                    canIncrease={
                      stackedFifthFootprint.offsetY <
                      unitMath.subtract(
                        stackedFifthFootprint.baseRows,
                        stackedFifthFootprint.rows
                      )
                    }
                    onDecrease={() =>
                      setStackedFootprint({
                        stackedFifthOffsetY: unitMath.subtract(
                          stackedFifthFootprint.offsetY,
                          1
                        ),
                      })
                    }
                    onIncrease={() =>
                      setStackedFootprint({
                        stackedFifthOffsetY: unitMath.add(
                          stackedFifthFootprint.offsetY,
                          1
                        ),
                      })
                    }
                    decreaseLabel="Move fifth stacked bin up"
                    increaseLabel="Move fifth stacked bin down"
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {foamSheet ? (
        <div className="mt-3">
          <Stepper
            label="Foam pocket depth"
            value={`${foamDepth} mm`}
            canDecrease={foamDepth > FOAM_POCKET_DEPTH_MIN_MM}
            canIncrease={foamDepth < FOAM_POCKET_DEPTH_MAX_MM}
            onDecrease={() =>
              onChange({
                ...bin,
                foamPocketDepthMm: unitMath.max(
                  FOAM_POCKET_DEPTH_MIN_MM,
                  unitMath.subtract(foamDepth, FOAM_POCKET_DEPTH_STEP_MM)
                ),
              })
            }
            onIncrease={() =>
              onChange({
                ...bin,
                foamPocketDepthMm: unitMath.min(
                  FOAM_POCKET_DEPTH_MAX_MM,
                  unitMath.add(foamDepth, FOAM_POCKET_DEPTH_STEP_MM)
                ),
              })
            }
            decreaseLabel="Shallower foam pocket"
            increaseLabel="Deeper foam pocket"
          />
          <p className="mt-0.5 text-xs text-muted-foreground">{foamHint}</p>
        </div>
      ) : null}
      {dividerCount > 0 && !holder ? (
        <div className="mt-3">
          <p className="text-[13px] font-medium">Divider positions</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Measured across the bin&apos;s short side, from {dividerReferenceEdge}.
          </p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-3">
            {dividerPositions.map((position, index) => {
              const lower =
                index === 0
                  ? DIVIDER_POSITION_MIN_FRACTION
                  : unitMath.add(
                      dividerPositions[index - 1],
                      DIVIDER_POSITION_MIN_GAP_FRACTION
                    );
              const upper =
                index === dividerPositions.length - 1
                  ? DIVIDER_POSITION_MAX_FRACTION
                  : unitMath.subtract(
                      dividerPositions[index + 1],
                      DIVIDER_POSITION_MIN_GAP_FRACTION
                    );
              return (
                <Stepper
                  key={index}
                  label={`Divider ${index + 1}`}
                  value={`${unitMath.round(unitMath.multiply(position, 100), 0)}%`}
                  canDecrease={unitMath.subtract(position, lower) > 0}
                  canIncrease={unitMath.subtract(upper, position) > 0}
                  onDecrease={() =>
                    setDividerPosition(
                      index,
                      unitMath.max(
                        lower,
                        unitMath.round(unitMath.subtract(position, 0.05), 2)
                      )
                    )
                  }
                  onIncrease={() =>
                    setDividerPosition(
                      index,
                      unitMath.min(
                        upper,
                        unitMath.round(unitMath.add(position, 0.05), 2)
                      )
                    )
                  }
                  decreaseLabel={`Divider ${index + 1} toward ${dividerReferenceEdge}`}
                  increaseLabel={`Divider ${index + 1} away from ${dividerReferenceEdge}`}
                />
              );
            })}
          </div>
        </div>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onRotate}>
          <RotateCw />
          Rotate
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={onDuplicate}>
          <Copy />
          Duplicate
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDelete}
          className="text-destructive hover:text-destructive"
        >
          <Trash2 />
          Delete
        </Button>
      </div>
    </section>
  );
};

export default BinDetails;
