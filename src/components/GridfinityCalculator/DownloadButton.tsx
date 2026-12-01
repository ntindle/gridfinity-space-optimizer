import React, { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trackFilesDownloaded } from "@/services/analytics";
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
  screws: boolean;
  scoop: boolean;
  vaseMode: boolean;
  connectors: boolean;
  stackBins: boolean;
  laserCut: boolean;
  laserThickness: number;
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
  screws,
  scoop,
  vaseMode,
  connectors,
  stackBins,
  laserCut,
  laserThickness,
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
        screws,
        scoop,
        vaseMode,
        connectors,
        stackBins,
        laserCut,
        laserThickness,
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
      title={
        laserCut
          ? "Every bin, baseplate, and spacer as STL files and ready-to-slice 3MF plates, plus to-scale SVG and DXF plans of the drawer and laser-cut bin panels"
          : "Every bin, baseplate, and spacer as STL files and ready-to-slice 3MF plates, plus to-scale SVG and DXF plans of the drawer"
      }
    >
      {busy ? (
        <LoaderCircle className="animate-spin motion-reduce:animate-none" />
      ) : (
        <Download />
      )}
      Download files
      <span className="sr-only">
        {laserCut
          ? " (STL, 3MF, SVG/DXF plans, and laser-cut panels, zipped)"
          : " (STL, 3MF, and SVG/DXF plans, zipped)"}
      </span>
    </Button>
  );
};

export default DownloadButton;
