---
title: This Site's Build Fails if a Link or Image Has No Title
description: >-
  urielpapa.com won't deploy if any image lacks alt text and a title, any link
  lacks a descriptive title, or any internal link points to a missing page.
hub: tech-stacks
published: 2026-12-13
related: geo-and-aeo-fundamentals
syndication: []
draft: false
---

Every time urielpapa.com builds, a script reads every HTML page in the output and fails the build if it finds a problem. Nothing ships until it passes.

The script, `scripts/check-html.mjs`, checks four things on every page:

- **Images** must have both alt text and a title.
- **Links** must have a title that says more than the link text or the URL.
- **Internal links** must point to a page that exists in the build.
- **Schema.org data** must be valid JSON-LD with a node for the page itself.

It also checks one rule of my own. No link can say "Work with me", because the call to action on this site is "Book a call", and the script keeps every page using the same words.

The RSS feed goes through the same checks, so a post's links carry their titles into feed readers too.

I added the check because these mistakes are easy to make and hard to spot by eye. A missing alt text or a dead internal link looks fine in a browser. When I merged a batch of news posts that used "work with me" and stock photos, the build stopped until I fixed them.

Clear alt text, link titles and schema also help search engines and AI assistants understand a page, which is the idea behind my [GEO and AEO fundamentals guide](/blog/geo-and-aeo-fundamentals "GEO and AEO fundamentals: what everyone should know about AI search").
