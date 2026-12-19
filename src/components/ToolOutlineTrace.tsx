import React, { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import CollapsibleCard from "@/components/CollapsibleCard";
import Stepper from "@/components/Stepper";
import { unitMath } from "@/services/unitMath";
import { saveFile } from "@/utils/download";
import {
  TOOL_HOLDER_DEPTH_STEP_MM,
  TOOL_HOLDER_MAX_DEPTH_MM,
  TOOL_HOLDER_MIN_DEPTH_MM,
  TOOL_OUTLINE_BLANK_HEIGHT,
  TOOL_OUTLINE_BLANK_WIDTH,
  TOOL_OUTLINE_MAX_DISTANCE_MM,
  TOOL_OUTLINE_MAX_POINTS,
  TOOL_OUTLINE_MIN_DISTANCE_MM,
  TOOL_AUTO_TRACE_DEFAULT_TOLERANCE,
  TOOL_AUTO_TRACE_MAX_DIMENSION,
  TOOL_AUTO_TRACE_MAX_TOLERANCE,
  TOOL_AUTO_TRACE_MIN_TOLERANCE,
  TOOL_OUTLINE_STORAGE_KEY,
  calibrationScaleMmPerPx,
  outlineAreaMm2,
  outlineBoundsMm,
  outlineSelfIntersects,
  parseToolOutline,
  sampleToolOutline,
  serializeToolOutline,
  toolHolderSize,
  toolOutlineDxf,
  toolOutlineExportable,
  toolOutlineSvg,
  type OutlinePoint,
  type ToolOutlineState,
} from "@/utils/toolOutline";

type TraceMode = "calibrate" | "trace" | "auto";

const formatMm = (value: number): string =>
  String(unitMath.round(value, 1)).replace(/\.0$/, "");

const ToolOutlineTrace: React.FC = () => {
  const [state, setState] = useState<ToolOutlineState>(() =>
    parseToolOutline(window.localStorage.getItem(TOOL_OUTLINE_STORAGE_KEY))
  );
  const [mode, setMode] = useState<TraceMode>(() =>
    state.calibration.points.length >= 2 ? "trace" : "calibrate"
  );
  const [photoBitmap, setPhotoBitmap] = useState<ImageBitmap | null>(null);
  const [photoSize, setPhotoSize] = useState<{ width: number; height: number } | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [distanceText, setDistanceText] = useState<string>(() =>
    String(state.calibration.distanceMm)
  );
  const photoBitmapRef = useRef<ImageBitmap | null>(null);
  const photoRequestRef = useRef(0);
  const autoTraceRequestRef = useRef(0);
  const photoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tolerance, setTolerance] = useState(
    TOOL_AUTO_TRACE_DEFAULT_TOLERANCE
  );
  const [autoUndoPoints, setAutoUndoPoints] = useState<OutlinePoint[] | null>(
    null
  );
  const [autoTracing, setAutoTracing] = useState(false);
  const photoInputId = useId();
  const distanceInputId = useId();
  const toleranceInputId = useId();

  useEffect(() => {
    window.localStorage.setItem(
      TOOL_OUTLINE_STORAGE_KEY,
      serializeToolOutline(state)
    );
  }, [state]);

  useEffect(
    () => () => {
      photoBitmapRef.current?.close();
    },
    []
  );

  useEffect(() => {
    const canvas = photoCanvasRef.current;
    if (!canvas || !photoBitmap) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(photoBitmap, 0, 0, canvas.width, canvas.height);
  }, [photoBitmap]);

  const scale = calibrationScaleMmPerPx(state.calibration);
  const bounds = scale === null ? null : outlineBoundsMm(state.points, scale);
  const area = scale === null ? null : outlineAreaMm2(state.points, scale);
  const selfIntersects = outlineSelfIntersects(state.points);
  const exportable = toolOutlineExportable(state);
  const canvasWidth = photoSize?.width ?? TOOL_OUTLINE_BLANK_WIDTH;
  const canvasHeight = photoSize?.height ?? TOOL_OUTLINE_BLANK_HEIGHT;
  const markerRadius = unitMath.max(3, unitMath.divide(canvasWidth, 160));

  const invalidateAutoTrace = () => {
    autoTraceRequestRef.current = unitMath.add(autoTraceRequestRef.current, 1);
  };

  const handlePhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (typeof createImageBitmap !== "function") {
      setPhotoError("This browser cannot display a photo here. You can still trace on the blank canvas.");
      return;
    }
    const request = unitMath.add(photoRequestRef.current, 1);
    photoRequestRef.current = request;
    invalidateAutoTrace();
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      if (photoRequestRef.current !== request) {
        bitmap.close();
        return;
      }
      photoBitmapRef.current?.close();
      photoBitmapRef.current = bitmap;
      setPhotoError(null);
      setAutoUndoPoints(null);
      setPhotoSize({ width: bitmap.width, height: bitmap.height });
      setPhotoBitmap(bitmap);
    } catch {
      if (photoRequestRef.current === request) {
        setPhotoError("That photo could not be read. Try a different image file.");
      }
    }
  };

  const handleCanvasClick = (event: React.MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const point: OutlinePoint = {
      x: unitMath.round(
        unitMath.multiply(
          unitMath.divide(unitMath.subtract(event.clientX, rect.left), rect.width),
          canvasWidth
        ),
        1
      ),
      y: unitMath.round(
        unitMath.multiply(
          unitMath.divide(unitMath.subtract(event.clientY, rect.top), rect.height),
          canvasHeight
        ),
        1
      ),
    };
    if (mode === "auto") {
      void handleAutoTrace(point);
      return;
    }
    if (mode === "calibrate") {
      setState((previous) => {
        const existing = previous.calibration.points;
        if (
          existing.length === 1 &&
          existing[0].x === point.x &&
          existing[0].y === point.y
        ) {
          return previous;
        }
        return {
          ...previous,
          calibration: {
            ...previous.calibration,
            points: existing.length >= 2 ? [point] : [...existing, point],
          },
        };
      });
      return;
    }
    setState((previous) => {
      if (previous.points.length >= TOOL_OUTLINE_MAX_POINTS) return previous;
      const last = previous.points[previous.points.length - 1];
      if (last && last.x === point.x && last.y === point.y) return previous;
      const first = previous.points[0];
      if (
        previous.points.length >= 3 &&
        first &&
        first.x === point.x &&
        first.y === point.y
      ) {
        return previous;
      }
      return { ...previous, points: [...previous.points, point] };
    });
    invalidateAutoTrace();
    setAutoUndoPoints(null);
  };

  const handleAutoTrace = async (point: OutlinePoint) => {
    const bitmap = photoBitmapRef.current;
    if (!bitmap || !photoSize) {
      toast.error("Add a photo first", {
        description:
          "Auto-trace works from a photo of the tool. Add one above, then click inside the tool.",
      });
      return;
    }
    if (autoTracing) return;
    invalidateAutoTrace();
    const request = autoTraceRequestRef.current;
    setAutoTracing(true);
    try {
      const traceScale = unitMath.min(
        1,
        unitMath.divide(
          TOOL_AUTO_TRACE_MAX_DIMENSION,
          unitMath.max(photoSize.width, photoSize.height)
        )
      );
      const traceWidth = unitMath.max(
        1,
        unitMath.round(unitMath.multiply(photoSize.width, traceScale))
      );
      const traceHeight = unitMath.max(
        1,
        unitMath.round(unitMath.multiply(photoSize.height, traceScale))
      );
      const canvas = document.createElement("canvas");
      canvas.width = traceWidth;
      canvas.height = traceHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) {
        throw new Error("canvas unavailable");
      }
      context.drawImage(bitmap, 0, 0, traceWidth, traceHeight);
      const imageData = context.getImageData(0, 0, traceWidth, traceHeight);
      const { autoTraceOutline } = await import("@/utils/toolAutoTrace");
      if (autoTraceRequestRef.current !== request) return;
      const result = autoTraceOutline(
        { data: imageData.data, width: traceWidth, height: traceHeight },
        {
          x: unitMath.multiply(
            point.x,
            unitMath.divide(traceWidth, photoSize.width)
          ),
          y: unitMath.multiply(
            point.y,
            unitMath.divide(traceHeight, photoSize.height)
          ),
        },
        tolerance
      );
      if (result.ok === false) {
        const descriptions = {
          "too-large":
            "That click flooded most of the photo, so it looks like background. Click inside the tool, or lower the tolerance and click again. Your existing outline is unchanged.",
          "too-small":
            "That spot matched almost nothing. Click inside the tool, or raise the tolerance and click again. Your existing outline is unchanged.",
          degenerate:
            "No outline could be traced there. Auto-trace works best when the tool stands out from a plain, contrasting background; tracing by hand still works. Your existing outline is unchanged.",
        } as const;
        toast.error("Couldn't auto-trace that click", {
          description: descriptions[result.reason],
        });
        return;
      }
      const points = result.points.map((traced) => ({
        x: unitMath.round(
          unitMath.multiply(
            traced.x,
            unitMath.divide(photoSize.width, traceWidth)
          ),
          1
        ),
        y: unitMath.round(
          unitMath.multiply(
            traced.y,
            unitMath.divide(photoSize.height, traceHeight)
          ),
          1
        ),
      }));
      setAutoUndoPoints((previous) => previous ?? state.points);
      setState((previous) => ({ ...previous, points }));
      toast.success(`Auto-traced ${points.length} outline points`, {
        description:
          "Adjust the tolerance and click inside the tool again if it grabbed too much or too little.",
      });
    } catch {
      toast.error("Couldn't auto-trace that click", {
        description:
          "The auto-tracer could not run on this photo. Tracing by hand still works, and your existing outline is unchanged.",
      });
    } finally {
      setAutoTracing(false);
    }
  };

  const handleUndo = () => {
    if (mode === "auto" && autoUndoPoints !== null) {
      const restored = autoUndoPoints;
      setAutoUndoPoints(null);
      setState((previous) => ({ ...previous, points: restored }));
      return;
    }
    invalidateAutoTrace();
    setAutoUndoPoints(null);
    setState((previous) =>
      mode === "calibrate"
        ? {
            ...previous,
            calibration: {
              ...previous.calibration,
              points: previous.calibration.points.slice(0, -1),
            },
          }
        : { ...previous, points: previous.points.slice(0, -1) }
    );
  };

  const handleSample = () => {
    invalidateAutoTrace();
    const sample = sampleToolOutline();
    setState((previous) => ({
      ...sample,
      holderDepthMm: previous.holderDepthMm,
    }));
    setDistanceText(String(sample.calibration.distanceMm));
    setAutoUndoPoints(null);
    setMode("trace");
  };

  const downloadSvg = () => {
    const svg = toolOutlineSvg(state);
    if (svg) saveFile("tool-outline.svg", svg, "image/svg+xml");
  };

  const downloadDxf = () => {
    const dxf = toolOutlineDxf(state);
    if (dxf) saveFile("tool-outline.dxf", dxf, "application/dxf");
  };

  const downloadHolder = async () => {
    try {
      const { toolHolderStl } = await import("@/utils/export/toolHolderMesh");
      const stl = toolHolderStl(state);
      if (!stl) {
        toast.error("Couldn't create the holder STL", {
          description:
            "This outline could not be turned into a holder. Adjust the outline points and try again.",
        });
        return;
      }
      saveFile("tool-holder.stl", stl, "model/stl");
    } catch {
      toast.error("Couldn't create the holder STL", {
        description: "The holder generator could not load. Try again.",
      });
    }
  };

  const holder = exportable ? toolHolderSize(state) : null;

  const readout =
    bounds !== null && area !== null
      ? `${state.points.length} outline points · ${formatMm(bounds.widthMm)} × ${formatMm(bounds.heightMm)} mm · area ${formatMm(area)} mm²${
          holder
            ? ` · holder ${holder.columns}×${holder.rows} cells · ${formatMm(holder.widthMm)}×${formatMm(holder.depthMm)}×${formatMm(holder.heightMm)} mm`
            : ""
        }`
      : `${state.points.length} outline points · add two calibration points and their real distance to see millimetre sizes`;

  return (
    <CollapsibleCard
      title="Trace a tool outline"
      summary={
        bounds
          ? `${formatMm(bounds.widthMm)} × ${formatMm(bounds.heightMm)} mm`
          : "Photo to SVG/DXF"
      }
      defaultOpen={false}
    >
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Trace an odd-shaped tool by hand, or auto-trace it by clicking
          inside it on the photo, and download its true-size outline
          for a foam pocket or laser cut, or a printable holder tray sized to
          whole Gridfinity cells with a flat bottom and no stacking foot or
          lip. Trace about 1 mm outside the tool so it drops into the pocket
          with clearance. Your photo stays on this device: it
          is never uploaded or saved, so re-add it if you want to adjust the
          trace later. Only the outline points, calibration, and holder depth are saved here.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor={photoInputId}>Tool photo (optional)</Label>
          <Input
            id={photoInputId}
            type="file"
            accept="image/*"
            onChange={handlePhoto}
            className="max-w-64"
          />
          <Button type="button" variant="outline" size="sm" onClick={handleSample}>
            Load sample outline
          </Button>
        </div>
        {photoError ? (
          <p aria-live="polite" className="text-sm text-destructive">
            {photoError}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={mode === "calibrate" ? "default" : "outline"}
            size="sm"
            aria-pressed={mode === "calibrate"}
            onClick={() => setMode("calibrate")}
          >
            Calibrate
          </Button>
          <Button
            type="button"
            variant={mode === "trace" ? "default" : "outline"}
            size="sm"
            aria-pressed={mode === "trace"}
            onClick={() => setMode("trace")}
          >
            Trace outline
          </Button>
          <Button
            type="button"
            variant={mode === "auto" ? "default" : "outline"}
            size="sm"
            aria-pressed={mode === "auto"}
            onClick={() => setMode("auto")}
          >
            Auto-trace
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleUndo}
            disabled={
              mode === "calibrate"
                ? state.calibration.points.length === 0
                : state.points.length === 0 && autoUndoPoints === null
            }
          >
            {mode === "auto" && autoUndoPoints !== null
              ? "Undo auto-trace"
              : "Undo point"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              invalidateAutoTrace();
              setAutoUndoPoints(null);
              setState((previous) => ({ ...previous, points: [] }));
            }}
            disabled={state.points.length === 0}
          >
            Clear outline
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          {mode === "calibrate"
            ? "Calibrate: click two points on the photo a known distance apart, then enter that distance."
            : mode === "auto"
              ? "Auto-trace: click inside the tool and its outline is traced from the photo on this device. It works best when the tool stands out from a plain, contrasting background. If it grabs too much or too little, adjust the tolerance and click again; tracing by hand remains the fallback. Auto-trace follows the tool's exact edge with no clearance, so the pocket will be an exact fit — trace by hand about 1 mm outside the tool if you want clearance."
              : "Trace: click around the edge of the tool to place outline points. The outline closes back to the first point."}
        </p>
        {mode === "auto" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor={toleranceInputId}>Auto-trace tolerance</Label>
            <input
              id={toleranceInputId}
              type="range"
              min={TOOL_AUTO_TRACE_MIN_TOLERANCE}
              max={TOOL_AUTO_TRACE_MAX_TOLERANCE}
              step={1}
              value={tolerance}
              onChange={(event) => setTolerance(Number(event.target.value))}
              className="w-40"
            />
            <span className="text-sm tabular-nums">{tolerance}</span>
            {autoTracing ? (
              <span aria-live="polite" className="text-sm text-muted-foreground">
                Tracing…
              </span>
            ) : null}
          </div>
        ) : null}
        <div
          className="relative w-full overflow-hidden rounded-md border bg-muted/40"
          style={{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }}
        >
          {photoBitmap && photoSize ? (
            <canvas
              ref={photoCanvasRef}
              role="img"
              aria-label="Your tool, for tracing its outline"
              width={unitMath.round(
                unitMath.multiply(
                  photoSize.width,
                  unitMath.min(
                    1,
                    unitMath.divide(
                      1600,
                      unitMath.max(photoSize.width, photoSize.height)
                    )
                  )
                )
              )}
              height={unitMath.round(
                unitMath.multiply(
                  photoSize.height,
                  unitMath.min(
                    1,
                    unitMath.divide(
                      1600,
                      unitMath.max(photoSize.width, photoSize.height)
                    )
                  )
                )
              )}
              className="absolute inset-0 h-full w-full"
            />
          ) : null}
          <svg
            viewBox={`0 0 ${canvasWidth} ${canvasHeight}`}
            className="absolute inset-0 h-full w-full cursor-crosshair touch-manipulation"
            role="img"
            aria-label={
              mode === "calibrate"
                ? "Calibration canvas. Click two points a known distance apart."
                : mode === "auto"
                  ? "Auto-trace canvas. Click inside the tool to trace its outline."
                  : "Outline canvas. Click around the tool to place outline points."
            }
            onClick={handleCanvasClick}
          >
            {state.points.length > 1 ? (
              <polyline
                points={[...state.points, state.points[0]]
                  .map((point) => `${point.x},${point.y}`)
                  .join(" ")}
                fill="none"
                stroke="currentColor"
                strokeWidth={unitMath.divide(markerRadius, 2)}
                className="text-primary"
              />
            ) : null}
            {state.calibration.points.length > 1 ? (
              <line
                x1={state.calibration.points[0].x}
                y1={state.calibration.points[0].y}
                x2={state.calibration.points[1].x}
                y2={state.calibration.points[1].y}
                stroke="currentColor"
                strokeWidth={unitMath.divide(markerRadius, 2)}
                strokeDasharray={`${markerRadius} ${markerRadius}`}
                className="text-destructive"
              />
            ) : null}
            {state.points.map((point, index) => (
              <circle
                key={`outline-${index}`}
                cx={point.x}
                cy={point.y}
                r={markerRadius}
                fill="currentColor"
                className="text-primary"
              />
            ))}
            {state.calibration.points.map((point, index) => (
              <circle
                key={`calibration-${index}`}
                cx={point.x}
                cy={point.y}
                r={markerRadius}
                fill="currentColor"
                className="text-destructive"
              />
            ))}
          </svg>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor={distanceInputId}>Calibration distance (mm)</Label>
          <Input
            id={distanceInputId}
            type="number"
            min={TOOL_OUTLINE_MIN_DISTANCE_MM}
            max={TOOL_OUTLINE_MAX_DISTANCE_MM}
            step="any"
            value={distanceText}
            onChange={(event) => {
              setDistanceText(event.target.value);
              const parsed = Number(event.target.value);
              if (event.target.value.trim() !== "" && Number.isFinite(parsed) && parsed > 0) {
                setState((previous) => ({
                  ...previous,
                  calibration: {
                    ...previous.calibration,
                    distanceMm: unitMath.min(
                      TOOL_OUTLINE_MAX_DISTANCE_MM,
                      unitMath.max(TOOL_OUTLINE_MIN_DISTANCE_MM, parsed)
                    ),
                  },
                }));
              }
            }}
            onBlur={() => setDistanceText(String(state.calibration.distanceMm))}
            className="w-28"
          />
        </div>
        <p aria-live="polite" className="text-sm tabular-nums">
          {readout}
          {selfIntersects
            ? " · This outline crosses itself, so downloads are off until you fix the crossing points."
            : ""}
          {state.points.length > 0 && state.points.length < 3
            ? " · Place at least 3 outline points to download."
            : ""}
          {state.points.length >= 3 && scale !== null && !selfIntersects && !exportable
            ? " · This outline has no area yet, so downloads are off. Place points around the shape, not in a straight line."
            : ""}
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <Stepper
            label="Holder depth"
            value={`${formatMm(state.holderDepthMm)} mm`}
            canDecrease={state.holderDepthMm > TOOL_HOLDER_MIN_DEPTH_MM}
            canIncrease={state.holderDepthMm < TOOL_HOLDER_MAX_DEPTH_MM}
            onDecrease={() =>
              setState((previous) => ({
                ...previous,
                holderDepthMm: unitMath.max(
                  TOOL_HOLDER_MIN_DEPTH_MM,
                  unitMath.subtract(
                    previous.holderDepthMm,
                    TOOL_HOLDER_DEPTH_STEP_MM
                  )
                ),
              }))
            }
            onIncrease={() =>
              setState((previous) => ({
                ...previous,
                holderDepthMm: unitMath.min(
                  TOOL_HOLDER_MAX_DEPTH_MM,
                  unitMath.add(previous.holderDepthMm, TOOL_HOLDER_DEPTH_STEP_MM)
                ),
              }))
            }
            decreaseLabel="Shallower holder"
            increaseLabel="Deeper holder"
          />
          <Button type="button" size="sm" onClick={downloadSvg} disabled={!exportable}>
            Download SVG
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={downloadDxf}
            disabled={!exportable}
          >
            Download DXF
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={downloadHolder}
            disabled={!exportable}
          >
            Download holder STL
          </Button>
        </div>
      </div>
    </CollapsibleCard>
  );
};

export default ToolOutlineTrace;
