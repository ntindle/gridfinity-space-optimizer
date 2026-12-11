import { describe, it, expect } from "vitest";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  SERVICE_WORKER_FILE,
  buildPrecacheUrls,
  cacheNameFor,
  isPrecacheable,
  renderServiceWorker,
  serviceWorkerPlugin,
} from "../scripts/lib/service-worker.mjs";

const emittedFiles = [
  "index.html",
  "assets/index-AbC123.js",
  "assets/index-AbC123.js.map",
  "assets/index-XyZ789.css",
  "assets/export-DeF456.js",
  "assets/ThreeDPreview-GhI012.js",
  "assets/react-vendor-JkL345.js",
  "assets/inter-latin-wght-normal-MnO678.woff2",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
  "gridfinity-favicon.svg",
  "robots.txt",
  "sitemap.xml",
  "llms.txt",
  "og-image.png",
  "sw.js",
];

describe("service worker precache generation", () => {
  it("precaches every emitted asset except the worker and sourcemaps", () => {
    const urls = buildPrecacheUrls(emittedFiles);
    for (const file of emittedFiles.filter(isPrecacheable)) {
      expect(urls).toContain(`/${file}`);
    }
    expect(urls).toContain("/");
    expect(urls).not.toContain("/sw.js");
    expect(urls.some((url: string) => url.endsWith(".map"))).toBe(false);
  });

  it("renders a worker whose precache list covers every emitted asset", () => {
    const sw = renderServiceWorker(emittedFiles);
    for (const file of emittedFiles.filter(isPrecacheable)) {
      expect(sw).toContain(`"/${file}"`);
    }
    expect(sw).toContain('addEventListener("install"');
    expect(sw).toContain('addEventListener("activate"');
    expect(sw).toContain('addEventListener("fetch"');
    expect(sw).toContain('request.mode === "navigate"');
    expect(sw).toContain("cache.put(request, copy)");
    expect(sw).toContain(".catch(() => undefined)");
  });

  it("derives the cache name from the precache list", () => {
    const before = cacheNameFor(buildPrecacheUrls(emittedFiles));
    const changed = cacheNameFor(
      buildPrecacheUrls([...emittedFiles, "assets/extra-PqR901.js"]),
    );
    expect(before).toMatch(/^gridfinity-[0-9a-f]{12}$/);
    expect(changed).not.toBe(before);
    expect(renderServiceWorker(emittedFiles)).toContain(`"${before}"`);
  });

  it("normalizes windows separators and never duplicates the root url", () => {
    const urls = buildPrecacheUrls(["assets\\index-AbC123.js", ""]);
    expect(urls).toEqual(["/", "/assets/index-AbC123.js"]);
  });

  it("writes a worker precaching nested build output from the plugin hook", () => {
    const plugin = serviceWorkerPlugin();
    expect(plugin.name).toBe("service-worker");
    expect(plugin.apply).toBe("build");
    const outDir = mkdtempSync(join(tmpdir(), "gridfinity-sw-"));
    try {
      mkdirSync(join(outDir, "assets"), { recursive: true });
      mkdirSync(join(outDir, "icons"), { recursive: true });
      writeFileSync(join(outDir, "index.html"), "<html></html>");
      writeFileSync(join(outDir, "assets", "index-AbC123.js"), "export {};");
      writeFileSync(join(outDir, "assets", "index-AbC123.js.map"), "{}");
      writeFileSync(join(outDir, "icons", "icon-192.png"), "png");
      plugin.writeBundle({ dir: outDir });
      const sw = readFileSync(join(outDir, SERVICE_WORKER_FILE), "utf8");
      expect(sw).toContain('"/index.html"');
      expect(sw).toContain('"/assets/index-AbC123.js"');
      expect(sw).toContain('"/icons/icon-192.png"');
      expect(sw).not.toContain(".js.map");
      expect(sw).not.toContain(`"/${SERVICE_WORKER_FILE}"`);
      expect(sw).toContain(
        `"${cacheNameFor(buildPrecacheUrls(["index.html", "assets/index-AbC123.js", "icons/icon-192.png"]))}"`,
      );
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  });

  it("covers every asset in dist when a build is present", () => {
    const dist = join(process.cwd(), "dist");
    if (!existsSync(join(dist, "sw.js"))) {
      return;
    }
    const walk = (dir: string, prefix = ""): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
        return entry.isDirectory()
          ? walk(join(dir, entry.name), relative)
          : [relative];
      });
    const sw = readFileSync(join(dist, "sw.js"), "utf8");
    for (const file of walk(dist).filter(isPrecacheable)) {
      expect(sw).toContain(`"/${file}"`);
    }
  });
});
