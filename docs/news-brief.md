# News take brief for urielpapa.com

A news take is a short post (frame `news-take`, shown under /news) on a real announcement or incident, with Uriel's practical take. Follow docs/writing-brief.md for voice, facts, links and frontmatter, plus these rules.

## What qualifies

- A real, verifiable event: a release, announcement, policy change, study, outage or security incident, ideally from the last 60 days (August to October 2026).
- It must connect to one of the site's topics: AI, automation, technology and business, SEO/GEO/AEO, tech stacks, marketing, the founder's journey. Ask: would a founder or small-business owner in the Philippines, or a developer building for them, change something after reading it?
- **At most 3 takes a week** (Monday to Sunday, Manila time). Before researching, count the takes whose `published:` date falls in the current week, leaving out Philippine briefs (`phBrief: true`, written by their own task, see docs/content-500.md); at 3, publish nothing and log `skipped | weekly cap reached`. Fewer, stronger takes beat a daily one: the 12 Nov 2026 SEO audit found that 59 of 75 posts were news takes, which drew 67% of impressions and 2 clicks in four weeks.
- **Every take needs a Philippine or small-business angle** that changes what a reader does. In: Philippine regulation, payments, platforms, prices and availability (BIR, DTI, DICT, BSP, SEC, NPC, GCash, Maya, TikTok Shop PH, Shopee, Lazada, local pricing and launches), and global changes with a concrete cost or action for small businesses (a platform fee or pricing change, a policy change, a security incident that needs patching). Out: big-tech corporate news with no action for a small business (earnings, IPOs and filings, stock moves, executive probes, acquisitions, model launches with no price or workflow change). This is where the site already ranks: TikTok Shop PH fee at position 8.6, iPhone Duo PH price at 8.5, Maya Apple Pay at 11.0, BIR RMC 98-2026 at 1.
- One announcement per take. Never two takes on the same event: check existing files first (`grep -l "frame: news-take" src/content/blog/*.mdx`, then read their titles and `sourceUrl`).

## Facts

- Open the primary source (official announcement, advisory, changelog, CVE record, postmortem, filing) and set it as `sourceUrl`. Use news coverage only as a secondary link.
- Every date, version number, CVE ID, figure and quote must come from a page you opened, linked inline.
- If you cannot verify that an event happened as described, do not write it. Report it back instead.
- Security incidents: name the affected product and versions, the CVE or advisory ID if one exists, the date disclosed, what an attacker could do, whether it was exploited in the wild (only if the source says so), and the fixed version. Never include exploit code or step-by-step attack instructions. Focus on what to check and how to fix it.

## Shape

- Standard take: 450-750 words of body text. In-depth security take: 900-1,400 words.
- First paragraph: what happened and why it matters, in 2-3 sentences, naming the company and product.
- Second paragraph: one sentence linking up to the topic page, and a link to a published post only where it is genuinely related.
- H2 questions, in this order: "What happened?", "What changed, in plain words?" (or, for incidents, "Who is affected?" and "How serious is it?"), "What does it mean for small businesses and founders?", "What should you do now?" (a numbered checklist for incidents). In-depth security takes can add a timeline table and a "What can we learn from it?" section.
- Takeaways: 3-4 quotable sentences, each with a specific fact.

## Images (optional, never stock)

Decided 11 Dec 2026 (DESIGN.md section 8): no stock photos. A take needs no image. Add one only when it shows something real that helps the reader:

