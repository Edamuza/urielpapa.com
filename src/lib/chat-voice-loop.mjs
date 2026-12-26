/**
 * @typedef {"ended" | "listening" | "retrying" | "thinking" | "speaking" | "limit" | "paused"} VoiceState
 * @typedef {"start" | "heard" | "answer" | "answer-done" | "no-speech" | "auto-denied" | "tap" | "pause" | "limit" | "end"} VoiceEvent
 */

/**
 * @param {VoiceState} state
 * @param {VoiceEvent} event
 * @returns {VoiceState}
 */
export function voiceStep(state, event) {
  if (event === "end") return "ended";
  if (state === "ended") return event === "start" ? "listening" : state;
  // A limit can be dismissed, never interrupted into another question.
  if (state === "limit")
    return event === "answer-done" || event === "tap" || event === "pause"
      ? "ended"
      : state;
  if (event === "pause" || event === "auto-denied") return "paused";
  if (event === "tap")
    return state === "listening" || state === "retrying"
      ? "paused"
      : "listening";
  if (state === "listening" || state === "retrying") {
    if (event === "heard") return "thinking";
    if (event === "no-speech")
      return state === "retrying" ? "paused" : "retrying";
  }
  if (state === "thinking") {
    if (event === "limit") return "limit";
    if (event === "answer") return "speaking";
  }
  if (state === "speaking" && event === "answer-done") return "listening";
  return state;
}
