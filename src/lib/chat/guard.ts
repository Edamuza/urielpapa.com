// The chatbot's guards: the Turnstile-backed session cookie and the usage
// limits in Upstash Redis. Everything fails closed: if the store or a secret
// is missing or unreachable, the chat answers nothing.
import { ipBucket, results } from "./limits.mjs";
import { cleanHistory, MAX_HISTORY, MAX_TURN } from "./prompt.mjs";
import {
  CHAT_SESSION_SECRET,
  KV_REST_API_TOKEN,
  KV_REST_API_URL,
  UPSTASH_REDIS_REST_TOKEN,
  UPSTASH_REDIS_REST_URL,
} from "astro:env/server";

/** Per chat session (one Turnstile pass), per Manila day. */
export const PER_SESSION_DAY = 20;
/** Per IP address per Manila day, for visitors who clear cookies. Higher than
 * the session limit because many Philippine mobile users share one IP. */
export const PER_IP_DAY = 60;
/** Answers from the model, for the whole site, per Manila day. */
export const SITE_DAY = 300;
/** Questions per session per minute, to stop bursts. */
export const PER_SESSION_MINUTE = 5;
/** How long a chat session lasts after a Turnstile pass. */
export const SESSION_HOURS = 12;

export const COOKIE = "chat_session";

const store = {
  url: KV_REST_API_URL || UPSTASH_REDIS_REST_URL,
  token: KV_REST_API_TOKEN || UPSTASH_REDIS_REST_TOKEN,
};

export const guardsReady = () =>
  Boolean(
    store.url &&
    store.token &&
    CHAT_SESSION_SECRET &&
    CHAT_SESSION_SECRET.length >= 32
  );

const enc = new TextEncoder();
const hex = (buf: ArrayBuffer) =>
  [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");

async function hmac(data: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(CHAT_SESSION_SECRET ?? ""),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}

/** A one-way id for an IP address, so raw IPs are never stored. */
export const ipId = async (ip: string) =>
  (await hmac(`ip:${ipBucket(ip)}`)).slice(0, 24);

/** A new signed session value: "<expiry>.<random id>.<signature>". */
export async function newSession() {
  const exp = Date.now() + SESSION_HOURS * 3600_000;
  const id = hex(crypto.getRandomValues(new Uint8Array(12)).buffer);
  return {
    value: `${exp}.${id}.${await hmac(`${exp}.${id}`)}`,
    maxAge: SESSION_HOURS * 3600,
  };
}

/** The session id from a cookie value, or null if missing, forged or expired. */
export async function readSession(value: string | undefined) {
  if (!/^\d{13}\.[a-f0-9]{24}\.[a-f0-9]{64}$/.test(value ?? "")) return null;
  const [exp, id, sig] = (value ?? "").split(".");
  if (!exp || !id || !sig) return null;
  if (Number(exp) < Date.now()) return null;
  const good = await hmac(`${exp}.${id}`);
  // Constant-time compare.
  if (good.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < good.length; i++)
    diff |= good.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0 ? id : null;
}

/** Today's date in Manila, the site's time zone, for daily limits. */
const manilaDay = () =>
  new Date(Date.now() + 8 * 3600_000).toISOString().slice(0, 10);

export const modelUser = (session: string) => hmac(`model:${session}`);
const SITE_HOUR = 60;
const SESSIONS_PER_IP = 10;
const DAY_TTL = 90_000;
async function pipeline(commands: (string | number)[][]) {
  const res = await fetch(`${store.url}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${store.token}` },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(4000),
  });
  if (!res.ok) throw new Error("store unavailable");
  return results(commands, await res.json());
}

// Bucket keys include their window, so refresh TTL to get an unambiguous EXPIRE reply.
async function incr(keys: [string, number][]) {
  const values = await pipeline(
    keys.flatMap(([key, ttl]) => [
      ["INCR", key],
      ["EXPIRE", key, ttl],
    ])
  );
  return keys.map((_, i) => values[i * 2] as number);
}
export async function allowSession(ip: string) {
  const [n] = await incr([
    [`chat:new:${await ipId(ip)}:${manilaDay()}`, DAY_TTL],
  ]);
  return n <= SESSIONS_PER_IP;
}
export async function countQuestion(session: string, ip: string) {
  const day = manilaDay();
  const minute = Math.floor(Date.now() / 60000);
  const [burst] = await incr([[`chat:m:${session}:${minute}`, 120]]);
  if (burst > PER_SESSION_MINUTE)
    return "That's a lot of questions at once. Please wait a minute.";
  const [perSession, perIp] = await incr([
    [`chat:s:${session}:${day}`, DAY_TTL],
    [`chat:ip:${await ipId(ip)}:${day}`, DAY_TTL],
  ]);
  if (perSession > PER_SESSION_DAY || perIp > PER_IP_DAY)
    return "You've reached today's limit for questions. Please come back tomorrow, or book a call if you'd like to talk.";
  return null;
}

/** Reserve before opening SSE. Refund the original buckets even across midnight. */
export async function reserveAnswer() {
  const keys: [string, number][] = [
    [`chat:site:${manilaDay()}`, DAY_TTL],
    [`chat:hour:${Math.floor(Date.now() / 3600000)}`, 7200],
  ];
  const [day, hour] = await incr(keys);
  const refund = () => pipeline(keys.map(([key]) => ["DECR", key]));
  if (day > SITE_DAY || hour > SITE_HOUR) {
    await refund();
    return {
      ok: false,
      message:
        day > SITE_DAY
          ? "The chat has answered all it can for today. Please come back tomorrow, or book a call."
          : "The chat has reached its hourly limit. Please try again next hour.",
    } as const;
  }
  return { ok: true, refund } as const;
}
export async function historyFor(session: string) {
  const [items] = await pipeline([
    ["LRANGE", `chat:h:${session}`, 0, MAX_HISTORY - 1],
  ]);
  const turns = (items as string[]).reverse().flatMap(item => {
    const { question, answer } = JSON.parse(item);
    return [
      { role: "user", content: question },
      { role: "assistant", content: answer },
    ];
  });
  return cleanHistory(turns);
}
export async function remember(
  session: string,
  question: string,
  answer: string
) {
  const key = `chat:h:${session}`;
  const pair = JSON.stringify({
    question: question.slice(0, MAX_TURN),
    answer: answer.slice(0, MAX_TURN),
  });
  await pipeline([
    ["LPUSH", key, pair],
    ["LTRIM", key, 0, MAX_HISTORY - 1],
    ["EXPIRE", key, SESSION_HOURS * 3600],
  ]);
}

/** Only fixed outcome and model labels, never chat text or identifiers. */
export async function countOutcome(
  outcome: string,
  model: string | null,
  fallback: boolean
) {
  if (!guardsReady()) return;
  const key = `chat:stats:${manilaDay()}`;
  const fields = [outcome];
  if (model) fields.push(`model:${model}`);
  if (fallback) fields.push("fallback");
  await pipeline([
    ...fields.map(f => ["HINCRBY", key, f, 1]),
    ["EXPIRE", key, DAY_TTL],
  ]);
}