- a screenshot you took of the thing itself (the setting, the pricing page, the error, the dashboard), with private details blurred;
- an official image published by the subject of the story (a product shot or diagram from the company's own announcement), credited to them;
- Uriel's own photo or a urielpapa.com diagram.

Never a freely licensed "concrete photo of the subject" (servers for a cloud story, a payment terminal for a payments story), and nothing from Wikimedia Commons, Openverse, Unsplash, Pexels or Flickr. `scripts/check-posts.mjs` fails the build when a caption credits one of those libraries or a Creative Commons license. `scripts/news-photo.mjs` is retired; don't use it.

Format: `![Alt text](../../assets/images/content/<slug>-1.png "Alt text")`, then an italic caption on the next paragraph saying what it shows and where it is from (for example `*The new fee table on TikTok Shop's seller center, captured 12 Dec 2026.*`). Every link in a caption has a title.

## Embeds (required: at least one X or Threads post)

Every news take embeds at least one X or Threads post about the story. `scripts/check-posts.mjs` fails the build for a take published from 4 Nov 2026 on without one. Add a YouTube video as well when an official one helps; at most three embeds in all.

- **Which post, in order of preference:** (1) the company's or the named executive's own post that announced the news, or a thread that explains it; (2) the official account of the product, team or agency involved; (3) a post about the story from a named, identifiable expert, company or reputable news organization's own account (for example Reuters, Bloomberg, Rappler or Inquirer). Never rumours, leaks, parody, anonymous or aggregator accounts. Only (1) and (2) can count as a source for facts (see "Facts"); a (3) post is there for the reader, and the post's text must not add claims the article doesn't support.
- **Finding the post:** web search rarely shows X post links. Run `node scripts/social-post.mjs recent <handle> [words…]` for each likely account (the company, its product or developer account, the named executive) to list its recent posts with their URLs. Some big accounts are not listed by this mirror; try the next account on the list.
- If no post from any of those accounts exists for a story, that story can't be the day's take: pick the next strongest candidate that has one.
- If every reader fails (the hosts are unreachable, not the post missing), do not publish without the embed: report which hosts failed and try again later the same day.
- **YouTube:** `<YouTube id="VIDEO_ID" title="Exact title" channel="Exact channel" />`, verified with YouTube's oEmbed (see docs/enrich-brief.md).
- **X or Threads:** `<SocialPost platform="x" url="https://x.com/user/status/ID" author="Account name" handle="user" date="YYYY-MM-DD" text={"Exact post text, with \n between paragraphs"} />` (`platform="threads"` for Threads). `date` is the post's UTC date (the first 10 characters of `created_at`), which matches the dates companies give in their announcements. Get the tag with `node scripts/social-post.mjs <post URL>`: it reads the post through X's embed server, then FxTwitter, then X's oEmbed (Threads: the post page), and prints the tag with the exact text, UTC date, photos and link preview. Never type or edit the text by hand. Write links as full URLs (the expanded address, never t.co) so they show as links; drop only the trailing pic.x.com/t.co link that points at the post's own photo.
- **Photos, video and link previews:** the card shows what the post shows. Add the post's photos (up to 4) with `media={[{ src: "https://pbs.twimg.com/media/ID.jpg", alt: "…", width: 1200, height: 800 }]}`, taking `src`, `width` and `height` from `mediaDetails` in the syndication response (or `media.all` from fxtwitter). For a video, use its poster image with `type: "video"`; the poster opens X's own player. Alt text: the post's own alt text when it has one, otherwise describe the image after looking at it. If the post has a link preview, add `card={{ url: "<expanded link>", title: "…", description: "…", domain: "example.com", image: "<card image URL>", imageAlt: "…" }}` from the response's `card.binding_values`. Threads image URLs expire, so for Threads skip `media` and let the button show the photos. The post's own photos don't count toward the 2 or 3 photos above.
- The card is static: no X or Threads script loads until the reader presses "Show full post". It gives every link and image a title by itself.
- Put the embed right after the paragraph it supports, with a one-line lead-in ("Moonshot announced it on X:"), never before the first H2.

## Frontmatter specifics

```yaml
frame: news-take
sourceUrl: https://<primary source>
published: <today, YYYY-MM-DD>
updated omitted
businessImpact: []
related: [] or up to 2 published slugs
projects: []
draft: false
```

`published` is the day the take goes live (never a later date). Hub: the closest of ai, automation, tech-and-business, seo-geo-aeo, tech-stacks, marketing, founder-journey. Security incidents in developer tools go under tech-stacks; incidents about business software or certificates go under tech-and-business; search spam and SERP poisoning go under seo-geo-aeo.

## Model

Read src/content/blog/gpt-6-sol-luna.mdx (a published news take with an X embed) before writing.
