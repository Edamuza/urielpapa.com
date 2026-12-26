import { refusal, validName } from "@/lib/chat-valid-name.mjs";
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

// Keep completed paragraphs in place while the next one streams in.
function renderAnswer(answer: HTMLElement, text: string) {
  const paragraphs = text.split(/\r?\n(?:[ \t]*\r?\n)+/);
  for (const [index, content] of paragraphs.entries()) {
    const paragraph = answer.children[index] ?? document.createElement("p");
    if (paragraph.textContent !== content) paragraph.textContent = content;
    if (!paragraph.parentNode) answer.append(paragraph);
  }
  // A citation split across deltas can disappear once its closing ] arrives.
  while (answer.childElementCount > paragraphs.length)
    answer.lastElementChild!.remove();
}

// Keep the validated links as full-sized targets below the answer.
// Only use URLs from readAnswer's sources, never from the model's text.
function citedSources(text: string, sources: Source[]) {
  const cited = sources.filter(source => text.includes(`[${source.n}]`));
  if (!cited.length) return;
  const list = document.createElement("ul");
  list.setAttribute("aria-label", "Sources");
  for (const { n, title, url } of cited) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = url;
    link.title = `Read ${title}`;
    link.textContent = `${n} · ${title}`;
    item.append(link);
    list.append(item);
  }
  return list;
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
  const aloud = panel.querySelector<HTMLButtonElement>("#chat-aloud")!;
  const retry = panel.querySelector<HTMLButtonElement>("#chat-retry")!;
  const change = panel.querySelector<HTMLButtonElement>("#chat-change")!;
  const sheet = panel.querySelector<HTMLElement>("#chat-orb")!;
  const loading = panel.querySelector<HTMLElement>("#chat-voice-status")!;
  let orb: ReturnType<typeof import("./chat-orb").attachOrb> | undefined;
  let speaking = false;
  let blocked = false;
  let sitekey = "";
  let request: AbortController | undefined;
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
    panel.append(debugBox);
  }
  const debug = (event: string) => {
    if (debugBox) {
      debugBox.textContent += `${(performance.now() / 1000).toFixed(1)}s ${event}\n`;
      debugBox.scrollTop = debugBox.scrollHeight;
    }
  };
  const voice = chatVoice(
    window,
    active => {
      const restore = document.activeElement === stop;
      speaking = active;
      updateLog(controls);
      if (!active && restore) focusControl();
    },
    debug,
    active => {
      loading.textContent = active ? " Loading natural voice…" : "";
    }
  );

  // Measure before each mutation, including the one that mounts the turn.
  function updateLog(write: () => void) {
    const follow = log.scrollHeight - log.scrollTop - log.clientHeight < 4;
    write();
    if (follow) log.scrollTop = log.scrollHeight;
  }
  function resizeInput() {
    input.style.height = "";
    if (input.value) input.style.height = `${input.scrollHeight}px`;
  }
  const vv = window.visualViewport;
  function fit() {
    if (!vv) return;
    updateLog(() => {
      panel.style.setProperty("--chat-height", `${vv.height}px`);
      panel.style.setProperty("--chat-top", `${vv.offsetTop}px`);
      resizeInput();
    });
  }
  function notice(text = "", error = false) {
    status.textContent = text;
    status.toggleAttribute("data-error", error);
    if (error) live.textContent = text;
  }
  function controls() {
    const busy = !!request;
    input.minLength = awaitingName ? 1 : 2;
    input.placeholder = awaitingName ? "Your name" : "Ask a question";
    input.setAttribute(
      "aria-label",
      awaitingName ? "Your name" : "Your question"
    );
    input.readOnly = busy;
    stop.hidden = !busy && !speaking;
    stop.setAttribute(
      "aria-label",
      speaking ? "Stop reading" : "Stop answering"
    );
    send.hidden = !stop.hidden;
    mic.hidden = !stop.hidden || !orb || blocked;
    change.hidden = !sitekey || (!name && !awaitingName) || busy || speaking;
    change.textContent = name ? `Not ${name}? Change` : "Skip";
    log.hidden = form.hidden = !sitekey;
    aloud.hidden = !voice.canSpeak || !sitekey || !sheet.hidden;
    for (const button of log.querySelectorAll("button")) button.disabled = busy;
  }
  function focusControl() {
    if (!sitekey || !sheet.hidden || (dialog && !dialog.open)) return;
    if (!stop.hidden) stop.focus({ preventScroll: true });
    else if (document.activeElement !== input) {
      // Don't raise the software keyboard over the conversation.
      const touch = window.matchMedia("(pointer: coarse), (hover: none)");
      (touch.matches ? log : input).focus({ preventScroll: true });
    }
  }
  function cancel(mode: "stop" | "release") {
    request?.abort();
    request = undefined;
    if (mode === "release") {
      voice.release();
      loading.textContent = "";
    } else voice.stop();
    controls();
  }

  async function open() {
    const restore = document.activeElement === retry;
    if (dialog && !dialog.open) {
      // Reserving a gutter on a page without one would itself cause a jump.
      const root = document.documentElement;
      const gutter = Math.max(0, window.innerWidth - root.clientWidth);
      root.style.setProperty("--chat-gutter", `${gutter}px`);
      dialog.showModal();
    }
    launch?.setAttribute("aria-expanded", "true");
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    fit();
    updateLog(() => {
      retry.hidden = true;
      blocked = false;
      controls();
      if (!sitekey) notice("Opening chat…");
    });
    if (!sitekey) {
      const task = new AbortController();
      request = task;
      try {
        const key = await getSiteKey(task.signal);
        if (task.signal.aborted) return;
        sitekey = key;
      } catch (error) {
        if (task.signal.aborted) return;
        updateLog(() => {
          notice(
            error instanceof ChatError
              ? error.message
              : "I couldn't open the chat. Please try again.",
            true
          );
          retry.hidden = false;
        });
        if (dialog || restore) retry.focus();
        return;
      } finally {
        if (request === task) request = undefined;
      }
    }
    updateLog(() => {
      notice();
      controls();
      resizeInput();
    });
    if (dialog || restore) focusControl();
  }

  function showError(answer: HTMLElement, message: string, retry?: () => void) {
    answer.className = "chat-error";
    answer.textContent = message;
    if (!retry) return;
    const action = document.createElement("button");
    action.type = "button";
    action.className = "btn-pill";
    action.textContent = "Retry";
    action.addEventListener("click", retry);
    answer.append(action);
  }

  async function ask(raw: string, byVoice = false, failedTurn?: HTMLElement) {
    if (request || !sitekey) return;
    const forName = awaitingName && !failedTurn;
    // A single letter can be a complete name, but not an API question.
    const q =
      forName && /^\p{L}$/u.test(raw.trim())
        ? { ok: true as const, text: raw.trim() }
        : cleanQuestion(raw);
    if (!q.ok) {
      if (byVoice) {
        orb?.answer(q.error);
        if (!speaking) live.textContent = q.error;
      } else {
        updateLog(() => notice(q.error, true));
        focusControl();
      }
      return;
    }
    voice.silence();
    const task = new AbortController();
    request = task;
    const turn = failedTurn ?? document.createElement("article");
    // A retry can run while a different question is already in the editor.
    const previous =
      failedTurn && input.value ? [...failedTurn.children] : null;
    const title = document.createElement("h3");
    title.textContent = q.text;
    const answer = document.createElement("div");
    let text = "";
    let sources: Source[] = [];
    updateLog(() => {
      turn.replaceChildren(title, answer);
      if (!failedTurn) examples.before(turn);
      live.textContent = "";
      notice();
      if (!byVoice && !failedTurn) {
        input.value = "";
        resizeInput();
      }
      controls();
    });
    focusControl();
    // Restore immediately on Stop. A slow fetch or import may settle after
    // the visitor has already started editing the recovered question.
    task.signal.addEventListener(
      "abort",
      () => {
        updateLog(() => {
          notice();
          if (text.trim()) {
            renderAnswer(answer, spoken(text) + " (Stopped.)");
            return;
          }
          if (previous) turn.replaceChildren(...previous);
          else {
            turn.remove();
            if (!log.querySelector("article")) examples.hidden = false;
          }
          if (!byVoice) {
            if (!previous) input.value = raw;
            resizeInput();
            notice("Stopped.");
          }
        });
      },
      { once: true }
    );

    let list: HTMLUListElement | undefined;
    let failure = "";
    try {
      const { localTurn, readAnswer, requestAnswer } =
        await import("./chat-turn");
      if (task.signal.aborted) return;
      const result = localTurn(q.text, name, byVoice, forName);
      awaitingName = false;
      if (result.name) setVisitor(result.name, true);
      else if (forName && refusal.test(q.text.replace(/[.!?]+$/, "")))
        setVisitor(undefined, true);
      if ("reply" in result) {
        text = result.reply;
        updateLog(() => renderAnswer(answer, text));
      } else {
        updateLog(() => {
          examples.hidden = true;
          if (!byVoice) notice("Looking through my website…");
        });
        const body = await requestAnswer(
          { question: result.question, name },
          sitekey,
          byVoice && orb ? orb.check : check,
          task.signal,
          active => {
            if (task.signal.aborted) return;
            if (byVoice) orb?.checking(active);
            else
              updateLog(() =>
                notice(
                  active
                    ? "Please finish the quick spam check below."
                    : "Looking through my website…"
                )
              );
          }
        );
        for await (const event of readAnswer(body)) {
          if (task.signal.aborted) return;
          if (event.type === "sources") sources = event.sources;
          else
            updateLog(() => {
              notice();
              text += event.text;
              renderAnswer(answer, spoken(text));
            });
        }
        if (task.signal.aborted) return;
        if (!text.trim())
          throw new ChatError("I didn't get an answer. Please try again.");
        updateLog(() => {
          list = citedSources(text, sources);
          if (list) turn.append(list);
        });
      }
    } catch (error) {
      if (task.signal.aborted) return;
      failure =
        error instanceof ChatError
          ? error.message
          : "I couldn't get an answer. Please try again.";
      updateLog(() => {
        notice();
        const limited = error instanceof ChatError && error.status === 429;
        if (limited && !byVoice && !input.value) input.value = q.text;
        showError(
          answer,
          failure,
          limited ? undefined : () => sendText(q.text, turn)
        );
      });
    } finally {
      if (request === task) {
        request = undefined;
        const restore = document.activeElement === stop;
        updateLog(() => {
          controls();
          // A restored question may wrap when the mic and Send replace Stop.
          if (input.value) resizeInput();
        });
        // A silent or unavailable voice may complete synchronously.
        if (byVoice) {
          if (failure) orb?.error(failure);
          else orb?.answer(text, list);
        } else if (!failure && aloud.ariaPressed === "true" && !document.hidden)
          voice.speak(text);
        if (!speaking) live.textContent = failure || spoken(text);
        if (restore) focusControl();
      }
    }
  }

  // Fetch the voice UI alongside the session key. The mic is only exposed
  // when the tap can start recognition synchronously, including on iOS.
  if (voice.canListen) {
    void import("./chat-orb")
      .then(({ attachOrb }) => {
        orb = attachOrb(panel, {
          voice,
          cancel,
          ask(text) {
            void ask(text, true);
          },
          failed(refused) {
            blocked = refused;
            const ios =
              /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
              (/Macintosh/.test(navigator.userAgent) &&
                navigator.maxTouchPoints > 1);
            updateLog(() => {
              notice(
                refused
                  ? ios
                    ? "Microphone access is blocked. Check microphone permissions in Settings and make sure Siri & Dictation is on."
                    : "Microphone access is blocked. Allow it in your browser’s site settings or type your question."
                  : "I couldn't use your microphone. You can type your question instead.",
                true
              );
              controls();
            });
          },
          ended(typeInstead, failed) {
            awaitingName = false;
            if (!failed && !asked) setVisitor(name, true);
            updateLog(controls);
            if (
              (!dialog || dialog.open) &&
              (typeInstead || dialog || panel.contains(document.activeElement))
            ) {
              if (failed) focusControl();
              else (typeInstead ? input : mic).focus({ preventScroll: true });
            }
          },
        });
        controls();
      })
      .catch(() => {
        mic.hidden = true;
      });
  }
  mic.addEventListener("click", event => {
    if (request || !sheet.hidden) return;
    if (!orb) {
      updateLog(() =>
        notice("Voice didn't load. You can type your question instead.", true)
      );
      return;
    }
    voice.silence();
    updateLog(() => notice());
    awaitingName = !asked && !name;
    // Show the greeting while listening. Playing it first would lose the
    // tap and make the recognizer pick up the assistant's own voice.
    const greeting = awaitingName
      ? "Hi, I’m the assistant on Uriel’s website. What’s your name? You can also say “skip”."
      : "";
    live.textContent = "";
    orb.start(event.isTrusted, greeting);
    controls();
  });
  change.addEventListener("click", () => {
    updateLog(() => {
      awaitingName = !awaitingName;
      setVisitor(undefined, !awaitingName);
      notice(awaitingName ? "What’s your name?" : "");
      live.textContent = status.textContent;
      controls();
    });
    focusControl();
  });
  // Keep every typed path in the originating gesture, before import or fetch.
  function sendText(text: string, failedTurn?: HTMLElement) {
    if (request) return;
    if (aloud.ariaPressed === "true") voice.unlock();
    void ask(text, false, failedTurn);
  }
  input.addEventListener("input", () => {
    voice.silence();
    updateLog(() => {
      notice();
      resizeInput();
    });
  });
  stop.addEventListener("click", () => {
    updateLog(() => {
      if (!request) notice("Stopped.");
      cancel("stop");
    });
    live.textContent = "Stopped.";
    focusControl();
  });
  aloud.addEventListener("click", () => {
    const enabled = aloud.ariaPressed !== "true";
    aloud.ariaPressed = String(enabled);
    if (enabled) voice.unlock();
    else voice.silence();
  });
  form.addEventListener("submit", e => {
    e.preventDefault();
    sendText(input.value);
  });
  input.addEventListener("keydown", e => {
    // Safari can clear isComposing before dispatching the IME's Enter.
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.isComposing &&
      e.keyCode !== 229
    ) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  for (const button of examples.querySelectorAll("button")) {
    button.addEventListener("click", () => sendText(button.textContent ?? ""));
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
  function close() {
    vv?.removeEventListener("resize", fit);
    vv?.removeEventListener("scroll", fit);
    if (dialog) document.documentElement.style.removeProperty("--chat-gutter");
    awaitingName = false;
    if (sheet.hidden) cancel("release");
    else orb?.end();
    launch?.setAttribute("aria-expanded", "false");
  }
  dialog?.addEventListener("close", () => {
    close();
    launch?.focus({ preventScroll: true });
  });
  function pause() {
    if (sheet.hidden) voice.stop();
    else orb?.pause();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  window.addEventListener("pagehide", event => {
    if (event.persisted) pause();
    else close();
  });
  void open();
}
