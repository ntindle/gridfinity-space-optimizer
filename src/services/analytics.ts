import type { CaptureResult, PostHog, PostHogConfig } from "posthog-js/dist/module.slim";
import { unitMath } from "@/services/unitMath";
import { drawerSizeMm } from "@/utils/format";
import { CUSTOM_PRINTER_LABEL, SHARE_PARAM, parseShareParam } from "@/utils/shareLayout";
import type { GridfinitySettings } from "@/hooks/useGridfinitySettings";
import type { ExportBundle, ExportRequest } from "@/utils/export/exportFiles";
import type { SavedLayoutSnapshot } from "@/utils/savedLayouts";
import type { Bin } from "@/types";

export const POSTHOG_KEY_META = "posthog-key";
export const POSTHOG_HOST_META = "posthog-host";
export const DEFAULT_POSTHOG_HOST = "https://us.i.posthog.com";
export const FALLBACK_POSTHOG_HOST = DEFAULT_POSTHOG_HOST;
export const POSTHOG_PROBE_TIMEOUT_MS = 3000;
export const LAYOUT_EDIT_INTERVAL_MS = 2000;
export const MAX_QUEUED_EVENTS = 100;

export type ExportFormat = "stl" | "3mf" | "dxf" | "svg" | "json" | "step" | "csv";

export type DownloadErrorKind = "timeout" | "aborted" | "failed";

export type DownloadErrorFormat = ExportFormat | "zip";

export type LayoutChange =
  | "drawer_size"
  | "printer"
  | "grid"
  | "drawer_count"
  | "bin_options"
  | "bins"
  | "obstacles"
  | "corner_cutouts";

export type LayoutSource = "saved" | "share_link" | "example" | "import";

export type LayoutSummary = {
  drawer_width_mm: number;
  drawer_depth_mm: number;
  units: "in" | "mm";
  printer: string;
  drawers: number;
  bins: number;
};

export type DownloadSummary = LayoutSummary & {
  baseplates: number;
  spacers: number;
  parts: number;
  prints: number;
  skipped_bins: number;
  formats: ExportFormat[];
  test_fit: boolean;
  label_tabs: boolean;
  dividers: number;
  lids: boolean;
  magnets: boolean;
  screws: boolean;
  scoop: boolean;
  vase_mode: boolean;
  connectors: boolean;
  baseplate_magnets: boolean;
  baseplate_screws: boolean;
  stack_bins: boolean;
  laser_cut: boolean;
  foam_sheet: boolean;
};

type NoProperties = Record<never, never>;

export type AnalyticsEvents = {
  layout_created: { change: LayoutChange };
  layout_edited: { change: LayoutChange };
  bins_added: { count: number; total: number };
  preview_3d_opened: NoProperties;
  layout_saved: LayoutSummary;
  layout_loaded: LayoutSummary & { source: LayoutSource };
  layout_shared: LayoutSummary;
  share_copied: NoProperties;
  share_opened: NoProperties;
  example_selected: { example: string };
  preset_selected: { preset: string };
  export_format_selected: { format: ExportFormat };
  download_error: { format: DownloadErrorFormat; error: DownloadErrorKind };
  pwa_installed: NoProperties;
  pwa_offline_state: { online: boolean };
  files_downloaded: DownloadSummary;
  labels_printed: { labels: number; style: string };
  slant_quote_started: { parts: number; part_types: number };
  slant_quote_received: { shipping_options: number; quote_groups: number };
  slant_checkout_clicked: NoProperties;
};

export type AnalyticsEvent = keyof AnalyticsEvents;

type EventArgs<E extends AnalyticsEvent> = [keyof AnalyticsEvents[E]] extends [never]
  ? []
  : [AnalyticsEvents[E]];

type LayoutSummarySource = Pick<
  SavedLayoutSnapshot,
  "drawerSize" | "useMm" | "selectedPrinter" | "numDrawers" | "bins"
>;

type Status = "idle" | "off" | "loading" | "on";

interface QueuedEvent {
  event: AnalyticsEvent;
  properties: object;
}

type PrivacySignals = {
  msDoNotTrack?: string;
  globalPrivacyControl?: boolean;
};

