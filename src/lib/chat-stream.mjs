/** @typedef {{n: number, title: string, url: string}} Source */

// Accept only root-relative paths, never schemes, protocol-relative URLs
// or backslashes and whitespace that URL parsing can treat as separators.
function siteSource(item) {
  return (
    Number.isSafeInteger(item?.n) &&
    item.n > 0 &&
    typeof item.title === "string" &&
    item.title.trim() &&
    typeof item.url === "string" &&
    !/\p{Cc}/u.test(item.url) &&
    /^\/(?!\/)[^\\\s]*$/.test(item.url)
  );
}

/** Errors with a message intended for the visitor. */
export class ChatError extends Error {
  constructor(message, status = 0) {
    super(message);
    this.status = status;
  }
}

/**
 * The chat endpoint sends one JSON data line per event. Network chunks need
 * not end on a frame, line, or even a UTF-8 character boundary.
 * @param {ReadableStream<Uint8Array>} body
 * @returns {AsyncGenerator<{type: "sources", sources: Source[]} | {type: "delta", text: string}>}
 */
export async function* readAnswer(body) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done)
        throw new ChatError("The answer was interrupted. Please try again.");
      const frames = (buffer + value).split(/\r?\n\r?\n/);
      buffer = frames.pop() ?? "";
      for (const frame of frames) {
        const lines = frame.split(/\r?\n/);
        const event = lines
          .find(line => line.startsWith("event:"))
          ?.slice(6)
          .trim();
        const data = lines.find(line => line.startsWith("data:"));
        if (!data) continue;
        let payload;
        try {
          payload = JSON.parse(data.slice(5));
        } catch {
          throw new ChatError("The answer was interrupted. Please try again.");
        }
        if (event === "done") return;
        if (event === "error")
          throw new ChatError(
            typeof payload?.message === "string"
              ? payload.message
              : "Please try again."
          );
        if (event === "sources" && Array.isArray(payload))
          yield { type: "sources", sources: payload.filter(siteSource) };
        if (event === "delta" && typeof payload === "string")
          yield { type: "delta", text: payload };
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}
