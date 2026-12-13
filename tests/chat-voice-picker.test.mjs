import assert from "node:assert/strict";
import test from "node:test";
import { pickEnglishVoice } from "../src/lib/chat-voice-picker.mjs";

const local = (name, lang = "en-US") => ({ name, lang, localService: true });
const samantha = local("Samantha");
const enhanced = local("Ava (Enhanced)");
const daniel = local("Daniel", "en-GB");
const karen = local("Karen", "en-AU");
const google = { ...local("Google US English"), localService: false };

test("prefer installed high quality English voices, independent of browser order", () => {
  const voices = [
    local("Alex (Premium)", "fr-FR"),
    { ...enhanced, localService: false },
    samantha,
    google,
    enhanced,
  ];
  assert.equal(pickEnglishVoice(voices, "Chrome/100"), enhanced);
  assert.equal(pickEnglishVoice(voices, "iPhone"), enhanced);
  const premium = local("Ava Premium");
  assert.equal(pickEnglishVoice([samantha, premium], "Macintosh"), premium);
});

test("prefer Apple English voices on Apple and Google US English on Chrome", () => {
  const voices = [local("Other"), google, karen, daniel, samantha];
  assert.equal(pickEnglishVoice(voices, "iPhone"), samantha);
  assert.equal(pickEnglishVoice(voices.slice(0, 4), "Macintosh"), daniel);
  assert.equal(pickEnglishVoice(voices.slice(0, 3), "iPad"), karen);
  assert.equal(pickEnglishVoice(voices, "Windows Chrome/100"), google);
  assert.equal(pickEnglishVoice(voices, "Macintosh Chrome/100"), samantha);
});

test("use a local English fallback or leave the browser to select by language", () => {
  const fallback = local("Serena", "en_GB");
  assert.equal(pickEnglishVoice([google, fallback], "Safari"), fallback);
  assert.equal(pickEnglishVoice([], "iPhone"), undefined);
  assert.equal(
    pickEnglishVoice([local("Daniel", "es-ES")], "iPhone"),
    undefined
  );
});