let status: Status = "idle";
let client: PostHog | null = null;
const queue: QueuedEvent[] = [];
let userHasInteracted = false;
let layoutCreated = false;
let applyingLoadedLayout = false;
let pwaTracking = false;
const nextLayoutEditAt = new Map<LayoutChange, number>();

const collecting = (): boolean => status === "loading" || status === "on";

const readMeta = (name: string): string =>
  document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content.trim() ?? "";

const isYesLike = (value: unknown): boolean =>
  value === true || value === 1 || (typeof value === "string" && /^(1|yes|true)$/i.test(value));

const visitorDeclinedTracking = (): boolean => {
  const signals = navigator as Navigator & PrivacySignals;
  const legacyDoNotTrack = (window as Window & { doNotTrack?: string }).doNotTrack;
  return [
    signals.doNotTrack,
    signals.msDoNotTrack,
    legacyDoNotTrack,
    signals.globalPrivacyControl,
  ].some(isYesLike);
};

const isAutomatedBrowser = (): boolean => navigator.webdriver === true;

const withoutSharePayload = (value: unknown): unknown => {
  if (typeof value !== "string" || !value.includes(`${SHARE_PARAM}=`)) return value;
  try {
    const url = new URL(value);
    if (!url.searchParams.has(SHARE_PARAM)) return value;
    url.searchParams.delete(SHARE_PARAM);
    return url.toString();
  } catch {
    return value;
  }
};

const stripSharePayload = (event: CaptureResult): CaptureResult => ({
  ...event,
  properties: Object.fromEntries(
    Object.entries(event.properties ?? {}).map(([key, value]) => [key, withoutSharePayload(value)])
  ),
});

const posthogConfig = (apiHost: string): Partial<PostHogConfig> => ({
  api_host: apiHost,
  cookieless_mode: "always",
  persistence: "memory",
  person_profiles: "never",
  respect_dnt: true,
  capture_pageview: true,
  capture_pageleave: true,
  autocapture: false,
  rageclick: false,
  capture_dead_clicks: false,
  capture_heatmaps: false,
  capture_performance: false,
  disable_session_recording: true,
  disable_surveys: true,
  disable_external_dependency_loading: true,
  advanced_disable_flags: true,
  mask_personal_data_properties: true,
  before_send: stripSharePayload,
});

const send = (event: AnalyticsEvent, properties: object): void => {
  try {
    client?.capture(event, { ...properties });
  } catch {
    status = "off";
  }
};

export function track<E extends AnalyticsEvent>(event: E, ...args: EventArgs<E>): void {
  const properties: object = args[0] ?? {};
  if (status === "loading") {
    if (queue.length < MAX_QUEUED_EVENTS) queue.push({ event, properties });
    return;
  }
  if (status === "on") send(event, properties);
}

const printerLabel = (printer: string): string =>
  printer.toLowerCase() === CUSTOM_PRINTER_LABEL.toLowerCase() ? CUSTOM_PRINTER_LABEL : printer;

export const layoutSummary = (layout: LayoutSummarySource): LayoutSummary => {
  const drawer = drawerSizeMm(layout.drawerSize);
  return {
    drawer_width_mm: unitMath.round(drawer.width, 0),
    drawer_depth_mm: unitMath.round(drawer.height, 0),
    units: layout.useMm ? "mm" : "in",
    printer: printerLabel(layout.selectedPrinter),
    drawers: layout.numDrawers,
    bins: layout.bins.length,
  };
};

export const trackLayoutChange = (change: LayoutChange): void => {
  if (!collecting() || !userHasInteracted || applyingLoadedLayout) return;
  const now = Date.now();
  if (layoutCreated && now < (nextLayoutEditAt.get(change) ?? 0)) return;
  nextLayoutEditAt.set(change, unitMath.add(now, LAYOUT_EDIT_INTERVAL_MS));
  if (layoutCreated) {
    track("layout_edited", { change });
    return;
  }
  layoutCreated = true;
  track("layout_created", { change });
};

export const trackLayoutLoaded = (source: LayoutSource, layout: LayoutSummarySource): void => {
  if (!collecting()) return;
  track("layout_loaded", { ...layoutSummary(layout), source });
  applyingLoadedLayout = true;
  window.setTimeout(() => {
    applyingLoadedLayout = false;
  }, 0);
};

