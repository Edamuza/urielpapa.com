import assert from "node:assert/strict";
import test from "node:test";
import { ChatError, readAnswer } from "../src/lib/chat-stream.mjs";
import {
  partTime,
  speechParts,
  stripCitations,
} from "../src/lib/chat-voice-text.mjs";

test("the live transcript strips numeric sources but preserves other brackets", () => {
  const reply = "  Keep [draft] and [Q2].\t[12, 34] Next. [5]  ";
  assert.equal(stripCitations(reply), "Keep [draft] and [Q2]. Next.");
  assert.deepEqual(speechParts(" \n\t "), []);
});

test("the speech timeout rounds a fractional millisecond up", () => {
  assert.equal(partTime(""), 1500);
  assert.equal(partTime("x"), 1567);
  assert.equal(partTime("x".repeat(16)), 2567);
});

test("chat ignores keepalives and unsupported payloads until done, then cancels upstream", async () => {
  const frames = [
    ": keepalive",
    'event: other\ndata: "ignored"',
    'event: delta\ndata: {"text":"ignored"}',
    "event: sources\ndata: null",
    'event: delta\ndata: "Answer"',
    "event: done\ndata: {}",
    'event: delta\ndata: "late"',
  ];
  let cancelled = false;
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(frames.join("\n\n") + "\n\n")
      );
    },
    cancel() {
      cancelled = true;
    },
  });

  assert.deepEqual(await Array.fromAsync(readAnswer(body)), [
    { type: "delta", text: "Answer" },
  ]);
  assert.equal(cancelled, true);
});

test("an error frame without a text message gives the visitor a retry message", async () => {
  const body = new Response('event: error\ndata: {"message":42}\n\n').body;
  await assert.rejects(Array.fromAsync(readAnswer(body)), {
    constructor: ChatError,
    message: "Please try again.",
  });
});
