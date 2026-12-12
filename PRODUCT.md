# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Business owners** (mostly small and mid-size, Philippines first) who might hire Uriel for a website, business system, AI automation or SEO project. They want proof he can turn a business problem into a working system that pays off.
- **Employers and recruiters** hiring for AI automation, full-stack or SEO roles, checking fit, track record and how he works.
- **Readers** of the writing on AI, automation, tech stacks, SEO, GEO and AEO, marketing and the founder's journey.
- **Event organizers** who might invite him to speak.

## Product Purpose

urielpapa.com is Uriel Papa's personal site: a builder and founder in the Philippines who shares what he learns and takes on a small number of projects. Success is a visitor who trusts the work enough to read on, book the free 15-minute discovery call, hire him, or invite him to speak.

## Homepage redesign goals

The homepage at `/` should attract both project inquiries from prospective clients and job opportunities from employers or recruiters. Neither audience is out of scope.

The primary call to action for both audiences is "Book a call": the free 15-minute discovery call, booked through the "Work together" form at `/contact#work` with Google Calendar slots. That form already asks for project details and hiring details, such as the role title and job post.

Calls to action follow Ilzam's pattern, site-wide, all leading to the discovery call at `/contact#work`:

- Header, every page: a "Book a call" pill with a phone icon, replacing "Work with me".
- Hero: a filled "Book a free 15-minute call" pill with a phone icon, next to an outlined "See how it works" pill that scrolls to the How I work board.
- Closing call to action: "Book a free 15-minute call" again.

The line for employers, used as written, sits in the "Your story" section: "I see myself as part of an organization where capable people give hard problems their full attention and challenge one another to build something that matters." Uriel's status, used as written wherever a page mentions it (Home story, About, Now, Contact; decided 11 Dec 2026): "Right now I'm looking for a full-time role, and taking small client projects on the side." Pages don't name specific roles.

Homepage sections, in order:

