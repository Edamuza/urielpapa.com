# Publish log

One line per run of a scheduled task (daily news take, long-form publishing), newest at the bottom. The private dashboard at `/dashboard` reads this file, so keep the format exact:

```
- YYYY-MM-DD | task | status | slug | note
```

- **date**: the run's date in Manila time.
- **task**: `news`, `long-form`, or the daily short pages: `answer`, `glossary`, `release`, `note`.
- **status**: `published` (all went well), `warning` (published, but something went wrong or a rule was relaxed), `skipped` (nothing published on purpose) or `failed` (the run broke).
- **slug**: the post's file name without `.mdx`, or `-` when nothing was published.
- **note**: one sentence: what went wrong, or why the run skipped. Leave empty after a clean publish.

A skipped or failed run commits only this line (no post), so the dashboard can show it. Days before 1 Nov 2026 were not logged; the dashboard fills them in from the posts' publish dates.

## Runs

- 2026-11-01 | news | published | cma-meta-commercial-terms-probe |
- 2026-11-02 | news | skipped | - | No story was both strong and verified; 5 candidates rejected (unopenable sources, outside the 48-hour window, or press-only).
- 2026-11-03 | news | published | apple-q4-2026-results |
- 2026-11-04 | news | skipped | - | First run: no story had an embeddable X or Threads post, which was required then. Wikimedia Commons could not be reached for photos.
- 2026-11-04 | news | warning | claude-message-threads-beta | Second run, after the embed rule was relaxed. The build failed once and was fixed. No photos (Wikimedia Commons unreachable) and no embed.
- 2026-11-05 | news | warning | apple-siri-ai-developer-preview | No photos (Wikimedia Commons unreachable) and no embed (no verifiable post found).
- 2026-11-06 | news | warning | openai-gpt-image-2-6-gif-svg | No photos (Wikimedia Commons unreachable) and no embed (no verifiable post found).
- 2026-11-07 | news | warning | meta-acquires-conductor-agents | No photos (Wikimedia Commons unreachable) and no embed (no verifiable post found).
- 2026-11-08 | news | published | meta-muse-spaces-small-business |
- 2026-11-09 | news | published | nvidia-board-investigation-jensen-huang |
- 2026-11-10 | news | published | sec-data-breach-bir-probe |
- 2026-11-11 | news | published | chatgpt-businesses-claim-listing |
- 2026-11-12 | news | published | gemini-4-carbon-paid-developers |
- 2026-11-13 | news | skipped | - | Weekly cap reached: 5 takes already published this week (9 to 15 Nov), against the limit of 3 set after the 12 Nov SEO audit.
- 2026-11-13 | news | warning | gcash-no-signal-pay | Published on Uriel's request over the weekly cap (7th take of 9 to 15 Nov, limit 3); embed is a CLTV36 news post, as GCash has not posted about it on X.
- 2026-11-14 | news | skipped | - | Weekly cap reached: 7 takes already published this week (9 to 15 Nov), against the limit of 3.
- 2026-11-15 | news | skipped | - | Weekly cap reached: 7 takes already published this week (9 to 15 Nov), against the limit of 3.
- 2026-11-16 | news | published | shopify-stores-poppy-ai-agents |
- 2026-11-17 | news | skipped | - | No strong story with a Philippine or small-business action; Google Business Profile typed hours is not confirmed for the Philippines and the fuel price cut had no primary source.
- 2026-11-18 | news | published | apache-mod-http2-flaw-update |
- 2026-11-19 | news | published | openai-api-completion-window-discount |
- 2026-11-20 | news | skipped | - | Weekly cap reached: 3 takes already published this week (16 to 22 Nov).
- 2026-11-21 | news | skipped | - | Weekly cap reached: 3 takes already published this week (16 to 22 Nov).
- 2026-11-22 | news | skipped | - | Weekly cap reached: 3 takes already published this week (16 to 22 Nov).
- 2026-11-23 | news | published | php-session-flaw-phpaftershell |
- 2026-11-24 | news | published | dict-startup-grant-fund-applications |
- 2026-11-25 | news | skipped | - | Weekly cap reached: 3 takes already published this week (23 to 29 Nov).
- 2026-11-26 | news | skipped | - | Weekly cap reached: 3 takes already published this week (23 to 29 Nov).
- 2026-11-27 | news | skipped | - | Weekly cap reached: 3 takes already published this week (23 to 29 Nov).
- 2026-11-28 | news | skipped | - | Weekly cap reached: 3 takes already published this week (23 to 29 Nov).
- 2026-11-29 | news | skipped | - | Weekly cap reached: 3 takes already published this week (23 to 29 Nov).
- 2026-11-30 | news | published | zapier-mcp-free-calls-billing |
- 2026-12-01 | news | published | wp-rocket-flaw-exploited-update |
- 2026-12-02 | news | published | claude-projects-team-default-december-9 |
- 2026-12-03 | news | skipped | - | Weekly cap reached: 3 takes already published this week (30 Nov to 6 Dec).
- 2026-12-04 | news | skipped | - | Weekly cap reached: 3 takes already published this week (30 Nov to 6 Dec).
- 2026-12-05 | news | skipped | - | Weekly cap reached: 3 takes already published this week (30 Nov to 6 Dec).
- 2026-12-06 | news | skipped | - | Weekly cap reached: 3 takes already published this week (30 Nov to 6 Dec).
- 2026-12-07 | news | published | n8n-v3-stable-upgrade |
- 2026-12-08 | news | published | teamviewer-critical-flaw-update |
- 2026-12-09 | news | published | extendthemes-plugins-hidden-admins |
- 2026-12-10 | news | skipped | - | Weekly cap reached: 3 takes already published this week (7 to 13 Dec).
- 2026-12-11 | news | skipped | - | Weekly cap reached: 3 takes already published this week (7 to 13 Dec).
- 2026-12-12 | news | skipped | - | Weekly cap reached: 3 takes already published this week (7 to 13 Dec).
- 2026-12-13 | glossary | published | generative-engine-optimization |
- 2026-12-13 | glossary | published | model-context-protocol |
- 2026-12-13 | glossary | published | context-window |
- 2026-12-13 | answer | published | geo-vs-aeo |
- 2026-12-13 | answer | published | does-pagespeed-score-affect-seo |
- 2026-12-13 | answer | published | ai-agent-or-workflow |
- 2026-12-13 | release | published | astro-7-5 |
- 2026-12-13 | release | published | nextjs-16-5 |
- 2026-12-13 | release | published | vite-8-4 |
- 2026-12-13 | note | published | build-fails-without-link-titles |
- 2026-12-13 | note | published | portrait-moves-with-css-not-script |
- 2026-12-13 | note | published | how-i-build-plays-on-a-clock |
- 2026-12-13 | news | skipped | - | Weekly cap reached: 3 takes already published this week (7 to 13 Dec).
- 2026-12-13 | answer | published | n8n-execution-count |
- 2026-12-13 | glossary | published | large-language-model |
- 2026-12-13 | release | published | playwright-1-66 |
- 2026-12-13 | note | published | one-carousel-module-for-the-homepage |
- 2026-12-14 | news | published | p256-certificate-authorities-distrust-2027 |
- 2026-12-15 | news | published | bir-field-audit-suspension-december-2026 |
- 2026-12-16 | news | published | microsoft-365-phishing-kit-hostile-harbor |
- 2026-12-17 | news | skipped | - | Weekly cap reached: 3 takes already published this week (14 to 20 Dec).
- 2026-12-18 | news | skipped | - | Weekly cap reached: 3 takes already published this week (14 to 20 Dec).
- 2026-12-19 | news | skipped | - | Weekly cap reached: 3 takes already published this week (14 to 20 Dec).
- 2026-12-20 | news | skipped | - | Weekly cap reached: 3 takes already published this week (14 to 20 Dec).
- 2026-12-21 | news | published | bir-e-invoicing-deadline-april-2027 |
- 2026-12-22 | news | published | claude-opus-sonnet-5-6 |
- 2026-12-23 | news | published | skills-sh-fake-agent-skills-stealer |
- 2026-12-24 | news | skipped | - | Weekly cap reached: 3 takes already published this week (21 to 27 Dec).
- 2026-12-25 | news | skipped | - | Weekly cap reached: 3 takes already published this week (21 to 27 Dec).
- 2026-12-26 | news | skipped | - | Weekly cap reached: 3 takes already published this week (21 to 27 Dec).
- 2026-12-27 | news | skipped | - | Weekly cap reached: 3 takes already published this week (21 to 27 Dec).
- 2026-12-28 | news | published | wordpress-file-upload-plugins-exploited |
- 2026-12-29 | news | published | exchange-online-smtp-auth-basic-auth-off |
- 2026-12-30 | news | published | sec-msme-registration-discount-2027 |
- 2026-12-31 | news | skipped | - | Weekly cap reached: 3 takes already published this week (28 Dec to 3 Jan).
- 2027-01-01 | news | skipped | - | Weekly cap reached: 3 takes already published this week (28 Dec to 3 Jan).
- 2027-01-02 | news | skipped | - | Weekly cap reached: 3 takes already published this week (28 Dec to 3 Jan).
