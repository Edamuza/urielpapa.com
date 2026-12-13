import { ChatError } from "@/lib/chat-stream.mjs";
import { loadTurnstile } from "@/scripts/turnstile";

type Turnstile = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      theme: "dark" | "light";
      appearance: "interaction-only";
      size: "compact";
      callback: (token: string) => void;
      "error-callback": () => void;
      "expired-callback": () => void;
      "timeout-callback": () => void;
    }
  ) => string;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const readJson = (r: Response) => r.json().catch(() => null);
const sessionPath = "/api/chat-session";
const unavailable =
  "My chat isn't available right now. Please try again later.";

export async function getSiteKey(signal: AbortSignal): Promise<string> {
  const response = await fetch(sessionPath, { signal });
  const config = await readJson(response);
  if (
    !response.ok ||
    config?.enabled !== true ||
    typeof config.turnstileSiteKey !== "string" ||
    !config.turnstileSiteKey
  )
    throw new ChatError(unavailable);
  return config.turnstileSiteKey;
}

// A token is single-use. Mount a fresh challenge only if the HttpOnly
// session is missing, and remove it on every exit, including Stop and Esc.
async function verify(
  sitekey: string,
  container: HTMLElement,
  signal: AbortSignal
) {
  signal.throwIfAborted();
  const listeners = new AbortController();
  let widget: string | undefined;
  let timer: number | undefined;
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () =>
        reject(
          new ChatError("The spam check didn't finish. Please try again.")
        );
      const render = () => {
        try {
          if (!window.turnstile) return fail();
          clearTimeout(timer);
          timer = window.setTimeout(fail, 120000);
          widget = window.turnstile.render(container, {
            sitekey,
            theme:
              document.documentElement.dataset.theme === "dark"
                ? "dark"
                : "light",
            size: "compact",
            appearance: "interaction-only",
            callback: resolve,
            "error-callback": fail,
            "expired-callback": fail,
            "timeout-callback": fail,
          });
        } catch {
          fail();
        }
      };
      const options = { once: true, signal: listeners.signal };
      signal.addEventListener("abort", fail, options);
      timer = window.setTimeout(fail, 15000);
      if (window.turnstile) return render();
      const script = loadTurnstile();
      script.addEventListener("load", render, options);
      script.addEventListener("error", fail, options);
    });
  } finally {
    listeners.abort();
    clearTimeout(timer);
    if (widget !== undefined) window.turnstile?.remove(widget);
  }
}

type Question = {
  question: string;
  name?: string;
};

export async function requestAnswer(
  payload: Question,
  sitekey: string,
  container: HTMLElement,
  signal: AbortSignal,
  checking: (active: boolean) => void
) {
  const post = (url: string, data: object) =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal,
    });
  const message = (data: { message?: unknown } | null) =>
    new ChatError(
      typeof data?.message === "string" ? data.message : unavailable
    );
  let response = await post("/api/chat", payload);
  if (response.status === 401) {
    const error = await readJson(response);
    if (error?.code !== "session") throw message(error);
    checking(true);
    const token = await verify(sitekey, container, signal);
    const session = await post(sessionPath, { token });
    const result = await readJson(session);
    if (session.status === 429 && payload.name)
      throw new ChatError(`Sorry, ${payload.name}. ${message(result).message}`);
    if (!session.ok || result?.ok !== true) throw message(result);
    checking(false);
    response = await post("/api/chat", payload);
    if (response.status === 401)
      throw new ChatError(
        "Please allow cookies for this site to use the chat."
      );
  }
  if (!response.ok) throw message(await readJson(response));
  if (!response.body) throw new ChatError(unavailable);
  return response.body;
}
