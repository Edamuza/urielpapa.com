import type { VoiceEvent } from "./chat-kokoro.worker";

// Exactly one worker job in flight, at most one sentence ahead of playback.
export function naturalVoice(
  context: AudioContext,
  log: (message: string) => void,
  loading: (active: boolean) => void,
  meter: (node: AnalyserNode | null) => void
) {
  let worker: Worker | undefined;
  let ready = false;
  let disabled = false;
  let deadline: number | undefined;
  let pending: ((buffer?: AudioBuffer) => void) | undefined;
  let source: AudioBufferSourceNode | undefined;
  let generation = 0;
  const output = context.createGain();
  output.connect(context.destination);
  let analyser: AnalyserNode | undefined;

  function reset() {
    clearTimeout(deadline);
    worker?.terminate();
    worker = undefined;
    ready = false;
    pending?.();
    pending = undefined;
    loading(false);
  }
  function fallback(reason: string) {
    log(`browser fallback: ${reason}`);
    disabled = true;
    reset();
    try {
      sessionStorage.setItem("chat_voice_fallback", "1");
    } catch {
      /* Tab storage unavailable. */
    }
  }
  function warm() {
    if (worker || disabled) return;
    const started = performance.now();
    loading(true);
    try {
      const job = new Worker(
        new URL("./chat-kokoro.worker.ts", import.meta.url),
        { type: "module" }
      );
      worker = job;
      deadline = window.setTimeout(() => fallback("load exceeded 20s"), 20000);
      job.onerror = () => {
        if (worker === job) fallback("worker error");
      };
      job.onmessage = ({ data }: MessageEvent<VoiceEvent>) => {
        if (worker !== job) return;
        if (data.kind === "error") return fallback(data.reason);
        if (data.kind === "ready") {
          clearTimeout(deadline);
          ready = true;
          loading(false);
          log(
            `Kokoro ready ${data.device} ${Math.round(performance.now() - started)}ms`
          );
          return;
        }
        if (!pending) return;
        try {
          const buffer = context.createBuffer(
            1,
            data.samples.length,
            data.rate
          );
          buffer.getChannelData(0).set(data.samples);
          pending(buffer);
          pending = undefined;
        } catch {
          fallback("invalid audio");
        }
      };
    } catch {
      fallback("worker unavailable");
    }
  }
  function render(part: string) {
    return new Promise<AudioBuffer | undefined>(resolve => {
      if (!worker || !ready) return resolve(undefined);
      const start = performance.now();
      // Bound a hung request even when we never receive a sample count.
      deadline = window.setTimeout(
        () => fallback("synthesis timeout"),
        Math.max(1500, part.length * 90)
      );
      pending = buffer => {
        clearTimeout(deadline);
        if (buffer) {
          const elapsed = performance.now() - start;
          log(
            `Kokoro synthesized ${buffer.length} samples in ${Math.round(elapsed)}ms (${buffer.duration.toFixed(2)}s)`
          );
          if (elapsed > buffer.duration * 1000) {
            pending = undefined;
            fallback("slower than playback");
            return resolve(undefined);
          }
        }
        resolve(buffer);
      };
      worker.postMessage(part);
    });
  }
  function cancel() {
    generation++;
    if (source) {
      source.onended = null;
      source.stop();
      meter(null);
      source = undefined;
    }
    // ONNX inference has no abort signal. Terminate only if actually computing;
    // a later utterance can warm again from the browser's model cache.
    if (pending) reset();
  }
  function play(parts: string[], browser: () => void, done: () => void) {
    if (!ready) return false;
    const id = generation;
    async function next(audio: Promise<AudioBuffer | undefined>) {
      const buffer = await audio;
      if (id !== generation) return;
      if (!buffer) return browser();
      try {
        if (context.state !== "running") throw new Error();
        if (!analyser) {
          analyser = context.createAnalyser();
          analyser.fftSize = 1024;
          output.connect(analyser);
        }
        const node = context.createBufferSource();
        node.buffer = buffer;
        node.connect(output);
        node.start();
        source = node;
        meter(analyser);
        log("Kokoro speak start");
        parts.shift();
        const ahead = parts.length ? render(parts[0]) : null;
        node.onended = () => {
          if (id !== generation) return;
          source = undefined;
          meter(null);
          if (ahead) void next(ahead);
          else done();
        };
      } catch {
        fallback("Web Audio unavailable");
        browser();
      }
    }
    void next(render(parts[0]));
    return true;
  }
  return { warm, play, cancel };
}
