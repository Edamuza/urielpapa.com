import {
  defineConfig,
  envField,
  fontProviders,
  svgoOptimizer,
} from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import node from "@astrojs/node";
import vercel from "@astrojs/vercel";
import keystatic from "@keystatic/astro";
import { unified } from "@astrojs/markdown-remark";
import rehypeCallouts from "rehype-callouts";
import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerNotationWordHighlight,
} from "@shikijs/transformers";
import { transformerFileName } from "./src/utils/transformers/fileName";
import { rehypeImageTitles } from "./src/utils/rehype/imageTitles";
import { rehypeImageSizes } from "./src/utils/rehype/imageSizes";
import { contentEntries } from "./scripts/content-urls.mjs";
import { inSitemap } from "./src/lib/routes.mjs";

const SITE_URL = "https://urielpapa.com";

/** DEPLOY_TARGET=vps builds for the Node server on the VPS (deploy/README.md); otherwise Vercel. */
const VPS = process.env.DEPLOY_TARGET === "vps";

/** Drafts never belong in the sitemap, even on preview builds that render them. */
const DRAFTS = new Set(
  contentEntries()
    .filter(e => e.draft)
    .map(e => e.path)
);

/** Last-changed date per content URL, for the sitemap's lastmod. */
const PUBLISHED = contentEntries().filter(e => e.lastmod && !e.draft);
const LASTMOD = new Map(PUBLISHED.map(e => [e.path, e.lastmod as Date]));

/** Newest date among published entries that match, for listing pages. */
function newest(match: (e: (typeof PUBLISHED)[number]) => boolean) {
  const dates = PUBLISHED.filter(match).map(e => (e.lastmod as Date).getTime());
  return dates.length ? new Date(Math.max(...dates)) : undefined;
}

/** Listing pages change when a post in them does, so they take their newest post's date. */
const POSTS = (e: (typeof PUBLISHED)[number]) =>
  /^\/(blog|news|events)\//.test(e.path);
const LISTING_LASTMOD: [RegExp, Date | undefined][] = [
  [/^\/$/, newest(POSTS)],
  [/^\/topics$/, newest(POSTS)],
  [/^\/blog$/, newest(e => e.path.startsWith("/blog/"))],
  [/^\/news(\/page\/\d+)?$/, newest(e => e.path.startsWith("/news/"))],
  [/^\/events$/, newest(e => e.path.startsWith("/events/"))],
  [/^\/notes$/, newest(e => e.path.startsWith("/notes/"))],
  [/^\/projects$/, newest(e => e.path.startsWith("/projects/"))],
  [/^\/answers(\/page\/\d+)?$/, newest(e => e.path.startsWith("/answers/"))],
  [/^\/glossary$/, newest(e => e.path.startsWith("/glossary/"))],
  [/^\/releases(\/page\/\d+)?$/, newest(e => e.path.startsWith("/releases/"))],
];
for (const hub of new Set(PUBLISHED.map(e => e.hub).filter(Boolean))) {
  LISTING_LASTMOD.push([
    new RegExp(`^/topics/${hub}$`),
    newest(e => POSTS(e) && e.hub === hub),
  ]);
}

/**
 * A self-hosted Latin font family from an @fontsource package (woff2 for browsers, woff for OG images).
 *
 * Astro's generated fallbacks are turned off: they add two families per font
 * ("… fallback: Arial" and "… fallback: Arial Bold") that only name Arial, so on
 * Linux and Android, where Arial is missing, Chrome looks each one up and fails
 * for every font size and weight in the first layout. Those blocking font
 * lookups were the main long task on mobile Lighthouse. The single metric-matched
 * "<name> Fallback" family in src/styles/fonts.css replaces them and also finds
 * Liberation Sans, so the fallback works there too.
 */
/** Unicode ranges of @fontsource's "latin" and "latin-ext" files (from the
 * packages' own CSS). */
const LATIN_RANGE =
  "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";
const LATIN_EXT_RANGE =
  "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF";

