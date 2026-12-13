// Streams an answer from OpenRouter: the main model first, the fallback if
// the main one fails before sending any text.
import { streamModels } from "./model-stream.mjs";
import { OPENROUTER_API_KEY, OPENROUTER_BASE_URL } from "astro:env/server";
import { SITE } from "@/config";

export const MODELS = [
  "anthropic/claude-haiku-5.5",
  "z-ai/glm-5.3-flash",
] as const;
/** Longest answer, in tokens (about 300 words; answers are 2 to 5 sentences). */
export const MAX_TOKENS = 450;

export const modelReady = () => Boolean(OPENROUTER_API_KEY);

type Msg = { role: string; content: string };

async function open(
  model: string,
  messages: Msg[],
  user: string,
  signal: AbortSignal
) {
  const base = OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1";
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": SITE.url,
      "X-Title": "urielpapa.com chat",
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
      max_tokens: MAX_TOKENS,
      temperature: 0.2,
      // A stable, anonymous per-session id helps OpenRouter spot abuse.
      user,
      // Only providers that don't keep or train on prompts.
      provider: { data_collection: "deny" },
    }),
    signal,
  });
  if (!res.ok || !res.body) {
    void res.body?.cancel().catch(() => {});
    throw new Error(`model ${res.status}`);
  }
  return res.body;
}

export function answer(
  messages: Msg[],
  user: string,
  signal: AbortSignal,
  onAttempt: (model: string, fallback: boolean) => void
) {
  return streamModels(
    MODELS,
    (model, attempt) => open(model, messages, user, attempt),
    signal,
    onAttempt
  );
}
