// Pure helpers for the Spotlight search panel (src/components/Spotlight.astro).

/** What a result is, from the first part of its URL. */
const KINDS = {
  blog: "Article",
  news: "News",
  notes: "Note",
  projects: "Project",
  answers: "Answer",
  glossary: "Glossary",
  events: "Event",
  certificates: "Certificate",
  releases: "Release",
  stack: "Tool",
  topics: "Topic",
};

/**
 * @param {string} url a site path such as "/blog/laravel-vs-nextjs/"
 * @returns {string} a short label for the result's kind
 */
export function resultKind(url) {
  const first = url.replace(/^https?:\/\/[^/]+/, "").split("/")[1] ?? "";
  return KINDS[first] ?? "Page";
}

/**
 * The selected row after an arrow key, wrapping at both ends like Spotlight.
 * @param {number} current selected index (-1 when nothing is selected)
 * @param {number} count number of rows
 * @param {1 | -1} step 1 for down, -1 for up
 * @returns {number} the new index, or -1 when there are no rows
 */
export function moveSelection(current, count, step) {
  if (count <= 0) return -1;
  if (current < 0) return step > 0 ? 0 : count - 1;
  return (current + step + count) % count;
}

/**
 * Whether a key press opens the panel: Cmd+K / Ctrl+K anywhere, or "/" when
 * the reader isn't typing in a field.
 * @param {{ key: string, metaKey: boolean, ctrlKey: boolean, altKey: boolean }} e
 * @param {boolean} typing whether focus is in an input, textarea or editable element
 */
export function opensSpotlight(e, typing) {
  if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey) && !e.altKey) {
    return true;
  }
  return e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey;
}
