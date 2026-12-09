import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const html = readFileSync(join(root, "index.html"), "utf8");
const robots = readFileSync(join(root, "public/robots.txt"), "utf8");
const sitemap = readFileSync(join(root, "public/sitemap.xml"), "utf8");
const about = readFileSync(join(root, "src/components/About.tsx"), "utf8");

const metaContent = (pattern: RegExp): string => {
  const match = html.match(pattern);
  expect(match).not.toBeNull();
  return match?.[1] ?? "";
};

const jsonLd = (): Record<string, unknown> => {
  const match = html.match(
    /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
  );
  expect(match).not.toBeNull();
  return JSON.parse(match?.[1] ?? "{}") as Record<string, unknown>;
};

describe("seo metadata", () => {
  it("points robots at the canonical sitemap", () => {
    expect(robots).toContain("Sitemap: https://gridfinitylayout.com/sitemap.xml");
    expect(robots).not.toContain("gridfinity-space-optimizer.com");
  });

  it("lists exactly the home page, eight guide urls, and three trust urls in the sitemap", () => {
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (match) => match[1],
    );
    expect(locs).toEqual([
      "https://gridfinitylayout.com/",
      "https://gridfinitylayout.com/gridfinity-baseplate-generator/",
      "https://gridfinitylayout.com/gridfinity-bin-generator/",
      "https://gridfinitylayout.com/gridfinity-drawer-organizer/",
      "https://gridfinitylayout.com/ikea-alex-gridfinity/",
      "https://gridfinitylayout.com/husky-tool-chest-gridfinity/",
      "https://gridfinitylayout.com/gridfinity-labels/",
      "https://gridfinitylayout.com/gridfinity-foam-inserts/",
      "https://gridfinitylayout.com/laser-cut-gridfinity-bins/",
      "https://gridfinitylayout.com/privacy/",
      "https://gridfinitylayout.com/about/",
      "https://gridfinitylayout.com/contact/",
    ]);
    expect(sitemap).not.toContain("<lastmod>");
    expect(sitemap).not.toContain("<changefreq>");
    expect(sitemap).not.toContain("<priority>");
  });

  it("keeps canonical, title, description, and robots tags", () => {
    expect(html).toContain('<link rel="canonical" href="https://gridfinitylayout.com/" />');
    expect(html).toContain("<title>Gridfinity Layout — plan baseplates, spacers, and labels for any drawer</title>");
    expect(metaContent(/<meta name="description" content="([^"]+)"/)).toContain("split to fit your print bed");
    expect(metaContent(/<meta name="robots" content="([^"]+)"/)).toBe("index, follow");
  });

  it("declares complete open graph tags with an absolute image", () => {
    expect(metaContent(/<meta property="og:type" content="([^"]+)"/)).toBe("website");
    expect(metaContent(/<meta property="og:site_name" content="([^"]+)"/)).toBe("Gridfinity Layout");
    expect(metaContent(/<meta property="og:title" content="([^"]+)"/)).toContain("Gridfinity Layout");
    expect(metaContent(/<meta property="og:description" content="([^"]+)"/)).toContain("split to fit your print bed");
    expect(metaContent(/<meta property="og:url" content="([^"]+)"/)).toBe("https://gridfinitylayout.com/");
    expect(metaContent(/<meta property="og:image" content="([^"]+)"/)).toBe("https://gridfinitylayout.com/og-image.png");
    expect(metaContent(/<meta property="og:image:type" content="([^"]+)"/)).toBe("image/png");
    expect(metaContent(/<meta property="og:image:width" content="([^"]+)"/)).toBe("1200");
    expect(metaContent(/<meta property="og:image:height" content="([^"]+)"/)).toBe("630");
    expect(metaContent(/<meta property="og:image:alt" content="([^"]+)"/)).toContain("Gridfinity Layout");
  });

  it("declares twitter card tags with an absolute image and no handle", () => {
    expect(metaContent(/<meta name="twitter:card" content="([^"]+)"/)).toBe("summary_large_image");
    expect(metaContent(/<meta name="twitter:title" content="([^"]+)"/)).toContain("Gridfinity Layout");
    expect(metaContent(/<meta name="twitter:description" content="([^"]+)"/)).toContain("split to fit your print bed");
    expect(metaContent(/<meta name="twitter:image" content="([^"]+)"/)).toBe("https://gridfinitylayout.com/og-image.png");
    expect(metaContent(/<meta name="twitter:image:alt" content="([^"]+)"/)).toContain("Gridfinity Layout");
    expect(html).not.toContain("twitter:site");
    expect(html).not.toContain("twitter:creator");
  });

  it("ships a 1200x630 png share image", () => {
    const bytes = readFileSync(join(root, "public/og-image.png"));
    expect(bytes.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(bytes.subarray(12, 16).toString("ascii")).toBe("IHDR");
    expect(bytes.readUInt32BE(16)).toBe(1200);
    expect(bytes.readUInt32BE(20)).toBe(630);
  });

  it("parses web application and faq json-ld mirrored by the visible faq", () => {
    const graph = jsonLd()["@graph"] as Record<string, unknown>[];
    const app = graph.find((node) => node["@type"] === "WebApplication");
    expect(app?.name).toBe("Gridfinity Layout");
    expect(app?.url).toBe("https://gridfinitylayout.com/");
    expect(app?.image).toBe("https://gridfinitylayout.com/og-image.png");
    expect(app?.author).toEqual({
      "@type": "Person",
      name: "Nick Tindle",
      url: "https://ntindle.com/",
    });
    expect(app?.browserRequirements).toContain("JavaScript");
    expect(app?.featureList).toContain("STL and 3MF download files");
    const faq = graph.find((node) => node["@type"] === "FAQPage");
    const entities = faq?.mainEntity as Record<string, unknown>[];
    expect(entities.length).toBeGreaterThan(0);
    for (const entity of entities) {
      const answer = entity.acceptedAnswer as Record<string, unknown>;
      expect(about).toContain(entity.name as string);
      expect(about).toContain(answer.text as string);
    }
  });
});
