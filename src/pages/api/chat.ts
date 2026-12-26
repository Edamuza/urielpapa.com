import { validName, withoutName } from "@/lib/chat-name.mjs";
import type { APIRoute } from "astro";
import { TURNSTILE_SECRET_KEY } from "astro:env/server";
import { SITE } from "@/config";
import {
  COOKIE,
  countOutcome,
  countQuestion,
  guardsReady,
  historyFor,
  modelUser,
  readSession,
  remember,
  reserveAnswer,
} from "@/lib/chat/guard";
import { answer, modelReady } from "@/lib/chat/model";
import { address, json, readBody, sameOrigin } from "@/lib/chat/http";
import { siteIndex } from "@/lib/chat/site-index";
import { relevant, retrieve } from "@/lib/chat/search.mjs";
import {
  OFF_TOPIC,
  buildMessages,
  cleanQuestion,
  sourceList,
} from "@/lib/chat/prompt.mjs";

export const prerender = false;
const enc = new TextEncoder();
const event = (name: string, data: unknown) =>
  enc.encode(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
const headers = {
  "Content-Type": "text/event-stream; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Accel-Buffering": "no",
};

export const POST: APIRoute = async context => {
  const { request, cookies } = context;
  if (import.meta.env.DEV && process.env.CHAT_MOCK === "1") {
    const { mockChat } = await import("@/lib/chat/mock");
    return mockChat(request, event, headers);
  }
  const start = Date.now();
  let name: string | undefined;
  const personal = (text: string) => (name ? `Sorry, ${name}. ${text}` : text);
  const metrics = {
    hasName: false,
    model: null as string | null,
    fallback: false,
    ttftMs: null as number | null,
    topScore: 0,
    coverage: 0,
    hits: 0,
    questionLength: 0,
    finish: null as string | null,
    answerLength: 0,
  };
  const finish = async (outcome: string) => {
    // eslint-disable-next-line no-console -- one anonymous event, no free text or identifiers
    console.log(
      JSON.stringify({
        event: "chat",
        outcome,
        ...metrics,
        totalMs: Date.now() - start,
      })
    );
    await countOutcome(outcome, metrics.model, metrics.fallback).catch(
      () => {}
    );
  };
  const reject = async (status: number, message: string, code?: string) => {
    await finish(`http_${status}`);
    return json(
      { message: status === 429 ? personal(message) : message, code },
      status
    );
  };
  try {
    if (!guardsReady() || !modelReady() || !TURNSTILE_SECRET_KEY)
      return reject(503, "The chat isn't switched on yet.");
    if (!sameOrigin(request)) return reject(403, "Not allowed.");
    const session = await readSession(cookies.get(COOKIE)?.value);
    if (!session) return reject(401, "Your chat session ended.", "session");
    const body = await readBody(request);
    if (!body.ok) return reject(body.status, body.message);
    name = validName(body.data.name);
    metrics.hasName = !!name;
    const q = cleanQuestion(body.data.question);
    if (!q.ok) return reject(400, q.error);
    metrics.questionLength = q.text.length;
    const denial = await countQuestion(session, address(context));
    if (denial) return reject(429, denial);
    // Browser-supplied history is never read, including assistant messages.
    const [index, history] = await Promise.all([
      siteIndex(),
      historyFor(session),
    ]);
    const hits = retrieve(index, q.text, history);
    metrics.hits = hits.length;
    metrics.topScore = hits[0]?.score ?? 0;
    metrics.coverage = hits[0]?.coverage ?? 0;
    if (!relevant(hits)) {
      await finish("off_topic");
      return new Response(
        new Blob([
          event("sources", []),
          event("delta", personal(OFF_TOPIC)),
          event("done", { offTopic: true }),
        ]),
        { headers }
      );
    }
    const sources = sourceList(hits, SITE.url);
    const messages = buildMessages(q.text, history, hits, name);
    const user = await modelUser(session);
    const reservation = await reserveAnswer();
    if (!reservation.ok) return reject(429, reservation.message);
    const cancelled = new AbortController();
    const signal = AbortSignal.any([request.signal, cancelled.signal]);
    const stream = new ReadableStream<Uint8Array>({
      cancel() {
        cancelled.abort();
      },
      async start(controller) {
        const send = (type: string, data: unknown) => {
          if (!signal.aborted) controller.enqueue(event(type, data));
        };
        let outcome = "error";
        let text = "";
        try {
          send("sources", sources);
          for await (const delta of answer(
            messages,
            user,
            signal,
            (model, fallback) => {
              metrics.model = model;
              metrics.fallback = fallback;
            },
            reason => {
              metrics.finish = reason;
            }
          )) {
            signal.throwIfAborted();
            metrics.ttftMs ??= Date.now() - start;
            text += delta;
            metrics.answerLength = text.length;
            send("delta", delta);
          }
          signal.throwIfAborted();
          await remember(
            session,
            withoutName(q.text, name),
            withoutName(text, name)
          );
          outcome = "answered";
          send("done", {});
        } catch {
          if (!text) await reservation.refund().catch(() => {});
          send("error", {
            message: "Something went wrong on my side. Please try again.",
          });
        } finally {
          await finish(signal.aborted ? "cancelled" : outcome);
          if (!cancelled.signal.aborted) controller.close();
        }
      },
    });
    return new Response(stream, { headers });
  } catch {
    return reject(503, "The chat is taking a break. Please try again later.");
  }
};