function localFont(
  name: string,
  pkg: string,
  cssVariable: string,
  weights: number[],
  fallbacks: string[],
  { italic = false } = {}
) {
  const styles = italic
    ? (["normal", "italic"] as const)
    : (["normal"] as const);
  // Two subsets per weight: "latin" for nearly every page, and "latin-ext",
  // which the browser fetches only when a page uses one of its characters
  // (the peso sign, U+20B1). Latin comes first, so the social cards pick it.
  const subsets = [
    ["latin", LATIN_RANGE],
    ["latin-ext", LATIN_EXT_RANGE],
  ] as const;
  const variants = subsets.flatMap(([subset, range]) =>
    weights.flatMap(weight =>
      styles.map(style => ({
        weight,
        style,
        display: "swap" as const,
        unicodeRange: range.split(",") as [string, ...string[]],
        src: [
          `@fontsource/${pkg}/files/${pkg}-${subset}-${weight}-${style}.woff2`,
          `@fontsource/${pkg}/files/${pkg}-${subset}-${weight}-${style}.woff`,
        ] as [string, string],
      }))
    )
  );
  return {
    name,
    cssVariable,
    provider: fontProviders.local(),
    fallbacks: [`${name} Fallback`, ...fallbacks],
    optimizedFallbacks: false,
    options: {
      variants: variants as [(typeof variants)[number], ...typeof variants],
    },
  };
}

