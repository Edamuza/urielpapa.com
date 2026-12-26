import assert from "node:assert/strict";
import test from "node:test";
import { partTime, speechParts } from "../src/lib/chat-voice-text.mjs";
import { chatVoice, spoken } from "../src/scripts/chat-voice.ts";

test("speech skips citations and keeps decimals, URLs and abbreviations together", () => {
  assert.equal(spoken("Hello [1][2]. [3, 4]"), "Hello.");
  assert.deepEqual(
    speechParts(
      "See e.g. https://example.com/a.b for 3.5. [1]\nAsk Dr. Jones!"
    ),
    ["See e.g. https://example.com/a.b for 3.5.", "Ask Dr. Jones!"]
  );
  assert.deepEqual(speechParts("[2]"), []);
});

test("long answers split at words and preserve Unicode", () => {
  const words = "word ".repeat(29).trim();
  assert.deepEqual(speechParts(words + " next"), [words, "next"]);
  const emoji = "🎙".repeat(150);
  assert.deepEqual(speechParts(emoji), ["🎙".repeat(145), "🎙".repeat(5)]);
  assert.equal(partTime("x".repeat(15)), 2500);
});

function engine(t) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const speech = [];
  const recognitions = [];
  const states = [];
  const loads = [];
  const events = [];
  const workers = [];
  const contexts = [];
  const synth = {
    cancellations: 0,
    speak: utterance => speech.push(utterance),
    cancel() {
      this.cancellations++;
      speech.at(-1)?.onend();
    },
  };
  const browser = {
    navigator: { userAgent: "iPhone" },
    matchMedia: () => ({ matches: true }),
    sessionStorage: { getItem: () => null },
    setTimeout,
    speechSynthesis: synth,
    webkitSpeechRecognition: class {
      onresult;
      onerror;
      onend;
      start() {
        recognitions.push(this);
      }
      abort() {
        this.onerror({ error: "aborted" });
        this.onend();
      }
      result(transcript, isFinal = true) {
        this.onresult({ results: [{ 0: { transcript }, isFinal }] });
      }
    },
  };
  const stubs = {
    window: browser,
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text;
      }
    },
    AudioContext: class {
      state = "running";
      constructor() {
        contexts.push(this);
      }
      createBuffer() {
        return {
          length: 1,
          duration: 1,
          getChannelData: () => new Float32Array(1),
        };
      }
      createBufferSource() {
        this.node = {
          connect() {},
          start() {
            this.started = true;
          },
          stop() {
            this.stopped = true;
          },
        };
        return this.node;
      }
      async close() {
        this.state = "closed";
      }
    },
    Worker: class {
      constructor() {
        workers.push(this);
      }
      postMessage(request) {
        this.request = request;
      }
      audio(id = this.request.id) {
        this.onmessage({
          data: {
            kind: "audio",
            id,
            samples: new Float32Array(1),
            rate: 24000,
          },
        });
      }
      terminate() {
        this.terminated = true;
      }
    },
  };
  for (const [name, stub] of Object.entries(stubs)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, {
      value: stub,
      configurable: true,
    });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  const voice = chatVoice(
    browser,
    state => states.push(state),
    undefined,
    loading => loads.push(loading)
  );
  const speak = (text = "Hello!") =>
    voice.speak(text, () => events.push("done"));
  const listen = delayed =>
    voice.listen(
      text => events.push("interim " + text),
      text => events.push("submit " + text),
      reason => events.push("fail " + reason),
      delayed
    );
  return {
    voice,
    synth,
    speech,
    states,
    events,
    speak,
    listen,
    recognitions,
    loads,
    workers,
    contexts,
    browser,
  };
}

test("a silent drop finishes the whole answer at the first check", t => {
  const { speak, speech, states, events } = engine(t);
  speak("Hello! Is anybody there?");
  t.mock.timers.tick(500);
  assert.deepEqual(events, ["done"]);
  speech[0].onstart();
  speech[0].onend();
  speech[0].onerror({ error: "interrupted" });
  assert.deepEqual(states, [true, false]);
  assert.deepEqual(events, ["done"]);
  assert.equal(speech.length, 1);
});

test("a slow system voice can finish a full part before the watchdog interrupts", t => {
  const { synth, speech, speak, events } = engine(t);
  const part = "word ".repeat(28) + "slow.";
  speak(part + " Next.");
  assert.equal(speech[0].text, part);
  synth.speaking = true;
  speech[0].onstart();
  t.mock.timers.tick(18000);
  assert.equal(synth.cancellations, 0);
  assert.equal(speech.length, 1);
  speech[0].onend();
  assert.equal(speech[1].text, "Next.");
  speech[1].onend();
  assert.deepEqual(events, ["done"]);
});

