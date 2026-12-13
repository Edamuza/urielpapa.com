import type { Source } from "@/lib/chat-stream.mjs";
export { readAnswer } from "@/lib/chat-stream.mjs";
export { requestAnswer } from "./chat-session";
export { localTurn } from "@/lib/chat-smalltalk.mjs";

function sourceLink(source: Source, label: string) {
  const link = document.createElement("a");
  link.href = source.url;
  link.title = `Read ${source.title}`;
  link.textContent = label;
  return link;
}

// Wait for complete markers, which can span several deltas. Never parse
// the answer as markup or use a URL supplied by the model.
export function cite(answer: HTMLElement, text: string, sources: Source[]) {
  if (!sources.length) return;
  const byMarker = new Map(sources.map(s => [`[${s.n}]`, s]));
  answer.replaceChildren();
  for (const part of text.split(/(\[\d+\])/)) {
    const source = byMarker.get(part);
    answer.append(
      source ? sourceLink(source, part) : document.createTextNode(part)
    );
  }
  // List only the pages the answer actually cites.
  const cited = sources.filter(s => text.includes(`[${s.n}]`));
  if (!cited.length) return;
  const list = document.createElement("ul");
  list.setAttribute("aria-label", "Sources");
  for (const source of cited) {
    const item = document.createElement("li");
    item.append(sourceLink(source, `[${source.n}] ${source.title}`));
    list.append(item);
  }
  answer.after(list);
  return list;
}
