import React, { useId, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { unitMath } from "@/services/unitMath";
import { drawerSizeMm, formatSize, parseDecimal } from "@/utils/format";
import {
  DRAWER_CORNERS,
  MAX_CORNER_CUTOUTS,
  validateCornerCutout,
} from "@/utils/cornerCutouts";
import type { CornerCutout, DrawerCorner, DrawerSize } from "@/types";

interface DrawerCornerCutoutsProps {
  cornerCutouts: CornerCutout[];
  setCornerCutouts: React.Dispatch<React.SetStateAction<CornerCutout[]>>;
  drawerSize: DrawerSize;
  useMm: boolean;
}

type Field = "width" | "depth";

const FIELDS: { field: Field; label: string }[] = [
  { field: "width", label: "Cutout width" },
  { field: "depth", label: "Cutout depth" },
];

const cornerLabel = (corner: DrawerCorner): string =>
  DRAWER_CORNERS.find((entry) => entry.corner === corner)?.label ?? corner;

const DrawerCornerCutouts: React.FC<DrawerCornerCutoutsProps> = ({
  cornerCutouts,
  setCornerCutouts,
  drawerSize,
  useMm,
}) => {
  const [corner, setCorner] = useState<DrawerCorner>("top-left");
  const [values, setValues] = useState<Record<Field, string>>({ width: "", depth: "" });
  const [error, setError] = useState<string | null>(null);
  const baseId = useId();
  const errorId = useId();
  const unit = useMm ? "mm" : "in";
  const unitName = useMm ? "mm" : "inches";
  const drawerMm = drawerSizeMm(drawerSize);
  const atCap = cornerCutouts.length >= MAX_CORNER_CUTOUTS;

  const toMm = (value: string): number =>
    unitMath.round(unitMath.convert(parseDecimal(value), useMm ? "mm" : "inch", "mm"), 2);

  const handleAdd = () => {
    const candidate: CornerCutout = {
      corner,
      width: toMm(values.width),
      depth: toMm(values.depth),
    };
    const problem = validateCornerCutout(candidate, drawerMm, cornerCutouts);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setCornerCutouts((prev) => [...prev, candidate]);
    setValues({ width: "", depth: "" });
  };

  const handleDelete = (target: DrawerCorner) =>
    setCornerCutouts((prev) => prev.filter((cutout) => cutout.corner !== target));

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-medium">Corner cutouts</h3>
        <p className="mt-0.5 text-[13px] leading-snug text-muted-foreground">
          Cut a corner off the drawer outline for sinks, pipes, or angled walls.
          Baseplates and spacers trim to the new edges, and bins keep out of the
          cut cells.
        </p>
      </div>
      {cornerCutouts.length > 0 ? (
        <ul className="space-y-1.5">
          {cornerCutouts.map((cutout, index) => (
            <li
              key={cutout.corner}
              className="flex items-center justify-between gap-3 rounded-md border border-input bg-card px-2.5 py-1.5"
            >
              <span className="min-w-0 text-[13px] leading-snug">
                {cornerLabel(cutout.corner)}
                <span className="text-muted-foreground">
                  {" "}
                  · {formatSize(cutout.width, cutout.depth, useMm)}
                </span>
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="shrink-0"
                aria-label={`Delete cutout ${index + 1}`}
                onClick={() => handleDelete(cutout.corner)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="space-y-1.5">
        <span id={`${baseId}-corner`} className="text-[13px] font-medium text-muted-foreground">
          Corner
        </span>
        <div role="group" aria-labelledby={`${baseId}-corner`} className="grid grid-cols-2 gap-1.5">
          {DRAWER_CORNERS.map(({ corner: option, label }) => {
            const selected = corner === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={selected}
                disabled={atCap}
                onClick={() => {
                  setCorner(option);
                  if (error) setError(null);
                }}
                className={cn(
                  "h-9 rounded-md border px-2.5 text-[13px] font-medium transition-colors duration-150 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-11",
                  selected
                    ? "border-brand bg-brand-soft text-foreground"
                    : "border-input bg-card text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {FIELDS.map(({ field, label }) => (
          <div key={field} className="min-w-0 space-y-1.5">
            <Label
              htmlFor={`${baseId}-${field}`}
              className="text-[13px] font-medium text-muted-foreground"
            >
              {label} <span className="sr-only">({unitName})</span>
            </Label>
            <div className="relative">
              <Input
                id={`${baseId}-${field}`}
                type="text"
                inputMode="decimal"
                enterKeyHint="done"
                autoComplete="off"
                value={values[field]}
                disabled={atCap}
                onChange={(e) => {
                  setValues((prev) => ({ ...prev, [field]: e.target.value }));
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAdd();
                }}
                onFocus={(e) => e.target.select()}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                className="pr-10 tabular-nums"
                placeholder="0"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground"
              >
                {unit}
              </span>
            </div>
          </div>
        ))}
      </div>
      {error ? (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}
      {atCap ? (
        <p className="text-[13px] text-muted-foreground">
          All four corners have cutouts. Delete one to change it.
        </p>
      ) : null}
      <Button type="button" variant="outline" size="sm" disabled={atCap} onClick={handleAdd}>
        <Plus />
        Add cutout
      </Button>
    </div>
  );
};

export default DrawerCornerCutouts;
