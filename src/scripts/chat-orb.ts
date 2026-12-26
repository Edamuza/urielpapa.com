import {
  voiceStep,
  type VoiceEvent,
  type VoiceState,
} from "@/lib/chat-voice-loop.mjs";
import { spoken, type chatVoice } from "./chat-voice";
import "./chat-orb.css";

const captions = {
  listening: ["Listening", "Tap to pause"],
  thinking: ["Thinking", "Tap to interrupt and talk"],
  speaking: ["Speaking", "Tap to interrupt and talk"],
  paused: ["Paused", "Tap to talk"],
};

type Chat = {
  voice: ReturnType<typeof chatVoice>;
  ask: (text: string) => void;
  cancel: (mode: "stop" | "release") => void;
  ended: (typeInstead: boolean, failed: boolean) => void;
  failed: (blocked: boolean) => void;
};

export function attachOrb(panel: HTMLElement, chat: Chat) {
  const sheet = panel.querySelector<HTMLElement>("#chat-orb")!;
  const textMode = panel.querySelector<HTMLElement>("#chat-text")!;
  const orb = sheet.querySelector<HTMLButtonElement>("#orb-talk")!;
  const pause = sheet.querySelector<HTMLButtonElement>("#orb-pause")!;
  const caption = sheet.querySelector<HTMLElement>("#orb-state")!;
  const live = panel.querySelector<HTMLElement>("#chat-answer")!;
  const hint = sheet.querySelector<HTMLElement>("#orb-hint")!;
  const copy = sheet.querySelector<HTMLElement>(".orb-copy")!;
  const transcript = sheet.querySelector<HTMLElement>("#chat-transcript")!;
  const sources = sheet.querySelector<HTMLElement>("#orb-sources")!;
  const check = sheet.querySelector<HTMLElement>("#orb-check")!;
  let state: VoiceState = "ended";

  function end(typeInstead = false, failed = false) {
    if (state === "ended") return;
    state = voiceStep(state, "end");
    chat.cancel("release");
    sheet.hidden = true;
    textMode.inert = false;
    chat.ended(typeInstead, failed);
  }

  function listen(fromTap: boolean) {
    chat.voice.listen(
      text => {
        if (text) transcript.textContent = text;
      },
      text => {
        sources.replaceChildren();
        move("heard", text);
        chat.ask(text);
      },
      reason => {
        const refused =
          reason === "not-allowed" || reason === "service-not-allowed";
        if (refused && !fromTap) return move("auto-denied");
        if (reason === "no-speech") return move("no-speech");
        end(true, true);
        chat.failed(refused);
      },
      !fromTap
    );
  }

  function move(event: VoiceEvent, text = "", fromTap = false) {
    const next = voiceStep(state, event);
    if (next === state) return;
    if (next === "ended") return end();
    state = next;
    if (event === "tap" || state === "paused") chat.cancel("stop");
    const visual =
      state === "retrying"
        ? "listening"
        : state === "limit"
          ? "speaking"
          : state;
    const [label, action] = captions[visual];
    orb.dataset.state = visual;
    caption.textContent = label;
    hint.textContent = state === "limit" ? "Tap to end voice chat" : action;
    orb.setAttribute("aria-label", label + ". " + hint.textContent);
    pause.textContent = state === "paused" ? "Resume" : "Pause";
    if (state === "limit" && document.activeElement === pause)
      orb.focus({ preventScroll: true });
    pause.hidden = state === "limit";
    if (
      state === "paused" &&
      (event === "auto-denied" || event === "no-speech")
    )
      live.textContent = "Paused. Tap to talk.";

    // Keep the last answer or prompt visible through silence, auto-denial
    // and pause. Only a new utterance should replace the transcript.
    if (text || event === "start") {
      transcript.textContent = spoken(text);
      copy.scrollTop = 0;
    }
    // The orb's accessible description must include the greeting on focus.
    if (event === "start") orb.focus({ preventScroll: true });
    if (visual === "listening") {
      if (fromTap) chat.voice.unlock(true);
      listen(fromTap);
    } else if (visual === "speaking") {
      chat.voice.speak(text, () => move("answer-done"));
    }
  }

  function start(fromTap: boolean, greeting = "") {
    sources.replaceChildren();
    textMode.inert = true;
    sheet.hidden = false;
    move("start", greeting, fromTap);
  }
  function answer(text: string, list?: HTMLUListElement) {
    if (sources.contains(document.activeElement)) orb.focus();
    sources.replaceChildren();
    if (list) sources.append(list.cloneNode(true));
    move("answer", text);
  }
  orb.addEventListener("click", event => move("tap", "", event.isTrusted));
  pause.addEventListener("click", event =>
    state === "paused" ? move("tap", "", event.isTrusted) : move("pause")
  );
  sheet.querySelector("#chat-type")!.addEventListener("click", () => end(true));
  sheet.querySelector("#orb-end")!.addEventListener("click", () => end());

  // Native dialog handles focus and Escape. The /ask section is non-modal.
  if (panel instanceof HTMLDialogElement) {
    panel.addEventListener("cancel", event => {
      if (sheet.hidden) return;
      event.preventDefault();
      end();
    });
  } else {
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !document.querySelector(":modal")) end();
    });
    document.addEventListener("click", event => {
      if (event.target instanceof Node && !panel.contains(event.target)) end();
    });
  }
  return {
    start,
    answer,
    end,
    check,
    pause() {
      if (!sheet.hidden) move("pause");
    },
    // All server errors are terminal for this voice turn. Read the message
    // once, then return to the question and any available Retry control.
    error(text: string) {
      sources.replaceChildren();
      move("limit", text);
    },
    checking(active: boolean) {
      hint.textContent = active
        ? "Please finish the quick spam check below."
        : captions.thinking[1];
      if (active) live.textContent = hint.textContent;
    },
  };
}
