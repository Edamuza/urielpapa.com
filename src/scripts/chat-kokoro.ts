import type { VoiceEvent, VoiceRequest } from "./chat-kokoro.worker";

// Exactly one worker job in flight, at most one sentence ahead of playback.
export function naturalVoice(
  context: AudioContext,
  log: (message: string) => void,
  loading: (active: boolean) => void
) {
  let worker: Worker | undefined;
  let ready = false;
  let disabled = false;
  let deadline: number | undefined;
  let nextId = 0;
  let running: { id: number; start: number } | undefined;
  let pending:
    | {
        request: VoiceRequest;
        resolve: (buffer?: AudioBuffer) => void;
      }
    | undefined;
  let source: AudioBufferSourceNode | undefined;
  let playbackTimer: number | undefined;
  let generation = 0;

  function settle(buffer?: AudioBuffer) {
    clearTimeout(deadline);
    pending?.resolve(buffer);
    pending = undefined;
  }
  function fallback(reason: string) {
    log(`browser fallback: ${reason}`);
    disabled = true;
    ready = false;
    loading(false);
    settle();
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
        if (worker === job && !disabled) fallback("worker error");
      };
      job.onmessage = ({ data }: MessageEvent<VoiceEvent>) => {
        if (worker !== job || disabled) return;
        if (data.kind === "error" && data.id === undefined)
          return fallback(data.reason);
        if (data.kind === "ready") {
          clearTimeout(deadline);
          ready = true;
          loading(false);
          log(
            `Kokoro ready ${data.device} ${Math.round(performance.now() - started)}ms`
          );
          return;
        }
        if (!running || data.id !== running.id) return;
        const elapsed = performance.now() - running.start;
        running = undefined;
        // Canceled inference still completes. Ignore its audio or error and
        // give the newest request its own synthesis budget.
        if (pending?.request.id !== data.id) return dispatch();
        if (data.kind === "error") return fallback(data.reason);
        try {
          const buffer = context.createBuffer(
            1,
            data.samples.length,
            data.rate
          );
          buffer.getChannelData(0).set(data.samples);
          log(
            `Kokoro synthesized ${buffer.length} samples in ${Math.round(elapsed)}ms (${buffer.duration.toFixed(2)}s)`
          );
          if (elapsed > buffer.duration * 1000)
            return fallback("slower than playback");
          settle(buffer);
        } catch {
          fallback("invalid audio");
        }
      };
    } catch {
      fallback("worker unavailable");
    }
  }
  function dispatch() {
    if (!pending || !worker) return;
    const { request } = pending;
    clearTimeout(deadline);
    // A canceled job may still occupy the worker. Bound that wait separately
    // so it cannot count against the new part's playback speed.
    deadline = window.setTimeout(
      () => fallback("synthesis timeout"),
      running ? 15000 : Math.max(1500, request.text.length * 90)
    );
    if (running) return;
    running = { id: request.id, start: performance.now() };
    try {
      worker.postMessage(request);
    } catch {
      fallback("worker unavailable");
    }
  }
  function render(text: string) {
    return new Promise<AudioBuffer | undefined>(resolve => {
      if (!worker || !ready) return resolve(undefined);
      pending = { request: { id: ++nextId, text }, resolve };
      dispatch();
    });
  }
  function cancel() {
    generation++;
    clearTimeout(playbackTimer);
    if (source) {
      source.onended = null;
      source.stop();
      source = undefined;
    }
    // ONNX inference has no abort signal. Keep the model warm and abandon
    // only this answer's request, leaving any load deadline intact.
    if (pending) settle();
  }
  function dispose() {
    if (worker && !ready && !disabled) loading(false);
    disabled = true;
    cancel();
    clearTimeout(deadline);
    worker?.terminate();
    worker = undefined;
    ready = false;
    running = undefined;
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
        const node = context.createBufferSource();
        node.buffer = buffer;
        node.connect(context.destination);
        node.start();
        source = node;
        log("Kokoro speak start");
        parts.shift();
        const ahead = parts.length ? render(parts[0]) : null;
        node.onended = () => {
          if (id !== generation || node !== source) return;
          clearTimeout(playbackTimer);
          source = undefined;
          if (ahead) void next(ahead);
          else done();
        };
        // A suspended context can stop advancing its audio clock indefinitely.
        playbackTimer = window.setTimeout(
          () => {
            if (id !== generation || node !== source) return;
            cancel();
            fallback("playback timeout");
            browser();
          },
          buffer.duration * 1000 + 1500
        );
      } catch {
        fallback("Web Audio unavailable");
        browser();
      }
    }
    void next(render(parts[0]));
    return true;
  }
  return { warm, play, cancel, dispose };
}
