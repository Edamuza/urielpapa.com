import { test } from "node:test";
import assert from "node:assert/strict";
import {
  moveSelection,
  opensSpotlight,
  resultKind,
} from "../src/lib/spotlight.mjs";

test("result kind comes from the first part of the URL", () => {
  assert.equal(resultKind("/blog/laravel-vs-nextjs/"), "Article");
  assert.equal(resultKind("/projects/zeke/"), "Project");
  assert.equal(resultKind("/news/gcash-no-signal-pay/"), "News");
  assert.equal(resultKind("https://urielpapa.com/notes/x/"), "Note");
  assert.equal(resultKind("/releases/n8n-2-45/"), "Release");
  assert.equal(resultKind("/stack/n8n/"), "Tool");
  assert.equal(resultKind("/about/"), "Page");
  assert.equal(resultKind("/"), "Page");
});

test("arrow keys wrap at both ends", () => {
  assert.equal(moveSelection(-1, 5, 1), 0);
  assert.equal(moveSelection(-1, 5, -1), 4);
  assert.equal(moveSelection(4, 5, 1), 0);
  assert.equal(moveSelection(0, 5, -1), 4);
  assert.equal(moveSelection(2, 5, 1), 3);
  assert.equal(moveSelection(0, 0, 1), -1);
});

test("Cmd+K and Ctrl+K open it anywhere; / only outside a field", () => {
  const key = (k, mods = {}) => ({
    key: k,
    metaKey: false,
    ctrlKey: false,
    altKey: false,
    ...mods,
  });
  assert.equal(opensSpotlight(key("k", { metaKey: true }), true), true);
  assert.equal(opensSpotlight(key("K", { ctrlKey: true }), false), true);
  assert.equal(opensSpotlight(key("k"), false), false);
  assert.equal(opensSpotlight(key("/"), false), true);
  assert.equal(opensSpotlight(key("/"), true), false);
  assert.equal(opensSpotlight(key("k", { metaKey: true, altKey: true }), false), false);
});
