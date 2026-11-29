import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose: string;
}

interface Manifest {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  theme_color: string;
  background_color: string;
  icons: ManifestIcon[];
}

const manifest = JSON.parse(
  readFileSync(join(root, "public/manifest.webmanifest"), "utf8"),
) as Manifest;

const pngSize = (path: string): { width: number; height: number } => {
  const bytes = readFileSync(path);
  expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(bytes.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
};

describe("web app manifest", () => {
  it("declares the installable app identity", () => {
    expect(manifest.name).toBe("Gridfinity Layout");
    expect(manifest.short_name).toBe("Gridfinity");
    expect(manifest.start_url).toBe("/");
    expect(manifest.scope).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toBe("#fafaf9");
    expect(manifest.background_color).toBe("#fafaf9");
  });

  it("ships 192 and 512 icons plus a maskable icon at their declared sizes", () => {
    const purposes = manifest.icons.map((icon) => icon.purpose);
    expect(purposes).toContain("maskable");
    const sizes = manifest.icons.map((icon) => icon.sizes);
    expect(sizes).toContain("192x192");
    expect(sizes).toContain("512x512");
    for (const icon of manifest.icons) {
      expect(icon.type).toBe("image/png");
      const file = join(root, "public", icon.src);
      expect(existsSync(file)).toBe(true);
      const [declaredWidth, declaredHeight] = icon.sizes.split("x").map(Number);
      const actual = pngSize(file);
      expect(actual.width).toBe(declaredWidth);
      expect(actual.height).toBe(declaredHeight);
    }
  });

  it("precaches every manifest icon from the service worker", () => {
    const sw = readFileSync(join(root, "scripts/lib/service-worker.mjs"), "utf8");
    for (const icon of manifest.icons) {
      expect(existsSync(join(root, "public", icon.src))).toBe(true);
    }
    expect(sw).toContain("buildPrecacheUrls");
    expect(sw).toContain('addEventListener("install"');
    expect(sw).toContain('addEventListener("activate"');
    expect(sw).toContain('addEventListener("fetch"');
    expect(sw).toContain('request.mode === "navigate"');
  });

  it("links the manifest and apple touch icon from index.html", () => {
    const html = readFileSync(join(root, "index.html"), "utf8");
    expect(html).toContain('<link rel="manifest" href="/manifest.webmanifest" />');
    expect(html).toContain('rel="apple-touch-icon"');
    const apple = pngSize(join(root, "public/icons/apple-touch-icon.png"));
    expect(apple).toEqual({ width: 180, height: 180 });
  });
});
