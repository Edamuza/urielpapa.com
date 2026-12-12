---
title: The Homepage Portrait Moves With CSS, Not a Scroll Script
description: >-
  On urielpapa.com the portrait that slides into the header is a scroll-driven
  CSS animation. A JavaScript version lagged behind the finger on phones.
hub: tech-stacks
published: 2026-12-13
related: pagespeed-insights-100-guide-for-business-owners
syndication: []
draft: false
---

When you scroll down the homepage, my portrait shrinks and slides up into the header. That movement is a scroll-driven CSS animation. No script runs while you scroll.

The first version used JavaScript. A script listened for scroll events, worked out how far you had scrolled, and moved the portrait. On a laptop it looked fine. On a phone it trailed behind my finger. Phones scroll the page on a separate thread, so the page has already moved by the time a scroll script runs. Making the script faster helped a little, but it could never catch up.

The fix was to let the browser do it. CSS now has `animation-timeline: scroll()`, which ties an animation's progress to the page's scroll position. The browser moves the portrait in the same step as the scroll, so the two can't drift apart. On load, a small script measures where the portrait starts and where it ends up in the header, then writes keyframes and scroll ranges in pixels. After that, it does nothing.

Two cases still use the old script: browsers without scroll-driven animations, and devices set to reduce motion.

Speed on paper and smoothness in the hand are different tests. My [PageSpeed Insights guide](/blog/pagespeed-insights-100-guide-for-business-owners "How I got 100 on PageSpeed Insights: a guide for business owners") covers the first. This was the second.