export default defineConfig({
  site: SITE_URL,
  trailingSlash: "never",
  // The events listing merged into the About page (Uriel, 12 Dec 2026). Event
  // notes keep their own /events/<slug> pages.
  redirects: { "/events": "/about#events" },
  // Static pages from the CDN (Vercel) or Nginx (VPS); only /api/*, /dashboard,
  // /keystatic and /preview/* run on demand.
  output: "static",
  // The stylesheet is about 10 KB compressed, so inlining it saves a
  // render-blocking request on every first visit.
  build: { inlineStylesheets: "always" },
  // The dashboard's search refresh inspects every page in Search Console, which takes a while.
  adapter: VPS ? node({ mode: "standalone" }) : vercel({ maxDuration: 60 }),
  // Behind Nginx the server sees plain http on 127.0.0.1. Trusting Nginx's
  // X-Forwarded-Host/Proto for this host gives request.url the public https
  // origin, which the POST origin check and the dashboard's same-origin check need.
  ...(VPS && {
    security: {
      allowedDomains: [{ hostname: "urielpapa.com", protocol: "https" }],
    },
  }),
  integrations: [
    mdx(),
    react(),
    keystatic(),
    sitemap({
      // Extra sitemaps per short page type (src/pages/sitemap-[type].xml.ts), so
      // Search Console can show indexing per type (docs/content-500.md). Their
      // pages also stay in sitemap-0.xml, which Bing has on file by that name.
      customSitemaps: ["answers", "glossary", "releases"].map(
        t => `${SITE_URL}/sitemap-${t}.xml`
      ),
      filter: page => {
        const path = new URL(page).pathname.replace(/\/$/, "");
        // Private and noindex routes are listed in src/lib/routes.mjs.
        return !DRAFTS.has(path) && inSitemap(path || "/");
      },
      // lastmod tells search engines which pages changed; only entries with a real date get one.
      serialize: item => {
        const path = new URL(item.url).pathname.replace(/\/$/, "") || "/";
        const lastmod =
          LASTMOD.get(path) ??
          LISTING_LASTMOD.find(([re]) => re.test(path))?.[1];
        return lastmod ? { ...item, lastmod: lastmod.toISOString() } : item;
      },
    }),
  ],
  markdown: {
    processor: unified({
      rehypePlugins: [rehypeCallouts, rehypeImageTitles, rehypeImageSizes],
    }),
    shikiConfig: {
      themes: { light: "min-light", dark: "min-dark" },
      defaultColor: false,
      wrap: false,
      transformers: [
        transformerFileName({ style: "v2", hideDot: true }),
        transformerNotationHighlight(),
        transformerNotationWordHighlight(),
        transformerNotationDiff({ matchAlgorithm: "v3" }),
      ],
    },
  },
  vite: {
    plugins: [tailwindcss()],
    // Pre-bundle the search UI at dev startup. Found mid-session (first visit to
    // /search), it triggers a re-bundle that leaves open tabs with stale chunks.
    optimizeDeps: { include: ["@pagefind/default-ui"] },
  },
  // Self-hosted from @fontsource packages so builds never depend on a font CDN.
  fonts: [
    // IBM Plex Sans for headings and body, IBM Plex Mono for dates, counters
    // and code (PRODUCT.md): one family with its own mono, and both carry the
    // peso sign. Headings at 600, body at 400.
    localFont(
      "IBM Plex Sans",
      "ibm-plex-sans",
      "--ff-body",
      [400, 500, 600, 700],
      ["system-ui", "sans-serif"],
      { italic: true }
    ),
    localFont(
      "IBM Plex Mono",
      "ibm-plex-mono",
      "--ff-mono",
      [400, 500],
      ["ui-monospace", "monospace"]
    ),
  ],
  // Responsive images for <Image> and Markdown/MDX images: srcset and sizes
  // sized to the container, plus Astro's global styles for them.
  image: {
    layout: "constrained",
    responsiveStyles: true,
  },
  env: {
    schema: {
      /** "true" on preview builds to show drafts (src/config.ts SHOW_DRAFTS). */
      PUBLIC_SHOW_DRAFTS: envField.boolean({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_GOOGLE_SITE_VERIFICATION: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_BING_SITE_VERIFICATION: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_GA4_ID: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      PUBLIC_TURNSTILE_SITE_KEY: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
      TURNSTILE_SECRET_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      RESEND_API_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      CONTACT_TO_EMAIL: envField.string({
        access: "secret",
        context: "server",
        default: "work@urielpapa.com",
      }),
      CONTACT_FROM_EMAIL: envField.string({
        access: "secret",
        context: "server",
        default: "urielpapa.com <contact@urielpapa.com>",
      }),
      /** Fallback password for the private /dashboard page, used only while Google sign-in (below) is not set up. With neither, the page is a 404 in production. */
      /** Discovery-call booking (src/lib/calendar.ts): an OAuth client and a
       * refresh token for Uriel's Google account, from scripts/google-calendar-token.mjs. */
      GOOGLE_CALENDAR_CLIENT_ID: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      GOOGLE_CALENDAR_CLIENT_SECRET: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      GOOGLE_CALENDAR_REFRESH_TOKEN: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      GOOGLE_CALENDAR_ID: envField.string({
        access: "secret",
        context: "server",
        default: "primary",
      }),
      /** Optional, build time: fresh repo details for project pages (src/data/repos.ts). */
      GITHUB_TOKEN: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      DASHBOARD_PASSWORD: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** Dashboard Google sign-in: OAuth client ID (Google Cloud, Google Auth Platform, Clients, Web application). */
      DASHBOARD_GOOGLE_CLIENT_ID: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** Dashboard Google sign-in: that OAuth client's secret. Also signs the session cookie. */
      DASHBOARD_GOOGLE_CLIENT_SECRET: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** Dashboard Google sign-in: the Google account email(s) allowed in, comma-separated. */
      DASHBOARD_EMAILS: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** Dashboard "Refresh search data": a Google service account key (JSON) with read access to the Search Console property. */
      GSC_SERVICE_ACCOUNT_JSON: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** Dashboard "Refresh search data": Bing Webmaster Tools API key. */
      BING_WEBMASTER_API_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** Dashboard "Refresh search data": GitHub token that can write this repo's contents, to save the snapshot. */
      GITHUB_DATA_TOKEN: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** Dashboard "Refresh search data": Microsoft Clarity Data Export API token (Clarity, Settings, Data export). */
      CLARITY_API_TOKEN: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      BUTTONDOWN_API_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** Site chatbot: "true" shows the Ask button and /ask. Set it only after the keys below are in place. */
      PUBLIC_CHAT_ENABLED: envField.boolean({
        access: "public",
        context: "client",
        optional: true,
      }),
      /** Site chatbot (/api/chat): OpenRouter API key. Without it the chat is off. */
      OPENROUTER_API_KEY: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** Site chatbot: OpenRouter-compatible base URL. Unset in production; local tests point it at a mock. */
      OPENROUTER_BASE_URL: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** Site chatbot: random secret that signs chat session cookies (openssl rand -hex 32). */
      CHAT_SESSION_SECRET: envField.string({
        min: 32,
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** Site chatbot usage limits: Upstash Redis REST, as set by the Vercel Marketplace integration. */
      KV_REST_API_URL: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      KV_REST_API_TOKEN: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      /** The same store under Upstash's own names, when set up outside Vercel. */
      UPSTASH_REDIS_REST_URL: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
      UPSTASH_REDIS_REST_TOKEN: envField.string({
        access: "secret",
        context: "server",
        optional: true,
      }),
    },
  },
  experimental: {
    svgOptimizer: svgoOptimizer(),
  },
});
