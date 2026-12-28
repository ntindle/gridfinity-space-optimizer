import React, { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trackDownloadError, trackFilesDownloaded } from "@/services/analytics";
import { nextPaint, saveFile } from "@/utils/download";
import { pluralize } from "@/utils/format";
import type { ExportRequest } from "@/utils/export/exportFiles";
import type { Bin, CornerCutout, DrawerSize, LayoutItem, Obstacle, PrinterSize } from "@/types";

interface DownloadButtonProps {
  layout: LayoutItem[];
  bins: Bin[];
  obstacles?: Obstacle[];
  cornerCutouts?: CornerCutout[];
  numDrawers: number;
  drawerSize: DrawerSize;
  useMm: boolean;
  printerName: string;
  printerSize: PrinterSize;
  testFit: boolean;
  labelTabs: boolean;
  dividerCount: number;
  lids: boolean;
  magnets: boolean;
  magnetDiameter: number;
  magnetThickness: number;
  screws: boolean;
  scoop: boolean;
  vaseMode: boolean;
  connectors: boolean;
  baseplateMagnets: boolean;
  baseplateScrews: boolean;
  stackBins: boolean;
  laserCut: boolean;
  laserThickness: number;
  foamSheet: boolean;
  foamThickness: number;
}

const DownloadButton: React.FC<DownloadButtonProps> = ({
  layout,
  bins,
  obstacles,
  cornerCutouts,
  numDrawers,
  drawerSize,
  useMm,
  printerName,
  printerSize,
  testFit,
  labelTabs,
  dividerCount,
  lids,
  magnets,
  magnetDiameter,
  magnetThickness,
  screws,
  scoop,
  vaseMode,
  connectors,
  baseplateMagnets,
  baseplateScrews,
  stackBins,
  laserCut,
  laserThickness,
  foamSheet,
  foamThickness,
}) => {
  const [busy, setBusy] = useState(false);

  const handleDownload = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const [{ createPrintFiles }] = await Promise.all([
        import("@/utils/export/exportFiles"),
        nextPaint(),
      ]);
      const request: ExportRequest = {
        layout,
        bins,
        obstacles,
        cornerCutouts,
        numDrawers,
        drawerSize,
        useMm,
        printerName,
        printerSize,
        testFit,
        labelTabs,
        dividerCount,
        lids,
        magnets,
        magnetDiameter,
        magnetThickness,
        screws,
        scoop,
        vaseMode,
        connectors,
        baseplateMagnets,
        baseplateScrews,
        stackBins,
        laserCut,
        laserThickness,
        foamSheet,
        foamThickness,
      };
      const bundle = createPrintFiles(request);
      saveFile(bundle.filename, bundle.data, "application/zip");
      trackFilesDownloaded(request, bundle);
      const skipped =
        bundle.skippedBins > 0
          ? ` ${pluralize(bundle.skippedBins, "bin")} with a problem ${bundle.skippedBins === 1 ? "was" : "were"} left out.`
          : "";
      toast.success(`Downloaded ${bundle.filename}`, {
        description: `${pluralize(bundle.parts, "part")} as STL files and ${pluralize(bundle.prints, "print")} as 3MF plates.${skipped}`,
      });
    } catch (error) {
      trackDownloadError(error);
      toast.error("Couldn't create the files", {
        description: error instanceof Error ? error.message : "Try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      size="sm"
      onClick={handleDownload}
      aria-busy={busy}
      data-tour="download"
      title={`Every bin, baseplate, and spacer as STL files and ready-to-slice 3MF plates, plus to-scale SVG and DXF plans of the drawer${laserCut ? " and laser-cut bin panels" : ""}${foamSheet ? " and a foam insert sheet template" : ""}`}
    >
      {busy ? (
        <LoaderCircle className="animate-spin motion-reduce:animate-none" />
      ) : (
        <Download />
      )}
      Download files
      <span className="sr-only">
        {` (STL, 3MF, SVG/DXF plans${laserCut ? ", laser-cut panels" : ""}${foamSheet ? ", and a foam insert sheet template" : ""}, zipped)`}
      </span>
    </Button>
  );
};

export default DownloadButton;
