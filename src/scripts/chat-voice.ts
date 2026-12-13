// Recognition is still prefixed in some browsers. Keep the nonstandard
// surface here so a browser without either constructor can still type.
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start(): void;
  abort(): void;
  onstart: (() => void) | null;
  onresult: (e: { results: SpeechRecognitionResultList }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
};
type RecognitionConstructor = new () => Recognition;

export const spoken = (text: string) => text.replace(/\s*\[\d+\]/g, "").trim();

/** Rough upper bound for how long a part takes to speak, in ms. */
const partTime = (text: string) => 4000 + text.length * 100;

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
  let current: Recognition | undefined;
  let reading: SpeechSynthesisUtterance | undefined;
  let unlocked = false;
  let active = false;
  let context: AudioContext | undefined;
  let natural:
    ReturnType<typeof import("./chat-kokoro").naturalVoice> | undefined;
  let attempted = false;
  function warm() {
    if (natural) return natural.warm();
    if (attempted) return;
    attempted = true;
    const device: Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    } = navigator;
    const fallback = (reason: string) => log(`browser fallback: ${reason}`);
    if (device.connection?.saveData) return fallback("data saver");
    // The natural voice needs hundreds of MB of memory. iOS kills a tab
    // that goes over its limit ("Can't open this page"), and iPhones don't
    // report deviceMemory, so phones and tablets keep the built-in voice.
    // iPadOS reports itself as a Mac; touch points give it away.
    const touchMac =
      /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
    if (
      /iPhone|iPad|iPod|Android|Mobile/i.test(navigator.userAgent) ||
      touchMac ||
      !matchMedia("(pointer: fine)").matches
    )
      return fallback("phone or tablet");
    if ((device.deviceMemory ?? 8) < 8) return fallback("low memory");
    if (
      !context ||
      typeof Worker === "undefined" ||
      typeof WebAssembly === "undefined"
    )
      return fallback("unsupported");
    try {
      if (sessionStorage.getItem("chat_voice_fallback"))
        return fallback("earlier failure");
    } catch {
      /* Storage disabled. */
    }
    const audio = context;
    void import("./chat-kokoro")
      .then(({ naturalVoice }) => {
        natural = naturalVoice(audio, log, loading);
        natural.warm();
      })
      .catch(() => fallback("module load failed"));
  }
  let delayed: number | undefined;
  let watchdog: number | undefined;
  log(`listen=${!!Recognizer} speak=${canSpeak}`);

  // iOS Safari only plays speech started inside a tap. Speak once, quietly,
  // inside the first tap; later answers (after a network wait) then play.
  function unlock(mic = false) {
    try {
      context ??= new AudioContext();
      if (context.state !== "running")
        void context
          .resume()
          .catch(() => log("browser fallback: audio resume failed"));
    } catch {
      /* Browser speech also works without Web Audio. */
    }
    if (mic) warm();
    if (!canSpeak || unlocked) return;
    unlocked = true;
    const primer = new SpeechSynthesisUtterance(" ");
    primer.volume = 0;
    synth.speak(primer);
    log("unlock");
  }
  function silence() {
    clearTimeout(watchdog);
    const wasActive = active;
    active = false;
    natural?.cancel();
    const inBrowser = !!reading;
    // Invalidate the current callback before cancel() can fire an end event.
    reading = undefined;
    // Only cancel speech this module started. On iOS, cancel() right before
    // speak() (for example, cancelling the silent unlock primer) can drop
    // the next utterance, and then its end event never comes.
    if (inBrowser) synth.cancel();
    if (wasActive) speaking(false);
    return wasActive;
  }
  function stop() {
    clearTimeout(delayed);
    const active = current;
    current = undefined;
    active?.abort();
    return silence();
  }
  function speak(text: string, done?: () => void) {
    silence();
    const queue = spoken(text)
      .split(/(?<=[.!?])\s+/)
      .flatMap(
        sentence => sentence.match(/.{1,145}(?:\s+|$)|.{1,145}/gu) ?? []
      );
    if (!queue.length || (!canSpeak && !context)) {
      done?.();
      return;
    }
    const finish = () => {
      active = false;
      reading = undefined;
      speaking(false);
      log("speak done");
      done?.();
    };
    const next = () => {
      clearTimeout(watchdog);
      const part = queue.shift();
      if (!canSpeak || !part) return finish();
      const speech = new SpeechSynthesisUtterance(part);
      reading = speech;
      speech.lang = "en-US";
      speech.onstart = () => log("browser speak start");
      speech.onend = () => {
        if (reading === speech) next();
      };
      speech.onerror = e => {
        log(`speak error ${e.error}`);
        if (reading === speech) {
          queue.length = 0;
          next();
        }
      };
      // Safari sometimes drops an utterance or never fires its end event.
      // Without this the conversation would wait forever (no listening
      // after the greeting). Move on once the part should have finished.
      const began = Date.now();
      const check = () => {
        if (reading !== speech) return;
        const busy = synth.speaking || synth.pending;
        if (busy && Date.now() - began < partTime(part)) {
          watchdog = window.setTimeout(check, 1000);
          return;
        }
        log(busy ? "speak timeout" : "speak quiet");
        next();
      };
      watchdog = window.setTimeout(check, 1500);
      synth.resume();
      synth.speak(speech);
    };
    active = true;
    speaking(true);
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
    if (!Recognizer) return;
    const wasSpeaking = stop();
    const start = () => {
      try {
        const recognition = new Recognizer();
        current = recognition;
        recognition.lang = "en-US";
        recognition.interimResults = true;
        recognition.continuous = false;
        let latest = "";
        recognition.onstart = () => log("listen start");
        recognition.onresult = ({ results }) => {
          if (current !== recognition) return;
          const parts = Array.from(results);
          const text = parts
            .map(part => part[0].transcript)
            .join(" ")
            .trim();
          if (text) latest = text;
          if (!latest || !parts.length || !parts.every(p => p.isFinal))
            return interim(latest);
          log("listen final");
          stop();
          submit(latest);
        };
        recognition.onerror = event => {
          log(`listen error ${event.error}`);
          if (current !== recognition) return;
          current = undefined;
          fail(event.error);
        };
        recognition.onend = () => {
          log("listen end");
          if (current !== recognition) return;
          current = undefined;
          if (latest) submit(latest);
          else fail("no-speech");
        };
        recognition.start();
      } catch (e) {
        log(`listen throw ${(e as Error)?.name ?? "error"}`);
        current = undefined;
        fail("audio-capture");
      }
    };
    // Give the phone's audio a moment to switch from playing to recording.
    const wait = wasSpeaking ? 150 : afterSpeech ? 350 : 0;
    if (wait) delayed = window.setTimeout(start, wait);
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
  };
}
