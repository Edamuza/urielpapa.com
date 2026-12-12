---
title: "Vite 8.4: Stricter Dev Server File Access, Safer Dynamic Imports"
seoTitle: "Vite 8.4 Release: Allow-List File Serving and More"
description: >-
  Vite 8.4 adds an opt-in allow-list for files the dev server will serve, retries
  CSS for failed dynamic imports, and stops you running the same dev server twice.
tool: vite
version: "8.4"
releasedOn: 2026-11-26
sourceUrl: https://vite.dev/blog/announcing-vite8-4
hub: tech-stacks
upgrade: >-
  Yes. Then try server.fs.strict 'extended' with an empty server.fs.allow in
  development, since Vite plans to make that allow-list the default.
previous: null
sources:
  - title: v8.4.0 release on GitHub
    url: https://github.com/vitejs/vite/releases/tag/v8.4.0
published: 2026-12-13
draft: false
---

## What changed in Vite 8.4?

Vite 8.4, released on 26 November 2026, adds a stricter way to decide which files the dev server will serve. The [Vite 8.4 announcement](https://vite.dev/blog/announcing-vite8-4 "Vite 8.4 announcement on the Vite blog") explains that the old check was a block-list, so Vite kept patching ways around it, and "the number of attacks are increasing." With `server.fs.strict: 'extended'` and `server.fs.allow: []`, the dev server only serves files your entry point actually references. The team says it intends to make this the default in the next major version. To try it now:

```js
// vite.config.js
export default {
  server: {
    fs: {
      strict: "extended",
      allow: [],
    },
  },
};
```

The check is there for a dev server that other machines can reach, which is the risk the Vite team describes.

## What else is new?

- **Retrying dynamic imports.** Browsers can now retry a dynamic import that failed to load. Vite 8.4 re-fetches that chunk's CSS too, so a second click can succeed after a failed first one.
- **Subpath imports in CSS `url()`.** Vite now recommends subpath imports over `resolve.alias` or tsconfig paths.
- **Duplicate dev servers are blocked.** Starting a second dev server for the same project exits with an error that names the one already running. `--bypass-lock` skips the check.
- **Wasm source phase imports**, and a highly experimental bundled dev mode for server-side rendering.

## Should you upgrade?

Yes, it's a minor release. After upgrading, turn on the allow-list in development and see what breaks, since it will be the default later. This site runs on Astro, which uses Vite underneath, so I get these changes through Astro updates such as [Astro 7.5](/releases/astro-7-5 "Astro 7.5 release notes on urielpapa.com").