export const trackBinsCommitted = (previous: readonly Bin[], next: readonly Bin[]): void => {
  if (!collecting()) return;
  const existing = new Set(previous.map((bin) => bin.id));
  const added = next.filter((bin) => !existing.has(bin.id)).length;
  if (added > 0) track("bins_added", { count: added, total: next.length });
  trackLayoutChange("bins");
};

export const exportFormats = (bundle: Pick<ExportBundle, "parts" | "prints">): ExportFormat[] => {
  const formats: ExportFormat[] = [];
  if (bundle.parts > 0) formats.push("stl");
  if (bundle.prints > 0) formats.push("3mf");
  formats.push("dxf", "svg");
  if (bundle.parts > 0) formats.push("step");
  return formats;
};

export const trackFilesDownloaded = (
  request: ExportRequest,
  bundle: Pick<ExportBundle, "parts" | "prints" | "skippedBins">
): void => {
  const spacers = request.layout.filter((item) => item.type === "spacer").length;
  const baseplates = unitMath.subtract(request.layout.length, spacers);
  track("files_downloaded", {
    ...layoutSummary({ ...request, selectedPrinter: request.printerName }),
    baseplates: unitMath.multiply(baseplates, request.numDrawers),
    spacers: unitMath.multiply(spacers, request.numDrawers),
    parts: bundle.parts,
    prints: bundle.prints,
    skipped_bins: bundle.skippedBins,
    formats: exportFormats(bundle),
    test_fit: Boolean(request.testFit),
    label_tabs: Boolean(request.labelTabs),
    dividers: request.dividerCount ?? 0,
    lids: Boolean(request.lids),
    magnets: Boolean(request.magnets),
    screws: Boolean(request.screws),
    scoop: Boolean(request.scoop),
    vase_mode: Boolean(request.vaseMode),
    connectors: Boolean(request.connectors),
    baseplate_magnets: Boolean(request.baseplateMagnets),
    baseplate_screws: Boolean(request.baseplateScrews),
    stack_bins: Boolean(request.stackBins),
    laser_cut: Boolean(request.laserCut),
    foam_sheet: Boolean(request.foamSheet),
  });
};

const classifyDownloadError = (error: unknown): DownloadErrorKind => {
  const name = error instanceof Error ? error.name : "";
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (name === "AbortError" || /abort/i.test(message)) return "aborted";
  if (/timeout|timed out/i.test(message)) return "timeout";
  return "failed";
};

export const trackDownloadError = (
  error: unknown,
  format: DownloadErrorFormat = "zip"
): void => {
  if (!collecting()) return;
  track("download_error", { format, error: classifyDownloadError(error) });
};

const trackedSetter =
  <T>(setter: (value: T) => void, current: T, change: LayoutChange) =>
  (value: T): void => {
    if (typeof value === "function" || !Object.is(value, current)) trackLayoutChange(change);
    setter(value);
  };

