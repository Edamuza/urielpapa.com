---
title: "Astro 7.5: Portable Builds and a Rust Image Service"
seoTitle: "Astro 7.5 Release: Portable Builds, Rust Images"
description: >-
  Astro 7.5 lets you move a build to another folder or machine without
  rebuilding, adds a Rust-based image service and two experimental collection flags.
tool: astro
version: "7.5"
releasedOn: 2026-12-10
sourceUrl: https://astro.build/blog/astro-750/
hub: tech-stacks
upgrade: >-
  Yes for sites on Astro 7.x, especially with the Node adapter. Upgrade
  @astrojs/node and @astrojs/mdx at the same time, as the release post says.
previous: null
sources:
  - title: astro@7.5.0 release on GitHub
    url: https://github.com/withastro/astro/releases/tag/astro%407.5.0
published: 2026-12-13
draft: false
---

## What changed in Astro 7.5?

Astro 7.5, released on 10 December 2026, makes build output portable. According to the [Astro 7.5 release post](https://astro.build/blog/astro-750/ "Astro 7.5 release post on the Astro blog"), you can now "build your site in CI and deploy dist/ to a different directory or machine without rebuilding." Before this release, Astro's server code used absolute paths from the build machine, so moving `dist/` could leave the server looking for pages in the old folder. Astro now resolves those paths from the server entry point.

Only the portable output is on by default. Everything else in the release is something you turn on:

| Change in Astro 7.5 | On by default? | What it does |
| --- | --- | --- |
| Portable build output | Yes | Lets `dist/` move to another folder or machine without a rebuild |
| `@astrojs/image-napi` | No, set `image.service` | A Rust-based image service that "can offer better performance in select cases" |
| `serverIslands.routePrefix` | No | Serves server islands somewhere other than `/_server-islands/`, for reverse proxies |
| `experimental.collectionStorageDrivers` | No | Keeps large collections in a database such as SQLite instead of memory |
| `experimental.collectionMetadata` | No | Lets plugins find collections without knowing their names |

## Who should care about portable builds?

Portable builds matter if you build on one machine and run the site on another. With the Node adapter in standalone mode, the post says to copy `dist/` with a `node_modules/` folder next to it and start the server with `node dist/server/entry.mjs`. Cached builds can also be reused when the CI checkout path changes.

This site runs Astro 7.4.2 and builds with the Node adapter in standalone mode for my own server, so this is the change I'll test first. The [note on how this site is built](/notes/this-site-ships-no-javascript-by-default "This site is static HTML with very little JavaScript") explains the rest of the setup.

## Should you upgrade?

For most Astro 7 sites, yes: the portable output is a fix, not a new way of working, and the other additions are opt-in. Run `npx @astrojs/upgrade` and upgrade `@astrojs/node` and `@astrojs/mdx` with it if you use them. Leave the two experimental flags off unless a large content site is running out of memory.
