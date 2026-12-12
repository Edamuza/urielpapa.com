---
title: "Next.js 16.5: Faster Turbopack Builds and Cross-Deployment Cache"
seoTitle: "Next.js 16.5 Release: Faster Builds, Shared Cache"
description: >-
  Next.js 16.5 makes cold Turbopack builds faster, lets 'use cache: remote'
  entries survive redeploys, and adds bundle reports during next build.
tool: nextjs
version: "16.5"
releasedOn: 2026-12-02
sourceUrl: https://nextjs.org/blog/next-16-5
hub: tech-stacks
upgrade: >-
  Yes for apps already on Next.js 16. Faster builds and the cache change need
  no code changes. Leave the Go and image safe mode features for testing.
previous: null
sources:
  - title: v16.5.0 release on GitHub
    url: https://github.com/vercel/next.js/releases/tag/v16.5.0
published: 2026-12-13
draft: false
---

## What changed in Next.js 16.5?

Next.js 16.5, released on 2 December 2026, is mostly about build speed and caching. On a 30-core build machine compiling Vercel's own dashboard, the [Next.js 16.5 release post](https://nextjs.org/blog/next-16-5 "Next.js 16.5 release post on the Next.js blog") reports these results against 16.4.6:

| Measurement (vercel.com dashboard) | 16.4.6 | 16.5.0 |
| --- | --- | --- |
| Cold compile | 183 s | 44 s |
| Cold full production build | 325 s | 159 s |
| Peak memory, cold compile | 24.1 GB | 15.0 GB |
| Cache size on disk | 2.96 GB | 2.56 GB |

Those are Vercel's benchmarks on one large app. On five other Vercel apps, the post reports peak memory down 6% to 27%.

## What else is new?

- **Cross-deployment caching.** Functions marked `'use cache: remote'` can reuse cache entries from the previous deployment when their code, dependencies and environment values haven't changed. Before, every deploy reset them.
- **`next build --analyze`** writes a bundle report from the production build itself, so there is no second compile.
- **Turbopack's cache cleanup** is now on by default, so the dev cache grows with the app, not with the number of edits.
- **`next upgrade --ci`** sets up a GitHub Actions workflow in which a coding agent upgrades the app and opens a pull request for you to review.
- **Experimental:** Go Route Handlers (`route.go` files), Go Proxy, and a sandboxed safe mode for image optimization.

## Should you upgrade?

If you are on Next.js 16 already, yes. The build and cache gains need no code changes, and an unchanged `'use cache: remote'` function can reuse its cached results after a deploy instead of querying the database again. Treat the Go features and image safe mode as experiments. I used Next.js beside Laravel in one ERP, and wrote up what each did well in [Laravel vs Next.js](/blog/laravel-vs-nextjs "Laravel vs Next.js: what I learned using both in one system").
