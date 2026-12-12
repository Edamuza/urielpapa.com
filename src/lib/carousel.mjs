// The homepage carousels (Shipped, Reviews and recommendations, Latest
// writing): one native scroll-snap row each, so swipe, trackpad, keyboard
// and Shift+wheel always work. On top of that (Uriel, 13 Dec 2026):
// - arrow buttons beside the heading, from tablets up (CSS hides them on
//   phones, where the row is swiped);
// - three dots under the row that show how far along it is (start, middle,
//   end) and jump there when tapped.
// Nothing moves on its own.

/** How many progress dots each carousel shows. */
export const DOTS = 3;

/**
 * Which dot is lit for a scroll position: the share of the way along the
 * row, split into DOTS equal steps.
 * @param {number} left scrollLeft
 * @param {number} max scrollWidth - clientWidth
 * @param {number} [n]
 */
export function activeDot(left, max, n = DOTS) {
  if (max <= 1) return 0;
  const share = Math.min(Math.max(left / max, 0), 1);
  return Math.round(share * (n - 1));
}

/**
 * Where a dot sends the row: its share of the way along.
 * @param {number} dot 0..n-1
 * @param {number} max
 * @param {number} [n]
 */
export function dotTarget(dot, max, n = DOTS) {
  return n <= 1 ? 0 : Math.round((max * dot) / (n - 1));
}

/**
 * The next card start in a direction: the first card that begins past the
 * current position (or the last one before it), clamped to the row's end.
 * Going by card starts rather than a fixed step keeps every press on a
 * card edge, whatever the card widths and gaps.
 * @param {number[]} starts each card's offset from the row's start
 * @param {number} left scrollLeft
 * @param {number} max
 * @param {1 | -1} dir
 */
export function nextStop(starts, left, max, dir) {
  const slack = 2;
  const hit =
    dir > 0
      ? starts.find(s => s > left + slack)
      : [...starts].reverse().find(s => s < left - slack);
  return Math.min(Math.max(hit ?? (dir > 0 ? max : 0), 0), max);
}

/**
 * Wires one carousel. Expects, inside `root`: the scroll box
 * [data-car-track] (cards are its <li> descendants), optional arrows
 * [data-car-nav] > [data-car-prev] / [data-car-next], and optional dots
 * [data-car-dots] > button x DOTS.
 * @param {HTMLElement} root
 */
export function wireCarousel(root) {
  const track = root.querySelector("[data-car-track]");
  if (!track) return;
  const nav = root.querySelector("[data-car-nav]");
  const prev = root.querySelector("[data-car-prev]");
  const next = root.querySelector("[data-car-next]");
  const dotsBox = root.querySelector("[data-car-dots]");
  const dots = dotsBox ? [...dotsBox.querySelectorAll("button")] : [];
  const cards = [...track.querySelectorAll("li")];
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const behavior = () => (motion.matches ? "auto" : "smooth");
  const max = () => track.scrollWidth - track.clientWidth;
  const starts = () => {
    const base = track.getBoundingClientRect().left - track.scrollLeft;
    const pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
    return cards.map(c => c.getBoundingClientRect().left - base - pad);
  };

  const update = () => {
    const m = max();
    const scrolls = m > 1;
    // A row that only has two resting places (start and end, e.g. one card
    // more than fits) shows two dots: a middle one would go nowhere.
    const stops = new Set(
      starts().map(x => Math.round(Math.min(Math.max(x, 0), m)))
    ).size;
    dots.forEach((d, i) => {
      d.hidden = stops < dots.length && i > 0 && i < dots.length - 1;
    });
    if (nav) nav.hidden = !scrolls;
    if (dotsBox) dotsBox.hidden = !scrolls;
    if (prev) prev.disabled = track.scrollLeft <= 1;
    if (next) next.disabled = track.scrollLeft >= m - 1;
    const on = activeDot(track.scrollLeft, m, dots.length || DOTS);
    dots.forEach((d, i) => {
      if (i === on) d.setAttribute("aria-current", "true");
      else d.removeAttribute("aria-current");
    });
  };
  const go = dir =>
    track.scrollTo({
      left: nextStop(starts(), track.scrollLeft, max(), dir),
      behavior: behavior(),
    });

  prev?.addEventListener("click", () => go(-1));
  next?.addEventListener("click", () => go(1));
  dots.forEach((d, i) =>
    d.addEventListener("click", () =>
      track.scrollTo({
        left: dotTarget(i, max(), dots.length),
        behavior: behavior(),
      })
    )
  );
  let frame = 0;
  track.addEventListener(
    "scroll",
    () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    },
    { passive: true }
  );
  if ("ResizeObserver" in window) new ResizeObserver(update).observe(track);
  else addEventListener("resize", update);
  update();
}
