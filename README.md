# urielpapa.com

Uriel Papa's personal site: a place to share what I learn about AI, automation, technology and business, SEO/GEO/AEO, tech stacks, marketing and the founder's journey, for people interested in the same topics. It also has a newsletter, a quiet "work with me" line and a contact page.

Built with [Astro](https://astro.build) and Tailwind CSS 4, started from the [AstroPaper](https://github.com/satnaing/astro-paper) theme (MIT, see `LICENSE`) and reworked into a black and white design. Content is edited with [Keystatic](https://keystatic.com). Hosting target: Vercel.

## Run it

```bash
pnpm install
pnpm dev          # http://localhost:4321, drafts are visible in dev
pnpm build        # type-check, build, Vercel routes, Pagefind search index
pnpm test         # unit tests (node --test, files in tests/)
```

Open the CMS at <http://localhost:4321/keystatic> while `pnpm dev` runs. In local mode it edits the files in `src/content/` directly; commit and push them like code.

To preview drafts in a build (for example a Vercel preview deployment), set `PUBLIC_SHOW_DRAFTS=true`. Drafts get a banner and `noindex`, and never appear in production builds, the RSS feed, the sitemap or `llms.txt`.

### Run chat locally without keys

```bash
CHAT_MOCK=1 PUBLIC_CHAT_ENABLED=true pnpm dev
```

Open [Ask me](http://localhost:4321/ask) or the chat widget. Try “What have you built for businesses?” or “What certifications does he have?” The dev server searches the same site index as production and streams cited excerpts without calling Turnstile, Redis or OpenRouter. Production builds ignore `CHAT_MOCK`.

Include `#429` in a question to trigger the rate limit, `#500` for a server error or `#slow` to wait eight seconds before the stream starts.

## Where things are

| Path                                                                                | What                                                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/config.ts`                                                                     | Name, job title, email, social profiles, newsletter and contact wording. Values to confirm are marked there.                                                                                                              |
| `src/data/hubs.ts`                                                                  | The seven topic hubs, post formats and stack groups                                                                                                                                                                       |
| `src/data/events.json`                                                              | Events attended and talks given (the "Talks I've given" table appears once it has entries)                                                                                                                                |
| `src/content.config.ts`                                                             | Content schemas. They double as the publish guard: SEO title over 60 characters, a description outside 120–170, fewer than 3 takeaways, a hero image without alt text or a news take without a source all fail the build. |
| `keystatic.config.ts`                                                               | CMS fields, mirroring the schemas                                                                                                                                                                                         |
| `src/content/blog/`                                                                 | Long posts, news takes (`frame: news-take`, shown at `/news/…`) and event notes (`frame: event-note`, shown at `/events/…`)                                                                                               |
| `src/content/notes/`, `projects/`, `hubs/`, `stack/`, `newsletter/`, `pages/now.md` | The other collections                                                                                                                                                                                                     |
| `src/layouts/ArticleLayout.astro`                                                   | The post template: takeaways, "From the build", business box, FAQ, author box, share links, keep reading, newsletter, work-with-me                                                                                        |
| `src/styles/theme.css`                                                              | Black and white tokens for light and dark mode                                                                                                                                                                            |
| `src/pages/api/`                                                                    | On-demand API routes: contact form, newsletter signup and free call slots (`/api/slots`). `/dashboard/*` and `/preview/*` also run on demand                                                                              |
| `scripts/vercel-routes.mjs`                                                         | Adds the www → apex redirect and the headers for `.md` copies to Vercel's build output                                                                                                                                    |
| `deploy/`                                                                           | VPS hosting: Nginx vhost, systemd unit, server setup and release activation scripts (`deploy/README.md`)                                                                                                                  |

MDX bodies can use two components without importing them:

```mdx
<FromTheBuild project="vite-seo-erp">

115 pages, 144 data models and 5,241 automated tests in under 3 months.

</FromTheBuild>

<Callout type="tip">

Short note, tip or warning.

</Callout>
```

## Deploy on Vercel

> The site is moving to a VPS (Nginx + the Astro Node server, deployed from GitHub Actions). See [`deploy/README.md`](deploy/README.md) for the setup and the cutover checklist. Until the cutover, Vercel stays production and this section still applies.

1. Import the repository in Vercel. The Astro preset and `pnpm build` are detected.
2. Add the domain `urielpapa.com` (and `www.urielpapa.com`, which redirects to the apex).
3. Add environment variables as each feature is switched on:

| Variable                                                           | For                                                                                                                                                                                          |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RESEND_API_KEY`                                                   | Contact form emails via [Resend](https://resend.com) (verify the urielpapa.com sending domain there)                                                                                         |
| `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL`                           | Optional; default to `work@urielpapa.com` and `urielpapa.com <contact@urielpapa.com>`                                                                                                        |
| `BUTTONDOWN_API_KEY`                                               | Newsletter signups via [Buttondown](https://buttondown.com) (double opt-in is set in Buttondown)                                                                                             |
| `PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`                | Optional Cloudflare Turnstile spam check on the contact form                                                                                                                                 |
| `PUBLIC_GA4_ID`                                                    | Optional GA4; loads after the first interaction. Events sent: `newsletter_signup`, `contact_submit`, `work_with_me_click`, `fromthebuild_click`, `next_post_click`, `outbound_profile_click` |
| `PUBLIC_GOOGLE_SITE_VERIFICATION`, `PUBLIC_BING_SITE_VERIFICATION` | Search Console and Bing Webmaster Tools verification                                                                                                                                         |
| `PUBLIC_SHOW_DRAFTS`                                               | `true` on preview deployments only                                                                                                                                                           |
| `GITHUB_TOKEN`                                                     | Optional, read at build: fresh description, stars and license for the repo cards on project pages (`src/data/repos.ts`); without it the saved snapshot in `src/data/repos.json` is used      |

Until the Resend and Buttondown keys are set, the forms answer with a polite message pointing to email or RSS.

### The site in numbers (homepage)

The homepage shows published posts, pages, days since launch and outside sources cited. All four are counted at build from the content, with no outside service, so they refresh on every deploy.

### The private dashboard (`/dashboard`)

One page for running the site: posts published (per day, per topic, words, sources), the daily news task's log and its errors and warnings, the long-form queue, the pages to request indexing for in Search Console next, and Search Console and Bing numbers (clicks, impressions, keywords, top pages).

- It runs on demand and is private. **Google sign-in (preferred):** set `DASHBOARD_GOOGLE_CLIENT_ID`, `DASHBOARD_GOOGLE_CLIENT_SECRET` and `DASHBOARD_EMAILS` (the allowed Google account emails, comma-separated) in Vercel. Visitors who aren't signed in land on `/dashboard/login`; only an allowed, verified Google account gets in, and the session cookie (signed, HttpOnly, Secure) lasts 12 hours or until **Sign out**. The password is not accepted once Google sign-in is set up. Five rejected sign-ins from one address lock it out for 15 minutes (kept in server memory, so per server instance). Code: `src/lib/dashboard-auth.ts`.
  - Setup in Google Cloud (same project as the service account): Google Auth Platform, Branding (app name, support email), Audience (External, keep it in Testing and add your Gmail as a test user), then Clients, Create client, Web application, with the authorized redirect URI `https://urielpapa.com/dashboard/auth/callback`. Copy the client ID and secret straight away (the secret is shown once).
  - Preview deployments can't sign in (Google only redirects to the production URL).
- **Password (fallback):** without the Google settings, it asks for `DASHBOARD_PASSWORD` (any user name works at the prompt). With neither, the page is a 404 in production. On localhost it is open. It is never indexed or cached.
- Content numbers are read live from `src/content/`. Task runs come from `docs/publish-log.md`, which the scheduled tasks append to (format at the top of that file). The queue comes from the "Long-form queue" table in `docs/content-plan.md`.
- Search numbers come from `src/data/search-console.json`, a snapshot of Search Console and Bing Webmaster Tools. The **Refresh search data** button at the top of the dashboard rebuilds it: it reads both APIs (last 28 days of clicks, impressions, keywords and pages, plus a URL Inspection of every page in the sitemap), commits the file to `main`, and Vercel redeploys about 2 minutes later. For Bing it also reads crawl stats, known sitemaps and crawl issues, and submits the sitemap once if Bing has none. That commit doesn't trigger IndexNow (`scripts/indexnow.mjs` skips files that change no public page).

The button needs these secrets in Vercel (Settings → Environment Variables, type Secret, Production and Preview), then a redeploy:

| Variable                   | How to get it                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GSC_SERVICE_ACCOUNT_JSON` | In [Google Cloud Console](https://console.cloud.google.com/): create a project, enable the **Google Search Console API**, then IAM → Service accounts → create one → Keys → Add key → JSON. Paste the whole file as the value. In Search Console → Settings → Users and permissions, add the service account's email (`…@….iam.gserviceaccount.com`) to `https://urielpapa.com/` with **Restricted** permission. |
| `BING_WEBMASTER_API_KEY`   | In Bing Webmaster Tools: Settings (gear) → API access → API Key → Generate.                                                                                                                                                                                                                                                                                                                                      |
| `GITHUB_DATA_TOKEN`        | In GitHub: Settings → Developer settings → Fine-grained tokens → Generate. Repository access: only `Edamuza/urielpapa.com`; permission **Contents: Read and write**.                                                                                                                                                                                                                                             |
| `CLARITY_API_TOKEN`        | In [Microsoft Clarity](https://clarity.microsoft.com/): the urielpapa.com project → Settings → Data export → Generate new API token. Optional; without it the Visitor behavior section stays empty.                                                                                                                                                                                                              |

A source without its key, or one that fails, keeps its previous numbers. Vercel stops the function after 60 seconds, so each refresh inspects as many pages as fit (oldest checks first) and the next refresh continues; URL Inspection allows 2,000 checks a day per property. Clarity allows 10 reads a day and a refresh uses 3, and it only gives the last 3 days.

The Clarity tracking script itself (project ID in `src/config.ts`, `CLARITY_PROJECT_ID`) loads on every public page after the first scroll, tap, key press or mouse move (or when the visitor switches away from the tab), never on a timer, and never on the dashboard. Plerdy heatmaps (`src/components/Plerdy.astro`) load the same way, on production builds only, and also never on the dashboard. Both are listed on `/privacy`; update that page if either changes.

### Editing on the live site (Keystatic GitHub mode)

Production builds use GitHub storage for `Edamuza/urielpapa.com`. After the first deploy, open `https://urielpapa.com/keystatic` and follow Keystatic's prompt to create its GitHub App; it gives you `KEYSTATIC_GITHUB_CLIENT_ID`, `KEYSTATIC_GITHUB_CLIENT_SECRET`, `KEYSTATIC_SECRET` and `PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` to add in Vercel. Saving in the editor then commits to the repository and Vercel redeploys.

### Upgrading Keystatic

Keystatic's versions are locked in `pnpm-lock.yaml` and never update by themselves. The Preview link in each entry's editor comes from Keystatic's `previewUrl` setting in `keystatic.config.ts`, plus our own redirect at `src/pages/preview/blog/[slug].ts` that sends posts to `/blog`, `/news` or `/events`.

To upgrade:

1. Work on a branch and run `pnpm update @keystatic/core @keystatic/astro`.
2. Run `pnpm build`. If a new version removes or renames a setting we use, the type check fails and names the exact line.
3. Run `pnpm dev`, open a post in `/keystatic`, save it, and click Preview to confirm it opens the right page.

After changing `astro.config.ts` or `keystatic.config.ts`, stop and start `pnpm dev` again. The dev server's automatic restart stops picking up content edits, so saved changes would not show.

If a future version ever drops `previewUrl`, the preview URLs keep working when typed in (for example `/preview/blog/<slug>`), and a "View on site" link can be added to the entries another way.

### Favicons and app icons

The "UP" monogram is drawn in `scripts/generate-icons.mjs`. After changing it, run `node scripts/generate-icons.mjs` to rewrite `public/favicon.svg` (follows light and dark mode), `favicon.ico`, `apple-touch-icon.png`, the 192, 512 and maskable 512 icons and `site.webmanifest`, then commit the files.

## SEO and AI visibility

- Schema.org JSON-LD on every page: WebSite, Person and a page node (WebPage, or ProfilePage, ContactPage, CollectionPage, AboutPage or SearchResultsPage), plus BlogPosting, BreadcrumbList, FAQPage, Event and project nodes where the content is visible. `scripts/check-html.mjs` fails the build if a page has no valid JSON-LD with its page node.
- `/robots.txt` allows search, AI search and AI training crawlers (plan: `schema-and-technical.md` §4). If the site ever moves behind Cloudflare, turn off its AI bot blocking.
- `/sitemap-index.xml`, a full-content `/rss.xml`, a generated `/llms.txt`, and a Markdown copy of every post at its URL plus `.md` (noindex, canonical header).
- Each sitemap entry carries a `lastmod` from the entry's `updated` date (else `published`), so Google recrawls what changed. Keep `updated` accurate when you edit a post.
- IndexNow (Bing, Yandex, Naver, Seznam, Yep): after each Vercel production deploy, `.github/workflows/indexnow.yml` runs `scripts/indexnow.mjs`, which submits the changed posts plus the list pages, and the URL of any changed static page. Layout, style and config changes submit nothing: re-sending every unchanged URL on each deploy made Bing treat the submissions as noise. To send the whole sitemap on purpose (after a redesign), run it with `--all`. The key is the file name of `public/59f21d6790c85a447f402bf2529b4a2f.txt`; to rotate it, replace that file with a new 32-character hex name containing the same value. Preview with `DRY_RUN=1 node scripts/indexnow.mjs <from-sha> <to-sha>`. Google doesn't use IndexNow, and its Indexing API is only for job and livestream pages.
- **Every image needs alt text and a title, and every link needs a title.** Markdown images get a title from their alt text, and `src/middleware.ts` gives each link without one a title from its label or text (in dev and in the build). `scripts/check-html.mjs` fails `pnpm build` (so CI and Vercel too) if any `<img>` or `<a>` on any page is still missing one.
- **Daily news takes carry photos and an X or Threads post.** Every published news take from 4 Nov 2026 needs 2 or 3 freely licensed photos, each with a credit line linking the author and license, plus at least one embedded X or Threads post (`docs/news-brief.md`). `scripts/check-posts.mjs` fails `pnpm build` otherwise. `scripts/news-photo.mjs` finds and credits photos from Wikimedia Commons, then Openverse, then the site's own credited photos (no network needed). `node scripts/social-post.mjs <post URL>` prints a ready `<SocialPost>` tag with the post's exact text, read through X's embed server, FxTwitter or X's oEmbed (Threads: the post page); `node scripts/social-post.mjs recent <handle> [words]` lists an account's recent X posts with their URLs.
- **Every published post is shared on X, LinkedIn, Threads and Facebook, after Uriel approves it.** `scripts/social.mjs` gives each new post a wave of time slots: news the same day; a new guide over two weeks, with fresh angles; three older evergreen posts a week as a drip. The slots, caps and waves live in `social/schedule.json`, and the queue lives in `social/queue.json`. The daily task in `docs/scheduled-tasks/social-posts.md` writes the copy with the three blog-insights skills. `node scripts/social.mjs approve <slug|all>` approves it, and `send` schedules it in Buffer (free plan, `BUFFER_API_KEY` in `.env`). Facebook is scheduled by hand in Meta Business Suite. Rules and setup: `docs/social-brief.md`.
- A 1200×630 black and white OG image is generated for every post at `/og/<slug>.png`.
- Fonts are self-hosted from `@fontsource` packages; the only JavaScript is the theme toggle, search, code copy, sharing and form enhancement.

## Before launch

- Replace the "UP" monogram with a real photo: put it in `public/images/` and set `SITE.photo` in `src/config.ts`.
- Confirm the values marked in `src/config.ts` (job title, newsletter frequency, the "kind of work" line and reply time on Contact) and add the X, Threads, Instagram, Facebook and Reddit profiles.
- Replace the stand-in passages with your own story. They are listed in the project notes file `blog/drafted-answers.md`.
