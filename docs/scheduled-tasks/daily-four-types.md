# Scheduled task: one note, glossary term, answer and release note a day

Schedule: every day at 10:00 (Manila), as the Hermes cron job "urielpapa.com daily short pages". Uriel asked for it on 13 Dec 2026 ("create a schedule post of this everyday into every post type"), after the first 12 pages of these types went live in commit 729f3b5, and authorized publishing to main without review within the rules below. A page that fails a rule is not published; fewer pages is always better than a weak one.

The job works in its own clone, `~/.hermes/work/urielpapa-content`, never in `~/Documents/GitHub/urielpapa.com`, where Uriel and other sessions edit by hand.

## 1. Get ready

- `cd ~/.hermes/work/urielpapa-content && export PATH=/opt/homebrew/opt/node@24/bin:$PATH`.
- `git status --short`. If anything is uncommitted from an earlier run, read it: finish it if it is a complete page that passes the build, otherwise `git stash` it and say so in the summary.
- `git checkout main && git pull --rebase origin main`, then `pnpm install --frozen-lockfile` if `pnpm-lock.yaml` changed.
- Read `docs/content-500.md` (types, monthly caps, the quality gates), `docs/writing-brief.md` (voice and facts), `docs/queue/answers.md` and `docs/queue/glossary.md`.
- Read the four models to match, written on 13 Dec 2026: `src/content/answers/ai-agent-or-workflow.md`, `src/content/glossary/model-context-protocol.md`, `src/content/releases/astro-7-5.md`, `src/content/notes/how-i-build-plays-on-a-clock.md`.
- Count each type's pages published this calendar month (Manila time) from their `published:` dates. A type at its monthly cap in `docs/content-500.md` is skipped today and logged `skipped | monthly cap reached`.

## 2. Write at most one page of each type

Every page: frontmatter exactly as `src/content.config.ts` requires, `published:` (and `lastChecked:` where the type has it) set to today, `draft: false`. Question H2s; the first sentence under each H2 names its subject and answers the heading. Every number, price, version and date comes from a page opened today and is linked where it is used. Every link has a descriptive title: `[anchor](url "what the reader gets")`. Link to at least one published long post that goes deeper, and to the other short pages where they really relate. Write in Uriel's voice as `docs/writing-brief.md` and the human-writing skill describe: plain words, no em dashes, no hype, never "he" or "him" for Uriel.

### Answer (`src/content/answers/<slug>.md`)

- Take the first `queued` line in `docs/queue/answers.md`. Search the repo (`grep -ril "<key words>" src/content`) first; if a page already answers it, set the line to `covered: <path>` and take the next.
- At least 2 sources opened today, official ones first. 250 to 700 words counting the short answer. The `answer` field answers outright in about 40 words.
- Set the queue line to `published: <slug>`.

### Glossary term (`src/content/glossary/<slug>.md`)

- Take the first `queued` line in `docs/queue/glossary.md`, with the same repo search first. Skip a term whose "What is …" explainer post already exists (the queue file explains why).
- At least 1 source opened today. 300 to 600 words. `heading` is the H1 as people ask it.
- Add a link to the new term from its first mention in 1 existing post where it helps the reader.
- Set the queue line to `published: <slug>`.

### Release note (`src/content/releases/<tool>-<version-with-dashes>.md`)

- Check the official release page, blog or GitHub releases of the tools on the Stack page (`src/content/stack/*.yaml`), starting with the ones this site runs on (Astro, Vite, Tailwind CSS, n8n, Claude Code, Next.js, Laravel). Keep a minor or major version, a breaking change or a security fix released in the last 14 days. Confirm the date on GitHub releases or the official post.
- Skip a version that already has a release note or a news take (`grep -ril "<tool> <version>" src/content`). If nothing qualifies today, write no release note and log `skipped | no new release`.
- 200 to 450 words, every claim from the official source, `previous:` set to the tool's last release note if one exists. The build needs a table, a code block or a link to Uriel's own posts in the body.

### Note (`src/content/notes/<slug>.md`)

- Notes are about how urielpapa.com itself is built. Pick one change from `git log --since="14 days ago" --format="%h %s"` that no note covers yet (read the titles in `src/content/notes`).
- Every fact comes from the repo: the commit, the code it changed and its comments. Describe what the site does and why the commit says it changed. Never add a feeling, a reaction, a client, a result or a number the repo does not show. Short: 150 to 350 words, `related:` one published post.
- If no recent change is worth a note, write none and log `skipped | no new site change`.

## 3. Check and publish

- `pnpm exec prettier --write` on every changed file, then `pnpm build`. It must pass: `check-content.mjs` (the quality gates), `check-posts.mjs`, `astro check`, the build and `check-html.mjs`. Fix the page and re-run. If a page cannot pass, delete it and log why. Never weaken or skip a check.
- Append one line per type to `docs/publish-log.md`: `- YYYY-MM-DD | answer | published | <slug> |` (tasks: `answer`, `glossary`, `release`, `note`), or `skipped` / `failed` with the reason.
- Commit everything in one commit as the repo's configured user, with no Co-Authored-By lines: `Short pages: <titles>`. `git pull --rebase origin main`, run `pnpm build` again if the rebase brought in new commits, then `git push origin main`.
- Wait about 2 minutes, then check each new URL returns 200 (`curl -sL -o /dev/null -w '%{http_code}' https://urielpapa.com/<type>/<slug>`). Run `node scripts/indexnow.mjs` for the new URLs if it exists.
- End with a run summary of 2 to 5 lines: each page published with its URL, and each type skipped with the reason.