test("started speech without an end event advances when quiet or stuck", t => {
  const { synth, speech, speak, states, events } = engine(t);
  speak("First. Second. Third.");
  speech[0].onstart();
  t.mock.timers.tick(500);
  assert.equal(speech[1].text, "Second.");
  speech[0].onend();
  synth.speaking = true;
  speech[1].onstart();
  t.mock.timers.tick(2 * partTime("Second.") - 1);
  assert.equal(speech.length, 2);
  t.mock.timers.tick(1);
  assert.equal(synth.cancellations, 1);
  t.mock.timers.tick(249);
  assert.equal(speech.length, 2);
  t.mock.timers.tick(1);
  assert.equal(speech[2].text, "Third.");
  speech[1].onend();
  assert.deepEqual(states, [true]);
  speech[2].onend();
  assert.deepEqual(states, [true, false]);
  assert.deepEqual(events, ["done"]);
});

for (const interrupt of ["stop", "silence"]) {
  test(`${interrupt} during the post-cancel delay prevents the next part`, t => {
    const { voice, synth, speech, speak, states, events } = engine(t);
    speak("First. Second.");
    synth.speaking = true;
    speech[0].onstart();
    t.mock.timers.tick(2 * partTime("First."));
    assert.equal(synth.cancellations, 1);
    assert.equal(voice[interrupt](), true);
    t.mock.timers.tick(250);
    assert.equal(speech.length, 1);
    assert.deepEqual(states, [true, false]);
    assert.deepEqual(events, []);
  });
}

test("primer runs in the gesture and stop suppresses synchronous and late ends", t => {
  const { voice, synth, speech, speak, states, events, contexts } = engine(t);
  voice.unlock(true);
  assert.equal(speech[0].volume, 0.01);
  assert.equal(contexts.length, 0);
  speak();
  assert.equal(synth.cancellations, 0);
  assert.equal(voice.stop(), true);
  assert.equal(voice.silence(), false);
  speech[1].onend();
  t.mock.timers.tick(12000);
  assert.deepEqual(states, [true, false]);
  assert.deepEqual(events, []);
});

test("synthesis exceptions and replacements leave no live callbacks", t => {
  const { speak, synth, speech, states, events } = engine(t);
  speak();
  synth.speak = () => {
    throw new Error();
  };
  speak();
  speech[0].onend();
  t.mock.timers.tick(12000);
  assert.deepEqual(states, [true, false, true, false]);
  assert.deepEqual(events, ["done"]);
});

test("the silence timeout starts after mic permission", t => {
  const { listen, recognitions, events } = engine(t);
  listen();
  t.mock.timers.tick(25000);
  recognitions[0].onstart();
  t.mock.timers.tick(11999);
  assert.deepEqual(events, []);
  t.mock.timers.tick(1);
  assert.deepEqual(events, ["fail no-speech"]);
});

for (const first of ["onaudiostart", "onsoundstart"]) {
  test(`${first} starts the silence timer even without onstart`, t => {
    const { listen, recognitions, events } = engine(t);
    listen();
    t.mock.timers.tick(5000);
    recognitions[0][first]();
    t.mock.timers.tick(11999);
    recognitions[0][
      first === "onaudiostart" ? "onsoundstart" : "onaudiostart"
    ]();
    assert.deepEqual(events, []);
    t.mock.timers.tick(1);
    assert.deepEqual(events, ["fail no-speech"]);
  });
}

test("listen starts synchronously and times out after 30 seconds without any start event", t => {
  const { listen, recognitions, events } = engine(t);
  listen();
  assert.equal(recognitions.length, 1);
  t.mock.timers.tick(29999);
  assert.deepEqual(events, []);
  t.mock.timers.tick(1);
  recognitions[0].result("late");
  assert.deepEqual(events, ["fail no-speech"]);
});

test("interim speech without onend submits once after inactivity", t => {
  const { listen, recognitions, events } = engine(t);
  listen();
  recognitions[0].onstart();
  t.mock.timers.tick(11000);
  recognitions[0].result("hello", false);
  t.mock.timers.tick(1000);
  assert.deepEqual(events, ["interim hello"]);
  t.mock.timers.tick(11000);
  recognitions[0].onend();
  assert.deepEqual(events, ["interim hello", "submit hello"]);
});

test("start exceptions report denial once even when abort dispatches events", t => {
  const { listen, browser, events } = engine(t);
  browser.webkitSpeechRecognition.prototype.start = () => {
    throw new DOMException("denied", "NotAllowedError");
  };
  listen();
  t.mock.timers.tick(12000);
  assert.deepEqual(events, ["fail not-allowed"]);
});

test("stop cancels delayed and running recognition, silence only ends output", t => {
  const { voice, listen, recognitions, events } = engine(t);
  listen(true);
  voice.stop();
  t.mock.timers.tick(350);
  assert.equal(recognitions.length, 0);
  listen();
  voice.stop();
  listen();
  recognitions[0].result("stale");
  voice.silence();
  recognitions[1].result("new");
  recognitions[1].onend();
  recognitions[1].onerror({ error: "network" });
  t.mock.timers.tick(12000);
  assert.deepEqual(events, ["submit new"]);
});