export const withLayoutTracking = (settings: GridfinitySettings): GridfinitySettings => {
  if (!collecting()) return settings;
  return {
    ...settings,
    setDrawerSize: trackedSetter(settings.setDrawerSize, settings.drawerSize, "drawer_size"),
    setSelectedPrinter: trackedSetter(settings.setSelectedPrinter, settings.selectedPrinter, "printer"),
    setCustomPrinterSize: trackedSetter(
      settings.setCustomPrinterSize,
      settings.customPrinterSize,
      "printer"
    ),
    setUseHalfSize: trackedSetter(settings.setUseHalfSize, settings.useHalfSize, "grid"),
    setPreferHalfSize: trackedSetter(settings.setPreferHalfSize, settings.preferHalfSize, "grid"),
    setPreferUniformBaseplates: trackedSetter(
      settings.setPreferUniformBaseplates,
      settings.preferUniformBaseplates,
      "grid"
    ),
    setNumDrawers: trackedSetter(settings.setNumDrawers, settings.numDrawers, "drawer_count"),
    setObstacles: trackedSetter(settings.setObstacles, settings.obstacles, "obstacles"),
    setCornerCutouts: trackedSetter(settings.setCornerCutouts, settings.cornerCutouts, "corner_cutouts"),
    setLabelTabs: trackedSetter(settings.setLabelTabs, settings.labelTabs, "bin_options"),
    setDividerCount: trackedSetter(settings.setDividerCount, settings.dividerCount, "bin_options"),
    setLids: trackedSetter(settings.setLids, settings.lids, "bin_options"),
    setMagnets: trackedSetter(settings.setMagnets, settings.magnets, "bin_options"),
    setMagnetDiameter: trackedSetter(settings.setMagnetDiameter, settings.magnetDiameter, "bin_options"),
    setMagnetThickness: trackedSetter(settings.setMagnetThickness, settings.magnetThickness, "bin_options"),
    setScrews: trackedSetter(settings.setScrews, settings.screws, "bin_options"),
    setScoop: trackedSetter(settings.setScoop, settings.scoop, "bin_options"),
    setVaseMode: trackedSetter(settings.setVaseMode, settings.vaseMode, "bin_options"),
    setConnectors: trackedSetter(settings.setConnectors, settings.connectors, "bin_options"),
    setBaseplateMagnets: trackedSetter(
      settings.setBaseplateMagnets,
      settings.baseplateMagnets,
      "bin_options"
    ),
    setBaseplateScrews: trackedSetter(
      settings.setBaseplateScrews,
      settings.baseplateScrews,
      "bin_options"
    ),
    setStackBins: trackedSetter(settings.setStackBins, settings.stackBins, "bin_options"),
    setSpacerless: trackedSetter(settings.setSpacerless, settings.spacerless, "bin_options"),
    setLaserCut: trackedSetter(settings.setLaserCut, settings.laserCut, "bin_options"),
    setLaserThickness: trackedSetter(settings.setLaserThickness, settings.laserThickness, "bin_options"),
    setFoamSheet: trackedSetter(settings.setFoamSheet, settings.foamSheet, "bin_options"),
    setFoamThickness: trackedSetter(settings.setFoamThickness, settings.foamThickness, "bin_options"),
  };
};

const watchForFirstInput = (): void => {
  const markInteracted = () => {
    userHasInteracted = true;
    window.removeEventListener("pointerdown", markInteracted, true);
    window.removeEventListener("keydown", markInteracted, true);
  };
  window.addEventListener("pointerdown", markInteracted, true);
  window.addEventListener("keydown", markInteracted, true);
};

const trackSharedLayoutVisit = (): void => {
  const shared = parseShareParam(window.location.search);
  if (shared) {
    track("share_opened");
    trackLayoutLoaded("share_link", shared);
  }
};

export const initPwaTracking = (): void => {
  if (pwaTracking) return;
  pwaTracking = true;
  window.addEventListener("appinstalled", () => track("pwa_installed"));
  window.addEventListener("online", () => track("pwa_offline_state", { online: true }));
  window.addEventListener("offline", () => track("pwa_offline_state", { online: false }));
};

const probePosthogHost = async (host: string): Promise<boolean> => {
  if (typeof fetch !== "function") return true;
  const base = host.startsWith("/") ? `${window.location.origin}${host}` : host;
  const url = new URL("static/array.js", base.endsWith("/") ? base : `${base}/`).toString();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), POSTHOG_PROBE_TIMEOUT_MS);
  try {
    await fetch(url, { method: "HEAD", mode: "no-cors", cache: "no-store", signal: controller.signal });
    return true;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
};

export const initAnalytics = async (): Promise<void> => {
  if (status !== "idle") return;
  const token = readMeta(POSTHOG_KEY_META);
  if (!token || isAutomatedBrowser() || visitorDeclinedTracking()) {
    status = "off";
    return;
  }
  status = "loading";
  watchForFirstInput();
  trackSharedLayoutVisit();
  try {
    const { default: posthog } = await import("posthog-js/dist/module.slim");
    const configuredHost = readMeta(POSTHOG_HOST_META) || DEFAULT_POSTHOG_HOST;
    const apiHost =
      configuredHost === DEFAULT_POSTHOG_HOST || (await probePosthogHost(configuredHost))
        ? configuredHost
        : FALLBACK_POSTHOG_HOST;
    posthog.init(token, posthogConfig(apiHost));
    client = posthog;
    status = "on";
    queue.splice(0).forEach(({ event, properties }) => send(event, properties));
  } catch {
    status = "off";
    queue.length = 0;
  }
};
