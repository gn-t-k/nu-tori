import { Hono } from "hono";
import { SiteLayout } from "./site-layout";
import { siteOrigin } from "./site-origin";
import { canonicalPathOf, type SitePage } from "./site-page";

export const createSiteApp = (pages: readonly SitePage[]): Hono => {
  const app = new Hono();

  for (const page of pages) {
    app.get(page.outputPath, (c) =>
      c.html(
        <SiteLayout page={page} pages={pages}>
          <page.Content />
        </SiteLayout>,
      ),
    );
  }

  app.get("/sitemap.xml", (c) => {
    const urls = new Set(
      pages.flatMap((page) => {
        const canonicalPath = canonicalPathOf(page);
        return canonicalPath === undefined ? [] : [`${siteOrigin}${canonicalPath}`];
      }),
    );
    const entries = [...urls].map((url) => `  <url><loc>${url}</loc></url>`);
    return c.body(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...entries,
        "</urlset>",
        "",
      ].join("\n"),
      200,
      { "Content-Type": "application/xml" },
    );
  });

  app.get("/robots.txt", (c) =>
    c.text(`User-agent: *\nAllow: /\n\nSitemap: ${siteOrigin}/sitemap.xml\n`),
  );

  return app;
};
