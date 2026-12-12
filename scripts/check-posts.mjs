// Fails the build when content breaks the house standard (see docs/news-brief.md
// and DESIGN.md section 8):
// - No stock photos anywhere in the content (decided 11 Dec 2026). Images are
//   optional; when a post has one it must be a real screenshot, Uriel's own
//   photo or diagram, or an official image from the subject of the story.
//   A credit line that links a free-photo library (Wikimedia Commons,
//   Openverse, Unsplash, Pexels, Flickr) or a Creative Commons license marks a
//   stock photo, and fails.
// - Every image has alt text (the title falls back to it).
// - From STANDARD_FROM on, every published news take (except Philippine
//   briefs) embeds at least one X or Threads post.
// Runs on the MDX and Markdown sources, before `astro build`.
/* eslint-disable no-console -- a build check; its output is the build log. */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { readEntry } from "./lib/content-file.mjs";

const CONTENT = "src/content";
// The day the daily news take started to require an X or Threads embed.
const STANDARD_FROM = "2026-11-04";

const STOCK =
  /commons\.wikimedia\.org|openverse\.org|unsplash\.com|pexels\.com|flickr\.com|creativecommons\.org\/(licenses|publicdomain)\//i;

const files = dir =>
  readdirSync(dir).flatMap(f => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.mdx?$/.test(f) ? [p] : [];
  });

const problems = [];
let checked = 0;
let takes = 0;
for (const path of files(CONTENT)) {
  const text = readFileSync(path, "utf8");
  const { data, body } = readEntry(text);
  checked++;

  const lines = body.split("\n");
  const images = lines
    .map((line, i) => [line.trim(), i])
    .filter(([line]) => line.startsWith("!["));
  for (const [line, i] of images) {
    const m = line.match(/^!\[([^\]]*)\]\(([^\s)]+)(?: "([^"]*)")?\)$/);
    // The title falls back to the alt text (src/utils/rehype/imageTitles.ts).
    if (!m?.[1].trim()) {
      problems.push(`${path}: ${m?.[2] ?? line} needs alt text`);
    }
    const next = lines.slice(i + 1).find(l => l.trim())?.trim() ?? "";
    if (/^\*.*\*$/.test(next) && STOCK.test(next)) {
      problems.push(
        `${path}: ${m?.[2] ?? line} is a stock photo (its credit links a free-photo library or license). Use a real screenshot, an own photo or an official image, or no image`
      );
    }
  }

  const published = String(data.published ?? "");
  const isTake =
    path.startsWith(`${CONTENT}/blog/`) &&
    data.frame === "news-take" &&
    data.draft !== "true" &&
    published >= STANDARD_FROM;
  if (!isTake) continue;
  takes++;
  if (
    data.phBrief !== "true" &&
    !/<SocialPost\b[^>]*platform="(x|threads)"/.test(body)
  ) {
    problems.push(
      `${path}: has no embedded X or Threads post (<SocialPost platform="x" … /> or "threads")`
    );
  }
}

if (problems.length) {
  console.error(`Content that misses the house standard (${problems.length}):`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(
  `Post check: ${checked} content files have no stock photos and every image has alt text; ${takes} news takes since ${STANDARD_FROM} embed an X or Threads post.`
);
