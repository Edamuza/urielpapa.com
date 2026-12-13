import { SITE_URL } from "../routes.mjs";

/** JSON reply that is never cached. */
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });

/** Requests must come from the site's own pages (or the dev server). */
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const self = new URL(request.url).origin;
  return origin === self || origin === SITE_URL;
}
// Astro's getter can throw. Never trust a caller-provided forwarding header.
export function address(context: { readonly clientAddress: string }) {
  try {
    return context.clientAddress || "unknown";
  } catch {
    return "unknown";
  }
}

const MAX_BYTES = 8192;
export async function readBody(request: Request) {
  const tooLarge = {
    ok: false,
    status: 413,
    message: "Please send a shorter request.",
  } as const;
  if (Number(request.headers.get("content-length")) > MAX_BYTES)
    return tooLarge;
  const reader = request.body?.getReader();
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    let text = "";
    if (reader)
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) {
          void reader.cancel().catch(() => {});
          return tooLarge;
        }
        text += decoder.decode(value, { stream: true });
      }
    const data: unknown = JSON.parse(text + decoder.decode());
    if (data && typeof data === "object" && !Array.isArray(data))
      return { ok: true, data: data as Record<string, unknown> } as const;
  } catch {
    /* Malformed or interrupted body. */
  } finally {
    reader?.releaseLock();
  }
  return {
    ok: false,
    status: 400,
    message: "Please send a JSON object.",
  } as const;
}
