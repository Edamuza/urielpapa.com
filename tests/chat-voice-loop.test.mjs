import test from "node:test";
import assert from "node:assert/strict";
import { voiceStep } from "../src/lib/chat-voice-loop.mjs";

const run = (...events) => events.reduce(voiceStep, "ended");

test("local replies and API answers both reopen the microphone", () => {
  assert.equal(run("start", "heard", "answer", "answer-done"), "listening");
  assert.equal(
    run(
      "start",
      "heard",
      "answer",
      "answer-done",
      "heard",
      "answer",
      "answer-done"
    ),
    "listening"
  );
});
test("silence retries once, then pauses until a tap", () => {
  assert.equal(run("start", "no-speech"), "retrying");
  assert.equal(run("start", "no-speech", "no-speech"), "paused");
  assert.equal(run("start", "no-speech", "no-speech", "tap"), "listening");
  assert.equal(
    run("start", "no-speech", "heard", "answer", "answer-done", "no-speech"),
    "retrying"
  );
});

test("a tap interrupts speech, pauses listening or resumes a declined auto-start", () => {
  assert.equal(run("start", "heard", "answer", "tap"), "listening");
  assert.equal(run("start", "tap"), "paused");
  assert.equal(run("start", "auto-denied"), "paused");
  assert.equal(run("start", "auto-denied", "tap"), "listening");
});

test("429 plays the limit message once and never reopens the mic", () => {
  const limit = ["start", "heard", "limit"];
  assert.equal(run(...limit), "limit");
  for (const event of ["answer-done", "tap", "pause"])
    assert.equal(run(...limit, event), "ended");
});

test("End and hiding the page ignore late speech and recognition callbacks", () => {
  for (const [event, expected] of [
    ["end", "ended"],
    ["pause", "paused"],
  ]) {
    assert.equal(
      run("start", "heard", "answer", event, "answer-done"),
      expected
    );
    assert.equal(run("start", event, "heard"), expected);
    assert.equal(run("start", "heard", event, "answer"), expected);
  }
});
