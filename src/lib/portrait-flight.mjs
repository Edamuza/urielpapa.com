// The homepage portrait flies into the header as you scroll (as on
// ilzam.dev): a copy of it leaves the hero, shrinks and rounds, and lands as
// the small avatar before the name in the header. Scrolling back up reverses
// it. Pure geometry here; src/pages/index.astro draws it.

/** The portrait's width over its height (1200 × 1787). */
export const ASPECT = 1200 / 1787;

/** What the header avatar shows, as fractions of the image's width: a
 * half-body square, the full width from the top of the hair down to the
 * middle of the jacket. */
export const FACE = { x: 0, y: 0, size: 1 };

/** The header avatar: a square with softly rounded corners (not a circle),
 * its size and corner radius in px, and the space it opens before the name. */
export const AVATAR = 44;
export const AVATAR_RADIUS = 12;
export const AVATAR_GAP = 10;

const clamp01 = n => Math.min(Math.max(n, 0), 1);
const mix = (a, b, p) => a + (b - a) * p;

/**
 * How far the page scrolls before the portrait lands: until its upper half
 * has passed the header, never less than 160px.
 * @param {number} fromTop the portrait's top on the page, at scroll 0
 * @param {number} fromHeight its height
 * @param {number} toTop the avatar's top on screen
 */
export const flightDistance = (fromTop, fromHeight, toTop) =>
  Math.max(fromTop + fromHeight * 0.45 - toTop, 160);

/**
 * When the flight starts and how long it lasts, in px of scroll. It ends
 * where flightDistance says. When the portrait starts low on the page (phones,
 * where it sits under the buttons), the flight waits until the portrait is
 * well on screen, so people see it before it leaves: it takes the last 60% of
 * a screen height of scroll. Near the top of the page it starts at 0.
 * @param {number} fromTop the portrait's top on the page, at scroll 0
 * @param {number} fromHeight its height
 * @param {number} toTop the avatar's top on screen
 * @param {number} viewportHeight the screen height
 */
export function flightWindow(fromTop, fromHeight, toTop, viewportHeight) {
  const end = flightDistance(fromTop, fromHeight, toTop);
  const span = Math.max(viewportHeight * 0.6, 160);
  const start = Math.max(end - span, 0);
  return { start, distance: end - start };
}

/** 0 before the flight starts, 1 once the portrait has landed. */
export const flightProgress = (scrollY, distance, start = 0) =>
  clamp01((scrollY - start) / distance);

/**
 * The image inside a box of `size`, cropped to the face: its width and
 * offset (px) so the FACE square fills the box exactly.
 * @param {number} size
 */
export function faceCrop(size) {
  const w = size / FACE.size;
  return { x: -FACE.x * w, y: -FACE.y * w, w };
}

/**
 * Where everything is at progress `p`. The box (the flying frame) moves from
 * the portrait's place on screen to the avatar's; the image inside goes from
 * filling it to the half-body crop; the corners round a little.
 * @param {number} p 0 to 1
 * @param {{ x: number, y: number, w: number, h: number, radius?: number, image?: { x: number, y: number, w: number } }} from
 *   the portrait on screen now; `radius` is its corner radius (half its width
 *   when it is a circle), 0 when left out; `image` is where the photo sits
 *   inside it (offset and width, px) when it doesn't fill it
 * @param {{ x: number, y: number }} to the avatar on screen
 */
export function flightFrame(p, from, to) {
  const t = clamp01(p);
  const end = faceCrop(AVATAR);
  const w = mix(from.w, AVATAR, t);
  const h = mix(from.h, AVATAR, t);
  return {
    box: {
      x: mix(from.x, to.x, t),
      y: mix(from.y, to.y, t),
      w,
      h,
      radius: mix(from.radius ?? 0, AVATAR_RADIUS, t),
    },
    image: {
      x: mix(from.image?.x ?? 0, end.x, t),
      y: mix(from.image?.y ?? 0, end.y, t),
      w: mix(from.image?.w ?? from.w, end.w, t),
    },
    /** How far the avatar look (grey or white square, no bottom fade) has come in:
     * late, so the photo stays a cut-out for most of the flight. */
    look: t * t,
  };
}
