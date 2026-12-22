import { unitMath } from "@/services/unitMath";
import { formatLength, formatSize, pluralize } from "@/utils/format";
import type { PrintPartSummary } from "@/utils/printParts";

export const buildPrintListText = (
  parts: PrintPartSummary[],
  options: { numDrawers: number; printerName: string; useMm: boolean }
): string => {
  const size = (part: PrintPartSummary): string =>
    `${formatSize(part.width, part.depth, options.useMm)} × ${formatLength(part.height, options.useMm)}`;
  return [
    `Print plan · ${pluralize(options.numDrawers, "drawer")} · ${options.printerName}`,
    ...parts.map((part) => `${part.count} × ${part.label} (${size(part)})`),
  ].join("\n");
};

const csvField = (value: string | number): string => {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const csvNumber = (value: number): string => String(unitMath.round(value, 2));

export const buildPrintListCsv = (
  parts: PrintPartSummary[],
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _options: { numDrawers: number; printerName: string }
): string =>
  [
    "part,count,width_mm,depth_mm,height_mm,kind,file_stem",
    ...parts.map((part) =>
      [
        csvField(part.label),
        csvField(part.count),
        csvNumber(part.width),
        csvNumber(part.depth),
        csvNumber(part.height),
        csvField(part.kind),
        csvField(part.stem),
      ].join(",")
    ),
  ].join("\r\n") + "\r\n";
