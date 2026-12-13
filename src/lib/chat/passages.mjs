import { pathFor } from "../routes.mjs";
import { facts } from "../../data/chat-facts.mjs";

// The chatbot's knowledge: urielpapa.com's own pages, cut into passages.
// Pure functions, no Astro imports, so they run in tests and in the API.
//
// A passage is one H2/H3 section of a page (or the page's opening), as plain
// text, small enough that five of them fit a cheap model's prompt. Long
// sections are split on paragraph breaks.

/** Longest passage, in characters (about 300 tokens). */
export const MAX_PASSAGE = 1200;

/**
 * Markdown or MDX to plain text: drops imports, JSX components, code fences,
 * images and HTML; keeps link text; collapses whitespace.
 * @param {string} md
 */
export function plainText(md) {
  return (
    md
      // MDX import/export lines.
      .replace(/^\s*(import|export)\s.+$/gm, " ")
      // Fenced code: the site's code samples are not answers.
      .replace(/```[\s\S]*?```/g, " ")
      // Self-closing and paired JSX components (<RepoCard ... />, <Callout>).
      .replace(/<([A-Z][\w.]*)\b[^>]*\/>/g, " ")
      .replace(/<\/?[A-Z][\w.]*\b[^>]*>/g, " ")
      // Plain HTML tags.
      .replace(/<\/?[a-z][^>]*>/g, " ")
      // Images go; links keep their text.
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      // Emphasis, inline code, table pipes, list markers, heading hashes.
      .replace(/[*_`]+/g, "")
      .replace(/^\s*\|?[-:| ]+\|?\s*$/gm, " ")
      .replace(/\|/g, " ")
      .replace(/^\s*(?:[-+*]|\d+\.)\s+/gm, "")
      .replace(/^#+\s*/gm, "")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

/**
 * Cuts one page into passages by its H2 and H3 headings.
 * @param {{ title: string, url: string, lead?: string, body: string, faq?: {q:string,a:string}[] }} page
 *   lead: text shown above the body (a short answer, a definition, a dek).
 * @returns {{ id: string, title: string, url: string, heading: string, text: string }[]}
 */
export function toPassages(page) {
  const sections = [];
  let heading = "";
  let buf = [];
  // The lead (a short answer, a definition) opens the first section, so a
  // one-line lead is never dropped as too short on its own.
  let lead = page.lead ? plainText(page.lead) : "";
  const flush = () => {
    const body = plainText(buf.join("\n"));
    const text = lead && body ? `${lead}\n${body}` : lead || body;
    if (text.length > 40) {
      sections.push({ heading, text });
      lead = "";
    }
    buf = [];
  };
  for (const line of page.body.split("\n")) {
    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    if (h) {
      flush();
      heading = plainText(h[2]);
    } else buf.push(line);
  }
  flush();

  for (const { q, a } of page.faq ?? []) {
    sections.push({ heading: plainText(q), text: plainText(a) });
  }

  const out = [];
  for (const s of sections) {
    for (const [i, text] of splitLong(s.text).entries()) {
      out.push({
        id: `${page.url}#${out.length}`,
        title: page.title,
        url: page.url,
        heading: s.heading + (i ? " (continued)" : ""),
        text,
      });
    }
  }
  return out;
}

/** Splits text over MAX_PASSAGE on paragraph, then sentence, boundaries. */
export function splitLong(text, max = MAX_PASSAGE) {
  if (text.length <= max) return [text];
  const parts = [];
  let cur = "";
  const pieces = text
    .split(/\n{2,}/)
    .flatMap(p => (p.length > max ? p.split(/(?<=[.!?])\s+/) : [p]));
  for (const p of pieces) {
    if (cur && cur.length + p.length + 1 > max) {
      parts.push(cur.trim());
      cur = "";
    }
    cur += (cur ? "\n" : "") + p;
    while (cur.length > max) {
      parts.push(cur.slice(0, max));
      cur = cur.slice(max);
    }
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}
// Shared by the Astro loader and the real-content evaluation.
export const siteFacts = facts.map((p, i) => ({ ...p, id: `fact:${i}` }));

export function entryPassages(collection, { id, data, body = "" }) {
  if (data.draft) return [];
  const url = pathFor(collection, { id, frame: data.frame, about: data.about });
  const title = data.title ?? data.question ?? data.term ?? data.name ?? id;
  if (collection === "stack") {
    // Even tools without a dedicated page have a short entry on /stack.
    return splitLong([data.use, data.about].filter(Boolean).join("\n")).map(
      (text, i) => ({
        id: `${url}#${i}`,
        title,
        url,
        heading: "Tech stack: Tools I use",
        text,
      })
    );
  }
  const lead = [
    data.answer,
    data.definition,
    data.dek,
    data.summary,
    data.outcome,
    data.role,
    ...(data.takeaways ?? []),
    data.upgrade,
    data.description,
  ]
    .filter(v => typeof v === "string" && v)
    .join("\n");
  return toPassages({ title, url, lead, body: body ?? "", faq: data.faq });
}