test("mobile, low memory, data saver and prior failure skip Web Audio", t => {
  const { voice, browser, contexts } = engine(t);
  for (const device of [
    { userAgent: "iPhone" },
    { userAgent: "Macintosh", maxTouchPoints: 5 },
    { userAgent: "Desktop", deviceMemory: 4 },
    { userAgent: "Desktop", connection: { saveData: true } },
  ]) {
    browser.navigator = device;
    voice.unlock(true);
    voice.release();
  }
  browser.navigator = { userAgent: "Desktop" };
  browser.sessionStorage.getItem = key =>
    key === "chat_voice_fallback" ? "1" : null;
  voice.unlock(true);
  assert.equal(contexts.length, 0);
});

test("release ignores a pending import, stops model loading and allows a fresh unlock", async t => {
  const {
    voice,
    browser,
    workers,
    contexts,
    loads,
    speech,
    speak,
    events,
    listen,
    recognitions,
  } = engine(t);
  browser.navigator.userAgent = "Desktop";
  voice.unlock(true);
  voice.release();
  voice.unlock(true);
  await import("../src/scripts/chat-kokoro.ts");
  await new Promise(setImmediate);
  assert.equal(contexts[0].state, "closed");
  assert.equal(workers.length, 1);
  assert.deepEqual(loads, [true]);
  listen();
  voice.release();
  voice.release();
  recognitions[0].result("late");
  assert.equal(workers[0].terminated, true);
  assert.equal(contexts[1].state, "closed");
  workers[0].onmessage({ data: { kind: "ready" } });
  t.mock.timers.tick(20000);
  assert.deepEqual(loads, [true, false]);
  assert.deepEqual(events, []);
  const count = speech.length;
  voice.speak("Late reply");
  assert.equal(speech.length, count);
  voice.unlock();
  assert.equal(speech.at(-1).text, ".");
  speak();
  assert.equal(speech.at(-1).text, "Hello!");
  speech.at(-1).onend();
  assert.deepEqual(events, ["done"]);
  voice.release();
});

async function playing(t) {
  const state = engine(t);
  const { browser, voice, workers, speak, contexts } = state;
  browser.navigator.userAgent = "Desktop";
  voice.unlock(true);
  await import("../src/scripts/chat-kokoro.ts");
  await new Promise(setImmediate);
  const worker = workers[0];
  worker.onmessage({ data: { kind: "ready", device: "wasm" } });
  speak("First. Second.");
  assert.equal(worker.request.text, "First.");
  worker.audio();
  await Promise.resolve();
  assert.ok(contexts[0].node.started);
  assert.equal(worker.request.text, "Second.");
  return state;
}

test("stop keeps the idle model and audio context ready for the next turn", async t => {
  const { voice, workers, contexts, speak, events } = await playing(t);
  workers[0].audio();
  voice.stop();
  assert.ok(contexts[0].node.stopped);
  assert.equal(contexts[0].state, "running");
  assert.deepEqual(events, []);
  voice.unlock(true);
  speak("Again.");
  assert.equal(contexts.length, 1);
  assert.equal(workers.length, 1);
  assert.equal(workers[0].request.text, "Again.");
  voice.release();
});

for (const result of ["audio", "error"]) {
  test(`cancel during synthesis reuses Kokoro and ignores stale ${result}`, async t => {
    const { voice, workers, contexts, speak, events, speech, loads } =
      await playing(t);
    const worker = workers[0];
    const stale = worker.request.id;
    const first = contexts[0].node;
    voice.silence();
    assert.ok(first.stopped);
    t.mock.timers.tick(20000);
    speak("Again.");
    assert.equal(workers.length, 1);
    assert.ok(!worker.terminated);
    assert.deepEqual(loads, [true, false]);
    if (result === "audio") worker.audio(stale);
    else
      worker.onmessage({
        data: { kind: "error", id: stale, reason: "synthesis failed" },
      });
    await Promise.resolve();
    assert.equal(worker.request.text, "Again.");
    assert.notEqual(worker.request.id, stale);
    assert.equal(contexts[0].node, first);
    worker.audio();
    await Promise.resolve();
    assert.notEqual(contexts[0].node, first);
    assert.ok(contexts[0].node.started);
    assert.equal(speech.length, 1);
    contexts[0].node.onended();
    assert.deepEqual(events, ["done"]);
    voice.release();
    assert.ok(worker.terminated);
  });
}

test("release during natural playback cancels the source and in-flight next part", async t => {
  const { voice, workers, contexts, states, events, speech } = await playing(t);
  const ended = contexts[0].node.onended;
  voice.release();
  assert.ok(workers[0].terminated);
  assert.ok(contexts[0].node.stopped);
  ended();
  await Promise.resolve();
  t.mock.timers.tick(20000);
  assert.deepEqual(states, [true, false]);
  assert.deepEqual(events, []);
  assert.equal(speech.length, 1);
});

test("a suspended audio clock falls back to browser speech for remaining parts", async t => {
  const { contexts, states, events, speech, workers } = await playing(t);
  workers[0].audio();
  contexts[0].state = "suspended";
  t.mock.timers.tick(2500);
  assert.ok(contexts[0].node.stopped);
  assert.equal(speech.at(-1).text, "Second.");
  speech.at(-1).onend();
  assert.deepEqual(states, [true, false]);
  assert.deepEqual(events, ["done"]);
});
