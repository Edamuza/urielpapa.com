# DESIGN.md

The look of urielpapa.com, written down so new pages match it. PRODUCT.md owns voice, facts and audience; this file owns how things look. Decisions come from the Dec 2026 slop audit and site audit (Impeccable method), with Uriel's answers.

## 1. Who this is, in one sentence

- Positioning: "I build business websites, business systems and AI automation." Used in the default title tag, meta description, footer bio and the default social card.
- Status, used as written wherever a page mentions it: "Right now I'm looking for a full-time role, and taking small client projects on the side."
- The agency: VITE SEO Digital Advertising, founded March 2025 at 21, up to 22 people, closed in November 2026 after financial losses. Every page that tells it uses that month.

## 2. The look in three rules

1. Black and white, with one pine accent.
2. Hairlines, not boxes. The house patterns are the About year ledger, the homepage results ledger and the News list.
3. Type does the work: IBM Plex Sans at 600 for headings, 400 for text.

## 3. Colour tokens (src/styles/theme.css)

| Token              | Light   | Dark    | Use                                                        |
| ------------------ | ------- | ------- | ---------------------------------------------------------- |
| `--brand`          | #134e4a | #4fa89b | Rules, cursors, the active tab rule, small marks           |
| `--brand-ink`      | #134e4a | #9cd3c9 | Brand text, text on the tint                               |
| `--brand-fill`     | #134e4a | #0f766e | Filled buttons, the closing panel; text is `--on-brand`    |
| `--on-brand`       | #ffffff | #ffffff | Text on `--brand-fill`                                     |
| `--brand-tint`     | #dcebe8 | #12302c | Chip-sized things and the one hero marker. Never a slab    |
| `--control-border` | #8a8a8a | #6e6e6e | Outlined buttons and controls (3:1 or better)              |
| `--border`         | #e5e5e5 | #262626 | Hairlines                                                  |
| `--portrait-bg`    | #e8e8e8 | #ffffff | Behind the portrait cut-out; never with `--foreground` text |

Contrast pairs that must hold: white on `--brand-fill` (9.5:1 light, 5.5:1 dark); `--muted-foreground` on `--background` (6.7:1 light, 7.8:1 dark); placeholders use `--muted-foreground`. Focus rings are `--accent`, and white (`--on-brand`) on the pine panel.

## 4. Type

- IBM Plex Sans 400, 500, 600, 700 (with italics) and IBM Plex Mono 400, 500, self-hosted from @fontsource, latin plus latin-ext (latin-ext carries the peso sign and loads only when a page uses it). Fallback metrics in src/styles/fonts.css; recompute them if the fonts change (skill: urielpapa-site-development).
- One scale: `h1` and `h-display` at 600, tracking -0.02em; `h2` 1.6rem 600; `h3` 1.25rem 600; body 17px 400; `meta` 0.875rem muted.
- Sentence case for interface headings. Post and news titles keep their own case (an SEO decision for Uriel).
- Measure: about 34 to 36rem for reading text (the detector flags lines over 80 characters).
- Mono only for dates, counters and code.

## 5. Layout

- Page width `max-w-app` (70rem). One reading column; an optional left rail (table of contents, source and date).
- Spacing steps on the homepage: 4rem inside a chapter, 7rem between chapters, the most before the How I work board.
- The header is a floating pill stuck at the top; sticky elements start below it (about 6rem). Anchor targets use `scroll-padding-top: 6rem`.

## 6. Components

- Header pill: name plus the 44px portrait tile; "Book a call" with a calendar icon. On the homepage the header button is outlined until the page scrolls.
- Footer: one portrait, the bio, topics, site links, profiles, and the movie quote as a signature on the bottom line.
- Buttons: filled (`btn-brand`, `btn-filled`) and outlined (`btn`, `btn-pill`). Pills only.
- Ledger row: a number column and a sentence column, hairline between rows, the whole row a link with a `title`.
- Project tile: screenshot, year and honest status, title, the full result, tools in mono. Hover changes the border colour only.
- Radii: full pill (999px) for buttons and chips, 12px (`rounded-xl`) for images, tiles and panels.

## 7. Banned

A kicker or eyebrow label above a section heading. Bracketed labels. Mint slabs. Cards as page structure, nested cards, filler cards. More than two radii. Unicode arrows on links (except "↗" on external links). Stock photos and illustrations. Dot grids and glows. Clamped, cut-off sentences. Endless marquees without a pause. A second portrait. More than one teal marker per page.

## 8. Imagery

Allowed: the one portrait (header cut-out, and the square in src/assets/images/uriel-papa-square.jpg for avatars and the Person schema), real screenshots, real event and team photos with date and place in the caption, and the How I work board. In dark mode, screenshots in prose get a 1px `--border` frame. A post without a real image runs with none.

## 9. Voice mechanics (PRODUCT.md has the rules)

- Calls to action: "Book a call", "Book a free 15-minute call", "Book my call". The line under the big buttons gives the call's facts from `BOOKING` ("On Google Meet, weekdays 9am to 5pm Philippine time. No obligation.").
- Services written once: business websites, business systems, AI automation (and the SEO that gets a site found).
- At most one line per section that talks straight to the reader; four on the homepage.

## 10. Proof rules

Every number links to the page that states it. Recommendations word for word, titled by relationship ("people I worked with"), never implied to be clients. Client names and quotes only with permission. Project status labels: Live, Internal system, Private client portal, Live demo (sample data), Open source.

## 11. Motion

Two authored moments: the portrait flight into the header, and the How I work board. Entrance rise on load. Reduced motion: no movement; the entrance keeps a short fade.

## 12. Social cards (src/utils/ogCard.ts)

Plain black with a pine rule at the bottom, the title in IBM Plex Sans, the name in a pine pill. Home: the portrait. Project pages: the project's screenshot in colour. Everything else: type only.

## 13. Page modes

Persuade pages (Home, About, Projects, Contact, Newsletter): one action, proof before the ask. Read pages (posts, news, topics, stack, events, now): a calm column; the brand lives in the frame.

## 14. Open decisions (waiting on Uriel)

- Client quotes with permission; live URLs and screenshot permission for the 12 client sites.
- How posts are drafted and checked (a process line for the author box and /news).
- The first newsletter issue date.
- Whether to keep the earlier agency name ("Vercel Digital Marketing") in the About caption, and a cleaner LinkedIn URL.
- Not approved (Dec 2026), left as they are: removing the About selfies, trimming social profiles, removing the footer launch badge, changing contact-form budget and timing presets.
