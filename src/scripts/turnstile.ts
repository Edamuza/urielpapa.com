/** Share the same script between static forms and an on-demand chat check. */
export function loadTurnstile() {
  const existing = document.querySelector<HTMLScriptElement>(
    'script[src*="challenges.cloudflare.com/turnstile/"]'
  );
  if (existing && (existing.dataset.loaded !== "1" || window.turnstile))
    return existing;
  existing?.remove();
  const script = document.createElement("script");
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
  if (!document.querySelector(".cf-turnstile"))
    script.src += "?render=explicit";
  script.async = true;
  script.addEventListener(
    "load",
    () => {
      script.dataset.loaded = "1";
    },
    { once: true }
  );
  script.addEventListener("error", () => script.remove(), { once: true });
  document.head.appendChild(script);
  return script;
}

/**
 * Loads Cloudflare Turnstile once per page, only when a widget was rendered
 * (the site key is set), and only after the visitor first scrolls, taps,
 * types or focuses something. Nobody can fill in a form without doing one of
 * those, so the widget is always ready in time, while visitors who only read
 * (and PageSpeed Insights) never download its script, iframe or cookies.
 */
export function loadTurnstileOnInteraction() {
  if (!document.querySelector(".cf-turnstile")) return;
  const events = ["scroll", "pointerdown", "keydown", "focusin"] as const;
  const load = () => {
    events.forEach(e => removeEventListener(e, load));
    loadTurnstile();
  };
  events.forEach(e => addEventListener(e, load, { once: true, passive: true }));
}
