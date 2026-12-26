import { pickEnglishVoice } from "../lib/chat-voice-picker.mjs";
import {
  partTime,
  speechParts,
  stripCitations,
} from "../lib/chat-voice-text.mjs";

export const spoken = stripCitations;

// Recognition is still prefixed in some browsers. Keep the nonstandard
// surface here so a browser without either constructor can still type.
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  abort(): void;
  onstart: (() => void) | null;
  onaudiostart: (() => void) | null;
  onsoundstart: (() => void) | null;
  onresult: (e: { results: SpeechRecognitionResultList }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
};
type RecognitionConstructor = new () => Recognition;

export function chatVoice(
  browser: Window & {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  },
  speaking: (active: boolean) => void,
  log: (event: string) => void = () => {},
  loading: (active: boolean) => void = () => {}
) {
  const Recognizer =
    browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  const synth = browser.speechSynthesis;
  const canSpeak = !!synth && typeof SpeechSynthesisUtterance !== "undefined";
  let cancelListen: (() => void) | undefined;
  let reading: SpeechSynthesisUtterance | undefined;
  let unlocked = false;
  let priming: SpeechSynthesisUtterance | undefined;
  let primerTimer: number | undefined;
  let released = false;
  function selectVoice() {
    // Query at playback time so asynchronously installed voices are picked
    // up without retaining the widget in a global voiceschanged listener.
    const selected = pickEnglishVoice(
      synth.getVoices?.() ?? [],
      browser.navigator.userAgent
    );
    log(`browser voice: ${selected?.name ?? "default English"}`);
    return selected;
  }
  let active: (() => void) | undefined;
  let context: AudioContext | undefined;
  let natural:
    ReturnType<typeof import("./chat-kokoro").naturalVoice> | undefined;
  // Do not open a Web Audio session alongside browser speech on iOS.
  // Keep the eligibility check shared by unlock and model startup.
  function browserOnlyReason() {
    const device: Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    } = browser.navigator;
    if (device.connection?.saveData) return "data saver";
    // The natural voice needs hundreds of MB of memory. iOS kills a tab
    // that goes over its limit ("Can't open this page"), and iPhones don't
    // report deviceMemory, so phones and tablets keep the built-in voice.
    // iPadOS reports itself as a Mac; touch points give it away.
    const touchMac =
      /Macintosh/.test(device.userAgent) && device.maxTouchPoints > 1;
    if (
      /iPhone|iPad|iPod|Android|Mobile/i.test(device.userAgent) ||
      touchMac ||
      !browser.matchMedia?.("(pointer: fine)").matches
    )
      return "phone or tablet";
    if ((device.deviceMemory ?? 8) < 8) return "low memory";
    if (
      typeof Worker === "undefined" ||
      typeof WebAssembly === "undefined" ||
      typeof AudioContext === "undefined"
    )
      return "unsupported";
    try {
      if (browser.sessionStorage.getItem("chat_voice_fallback"))
        return "earlier failure";
    } catch {
      /* Storage disabled. */
    }
  }
  let attempted = false;
  function warm() {
    if (natural) return natural.warm();
    if (!context || attempted) return;
    attempted = true;
    const audio = context;
    void import("./chat-kokoro.ts")
      .then(({ naturalVoice }) => {
        // A dynamic import cannot be aborted. Only its original, still-open
        // context may start a model download, even after a rapid reopen.
        if (context !== audio) return;
        natural = naturalVoice(audio, log, loading);
        natural.warm();
      })
      .catch(() => {
        if (context === audio) log("browser fallback: module load failed");
      });
  }
  let delayed: number | undefined;
  let watchdog: number | undefined;
  log(`listen=${!!Recognizer} speak=${canSpeak}`);

  // Prime synchronously in the gesture. A silent or whitespace-only utterance
  // can be ignored. Do not assume success until the browser actually starts.
  function unlock(mic = false) {
    released = false;
    const reason = browserOnlyReason();
    if (reason) log(`browser fallback: ${reason}`);
    else {
      try {
        context ??= new AudioContext();
        if (context.state !== "running")
          void context
            .resume()
            .catch(() => log("browser fallback: audio resume failed"));
        if (mic) warm();
      } catch {
        log("browser fallback: Web Audio unavailable");
      }
    }
    if (!canSpeak || unlocked || priming) return;
    try {
      const selected = selectVoice();
      const primer = new SpeechSynthesisUtterance(".");
      priming = primer;
      primer.volume = 0.01;
      primer.rate = 2;
      primer.lang = selected?.lang ?? "en-US";
      if (selected) primer.voice = selected;
      primer.onstart = () => {
        if (priming !== primer) return;
        log("primer start");
        unlocked = true;
      };
      const clear = (message: string) => {
        if (priming !== primer) return;
        clearTimeout(primerTimer);
        priming = undefined;
        log(message);
      };
      primer.onend = () => clear("primer end");
      primer.onerror = event => clear(`primer error ${event.error}`);
      primerTimer = browser.setTimeout(() => {
        clear(unlocked ? "primer expired" : "primer did not start");
      }, 1000);
      if (synth.paused) synth.resume();
      log("primer requested");
      synth.speak(primer);
    } catch {
      clearTimeout(primerTimer);
      priming = undefined;
      log("primer unavailable");
    }
  }
  function cancelSpeech() {
    try {
      synth.cancel();
    } catch {
      log("browser cancel failed");
    }
  }
  function silence() {
    clearTimeout(watchdog);
    const wasActive = !!active;
    active = undefined;
    natural?.cancel();
    const inBrowser = !!reading;
    // Invalidate the current callback before cancel() can fire an end event.
    reading = undefined;
    // Only cancel speech this module started. On iOS, cancel() right before
    // speak() (for example, cancelling the quiet unlock primer) can drop
    // the next utterance, and then its end event never comes.
    if (inBrowser) cancelSpeech();
    if (wasActive) speaking(false);
    return wasActive;
  }
  // Pause with stop(): it silences output and stops recognition, keeping
  // the audio context and idle model available for the next turn.
  function stop() {
    clearTimeout(delayed);
    cancelListen?.();
    return silence();
  }
  // Release resources on End, dialog close or a voice error.
  function release() {
    released = true;
    clearTimeout(primerTimer);
    const cancelPrimer = !!priming && !reading;
    priming = undefined;
    unlocked = false;
    stop();
    if (cancelPrimer) cancelSpeech();
    natural?.dispose();
    natural = undefined;
    attempted = false;
    const audio = context;
    context = undefined;
    if (audio) void audio.close().catch(() => log("audio close failed"));
  }

  // done runs once on completion or failure. Replacing or stopping an active
  // answer (including silence/release) ends its speaking state without done.
  function speak(text: string, done?: () => void) {
    silence();
    const queue = speechParts(text);
    if (released || !queue.length || (!canSpeak && !context)) {
      done?.();
      return;
    }
    const finish = () => {
      if (active !== finish) return;
      clearTimeout(watchdog);
      active = undefined;
      reading = undefined;
      speaking(false);
      log("speak done");
      done?.();
    };
    const next = () => {
      if (active !== finish) return;
      clearTimeout(watchdog);
      reading = undefined;
      const part = queue.shift();
      if (!canSpeak || !part) return finish();
      try {
        const speech = new SpeechSynthesisUtterance(part);
        const selected = selectVoice();
        reading = speech;
        speech.lang = selected?.lang ?? "en-US";
        if (selected) speech.voice = selected;
        let started = false;
        // Allow half-speed system voices and three seconds of startup slack.
        const timeout = 2 * partTime(part);
        let deadline = Date.now() + timeout;
        speech.onstart = () => {
          if (reading !== speech || started) return;
          started = true;
          deadline = Date.now() + timeout;
          log("browser speak start");
        };
        speech.onend = () => {
          if (reading === speech) next();
        };
        speech.onerror = e => {
          if (reading !== speech) return;
          log(`speak error ${e.error}`);
          finish();
        };
        // Safari sometimes drops an utterance or never fires its end event.
        // Without this the conversation would wait forever (no listening
        // after the greeting). Move on once the part should have finished.
        const check = () => {
          if (reading !== speech) return;
          if (!synth.speaking && !synth.pending) {
            log(started ? "speak quiet" : "speak dropped");
            // Avoid waiting once per sentence for a silent synthesizer.
            return started ? next() : finish();
          }
          const remaining = deadline - Date.now();
          if (remaining > 0) {
            watchdog = browser.setTimeout(check, Math.min(250, remaining));
            return;
          }
          log("speak timeout");
          reading = undefined;
          cancelSpeech();
          if (!started || !queue.length) return finish();
          // Give iOS time to finish canceling before speaking again. Silence
          // clears this timer and next() checks the answer is still active.
          watchdog = browser.setTimeout(next, 250);
        };
        watchdog = browser.setTimeout(check, 500);
        if (synth.paused) synth.resume();
        synth.speak(speech);
      } catch {
        log("browser speak failed");
        finish();
      }
    };
    active = finish;
    speaking(true);
    if (active !== finish) return;
    warm();
    // Choose once per answer. A newly warmed model waits for the next one.
    if (!natural?.play(queue, next, finish)) next();
  }
  function listen(
    interim: (text: string) => void,
    submit: (text: string) => void,
    fail: (reason: string) => void,
    afterSpeech = false
  ) {
    stop();
    if (!Recognizer) return fail("audio-capture");
    const start = () => {
      let recognition: Recognition | undefined;
      let quiet: number | undefined;
      let latest = "";
      const cancel = () => {
        // Invalidate before abort, which can synchronously dispatch events.
        cancelListen = undefined;
        clearTimeout(quiet);
        try {
          recognition?.abort();
        } catch {
          log("listen abort failed");
        }
      };
      cancelListen = cancel;
      const finish = (error?: string) => {
        if (cancelListen !== cancel) return;
        cancel();
        if (error || !latest) fail(error || "no-speech");
        else submit(latest);
      };
      // Some engines do not send no-speech or end on a quiet input.
      // Arm before start() as even the start event can go missing.
      // Allow time for mic permission before counting silence.
      const armTimeout = (delay = 12000) => {
        clearTimeout(quiet);
        quiet = browser.setTimeout(() => finish(), delay);
      };
      try {
        recognition = new Recognizer();
        recognition.lang = "en-US";
        recognition.interimResults = true;
        recognition.continuous = false;
        let started = false;
        const onStart = () => {
          if (cancelListen !== cancel || started) return;
          started = true;
          log("listen start");
          armTimeout();
        };
        recognition.onstart = onStart;
        recognition.onaudiostart = onStart;
        recognition.onsoundstart = onStart;
        recognition.onresult = ({ results }) => {
          if (cancelListen !== cancel) return;
          started = true;
          armTimeout();
          const parts = Array.from(results);
          const text = parts
            .map(part => part[0].transcript)
            .join(" ")
            .trim();
          if (text) latest = text;
          if (!latest || !parts.length || !parts.every(p => p.isFinal))
            return interim(latest);
          log("listen final");
          finish();
        };
        recognition.onerror = event => {
          if (cancelListen !== cancel) return;
          log(`listen error ${event.error}`);
          finish(event.error);
        };
        recognition.onend = () => {
          if (cancelListen !== cancel) return;
          log("listen end");
          finish();
        };
        armTimeout(30000);
        recognition.start();
      } catch (e) {
        const name = e instanceof Error ? e.name : "error";
        log(`listen throw ${name}`);
        finish(
          name === "NotAllowedError" || name === "SecurityError"
            ? "not-allowed"
            : "audio-capture"
        );
      }
    };
    // Give the phone's audio a moment to switch from playing to recording.
    // A tap, including barge-in, must start recognition in the gesture.
    // Keep this path synchronous, with no await before recognition.start().
    if (afterSpeech) delayed = browser.setTimeout(start, 350);
    else start();
  }
  return {
    canListen: !!Recognizer,
    canSpeak,
    unlock,
    listen,
    speak,
    silence,
    stop,
    release,
  };
}
