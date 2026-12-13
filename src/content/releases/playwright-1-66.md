---
title: "Playwright 1.66: Retry Rules, Project Servers and MP4 Video"
seoTitle: "Playwright 1.66 Release: Retry Rules and MP4 Video"
description: >-
  Playwright 1.66 sets retries by error message, starts a web server only for
  the project that needs it, and records MP4 video in Chromium without FFmpeg.
tool: playwright
version: "1.66"
releasedOn: 2026-12-10
sourceUrl: https://playwright.dev/docs/release-notes
hub: tech-stacks
upgrade: >-
  Yes, soon. Every change in Playwright 1.66 is opt-in, so existing test
  suites keep working, and the retry rules help suites with flaky crashes.
previous: null
sources:
  - title: Playwright v1.66.0 release on GitHub
    url: https://github.com/microsoft/playwright/releases/tag/v1.66.0
  - title: Installation and updating (Playwright docs)
    url: https://playwright.dev/docs/intro
published: 2026-12-13
draft: false
---

## What changed in Playwright 1.66?

Playwright 1.66, released on 10 December 2026 according to its [GitHub release page](https://github.com/microsoft/playwright/releases/tag/v1.66.0 "Playwright v1.66.0 release on GitHub"), gives test suites more control over retries and test servers. The [Playwright release notes](https://playwright.dev/docs/release-notes "Playwright's official release notes") list these main changes:

| Change in Playwright 1.66 | What it does |
| --- | --- |
| Retry rules | `retries` takes a list of rules that set the retry count by error message |
| `retryStrategy: 'deferred'` | Queues retries after tests that haven't run yet, and lets them run in parallel |
| `testProject.webServer` | Starts a web server only when its project is selected |
| `locateOnlyVisible` | Makes locators find only visible elements; off by default |
| `extension://` in `connectOverCDP()` | Connects to a browser profile through the Playwright Extension |
| MP4 screencasts | Records AV1 video to `.mp4` in Chromium with no separate FFmpeg process |

## How do the new retry rules work?

Playwright 1.66 lets you retry some failures more than others. The release notes show this config, which retries every failure once and a crashed browser or worker up to 3 times:

```js
// playwright.config.ts
import { defineConfig } from "@playwright/test";

export default defineConfig({
  retries: [
    { count: 1 },
    { count: 3, condition: /Target crashed|worker process exited unexpectedly/ },
  ],
});
```

The largest matching `count` applies, and the latest failed attempt decides which rules match.

## Which browsers does Playwright 1.66 ship with?

Playwright 1.66 bundles Chromium 160.0.8195.19, Firefox 162.0 and WebKit 27.2, and the release notes say it was also tested against Google Chrome 159 and Microsoft Edge 159. The [Playwright install guide](https://playwright.dev/docs/intro "Installing and updating Playwright, in the official docs") updates the package and its browsers with `npm install -D @playwright/test@latest`, then `npx playwright install --with-deps`.

## Who should upgrade?

Teams whose test suites fail now and then on crashed workers get the most from this release, because the retry rules separate those from real failures. My [Stack page](/stack "The tools I use, on my Stack page") lists Playwright for PDF rendering in the client quotation portal. If you drive Playwright from an AI agent instead, my guide to [the best free MCP servers for SEO and website work](/blog/best-free-mcp-servers-seo-web "The best free MCP servers for SEO and website work") covers Playwright MCP.
