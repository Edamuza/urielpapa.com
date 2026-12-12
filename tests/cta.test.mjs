import assert from "node:assert/strict";
import { test } from "node:test";
import { retiredCtaLinks } from "../src/lib/cta.mjs";

test('finds links still labelled "Work with me", whatever their case or arrows', () => {
  const html = `
    <a href="/contact#work" title="t">Work with me</a>
    <a href="/contact" title="t"><span>work with me →</span></a>
    <a href="/contact#work" title="t">Book a call</a>`;
  assert.deepEqual(retiredCtaLinks(html), [
    { href: "/contact#work", text: "Work with me" },
    { href: "/contact", text: "work with me" },
  ]);
});

test("leaves the phrase alone outside links and inside longer link text", () => {
  const html = `<p>Want to work with me?</p>
    <a href="/about" title="t">Why teams work with me well</a>`;
  assert.deepEqual(retiredCtaLinks(html), []);
});
