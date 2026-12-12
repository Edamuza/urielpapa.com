import { test } from "node:test";
import assert from "node:assert/strict";
import { fillLength, stepsReached } from "../src/lib/timeline.mjs";

test("a step is reached once its number passes the reading line", () => {
  const tops = [100, 300, 500, 700];
  assert.equal(stepsReached(tops, 50), 0);
  assert.equal(stepsReached(tops, 100), 1);
  assert.equal(stepsReached(tops, 520), 3);
  assert.equal(stepsReached(tops, 2000), 4);
});

test("the line fills between the first and last number only", () => {
  assert.equal(fillLength(100, 700, 50), 0);
  assert.equal(fillLength(100, 700, 400), 300);
  assert.equal(fillLength(100, 700, 900), 600);
});
