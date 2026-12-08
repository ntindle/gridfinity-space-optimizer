import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PAGES,
  SITE_ORIGIN,
  contentPagesPlugin,
  pageUrl,
  renderContentPage,
} from "../scripts/lib/content-pages.mjs";
import { DRAWER_PRESETS } from "@/lib/drawerPresets";

const sitemap = readFileSync(join(process.cwd(), "public/sitemap.xml"), "utf8");
const footer = readFileSync(join(process.cwd(), "src/components/Footer.tsx"), "utf8");

const escapeHtml = (text: string): string =>
  text
    .split("&").join("&amp;")
    .split("<").join("&lt;")
    .split(">").join("&gt;")
    .split('"').join("&quot;");

describe("content pages", () => {
  it("ships eight pages with unique slugs, titles, and descriptions", () => {
    expect(PAGES).toHaveLength(8);
    expect(new Set(PAGES.map((page) => page.slug)).size).toBe(8);
    expect(new Set(PAGES.map((page) => page.title)).size).toBe(8);
    expect(new Set(PAGES.map((page) => page.description)).size).toBe(8);
    for (const page of PAGES) {
      expect(page.slug).toMatch(/^[a-z0-9-]+$/);
      expect(page.faqs.length).toBeGreaterThanOrEqual(3);
      expect(page.faqs.length).toBeLessThanOrEqual(4);
    }
  });

  it("lists exactly the home page and the eight guides in the sitemap", () => {
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(locs).toEqual([`${SITE_ORIGIN}/`, ...PAGES.map((page) => pageUrl(page))]);
  });

  it("renders title, one h1, canonical, meta, and ctas per page", () => {
    for (const page of PAGES) {
      const html = renderContentPage(page);
      expect(html).toContain(`<title>${escapeHtml(page.title)}</title>`);
      expect(html.match(/<h1>/g)).toHaveLength(1);
      expect(html).toContain(`<h1>${escapeHtml(page.h1)}</h1>`);
      expect(html).toContain(`<link rel="canonical" href="${pageUrl(page)}" />`);
      expect(html).toContain(`<meta name="description" content="${escapeHtml(page.description)}" />`);
      expect(html).toContain('<meta name="robots" content="index, follow" />');
      expect(html).toContain(`<meta property="og:url" content="${pageUrl(page)}" />`);
      expect(html).toContain(`<meta property="og:image" content="${SITE_ORIGIN}/og-image.png" />`);
      expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
      for (const cta of page.ctas) {
        expect(html).toContain(`href="${escapeHtml(cta.href)}"`);
      }
      expect(html).not.toMatch(/lorem|placeholder|TODO/i);
    }
  });

  it("mirrors the visible faqs verbatim in faqpage json-ld", () => {
    for (const page of PAGES) {
      const html = renderContentPage(page);
      const match = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      expect(match).not.toBeNull();
      const jsonLd = JSON.parse(match?.[1] ?? "{}") as Record<string, unknown>;
      expect(jsonLd["@type"]).toBe("FAQPage");
      const entities = jsonLd.mainEntity as Record<string, unknown>[];
      expect(entities).toHaveLength(page.faqs.length);
      entities.forEach((entity, index) => {
        const answer = entity.acceptedAnswer as Record<string, unknown>;
        expect(entity.name).toBe(page.faqs[index].q);
        expect(answer.text).toBe(page.faqs[index].a);
        expect(html).toContain(`<h3>${escapeHtml(page.faqs[index].q)}</h3>`);
        expect(html).toContain(`<p>${escapeHtml(page.faqs[index].a)}</p>`);
      });
    }
  });

  it("cross-links home and the other seven guides, and the footer links all eight", () => {
    for (const page of PAGES) {
      const html = renderContentPage(page);
      expect(html).toContain('<a href="/">Gridfinity Layout planner</a>');
      for (const other of PAGES.filter((candidate) => candidate.slug !== page.slug)) {
        expect(html).toContain(`href="/${other.slug}/"`);
      }
      expect(footer).toContain(`href: "/${page.slug}/"`);
    }
  });

  it("only deep-links to preset ids that exist", () => {
    const presetIds = new Set(DRAWER_PRESETS.map((preset) => preset.id));
    const linked: string[] = [];
    for (const page of PAGES) {
      for (const cta of page.ctas) {
        const match = cta.href.match(/^\/?\?preset=([a-z0-9-]+)$/);
        if (match) linked.push(match[1]);
      }
    }
    expect(linked).toContain("ikea-alex");
    expect(linked).toContain("husky-52-full-length");
    expect(linked).toContain("husky-52-right-hand");
    expect(linked).toContain("husky-52-left-large");
    for (const id of linked) {
      expect(presetIds.has(id)).toBe(true);
    }
  });

  it("emits one index.html asset per guide from the vite plugin hook", () => {
    const plugin = contentPagesPlugin();
    expect(plugin.name).toBe("content-pages");
    expect(plugin.apply).toBe("build");
    const emitted: { type: string; fileName: string; source: string }[] = [];
    plugin.generateBundle.call({
      emitFile: (file: { type: string; fileName: string; source: string }) => {
        emitted.push(file);
      },
    });
    expect(emitted.map((file) => file.fileName)).toEqual(
      PAGES.map((page) => `${page.slug}/index.html`),
    );
    emitted.forEach((file, index) => {
      expect(file.type).toBe("asset");
      expect(file.source).toBe(renderContentPage(PAGES[index]));
    });
  });

  it("escapes html metacharacters in every rendered field", () => {
    const page = {
      ...PAGES[0],
      slug: "escape-check",
      title: 'Bins & "lids" <guide>',
      description: 'Sizes > 42mm & "fits"',
      h1: "A < B & C",
      intro: ['Use <b>bold</b> & "quotes"'],
      ctas: [{ href: '/?preset=ikea-alex&x="1"', label: "Open <planner>" }],
      howItWorks: ["Measure & cut <carefully>"],
      features: ['Holds "things"'],
      limitations: ["No <magic>"],
      faqs: [{ q: "Is 1 < 2?", a: 'Yes & "always".' }],
    };
    const html = renderContentPage(page);
    expect(html).toContain("<title>Bins &amp; &quot;lids&quot; &lt;guide&gt;</title>");
    expect(html).toContain("<h1>A &lt; B &amp; C</h1>");
    expect(html).toContain("<p>Use &lt;b&gt;bold&lt;/b&gt; &amp; &quot;quotes&quot;</p>");
    expect(html).toContain('href="/?preset=ikea-alex&amp;x=&quot;1&quot;"');
    expect(html).toContain(">Open &lt;planner&gt;</a>");
    expect(html).toContain("<li>Measure &amp; cut &lt;carefully&gt;</li>");
    expect(html).toContain("<li>Holds &quot;things&quot;</li>");
    expect(html).toContain("<p>No &lt;magic&gt;</p>");
    expect(html).toContain("<h3>Is 1 &lt; 2?</h3>");
    expect(html).not.toContain("<b>bold</b>");
    expect(html).not.toContain("<magic>");
  });
});
