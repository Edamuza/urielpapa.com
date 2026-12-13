import { test } from "node:test";
import assert from "node:assert/strict";
import { readAnswer } from "../src/lib/chat-stream.mjs";

// Split inside event headers, JSON, CRLF pairs and multi-byte characters.
function bytes(text) {
  return new ReadableStream({
    start(controller) {
      for (const byte of new TextEncoder().encode(text))
        controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });
}

test("chat decodes split SSE events and preserves text and citation fragments", async () => {
  const body = bytes(
    'event: sources\ndata: []\n\nevent: delta\r\ndata: "Café ["\r\n\r\nevent: delta\ndata: "1]"\n\nevent: done\ndata: {}\n\n'
  );
  assert.deepEqual(await Array.fromAsync(readAnswer(body)), [
    { type: "sources", sources: [] },
    { type: "delta", text: "Café [" },
    { type: "delta", text: "1]" },
  ]);
});

test("chat surfaces server errors and rejects incomplete answers", async () => {
  await assert.rejects(
    Array.fromAsync(
      readAnswer(bytes('event: error\ndata: {"message":"Try later."}\n\n'))
    ),
    /Try later\./
  );
  await assert.rejects(
    Array.fromAsync(readAnswer(bytes('event: delta\ndata: "Partial"\n\n'))),
    /interrupted/
  );
});

test("only numbered site paths can become citations", async () => {
  const good = { n: 2, title: "About", url: "/about" };
  const sources = [
    good,
    null,
    { ...good, n: "2" },
    ...[
      "//elsewhere.test",
      "/path\u0007",
      "/path\u007f",
      "/\\elsewhere.test",
      "/\t/elsewhere.test",
      "javascript:alert(1)",
      "https://elsewhere.test",
    ].map(url => ({ ...good, url })),
  ];
  const body = bytes(
    `event: sources\ndata: ${JSON.stringify(sources)}\n\nevent: done\ndata: {}\n\n`
  );
  assert.deepEqual(await Array.fromAsync(readAnswer(body)), [
    { type: "sources", sources: [good] },
  ]);
});
test("malformed frames show a retryable chat error", async () => {
  await assert.rejects(
    Array.fromAsync(readAnswer(bytes("event: delta\ndata: {oops\n\n"))),
    /interrupted/
  );
});
