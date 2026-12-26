import type { APIRoute } from "astro";
import { TURNSTILE_SECRET_KEY } from "astro:env/server";
import { PUBLIC_TURNSTILE_SITE_KEY } from "astro:env/client";
import { verifyTurnstile } from "@/lib/forms";
import {
  allowSession,
  COOKIE,
  guardsReady,
  newSession,
} from "@/lib/chat/guard";
import { modelReady } from "@/lib/chat/model";
import { address, readBody, sameOrigin, json } from "@/lib/chat/http";

export const prerender = false;

/** Is the chat switched on? The widget asks before showing itself as ready. */
export const GET: APIRoute = () => {
  if (import.meta.env.DEV && process.env.CHAT_MOCK === "1")
    return json({
      enabled: true,
      turnstileSiteKey: "1x00000000000000000000AA",
    });
  return json({
    enabled: modelReady() && guardsReady() && Boolean(TURNSTILE_SECRET_KEY),
    turnstileSiteKey: PUBLIC_TURNSTILE_SITE_KEY ?? null,
  });
};

/** Starts a chat session after a Turnstile check: sets a signed cookie. */
export const POST: APIRoute = async context => {
  const { request, cookies } = context;
  if (!sameOrigin(request)) return json({ message: "Not allowed." }, 403);
  if (import.meta.env.DEV && process.env.CHAT_MOCK === "1") {
    const { mockSession } = await import("@/lib/chat/mock");
    return mockSession(cookies);
  }
  if (!modelReady() || !guardsReady() || !TURNSTILE_SECRET_KEY)
    return json({ message: "The chat isn't switched on yet." }, 503);
  const body = await readBody(request);
  if (!body.ok) return json({ message: body.message }, body.status);
  const ip = address(context);
  const token = body.data.token;
  // Vercel previews run on changing *.vercel.app hosts; Cloudflare still
  // checks the site key's own domain list there.
  const hosts =
    process.env.VERCEL_ENV === "preview"
      ? undefined
      : ["urielpapa.com", "localhost"];
  if (typeof token !== "string" || !(await verifyTurnstile(token, ip, hosts)))
    return json(
      { message: "The spam check didn't pass. Please try again." },
      400
    );
  try {
    if (!(await allowSession(ip)))
      return json(
        {
          message:
            "You've reached today's chat session limit. Please come back tomorrow.",
        },
        429
      );
    const s = await newSession();
    cookies.set(COOKIE, s.value, {
      path: "/api",
      httpOnly: true,
      secure: import.meta.env.PROD,
      sameSite: "strict",
      maxAge: s.maxAge,
    });
    return json({ ok: true });
  } catch {
    return json(
      { message: "The chat is taking a break. Please try again later." },
      503
    );
  }
};
