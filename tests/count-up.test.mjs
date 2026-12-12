import { test } from "node:test";
import assert from "node:assert/strict";
import { countFrame, easeOut } from "../src/lib/count-up.mjs";

test("ease-out starts at 0, ends at 1 and runs ahead in the middle", () => {
  assert.equal(easeOut(0), 0);
  assert.equal(easeOut(1), 1);
  assert.ok(easeOut(0.5) > 0.5);
});

test("the last number counts up, the words and any earlier number stay", () => {
  assert.equal(countFrame("About US$390 a month", 0), "About US$0 a month");
  assert.equal(countFrame("About US$390 a month", 1), "About US$390 a month");
  assert.equal(countFrame("2 hours to 10 minutes", 1), "2 hours to 10 minutes");
  assert.equal(countFrame("2 hours to 10 minutes", 0), "2 hours to 0 minutes");
  assert.equal(countFrame("No number", 0.5), "No number");
  assert.equal(countFrame("120 inquiries a month", 0), "0 inquiries a month");
  assert.equal(countFrame("₱25,000 saved", 1), "₱25,000 saved");
  assert.equal(countFrame("₱25,000 saved", 2), "₱25,000 saved");
  const half = countFrame("120 inquiries a month", 0.5);
  assert.match(half, /^\d+ inquiries a month$/);
  assert.ok(Number(half.split(" ")[0]) > 60);
});
