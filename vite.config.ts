import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { translations } from "./src/i18n/translations";
import { site } from "./src/config/site";

const ORIGIN = site.origin;
const SOCIAL_IMAGE = site.socialImage;

/** Documented default language for the static HTML that crawlers receive. */
const DEFAULT_LANGUAGE = "en";

/**
 * Canonical pages. Must match the routes in `src/App.tsx`.
 *
 * `meta` is the key under `meta.pages` in the translations.
 *
 * Excluded on purpose: the 404 route, and anything that would later hold a
 * checkout, an order or a personal pass link. `/retreats` stays in this list
 * so it can return, but a production build omits it unless
 * `VITE_READY_RETREATS` is true. While `site.searchIndexing` is false these
 * URLs are still built as 200s, but they are noindex and omitted from the
 * sitemap.
 */
const ROUTES = [
  { path: "/", meta: "home", priority: "1.0" },
  { path: "/about", meta: "about", priority: "0.8" },
  { path: "/reviews", meta: "reviews", priority: "0.6" },
  { path: "/retreats", meta: "events", priority: "0.6" },
  { path: "/pricing", meta: "pricing", priority: "0.9" },
  { path: "/book", meta: "book", priority: "0.9" },
  { path: "/member-card", meta: "bonos", priority: "0.7" },
  { path: "/aviso-legal", meta: "notice", priority: "0.2" },
  { path: "/privacidad", meta: "privacy", priority: "0.2" },
  { path: "/cookies", meta: "cookies", priority: "0.2" },
  { path: "/condiciones-reserva", meta: "terms", priority: "0.3" },
  { path: "/condiciones-bonos", meta: "bonoTerms", priority: "0.3" },
  { path: "/condiciones-retiro", meta: "retreatTerms", priority: "0.3" },
] as const;

type PageMeta = { title: string; description: string };

function metaFor(key: string): PageMeta {
  const pages = translations[DEFAULT_LANGUAGE].meta.pages as Record<
    string,
    PageMeta
  >;
  return pages[key];
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Rewrites the built shell for one route: real title, description, canonical
 * URL and social preview in the HTML that is actually served.
 *
 * The body is still rendered by React on the client. What this fixes is the
 * response status and the head: GitHub Pages returns 200 for a path that
 * exists as a file, and 404.html with a genuine 404 for anything else.
 */
function htmlForRoute(
  shell: string,
  route: (typeof ROUTES)[number] | null,
): string {
  if (!route) {
    // 404 shell: same app, but never indexable.
    return shell
      .replace(
        /<title>[\s\S]*?<\/title>/,
        `<title>${escapeHtml(metaFor("notFound").title)}</title>`,
      )
      .replace(
        /<meta\s+name="description"[\s\S]*?\/>/,
        `<meta name="description" content="${escapeHtml(metaFor("notFound").description)}" />`,
      );
  }

  const { title, description } = metaFor(route.meta);
  const fullTitle = route.meta === "home" ? `pluma — ${title}` : title;
  const canonical = `${ORIGIN}${route.path}`;

  const head = [
    `<link rel="canonical" href="${canonical}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="pluma" />`,
    `<meta property="og:title" content="${escapeHtml(fullTitle)}" />`,
    `<meta property="og:description" content="${escapeHtml(description)}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta property="og:image" content="${ORIGIN}${SOCIAL_IMAGE}" />`,
    `<meta property="og:locale" content="en_US" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:image" content="${ORIGIN}${SOCIAL_IMAGE}" />`,
  ].join("\n    ");

  // Strip any pre-existing social tags from the shell so each built route has
  // exactly one og:image / twitter card owner (this plugin + PageMeta at runtime).
  const cleaned = shell
    .replace(/\s*<meta\s+property="og:[^"]+"[\s\S]*?\/>/g, "")
    .replace(/\s*<meta\s+name="twitter:[^"]+"[\s\S]*?\/>/g, "")
    .replace(/\s*<link\s+rel="canonical"[\s\S]*?\/>/g, "");

  return cleaned
    .replace(
      /<title>[\s\S]*?<\/title>/,
      `<title>${escapeHtml(fullTitle)}</title>\n    ${head}`,
    )
    .replace(
      /<meta\s+name="description"[\s\S]*?\/>/,
      `<meta name="description" content="${escapeHtml(description)}" />`,
    );
}

function sitemapXml(routes: readonly (typeof ROUTES)[number][]): string {
  const today = new Date().toISOString().slice(0, 10);
  const entries = routes.map(
    ({ path, priority }) =>
      `  <url>\n    <loc>${ORIGIN}${path}</loc>\n    <lastmod>${today}</lastmod>\n    <priority>${priority}</priority>\n  </url>`,
  ).join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

function publishedRoutes(mode: string) {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const retreats =
    env.VITE_READY_RETREATS === "true" || env.VITE_READY_RETREATS === "1";
  return ROUTES.filter((route) => route.path !== "/retreats" || retreats);
}

function siteFiles(mode: string): Plugin {
  const routes = publishedRoutes(mode);
  return {
    name: "pluma-site-files",
    closeBundle() {
      const dist = resolve(__dirname, "dist");
      const shell = readFileSync(resolve(dist, "index.html"), "utf8");

      for (const route of routes) {
        const html = htmlForRoute(shell, route);

        if (route.path === "/") {
          writeFileSync(resolve(dist, "index.html"), html, "utf8");
          continue;
        }

        // `/about/index.html` is served for `/about` with a 200 status.
        const dir = resolve(dist, route.path.slice(1));
        mkdirSync(dir, { recursive: true });
        writeFileSync(resolve(dir, "index.html"), html, "utf8");
      }

      writeFileSync(
        resolve(dist, "404.html"),
        htmlForRoute(shell, null),
        "utf8",
      );
      if (site.searchIndexing) {
        writeFileSync(resolve(dist, "sitemap.xml"), sitemapXml(routes), "utf8");
      }
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), siteFiles(mode)],
  base: "/",
  server: {
    // The project lives on a Google Drive mount, which emits no filesystem
    // events. Without polling the dev server keeps serving stale modules.
    watch: { usePolling: true, interval: 300 },
  },
}));
