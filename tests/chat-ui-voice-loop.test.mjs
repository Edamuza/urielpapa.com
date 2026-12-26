import assert from "node:assert/strict";
import test from "node:test";
import { voiceStep } from "../src/lib/chat-voice-loop.mjs";

const states = {
  ended: [],
  listening: ["start"],
  retrying: ["start", "no-speech"],
  thinking: ["start", "heard"],
  speaking: ["start", "heard", "answer"],
  limit: ["start", "heard", "limit"],
  paused: ["start", "pause"],
};

const run = (...events) => events.reduce(voiceStep, "ended");

test("opening voice starts listening, while a tap cannot open a closed orb", () => {
  assert.equal(run("tap"), "ended");
  assert.equal(run("start"), "listening");
  assert.equal(run("start", "start"), "listening");
  assert.equal(run("start", "tap"), "paused");
  assert.equal(run("start", "tap", "start"), "paused");
  assert.equal(run("start", "tap", "tap"), "listening");
});

test("automatic microphone denial pauses voice until a manual restart", () => {
  for (const events of [
    ["start"],
    ["start", "no-speech"],
    [...states.speaking, "answer-done"],
  ]) {
    assert.equal(run(...events, "auto-denied"), "paused", events.join(", "));
    assert.equal(run(...events, "auto-denied", "tap"), "listening");
  }
  assert.equal(run(...states.speaking, "auto-denied", "answer-done"), "paused");
});

test("the Pause control and page visibility can pause each active turn phase", () => {
  for (const state of ["listening", "retrying", "thinking", "speaking"]) {
    const events = states[state];
    assert.equal(run(...events, "pause", "pause"), "paused", state);
    assert.equal(run(...events, "pause", "tap"), "listening", state);
  }
  assert.equal(run("pause"), "ended");
});

test("tapping during a retry pauses, while tapping during an answer interrupts", () => {
  assert.equal(run(...states.retrying, "tap"), "paused");
  assert.equal(run(...states.thinking, "tap"), "listening");
  assert.equal(run(...states.speaking, "tap"), "listening");
  assert.equal(run(...states.speaking, "tap", "heard"), "thinking");
});

test("a terminal server error ends the turn even if its spoken message is tapped", () => {
  assert.equal(run(...states.limit), "limit");
  assert.equal(run(...states.limit, "answer-done", "tap"), "ended");
  assert.equal(run(...states.limit, "tap", "answer-done"), "ended");
  assert.equal(run(...states.limit, "tap", "start"), "listening");
});

test("End returns every voice state to closed", () => {
  for (const [state, events] of Object.entries(states)) {
    assert.equal(run(...events), state);
    assert.equal(run(...events, "end"), "ended", state);
  }
});

test("an unknown event leaves every voice state alone", () => {
  for (const [state, events] of Object.entries(states)) {
    assert.equal(run(...events, "unknown-event"), state);
  }
});

test("unknown events and late recognizer callbacks leave the terminal error playing", () => {
  for (const event of ["unknown-event", "no-speech", "heard", "auto-denied"])
    assert.equal(run(...states.limit, event), "limit", event);
});
