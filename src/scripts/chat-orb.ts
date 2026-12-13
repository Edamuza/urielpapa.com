import {
  voiceStep,
  type VoiceEvent,
  type VoiceState,
} from "@/lib/chat-voice-loop.mjs";
import { spoken, type chatVoice } from "./chat-voice";
import "./chat-orb.css";

const captions = {
  listening: ["Listening…", "Listening. Tap to pause"],
  thinking: ["Thinking…", "Thinking. Tap to interrupt and talk"],
  speaking: ["Speaking…", "Speaking. Tap to interrupt and talk"],
  paused: ["Tap the orb to talk", "Tap the orb to talk"],
};

type Chat = {
  voice: ReturnType<typeof chatVoice>;
  ask: (text: string) => void;
  append: (text: string) => void;
  cancel: () => void;
  ended: () => void;
  failed: (blocked: boolean) => void;
};

export function attachOrb(panel: HTMLElement, chat: Chat) {
  const sheet = panel.querySelector<HTMLDialogElement>("#chat-orb")!;
  const orb = sheet.querySelector<HTMLButtonElement>("#orb-talk")!;
  const pause = sheet.querySelector<HTMLButtonElement>("#orb-pause")!;
  const endButton = sheet.querySelector<HTMLButtonElement>("#orb-end")!;
  const caption = sheet.querySelector<HTMLElement>("#orb-state")!;
  const transcript = sheet.querySelector<HTMLElement>("#chat-transcript")!;
  const sources = sheet.querySelector<HTMLElement>("#orb-sources")!;
  const check = sheet.querySelector<HTMLElement>("#orb-check")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let state: VoiceState = "ended";
  let frame = 0;

  function meter(node: AnalyserNode | null) {
    cancelAnimationFrame(frame);
    orb.removeAttribute("data-meter");
    orb.style.removeProperty("--level");
    if (!node || state === "ended" || reduced.matches) return;
    orb.setAttribute("data-meter", "");
    const data = new Float32Array(node.fftSize);
    const sample = () => {
      if (reduced.matches) return meter(null);
      node.getFloatTimeDomainData(data);
      const rms = Math.sqrt(
        data.reduce((sum, v) => sum + v * v, 0) / data.length
      );
      orb.style.setProperty("--level", String(1 + Math.min(0.12, rms * 0.7)));
      frame = requestAnimationFrame(sample);
    };
    sample();
  }

  function listen(fromTap: boolean) {
    chat.voice.listen(
      text => {
        transcript.textContent = text;
      },
      text => {
        move("heard", text);
        chat.ask(text);
      },
      reason => {
        const refused =
          reason === "not-allowed" || reason === "service-not-allowed";
        if (refused && !fromTap) return move("auto-denied");
        if (reason === "no-speech") return move("no-speech");
        chat.failed(refused);
        end();
      },
      !fromTap
    );
  }

  function move(event: VoiceEvent, text = "") {
    const next = voiceStep(state, event);
    if (next === state) return;
    state = next;
    if (event === "tap" || state === "paused" || state === "ended")
      chat.cancel();
    if (state === "ended") {
      sheet.close();
      chat.ended();
      return;
    }
    const visual =
      state === "retrying"
        ? "listening"
        : state === "limit"
          ? "speaking"
          : state;
    const [label, action] = captions[visual];
    sheet.dataset.state = visual;
    if (caption.textContent !== label) caption.textContent = label;
    orb.setAttribute(
      "aria-label",
      state === "limit" ? "Speaking. End voice chat" : action
    );
    pause.textContent = state === "paused" ? "Resume" : "Pause";
    pause.hidden = state === "limit";
    transcript.textContent = spoken(text);
    transcript.scrollTop = 0;
    if (visual === "listening") listen(event === "tap" || event === "start");
    else if (visual === "speaking")
      chat.voice.speak(text, () => move("answer-done"));
    else if (state === "paused" && event === "no-speech") {
      const notice = "I'll pause here. Tap the orb when you want to talk.";
      chat.append(notice);
      transcript.textContent = notice;
      chat.voice.speak(notice);
    }
  }

  function start(greeting?: string) {
    sources.replaceChildren();
    sheet.showModal();
    orb.focus({ preventScroll: true });
    if (greeting) chat.append(greeting);
    move(greeting ? "greet" : "start", greeting);
  }
  function answer(text: string, list?: HTMLUListElement) {
    if (sources.contains(document.activeElement)) orb.focus();
    sources.replaceChildren();
    if (list) sources.append(list.cloneNode(true));
    move("answer", text);
  }
  function end() {
    move("end");
  }
  function tap() {
    chat.voice.unlock(true);
    move("tap");
  }
  orb.addEventListener("click", tap);
  pause.addEventListener("click", () =>
    state === "paused" ? tap() : move("pause")
  );
  endButton.addEventListener("click", end);
  // Keep Tab in the sheet, including when a turn adds or removes sources.
  sheet.addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    if (event.target === (event.shiftKey ? orb : endButton)) {
      event.preventDefault();
      (event.shiftKey ? endButton : orb).focus();
    }
  });
  sheet.addEventListener("cancel", event => {
    event.preventDefault();
    end();
  });
  sheet.addEventListener("close", () => {
    if (!sheet.open) end();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && sheet.open) {
      if (state === "paused") chat.voice.stop();
      else move("pause");
    }
  });
  return {
    start,
    answer,
    end,
    check,
    meter,
    limit(text: string) {
      sources.replaceChildren();
      move("limit", text);
    },
    checking(active: boolean) {
      if (active)
        transcript.textContent = "Please finish the quick spam check below.";
      else transcript.textContent = "";
    },
  };
}
