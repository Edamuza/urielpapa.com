import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AVATAR,
  AVATAR_RADIUS,
  FACE,
  faceCrop,
  flightDistance,
  flightFrame,
  flightProgress,
  flightWindow,
} from "../src/lib/portrait-flight.mjs";

const from = { x: 900, y: 260, w: 320, h: 476 };
const to = { x: 190, y: 26 };

test("at the top of the page the copy sits exactly on the portrait", () => {
  const { box, image } = flightFrame(0, from, to);
  assert.deepEqual(box, { ...from, radius: 0 });
  assert.deepEqual(image, { x: 0, y: 0, w: from.w });
});

test("once landed it is the square avatar, showing half the body", () => {
  const { box, image } = flightFrame(1, from, to);
  assert.deepEqual(box, { ...to, w: AVATAR, h: AVATAR, radius: AVATAR_RADIUS });
  // A square with slightly rounded corners, not a circle.
  assert.ok(AVATAR_RADIUS <= AVATAR / 3);
  const crop = faceCrop(AVATAR);
  for (const k of ["x", "y", "w"]) assert.ok(Math.abs(image[k] - crop[k]) < 1e-9);
  // The crop fills the avatar: its left edge at 0, its size AVATAR.
  assert.ok(Math.abs(image.x + FACE.x * image.w) < 1e-9);
  assert.ok(Math.abs(FACE.size * image.w - AVATAR) < 1e-9);
});

test("on the way it only shrinks and moves toward the header", () => {
  let last = flightFrame(0, from, to);
  for (let p = 0.1; p <= 1.0001; p += 0.1) {
    const now = flightFrame(p, from, to);
    assert.ok(now.box.w < last.box.w && now.box.h < last.box.h);
    assert.ok(now.box.y < last.box.y && now.box.x < last.box.x);
    last = now;
  }
});

test("the avatar look comes in late and finishes on landing", () => {
  assert.equal(flightFrame(0, from, to).look, 0);
  assert.ok(flightFrame(0.5, from, to).look < 0.5);
  assert.equal(flightFrame(1, from, to).look, 1);
});

test("progress runs 0 to 1 over the flight and stays there", () => {
  assert.equal(flightProgress(-50, 400), 0);
  assert.equal(flightProgress(200, 400), 0.5);
  assert.equal(flightProgress(900, 400), 1);
});

test("the flight lasts until the portrait's upper half passes the header", () => {
  assert.equal(flightDistance(260, 400, 26), 414);
  assert.equal(flightDistance(40, 100, 26), 160);
});

test("near the top of the page the flight starts at once", () => {
  // Desktop: the portrait sits beside the headline.
  const { start, distance } = flightWindow(171, 701, 14, 900);
  assert.equal(start, 0);
  assert.equal(distance, flightDistance(171, 701, 14));
});

test("low on the page the flight waits until the portrait is on screen", () => {
  // Phones: the portrait sits under the buttons, below the first screen.
  const top = 875;
  const height = 273;
  const screen = 844;
  const { start, distance } = flightWindow(top, height, 14, screen);
  assert.ok(start > 0);
  // Ends where it always did, once the upper half has passed the header.
  assert.ok(Math.abs(start + distance - flightDistance(top, height, 14)) < 1e-9);
  // When it starts, the whole portrait is on screen.
  assert.ok(top - start >= 0 && top + height - start <= screen);
  assert.equal(flightProgress(start - 50, distance, start), 0);
  assert.equal(flightProgress(start + distance, distance, start), 1);
});

test("a round portrait starts round and lands as the avatar's square", () => {
  const from = { x: 900, y: 200, w: 300, h: 300, radius: 150 };
  assert.equal(flightFrame(0, from, { x: 20, y: 14 }).box.radius, 150);
  assert.equal(flightFrame(1, from, { x: 20, y: 14 }).box.radius, 12);
});

test("a photo inset in its tile starts where it sits and lands as the crop", () => {
  const from = {
    x: 900,
    y: 200,
    w: 336,
    h: 420,
    radius: 12,
    image: { x: 20, y: 27, w: 296 },
  };
  const start = flightFrame(0, from, { x: 20, y: 14 }).image;
  assert.deepEqual(start, { x: 20, y: 27, w: 296 });
  const end = flightFrame(1, from, { x: 20, y: 14 }).image;
  const crop = faceCrop(44);
  for (const k of ["x", "y", "w"]) assert.ok(Math.abs(end[k] - crop[k]) < 1e-9);
});
