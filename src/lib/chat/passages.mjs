import { pathFor } from "../routes.mjs";
import { about, facts, featuredProjects } from "../../data/chat-facts.mjs";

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

// Owner-profile passages: short answers to "what are his best projects?",
// "where did he study?" or "what does he write about?", which no single page
// section answers. They are rebuilt from the site's own data every time the
// index is built, so they can't drift from the pages they summarise. Only
// the About copy and the homepage's featured list come from chat-facts.mjs.

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/** A reference's id: Astro gives `{ id }`, raw frontmatter the bare id. */
const refId = ref => (typeof ref === "string" ? ref : ref?.id);
const published = list => (list ?? []).filter(e => !e.data.draft);
// Ties break on the id, so a list never depends on the order files load in.
const byId = (a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
const byOrder = (a, b) =>
  (a.data.order ?? 100) - (b.data.order ?? 100) || byId(a, b);
const stop = s => (/[.!?]$/.test(s) ? s : `${s}.`);
const day = d =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
/** Sort key for a free-text period ("October 2025 to April 2026"): the
 * project's year, then the last month the period names. A bare year
 * ("2026") comes after that year's known months, never in the year before. */
const ended = ({ data }) => {
  const months = (data.period.toLowerCase().match(/[a-z]+/g) ?? [])
    .map(m => MONTHS.indexOf(m))
    .filter(m => m >= 0);
  return data.year * 12 + (months.at(-1) ?? -0.5);
};

/**
 * @typedef {{ id: string, data: Record<string, any> }} Entry
 * @param {{
 *   projects: Entry[], stack: Entry[], blog: Entry[], hubs: Entry[],
 *   events: { attended: any[], sponsored: any[], talks: any[] },
 *   stackGroups: readonly { id: string, label: string }[],
 *   results: readonly { kind: string, value: string, text: string, href: string }[],
 *   newsletter?: { frequency: string, what: string },
 * }} site
 * @returns {{ id: string, kind: "profile", title: string, url: string, heading: string, text: string }[]}
 */
export function profilePassages({
  projects,
  stack,
  blog,
  hubs,
  events,
  stackGroups,
  results,
  newsletter,
}) {
  /** @type {ReturnType<typeof profilePassages>} */
  const out = [];
  const add = (url, title, heading, text) => {
    for (const [i, part] of splitLong(text).entries())
      out.push({
        id: `profile:${url}#${out.length}`,
        kind: "profile",
        title,
        url,
        heading: heading + (i ? " (continued)" : ""),
        text: part,
      });
  };

  // Projects: the homepage's featured four, all of them, the newest ones,
  // and each one's dates, role, team and tools.
  const work = published(projects).sort(byOrder);
  const tools = new Map(published(stack).map(t => [t.id, t.data.name]));
  const workById = new Map(work.map(p => [p.id, p]));
  const featured = featuredProjects.flatMap(id => workById.get(id) ?? []);
  if (featured.length)
    add(
      "/#shipped",
      "Featured projects",
      "Featured projects from my portfolio",
      [
        `My homepage features ${featured.length} projects:`,
        ...featured.map(
          ({ data }) =>
            `${data.title}: ${stop(data.outcome)} Status: ${stop(data.status)}`
        ),
        `All ${work.length} projects, each with a write-up, are on my projects page.`,
      ].join("\n\n")
    );
  add(
    "/projects",
    "Projects",
    "My portfolio: all my projects and what each one did",
    [
      `My ${work.length} projects:`,
      ...work.map(
        ({ data }) => `${data.title} (${data.period}): ${stop(data.outcome)}`
      ),
    ].join("\n\n")
  );
  const periods = new Map();
  for (const p of [...work].sort((a, b) => ended(b) - ended(a) || byId(a, b)))
    periods.set(p.data.period, [
      ...(periods.get(p.data.period) ?? []),
      p.data.title,
    ]);
  add(
    "/projects",
    "Projects",
    "My portfolio: latest projects, newest first",
    Array.from(
      periods,
      ([period, titles]) => `${period}: ${titles.join(", ")}.`
    ).join("\n")
  );
  for (const { id, data } of work) {
    const built = (data.stack ?? [])
      .map(refId)
      .flatMap(t => tools.get(t) ?? []);
    add(
      `/projects/${id}`,
      data.title,
      `${data.title} project at a glance: dates, role, team and tech stack`,
      [
        data.description,
        `When: ${data.period}. My role: ${stop(data.role)}${data.team ? ` Team: ${stop(data.team)}` : ""} Status: ${stop(data.status)}`,
        `Result: ${stop(data.outcome)}`,
        built.length ? `Built with ${built.join(", ")}.` : "",
        data.liveUrl ? `Live at ${data.liveUrl}` : "",
      ]
        .filter(Boolean)
        .join("\n\n")
    );
  }

  // Results in numbers, each on the page that tells the story behind it.
  const titles = new Map([
    ...published(blog).map(e => [
      pathFor("blog", { id: e.id, frame: e.data.frame }),
      e.data.title,
    ]),
    ...work.map(p => [`/projects/${p.id}`, p.data.title]),
  ]);
  for (const r of results)
    add(
      r.href,
      titles.get(r.href) ?? "Results",
      `My results in numbers: ${r.kind}`,
      `${r.value} ${r.text}`
    );

  // Skills: the Stack page's tools, by its groups.
  add(
    "/stack",
    "Tech stack",
    "My skills and tech stack: the tools I use",
    stackGroups
      .map(g => [
        g.label,
        published(stack)
          .filter(t => t.data.group === g.id)
          .sort(
            (a, b) => byOrder(a, b) || a.data.name.localeCompare(b.data.name)
          )
          .map(t => t.data.name),
      ])
      .filter(([, names]) => names.length)
      .map(([label, names]) => `${label}: ${names.join(", ")}.`)
      .join("\n\n")
  );

  // Career, education and philosophy, from the About page.
  for (const c of about.chapters)
    add(
      `/about#${c.id}`,
      "About · Career",
      `Career and experience: ${c.title}${c.id === "founder" ? ", my agency" : ""} (${c.span})`,
      [
        ...c.lead,
        ...c.stops.map(s => `${s.when} ${s.year}: ${s.what}. ${s.note}`),
        c.close ?? "",
      ]
        .filter(Boolean)
        .join("\n\n")
    );
  add(
    "/about#credentials",
    "About · Education",
    "Education: my degree and school",
    [
      about.education,
      ...about.chapters.filter(c => c.id === "today").map(c => c.lead[0]),
      `Languages I speak: ${about.languages}`,
    ].join("\n\n")
  );
  for (const { heading, text } of about.philosophy)
    add(
      "/about#philosophy",
      "About · Philosophy",
      heading.startsWith("My philosophy")
        ? heading
        : `My philosophy: ${heading}`,
      text.join("\n\n")
    );

  // Events, from the list the About page and the events count use.
  const newest = (a, b) =>
    (b.date ?? b.startDate).localeCompare(a.date ?? a.startDate) ||
    a.name.localeCompare(b.name);
  add(
    "/about#events",
    "About · Events",
    "Events I attended and sponsored, latest first",
    [
      `I've attended ${events.attended.length} events, newest first: ${[
        ...events.attended,
      ]
        .sort(newest)
        .map(e => `${e.name} (${e.organizer}, ${e.dateLabel})`)
        .join("; ")}.`,
      ...events.sponsored.map(
        e =>
          `I sponsored ${e.name} as a ${e.role.toLowerCase()} (${e.dateLabel}, ${e.venue}, ${e.city}).`
      ),
      ...events.talks.map(
        e => `I spoke at ${e.name} (${e.organizer}, ${e.dateLabel}).`
      ),
    ].join("\n\n")
  );

  // Writing: the topics, the newest pieces, and each topic's reading list.
  const posts = published(blog).sort(
    (a, b) =>
      +new Date(b.data.published) - +new Date(a.data.published) || byId(a, b)
  );
  const topics = published(hubs).sort(byOrder);
  const count = (list, what) =>
    `${list.length} ${what}${list.length === 1 ? "" : "s"}`;
  const isNews = e => e.data.frame === "news-take";
  const isEvent = e => e.data.frame === "event-note";
  add(
    "/blog",
    "Writing",
    "What I write about: my writing topics",
    [
      `I write about ${topics.length} topics: ${topics
        .map(
          h =>
            `${h.data.title} (${count(
              posts.filter(p => p.data.hub === h.id),
              "piece"
            )})`
        )
        .join(", ")}.`,
      `So far I've published ${count(
        posts.filter(p => !isNews(p) && !isEvent(p)),
        "blog post"
      )}, ${count(posts.filter(isNews), "news take")} and ${count(
        posts.filter(isEvent),
        "event note"
      )}.`,
    ].join("\n\n")
  );
  for (const [url, what, list] of [
    ["/blog", "blog posts", posts.filter(p => !isNews(p) && !isEvent(p))],
    ["/news", "news takes", posts.filter(isNews)],
  ])
    add(
      url,
      "Writing",
      `My latest writing: ${what}`,
      `My newest ${what}: ${list
        .slice(0, 6)
        .map(p => `${p.data.title} (${day(p.data.published)})`)
        .join("; ")}.`
    );
  const postTitles = new Map(posts.map(p => [p.id, p.data.title]));
  for (const h of topics) {
    const mine = posts.filter(p => p.data.hub === h.id);
    const start = (h.data.startHere ?? []).flatMap(({ post, reason }) => {
      const title = postTitles.get(refId(post));
      return title ? [`${title} (${reason.replace(/\.$/, "")}).`] : [];
    });
    add(
      `/topics/${h.id}`,
      h.data.title,
      `My writing on ${h.data.title}`,
      [
        `I've published ${count(mine, "piece")} on ${h.data.title}.`,
        start.length ? `Start here: ${start.join(" ")}` : "",
        `Newest: ${mine
          .slice(0, 5)
          .map(p => p.data.title)
          .join("; ")}.`,
      ]
        .filter(Boolean)
        .join("\n\n")
    );
  }
  // The newsletter page's own copy, from the same NEWSLETTER settings.
  if (newsletter)
    add(
      "/newsletter",
      "Newsletter",
      "My email newsletter",
      `One email ${newsletter.frequency} with ${newsletter.what}, on AI, automation, SEO, tech stacks and marketing. It's free, you confirm your address once, and every issue has an unsubscribe link.`
    );
  return out;
}
