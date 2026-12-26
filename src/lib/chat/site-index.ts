// The chatbot's index of urielpapa.com, built from the live content
// collections the first time the chat API runs, then kept for the life of
// the server instance. Drafts are never indexed.
import { getCollection } from "astro:content";
import { NEWSLETTER, RESULTS } from "@/config";
import events from "@/data/events.json";
import { STACK_GROUPS } from "@/data/hubs";
import {
  entryPassages,
  profilePassages,
  siteFacts,
} from "@/lib/chat/passages.mjs";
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
  const entries = Object.fromEntries(
    await Promise.all(
      COLLECTIONS.map(async name => [name, await getCollection(name)] as const)
    )
  ) as {
    [Name in (typeof COLLECTIONS)[number]]: Awaited<
      ReturnType<typeof getCollection<Name>>
    >;
  };
  for (const name of COLLECTIONS) {
    for (const entry of entries[name])
      passages.push(...entryPassages(name, entry));
  }
  // Short answers about Uriel himself, rebuilt from the same data.
  passages.push(
    ...profilePassages({
      ...entries,
      events,
      stackGroups: STACK_GROUPS,
      results: RESULTS,
      newsletter: NEWSLETTER,
    })
  );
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
