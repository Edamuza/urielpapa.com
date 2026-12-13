// Provider keep-alives and empty content do not count as progress.
export async function* deltas(body, signal) {
  const reader = body
    .pipeThrough(new TextDecoderStream(), { signal })
    .getReader();
  let buffer = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) throw new Error("incomplete model stream");
      const lines = (buffer + value).split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") return;
        const event = JSON.parse(data);
        const choice = event.choices?.[0];
        if (event.error || choice?.finish_reason === "error")
          throw new Error("model stream error");
        const text = choice?.delta?.content;
        if (typeof text === "string" && text) yield text;
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

/** @param {readonly string[]} models
 * @param {(model:string,signal:AbortSignal)=>Promise<ReadableStream<Uint8Array>>} open
 * @param {AbortSignal} signal
 * @param {(model:string,fallback:boolean)=>void} onAttempt
 */
export async function* streamModels(
  models,
  open,
  signal,
  onAttempt,
  { first = 8000, idle = 10000, overall = 30000 } = {}
) {
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(overall)]);
  for (const [i, model] of models.entries()) {
    deadline.throwIfAborted();
    const timer = new AbortController();
    const attempt = AbortSignal.any([deadline, timer.signal]);
    const abort = () => timer.abort();
    let timeout = setTimeout(abort, first);
    let started = false;
    try {
      onAttempt(model, i > 0);
      const body = await open(model, attempt);
      for await (const text of deltas(body, attempt)) {
        attempt.throwIfAborted();
        if (!started && !text.trim()) continue;
        started = true;
        clearTimeout(timeout);
        timeout = setTimeout(abort, idle);
        yield text;
      }
      if (!started) throw new Error("empty model stream");
      return;
    } catch (error) {
      // Never splice the fallback into a partial answer.
      if (started || deadline.aborted || i === models.length - 1) throw error;
    } finally {
      clearTimeout(timeout);
      abort();
    }
  }
}
