// The chatbot's index of urielpapa.com, built from the live content
// collections the first time the chat API runs, then kept for the life of
// the server instance. Drafts are never indexed.
import { getCollection } from "astro:content";
import { entryPassages, siteFacts } from "@/lib/chat/passages.mjs";
import { buildIndex } from "@/lib/chat/search.mjs";

const COLLECTIONS = [
  "blog",
  "notes",
  "projects",
  "hubs",
  "answers",
  "glossary",
  "releases",
  "pages",
  "stack",
] as const;

async function loadIndex() {
  const passages = [...siteFacts];
  for (const name of COLLECTIONS) {
    for (const entry of await getCollection(name))
      passages.push(...entryPassages(name, entry));
  }
  return buildIndex(passages);
}

let cached: ReturnType<typeof loadIndex> | undefined;
export function siteIndex() {
  cached ??= loadIndex().catch(error => {
    cached = undefined;
    throw error;
  });
  return cached;
}
