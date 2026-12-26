import type { AstroCookies } from "astro";
import { SITE } from "@/config";
import { validName } from "../chat-name.mjs";
import { COOKIE, SESSION_HOURS } from "./guard";
import { json, readBody, sameOrigin } from "./http";
import { cleanQuestion, OFF_TOPIC, sourceList } from "./prompt.mjs";
import { relevant, retrieve, tokens } from "./search.mjs";
import { siteIndex } from "./site-index";

export function mockSession(cookies: AstroCookies) {
  cookies.set(COOKIE, "mock", {
    path: "/api",
    httpOnly: true,
    secure: false,
    sameSite: "strict",
    maxAge: SESSION_HOURS * 3600,
  });
  return json({ ok: true });
}

const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

async function reply(question: string, name?: string) {
  const hits = retrieve(await siteIndex(), question, []);
  if (!relevant(hits))
    return {
      sources: [],
      text: name ? `Sorry, ${name}. ${OFF_TOPIC}` : OFF_TOPIC,
      done: { offTopic: true },
    };

  const sources = sourceList(hits, SITE.url);
  // Prefer a sentence that covers the question in context. Keep BM25 order
  // for ties, and skip link lists and long paragraphs when possible.
  const excerpts = hits.map(({ passage, terms }) => {
    const page = new URL(passage.url, SITE.url).pathname;
    const { n } = sources.find(source => source.url.split("#")[0] === page)!;
    const lines = Array.from(sentences.segment(passage.text), s =>
      s.segment.trim()
    );
    const short = lines.filter(
      line =>
        line.length <= 200 && /[.!?]["”]?$/.test(line) && !line.includes(" - ")
    );
    const context = tokens(`${passage.title} ${passage.heading}`);
    let best = 0;
    let score = -1;
    short.forEach((line, i) => {
      const words = new Set([...context, ...tokens(line)]);
      const matches = terms.filter(term => words.has(term)).length;
      if (matches > score) {
        best = i;
        score = matches;
      }
    });
    const start = Math.max(0, Math.min(best, short.length - 2));
    return {
      score,
      lines: short.slice(start, start + 2).map(line => `${line} [${n}]`),
      fallback: `${lines[0]} [${n}]`,
    };
  });
  const complete = excerpts.filter(e => e.lines.length >= 2);
  const lines = complete.length
    ? complete.sort((a, b) => b.score - a.score)[0].lines
    : excerpts.map(e => e.lines[0] ?? e.fallback).slice(0, 3);
  return { sources, text: lines.join(" "), done: {} };
}

// A 401 would make the browser load Turnstile, so mock questions need no cookie.
export async function mockChat(
  request: Request,
  event: (name: string, data: unknown) => Uint8Array,
  headers: HeadersInit
) {
  if (!sameOrigin(request)) return json({ message: "Not allowed." }, 403);
  const body = await readBody(request);
  if (!body.ok) return json({ message: body.message }, body.status);
  const q = cleanQuestion(body.data.question);
  if (!q.ok) return json({ message: q.error }, 400);
  const name = validName(body.data.name);
  if (q.text.includes("#429")) {
    const message = "That's a lot of questions at once. Please wait a minute.";
    return json(
      { message: name ? `Sorry, ${name}. ${message}` : message },
      429
    );
  }
  if (q.text.includes("#500"))
    return json(
      { message: "Something went wrong on my side. Please try again." },
      500
    );

  const { sources, text, done } = await reply(
    q.text.replaceAll("#slow", "").trim(),
    name
  );
  const chunks = text.match(/(?:\S+\s*){1,3}/g) ?? [];
  let timer: ReturnType<typeof setTimeout>;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let index = 0;
      function next() {
        if (request.signal.aborted) return controller.close();
        if (index === chunks.length) {
          controller.enqueue(event("done", done));
          return controller.close();
        }
        controller.enqueue(event("delta", chunks[index++]));
        timer = setTimeout(next, 40);
      }
      timer = setTimeout(
        () => {
          controller.enqueue(event("sources", sources));
          next();
        },
        q.text.includes("#slow") ? 8000 : 0
      );
    },
    cancel() {
      clearTimeout(timer);
    },
  });
  return new Response(stream, { headers });
}
