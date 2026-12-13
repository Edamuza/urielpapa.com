---
title: One Script Runs All Three Homepage Carousels
description: >-
  The Shipped, Recommendations and Latest writing rows on urielpapa.com share
  one carousel module: native swipe, arrows from tablets up, three progress dots.
hub: tech-stacks
published: 2026-12-13
related: astro-7-content-sites
syndication: []
draft: false
---

The homepage on this site has three rows of cards you can scroll sideways: Shipped, Reviews and recommendations, and Latest writing. Since commit b379106, one module, `src/lib/carousel.mjs`, runs all three. Before that, Shipped and Latest writing each carried their own script.

Every row is still a plain scroll-snap row, so swipe, trackpad and keyboard work without any script. The module adds two things on top:

- **Arrows beside the heading**, shown from tablet widths up. On phones you swipe instead. Each press lands on the start of the next card rather than moving a fixed distance, so the row never stops halfway through a card, whatever the card widths and gaps.
- **Three dots under the row** that show whether you're at the start, the middle or the end, and jump there when tapped. A row with only two resting places shows two dots, because a middle dot would go nowhere. Each dot is small, but its button is a 44px-tall touch target.

Both stay hidden until the script finds that the row actually scrolls. The arrows also respect reduced motion: with that setting on, the row jumps instead of gliding. Nothing moves on its own.

The arrow and dot maths are pure functions with their own tests in `tests/carousel.test.mjs`, so a change to the card layout can't quietly break the stepping.

The site is built on Astro 7. My post on [what Astro 7 means for business content sites](/news/astro-7-content-sites "Astro 7 is out: what it means for business content sites") covers what I noticed building it.
