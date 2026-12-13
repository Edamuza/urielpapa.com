// Recognition is still prefixed in some browsers. Keep the nonstandard
// surface here so a browser without either constructor can still type.
type Recognition = {
  lang: string;
  interimResults: boolean;
  start(): void;
  abort(): void;
  onresult: (e: { results: SpeechRecognitionResultList }) => void;
  onerror: (e: { error: string }) => void;
  onend: () => void;
};
type RecognitionConstructor = new () => Recognition;

export const spoken = (text: string) => text.replace(/\s*\[\d+\]/g, "").trim();

export function chatVoice(
  browser: Window & {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  },
  speaking: (active: boolean) => void
) {
  const Recognizer =
    browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  const synth = browser.speechSynthesis;
  const canSpeak = !!synth && typeof SpeechSynthesisUtterance !== "undefined";
  let current: Recognition | undefined;
  let reading: SpeechSynthesisUtterance | undefined;
  let unlocked = false;
  let delayed: number | undefined;

  function unlock() {
    if (!canSpeak || unlocked) return;
    synth.speak(new SpeechSynthesisUtterance(""));
    unlocked = true;
  }
  function silence() {
    const active = !!reading || !!synth?.speaking || !!synth?.pending;
    // Invalidate the current callback before cancel() can fire an end event.
    reading = undefined;
    if (active) {
      synth.cancel();
      speaking(false);
    }
    return active;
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
    if (!canSpeak || !queue.length) {
      done?.();
      return;
    }
    const next = () => {
      const part = queue.shift();
      if (!part) {
        reading = undefined;
        speaking(false);
        done?.();
        return;
      }
      const speech = new SpeechSynthesisUtterance(part);
      reading = speech;
      speech.lang = "en-US";
      speech.onend = () => {
        if (reading === speech) next();
      };
      speech.onerror = () => {
        if (reading === speech) {
          queue.length = 0;
          next();
        }
      };
      synth.speak(speech);
    };
    speaking(true);
    next();
  }
  function listen(
    interim: (text: string) => void,
    submit: (text: string) => void,
    fail: (message: string, blocked: boolean, unavailable: boolean) => void
  ) {
    if (!Recognizer) return;
    const wasSpeaking = stop();
    const start = () => {
      const error = (reason: string) => {
        const blocked =
          reason === "not-allowed" || reason === "service-not-allowed";
        const unavailable =
          blocked || reason === "audio-capture" || reason === "network";
        fail(
          blocked
            ? "Microphone access is blocked."
            : unavailable
              ? "I couldn't use your microphone. You can type your question instead."
              : "I didn't hear a question. Please try again.",
          blocked,
          unavailable
        );
      };
      try {
        const recognition = new Recognizer();
        current = recognition;
        recognition.lang = "en-US";
        recognition.interimResults = true;
        let latest = "";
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
          stop();
          submit(latest);
        };
        recognition.onerror = event => {
          if (current !== recognition) return;
          current = undefined;
          error(event.error);
        };
        recognition.onend = () => {
          if (current !== recognition) return;
          current = undefined;
          if (latest) submit(latest);
          else error("no-speech");
        };
        recognition.start();
      } catch {
        current = undefined;
        error("audio-capture");
      }
    };
    if (wasSpeaking) delayed = window.setTimeout(start, 100);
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
