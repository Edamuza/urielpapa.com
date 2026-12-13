import assert from "node:assert/strict";
import { test } from "node:test";
import { smallTalk, localTurn } from "../src/lib/chat-smalltalk.mjs";

test("short English and Taglish exchanges stay local, including at the name prompt", () => {
  for (const text of [
    "Hi!",
    "um, hi!",
    "yes, hello po",
    "Hey. Okay!",
    "Hello",
    "Hey",
    "hi there",
    "Good morning",
    "good afternoon",
    "good evening",
    "Kumusta",
    "thanks",
    "thank you",
    "Salamat po!",
    "bye",
    "goodbye",
    "paalam",
    "how are you",
    "kumusta ka?",
    "Kumusta po kayo?",
    "who are you",
    "what are you",
    "are you a bot",
    "are you AI?",
    "Are you human?",
    "are you real",
    "what can you do",
    "help",
    "ok",
    "okay",
    "cool",
    "nice",
    "great",
    "wow",
    "um, hello. thank you po.",
  ]) {
    const reply = smallTalk(text, "Marie");
    assert.ok(reply, text);
    assert.match(reply, /Marie/);
    assert.doesNotMatch(reply, /—/);
    assert.deepEqual(localTurn(text, "Marie", false, true), { reply }, text);
  }
  assert.match(
    smallTalk("help"),
    /projects.*services.*AI.*automation.*SEO.*websites.*call/i
  );
  assert.equal(
    smallTalk("who are you?"),
    "I'm an AI assistant on Uriel's website. I answer from his pages, so I may miss things. You can book a call to talk with him."
  );
});
test("presence checks distinguish listening from typing", () => {
  for (const text of [
    "Can you hear me",
    "are you there?",
    "Naririnig mo ba ako",
    "Hey, can you hear me?",
    "Naririnig mo ba ako po?",
  ]) {
    assert.equal(
      smallTalk(text),
      "Yes, I'm here. What would you like to know about my work?"
    );
    assert.equal(
      smallTalk(text, undefined, true),
      "Yes, I can hear you. What would you like to know about my work?"
    );
  }
});
test("a real request survives the greeting, and a new name replaces the old one", () => {
  for (const text of [
    "thanks for the info on SEO",
    "can you hear me and tell me about AI",
    "hello is n8n free?",
    "are you a bot developer?",
    "Help me build a website",
    "What can you do for my business?",
    "good morning, what are your services?",
    "wow, how?",
    "nice projects",
    "ok show me your work",
  ]) {
    assert.equal(smallTalk(text), null, text);
    assert.ok(localTurn(text).question, text);
  }
  assert.deepEqual(localTurn("Hello! Is n8n free?"), {
    question: "Is n8n free?",
  });
  assert.deepEqual(localTurn("Hi I'm Marie", "John"), {
    name: "Marie",
    reply:
      "Nice to meet you, Marie. What would you like to know about my work?",
  });
  assert.deepEqual(localTurn("Hi I'm Marie, is n8n free?", "John"), {
    name: "Marie",
    question: "is n8n free?",
  });
  assert.deepEqual(localTurn("Marie"), { question: "Marie" });
  assert.match(
    localTurn("Marie", undefined, true, true).reply,
    /meet you, Marie/
  );
});
test("don't turn requests or topics into introductions", () => {
  for (const text of [
    "Can you call me back?",
    "What do I do if I am self employed?",
    "n8n workflows",
    "Recommend some good tools",
    "Hi, I'm looking for a website",
    "call me about SEO",
    "How do you know my name is Marie?",
  ]) {
    const result = localTurn(text, "John", true, true);
    assert.ok(result.question, text);
    assert.equal(result.name, undefined, text);
  }
  assert.deepEqual(localTurn("How much is it? My name is Eva."), {
    name: "Eva",
    question: "How much is it?",
  });
});
