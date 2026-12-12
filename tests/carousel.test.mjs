import assert from "node:assert/strict";
import { test } from "node:test";
import { DOTS, activeDot, dotTarget, nextStop } from "../src/lib/carousel.mjs";

test("three dots light start, middle and end", () => {
  assert.equal(DOTS, 3);
  assert.equal(activeDot(0, 1000), 0);
  assert.equal(activeDot(240, 1000), 0);
  assert.equal(activeDot(500, 1000), 1);
  assert.equal(activeDot(760, 1000), 2);
  assert.equal(activeDot(1000, 1000), 2);
  // A row that doesn't scroll lights the first dot.
  assert.equal(activeDot(0, 0), 0);
});

test("dots send the row to its start, middle and end", () => {
  assert.deepEqual(
    [0, 1, 2].map(i => dotTarget(i, 900)),
    [0, 450, 900]
  );
});

test("arrows stop on the next or previous card start", () => {
  const starts = [0, 310, 620, 930, 1240];
  assert.equal(nextStop(starts, 0, 1000, 1), 310);
  assert.equal(nextStop(starts, 310, 1000, 1), 620);
  assert.equal(nextStop(starts, 400, 1000, -1), 310);
  assert.equal(nextStop(starts, 310, 1000, -1), 0);
  // Past the last reachable start, it goes to the end, never beyond.
  assert.equal(nextStop(starts, 930, 1000, 1), 1000);
  assert.equal(nextStop(starts, 1000, 1000, 1), 1000);
  assert.equal(nextStop(starts, 0, 1000, -1), 0);
});
