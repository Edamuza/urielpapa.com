import { validName } from "@/lib/chat-valid-name.mjs";
import { cleanQuestion } from "@/lib/chat/prompt.mjs";
import { ChatError, type Source } from "@/lib/chat-stream.mjs";
import { chatVoice, spoken } from "@/scripts/chat-voice";

async function getSiteKey(signal: AbortSignal): Promise<string> {
  const response = await fetch("/api/chat-session", { signal });
  const config = await response.json().catch(() => null);
  if (
    !response.ok ||
    config?.enabled !== true ||
    typeof config.turnstileSiteKey !== "string" ||
    !config.turnstileSiteKey
  )
    throw new ChatError(
      "My chat isn't available right now. Please try again later."
    );
  return config.turnstileSiteKey;
}

export function mountChat(panel: HTMLElement) {
  const dialog = panel instanceof HTMLDialogElement ? panel : null;
  const launch = document.querySelector<HTMLButtonElement>("#chat-open");
  const log = panel.querySelector<HTMLElement>("#chat-log")!;
  const examples = panel.querySelector<HTMLElement>("#chat-examples")!;
  const status = panel.querySelector<HTMLElement>("#chat-status")!;
  const live = panel.querySelector<HTMLElement>("#chat-answer")!;
  const check = panel.querySelector<HTMLElement>("#chat-check")!;
  const form = panel.querySelector<HTMLFormElement>("form")!;
  const input = form.querySelector("textarea")!;
  const send = form.querySelector<HTMLButtonElement>("[type=submit]")!;
  const mic = form.querySelector<HTMLButtonElement>("#chat-mic")!;
  const stop = form.querySelector<HTMLButtonElement>("#chat-stop")!;
  const type = panel.querySelector<HTMLButtonElement>("#chat-type")!;
  const aloud = panel.querySelector<HTMLInputElement>("#chat-aloud")!;
  const retry = panel.querySelector<HTMLButtonElement>("#chat-retry")!;
  const desktop = matchMedia("(min-width: 64rem) and (pointer: fine)");
  const change = panel.querySelector<HTMLButtonElement>("#chat-change")!;
  const transcript = panel.querySelector<HTMLElement>("#chat-transcript")!;
  const resend = panel.querySelector<HTMLButtonElement>("#chat-resend")!;
  let speaking = false;
  let blocked = false;
  let name: string | undefined;
  let asked = false;
  let awaitingName = false;
  try {
    name = validName(sessionStorage.getItem("chat_name"));
    asked = sessionStorage.getItem("chat_name_asked") === "1";
  } catch {
    /* Storage disabled: keep only the current panel state. */
  }
  function setVisitor(value: string | undefined, hasAsked: boolean) {
    name = value;
    asked = hasAsked;
    try {
      if (name) sessionStorage.setItem("chat_name", name);
      else sessionStorage.removeItem("chat_name");
      if (asked) sessionStorage.setItem("chat_name_asked", "1");
      else sessionStorage.removeItem("chat_name_asked");
    } catch {
      /* The conversation also works without storage. */
    }
    controls();
  }
  // Add ?voicedebug to the URL to see what the browser's speech does, on
  // phones where there is no developer console.
  const debugBox = /[?&]voicedebug\b/.test(location.search)
    ? document.createElement("pre")
    : null;
  if (debugBox) {
    debugBox.className = "chat-debug";
    debugBox.style.cssText =
      "font-size:12px;white-space:pre-wrap;max-height:8rem;overflow:auto;margin:0";
    log.before(debugBox);
  }
  const debug = (event: string) => {
    if (debugBox)
      debugBox.textContent += `${(performance.now() / 1000).toFixed(1)}s ${event}\n`;
  };
  const voice = chatVoice(
    window,
    active => {
      const restore = document.activeElement === stop;
      speaking = active;
      controls();
      if (!active && restore) focusControl();
    },
    debug,
    loading => {
      panel.querySelector("#chat-voice-status")!.textContent = loading
        ? "Loading natural voice…"
        : "";
    }
  );
  let typing = false;
  let failedVoice = false;
  let listening = false;
  let sitekey = "";
  let request: AbortController | undefined;
  let pending = "";
  const atBottom = () =>
    log.scrollHeight - log.scrollTop - log.clientHeight < 4;
  const vv = window.visualViewport;
  function fit() {
    if (!dialog) return;
    const mobile = dialog.open && !desktop.matches && vv;
    dialog.style.height = mobile ? `${vv.height}px` : "";
    dialog.style.top = mobile ? `${vv.offsetTop}px` : "";
  }

  function controls() {
    const keyboard = desktop.matches || typing;
    const busy = !!request || listening;
    input.hidden = !keyboard;
    input.minLength = awaitingName ? 1 : 2;
    input.readOnly = busy;
    send.hidden = !keyboard || busy;
    mic.hidden = busy || !voice.canListen || (typing && blocked);
    mic.title = desktop.matches ? "Ask by voice" : "Tap to talk";
    mic.setAttribute("aria-label", mic.title);
    change.hidden = !sitekey || !name || busy;
    change.textContent = name ? `Not ${name}? Change` : "";
    resend.hidden = !pending || busy || keyboard;
    mic.classList.toggle("talk", !keyboard);
    type.hidden =
      !sitekey || keyboard || busy || (voice.canListen && !failedVoice);
    stop.hidden = !busy && !speaking;
    stop.setAttribute(
      "aria-label",
      speaking
        ? "Stop reading"
        : listening
          ? "Stop listening"
          : "Stop answering"
    );
    examples.hidden = busy || log.childElementCount > 1;
    form.hidden = !sitekey || (!keyboard && !voice.canListen && !busy);
    log.hidden = !sitekey;
    aloud.parentElement!.hidden = !voice.canSpeak || !sitekey;
  }

  function focusControl() {
    if (!sitekey) return;
    const target = !stop.hidden
      ? stop
      : !input.hidden
        ? input
        : !mic.hidden
          ? mic
          : type;
    target.focus({ preventScroll: true });
  }

  function cancel() {
    voice.stop();
    transcript.textContent = "";
    listening = false;
    request?.abort();
    request = undefined;
    controls();
  }

  async function open() {
    const restore = document.activeElement === retry;
    if (dialog && !dialog.open) {
      dialog.showModal();
      vv?.addEventListener("resize", fit);
      vv?.addEventListener("scroll", fit);
      fit();
    }
    launch?.setAttribute("aria-expanded", "true");
    retry.hidden = true;
    controls();
    if (!sitekey) {
      const task = new AbortController();
      request = task;
      status.textContent = "Opening chat…";
      try {
        const key = await getSiteKey(task.signal);
        if (task.signal.aborted) return;
        sitekey = key;
      } catch (error) {
        if (task.signal.aborted) return;
        status.textContent =
          error instanceof ChatError
            ? error.message
            : "I couldn't open the chat. Please try again.";
        retry.hidden = false;
        if (dialog || restore) retry.focus();
        return;
      } finally {
        if (request === task) request = undefined;
      }
    }
    status.textContent =
      !desktop.matches && !voice.canListen && !typing
        ? "This browser doesn't support voice input."
        : "";
    controls();
    if (dialog || restore) focusControl();
  }

  async function ask(raw: string, byVoice = false, forName = awaitingName) {
    if (request || listening || !sitekey) return;
    // A single letter can be a complete name, but not an API question.
    const q =
      forName && /^\p{L}$/u.test(raw.trim())
        ? { ok: true as const, text: raw.trim() }
        : cleanQuestion(raw);
    if (!q.ok) {
      status.textContent = q.error;
      focusControl();
      return;
    }
    pending = "";
    voice.silence();
    const task = new AbortController();
    request = task;
    const turn = document.createElement("article");
    const title = document.createElement("h3");
    title.textContent = q.text;
    const answer = document.createElement("p");
    turn.append(title, answer);
    log.append(turn);
    live.textContent = "";
    status.textContent = "";
    input.value = "";
    controls();
    focusControl();
    log.scrollTop = log.scrollHeight;
    let text = "";
    let sources: Source[] = [];
    try {
      const { localTurn, readAnswer, requestAnswer, cite } =
        await import("./chat-turn");
      if (task.signal.aborted) return;
      const result = localTurn(q.text, name, byVoice, forName);
      awaitingName = false;
      if (result.name || !asked) setVisitor(result.name ?? name, true);
      if ("reply" in result) {
        answer.textContent = result.reply;
        log.scrollTop = log.scrollHeight;
        // A silent or unavailable voice may complete synchronously.
        request = undefined;
        controls();
        if (byVoice || aloud.checked)
          voice.speak(
            result.reply,
            byVoice && (forName || result.name)
              ? () => listen(false, false)
              : undefined
          );
        else live.textContent = result.reply;
        focusControl();
        return;
      }
      status.textContent = "Looking through my website…";
      const body = await requestAnswer(
        { question: result.question, name },
        sitekey,
        check,
        task.signal,
        active => {
          if (!task.signal.aborted)
            status.textContent = active
              ? "Please finish the quick spam check below."
              : "Looking through my website…";
        }
      );
      for await (const event of readAnswer(body)) {
        if (task.signal.aborted) return;
        if (event.type === "sources") sources = event.sources;
        else {
          status.textContent = "";
          // Don't pull the reader back down if they scrolled to an earlier turn.
          const atEnd = atBottom();
          text += event.text;
          answer.textContent = text;
          if (atEnd) log.scrollTop = log.scrollHeight;
        }
      }
      if (task.signal.aborted) return;
      if (!text.trim())
        throw new ChatError("I didn't get an answer. Please try again.");
      const follow = atBottom();
      cite(answer, text, sources);
      if (follow) log.scrollTop = log.scrollHeight;
      if (aloud.checked || byVoice) voice.speak(text);
      else live.textContent = spoken(text);
    } catch (error) {
      if (task.signal.aborted) return;
      status.textContent =
        error instanceof ChatError
          ? error.message
          : "I couldn't get an answer. Please try again.";
      turn.remove();
      pending = q.text;
      input.value = q.text;
    } finally {
      if (task.signal.aborted) {
        turn.remove();
        controls();
      }
      if (request === task) {
        request = undefined;
        const restore = document.activeElement === stop;
        controls();
        if (restore) focusControl();
      }
    }
  }

  function say(text: string, done?: () => void) {
    const line = document.createElement("p");
    line.textContent = text;
    log.append(line);
    controls();
    log.scrollTop = log.scrollHeight;
    live.textContent = voice.canSpeak ? "" : spoken(text);
    voice.speak(text, done);
  }
  function listen(forName = false, fromTap = true) {
    listening = true;
    controls();
    focusControl();
    status.textContent = forName ? "Listening for your name…" : "Listening…";
    voice.listen(
      text => {
        transcript.textContent = text;
      },
      text => {
        listening = false;
        failedVoice = false;
        blocked = false;
        transcript.textContent = "";
        status.textContent = "";
        controls();
        void ask(text, true, forName);
      },
      reason => {
        listening = false;
        transcript.textContent = "";
        const refused =
          reason === "not-allowed" || reason === "service-not-allowed";
        // iPhones may refuse to open the microphone when listening starts on
        // its own after the greeting, not from a tap. That is not a block:
        // ask for a tap, which starts listening inside the gesture.
        if (refused && !fromTap) {
          status.textContent = forName
            ? "Tap the mic and tell me your name."
            : "Tap the mic to talk.";
          controls();
          focusControl();
          return;
        }
        const unavailable =
          refused || reason === "audio-capture" || reason === "network";
        blocked = refused;
        failedVoice = unavailable;
        const message = refused
          ? "Microphone access is blocked. On iPhone, check Settings > Safari > Microphone, and that Siri & Dictation is on."
          : unavailable
            ? "I couldn't use your microphone. You can type your question instead."
            : "I didn't hear a question. Please try again.";
        status.textContent = forName && !unavailable ? "" : message;
        if (forName && !unavailable) {
          awaitingName = false;
          say("No problem. What would you like to know?");
        }
        controls();
        focusControl();
      },
      !fromTap
    );
  }
  function startVoice() {
    voice.unlock(true);
    if (awaitingName) return listen(true);
    if (!asked && !name) {
      awaitingName = true;
      setVisitor(undefined, true);
      status.textContent = "";
      say("Hi, I'm the assistant on Uriel's website. What's your name?", () =>
        listen(true, false)
      );
    } else listen();
  }
  mic.addEventListener("click", startVoice);
  change.addEventListener("click", () => {
    voice.silence();
    awaitingName = false;
    setVisitor(undefined, false);
    focusControl();
  });
  resend.addEventListener("click", () => {
    if (aloud.checked) voice.unlock();
    void ask(pending);
  });
  input.addEventListener("input", () => {
    typing = true;
    pending = "";
    voice.silence();
    controls();
  });
  type.addEventListener("click", () => {
    voice.silence();
    typing = true;
    status.textContent = "";
    controls();
    focusControl();
  });
  stop.addEventListener("click", () => {
    cancel();
    status.textContent = "Stopped.";
    focusControl();
  });
  aloud.checked = !desktop.matches && voice.canSpeak;
  aloud.addEventListener("change", () => {
    if (aloud.checked) voice.unlock();
    if (!aloud.checked) voice.silence();
  });
  desktop.addEventListener("change", () => {
    controls();
    fit();
  });
  form.addEventListener("submit", e => {
    e.preventDefault();
    if (aloud.checked) voice.unlock();
    void ask(input.value);
  });
  input.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  for (const button of examples.querySelectorAll("button")) {
    button.addEventListener("click", () => {
      if (aloud.checked) voice.unlock();
      void ask(button.textContent ?? "");
    });
  }
  retry.addEventListener("click", open);
  launch?.addEventListener("click", open);
  panel
    .querySelector("#chat-close")
    ?.addEventListener("click", () => dialog?.close());
  dialog?.addEventListener("click", e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  });
  dialog?.addEventListener("close", () => {
    vv?.removeEventListener("resize", fit);
    vv?.removeEventListener("scroll", fit);
    fit();
    cancel();
    launch?.setAttribute("aria-expanded", "false");
    launch?.focus({ preventScroll: true });
  });
  window.addEventListener("pagehide", cancel);
  void open();
}