1. Hero: who Uriel helps, "Book a call", the portrait. The one teal marker on the site sits on the hero's punchline.
2. Shipped, "Build. Automate. Shipped.": four featured projects, three stats that count up once, and a "Book a call" line (it replaced the old results ledger and the old shipped grid).
3. How I work, "How I Build": the five-stage board (Grill, Spec, Design, Test, Review) with a problem picker.
4. Services, "Where is your business right now?" (Uriel, 11 Dec 2026, in the layout of ilzam.dev's "What I do"): three services as rows with an icon and a short story; the chosen one opens a card with a chip, "What you get", a checklist and one real result from `RESULTS`.
5. "What working with me looks like" (Uriel, 11 Dec 2026, in the layout of ilzam.dev's "Working together"): heading left (sticky), four numbered steps on a line that fills on scroll: a free 15-minute call, a plan in plain words before work starts, working pieces along the way, launch and one month of support.
6. (Removed by Uriel, 11 Dec 2026: the "My story" section, "I started an agency at 21 and closed it in November 2026". The full story stays on /about.)
7. Proof, "Reviews and recommendations" (Uriel, 11 Dec 2026): every LinkedIn recommendation, word for word, from `src/data/recommendations.json`, as a manual carousel of cards (a scroll-snap row that moves only when the visitor swipes, uses the arrow keys or clicks the previous/next arrows; it never moves on its own) with each person's LinkedIn photo and a link to their profile; "Read all" opens the full text in a pop-up. Never shorten or edit them; the full text stays in the page.
8. Writing: "Latest writing" carousel of the six newest posts, then Start here. News, topics, notes and events live in the nav and footer. Layout (Uriel, 11 Dec 2026): one card per post with its picture on top (hero or first body image; otherwise the post's own type-only social card), swipe or arrows, 3 cards on desktop, 2 on tablets, about 1.2 on phones.
9. A closing "Book a call".

"Book a call" appears three times on the homepage: the header, the hero and the closing panel. The line under the two big buttons gives the call's facts from `BOOKING` (Google Meet, weekday hours, no obligation), not a repeat of the button.

Homepage style (slop audit, Dec 2026): no kicker or eyebrow labels above section headings, no arrows on links (except "↗" on external ones), no cards except project tiles, the How I work board and the closing panel, hairlines instead of boxes, and lines that talk straight to the reader only where the visitor is doing something: the hero (which names both readers, the business owner and the recruiter), services, the "If you're hiring" line in the story, and the closing (Uriel asked for a direct, strong tone on 11 Dec 2026).

No prices or rates anywhere on the site (Uriel, 9 Dec 2026).

"What changed, and why it matters to you" and "How I use AI tools in real work" leave the homepage; their links move into the writing section.

Use [Ilzam's homepage](https://ilzam.dev/) as the reference for visual personality, direct messaging, project proof, and a hands-on demo. Develop a distinct expression using Uriel's own work and evidence.

The homepage gets a new look and the rest of the site then adopts it, so the homepage leads the site's design. The look keeps the black-and-white base and adds one pine brand colour (`--brand`, `--brand-ink`, `--brand-fill` and `--brand-tint` in src/styles/theme.css). No illustrations: the portrait, real project screenshots and the How I work board are the only visuals. Fonts: IBM Plex Sans for headings and body (headings at 600), IBM Plex Mono for dates, counters and code; both carry the peso sign. They replaced Plus Jakarta Sans and JetBrains Mono in Dec 2026 (the site audit flagged Plus Jakarta as an overused AI-template face; Atkinson Hyperlegible was the first choice but has no peso sign). The brand colour is one pine (#134e4a); the mint tint is for chip-sized things and the hero marker only.

The hands-on demo is the "How I work" board (src/components/HowIWork.astro): one card, "Answer from our own documents", moves through the five stages Uriel uses on every feature (Grill, Spec, Design, Test, Review) while the explanation above it changes.

## Positioning

"I see the problem. I build the solution. I grow the business." This is the homepage headline (the marker sits on "I grow the business") and the share image text; keep it word for word. Uriel goes end to end, from a business problem to a shipped system to growth, and has the numbers from his own agency, VITE SEO Digital Advertising, to show it: he founded it at 21 and grew it to a team of up to 22 before it closed after financial losses in November 2026.

## Evidence and constraints

- Facts about Uriel come only from the site itself and his resume (Papa_Resume.pdf, November 2026). The About page may use the resume's career timeline, team and delivery numbers, client names (Noyona Cosmetics, Icamen Legal) and full skills list. Never invent experiences, numbers, clients, quotes or results.
- Home page results (`RESULTS` in src/config.ts) must link to a page that states the same figure.
- Do not publish his phone number.
- Every link carries a `title` (the build's HTML check fails without one).

## Voice and tone

**Who's talking:** a builder sitting across the table from a business owner. He has run a team, signed the payroll and shipped the code, so he talks plainly and doesn't need to impress anyone.

**Four traits**
- **Direct.** Say the point first. Short sentences. If it fits in five words, use five.
- **Grounded.** A real number beats an adjective. "US$390 a month saved", never "huge savings".
- **Honest.** Own the failures (the agency closed) and the limits ("I'll tell you straight if I can help").
- **Warm but firm.** Friendly, never soft. No begging, no hype.

**Sound human, not polished (about 90%)**
- Write like you talk: contractions, sentences that start with "So", "But", "And", "That's why", "Honestly".
- Fragments are fine. "Real numbers. Real work."
- Natural Filipino-English rhythm is welcome. Spelling and facts are always correct; it's the rhythm that stays loose, not the grammar.
- Transition words carry the story: so, but, that's why, then, honestly, here's the thing, one rule though.

**Never sounds like AI**
- No em dashes. No "not just X, but Y". No three-item lists in every sentence.
- Banned words: seamless, unlock, leverage, elevate, empower, game-changer, cutting-edge, robust, "without the hype", "in today's fast-paced world".
- No rhetorical-question pile-ups. One question, then the answer.

**Words people actually search (Google Trends, Philippines, 2026)**
- Use: save money, save time, revenue, profit, business growth, automation, AI tools, business website, business system, Facebook ads, TikTok Shop, SEO.
- Avoid as headline words: ROI, cost saving, sales growth, lead generation, website developer, "AI automation" on its own.

**Where it applies:** the home page talks about the visitor's business and how the work helps it; the About page tells Uriel's own story.
