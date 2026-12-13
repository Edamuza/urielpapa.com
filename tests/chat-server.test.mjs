import assert from "node:assert/strict";
import { test } from "node:test";
import { address, readBody, sameOrigin } from "../src/lib/chat/http.ts";
import { ipBucket, results } from "../src/lib/chat/limits.mjs";
import { streamModels } from "../src/lib/chat/model-stream.mjs";

test("only the trusted address is used; IPv6 rotates within a /64", () => {
  assert.equal(
    address({
      get clientAddress() {
        throw new Error();
      },
    }),
    "unknown"
  );
  assert.equal(ipBucket("2001:db8::1"), ipBucket("2001:0DB8:0:0::aa:bb"));
  assert.notEqual(ipBucket("2001:db8::1"), ipBucket("2001:db8:0:1::1"));
  assert.equal(ipBucket("::ffff:192.0.2.3"), "192.0.2.3");
  assert.equal(ipBucket("127.0.0.1"), "127.0.0.1");
});
test("store errors, missing replies and missing expirations fail closed", () => {
  const commands = [
    ["INCR", "k"],
    ["EXPIRE", "k", 60],
  ];
  for (const reply of [
    [],
    [{ result: 1 }],
    [{ result: 1 }, { result: 0 }],
    [{ error: "bad" }, { result: 1 }],
  ])
    assert.throws(() => results(commands, reply));
  assert.deepEqual(results(commands, [{ result: 2 }, { result: 1 }]), [2, 1]);
});
test("same-origin POST reads at most 8 KiB even without a length", async () => {
  const post = (body, headers = {}) =>
    new Request("https://urielpapa.com/api/chat", {
      method: "POST",
      body,
      headers,
    });
  assert.equal(sameOrigin(post("{}")), false);
  assert.equal(
    sameOrigin(post("{}", { origin: "https://elsewhere.invalid" })),
    false
  );
  assert.equal(
    sameOrigin(post("{}", { origin: "https://urielpapa.com" })),
    true
  );
  assert.equal(
    (await readBody(post("{}", { "content-length": "8193" }))).status,
    413
  );
  assert.equal(
    (await readBody(post(JSON.stringify({ x: "é".repeat(4100) })))).status,
    413
  );
  assert.equal((await readBody(post("null"))).status, 400);
  assert.equal((await readBody(post("{}" + " ".repeat(8190)))).ok, true);
});
const frame = 'data: {"choices":[{"delta":{"content":"OK"}}]}\r\n\r\n';
const end = "data: [DONE]\n\n";
const attempts = (open, signal = new AbortController().signal, times = {}) =>
  streamModels(["first", "backup"], open, signal, () => {}, times);
test("an empty, broken or stalled model gets an independent fallback", async () => {
  for (const primary of [end, ": alive\n\n", 'data: {"error":{}}\n\n', null]) {
    const open = async model =>
      model === "backup"
        ? new Response(frame + end).body
        : primary === null
          ? new ReadableStream()
          : new Response(primary).body;
    assert.deepEqual(
      await Array.fromAsync(attempts(open, undefined, { first: 50 })),
      ["OK"]
    );
  }
});
test("after a delta, idle failure or cancellation cannot splice in a second answer", async () => {
  for (const cancel of [true, false]) {
    const abort = new AbortController();
    const calls = [];
    const it = attempts(
      async model => {
        calls.push(model);
        return new ReadableStream({
          start(c) {
            c.enqueue(new TextEncoder().encode(frame));
          },
        });
      },
      abort.signal,
      { idle: 30 }
    );
    assert.equal((await it.next()).value, "OK");
    if (cancel) abort.abort();
    await assert.rejects(it.next());
    assert.deepEqual(calls, ["first"]);
  }
});

test("the model's finish reason is reported, so cut-off answers show in the logs", async () => {
  const reasons = [];
  const stop =
    'data: {"choices":[{"delta":{"content":"Half an"},"finish_reason":"length"}]}\n\n';
  const text = await Array.fromAsync(
    attempts(async () => new Response(stop + end).body, undefined, {
      onFinish: r => reasons.push(r),
    })
  );
  assert.deepEqual(text, ["Half an"]);
  assert.deepEqual(reasons, ["length"]);
});
