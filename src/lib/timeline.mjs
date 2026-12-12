// "Working together" timeline (homepage section 5): which steps the reader
// has reached and how far the line between the numbers is filled. Pure, so
// the component only measures and paints.

/**
 * How many steps are reached: a step counts once its number has scrolled
 * above the reading line (a y position in the viewport).
 * @param {number[]} tops viewport y of each step's number, top to bottom
 * @param {number} line viewport y of the reading line
 * @returns {number} 0 to tops.length
 */
export const stepsReached = (tops, line) =>
  tops.filter(top => top <= line).length;

/**
 * How tall the filled part of the line is, in px from the first number:
 * it follows the reading line, never going above the first number or past
 * the last one.
 * @param {number} first viewport y of the first number's centre
 * @param {number} last viewport y of the last number's centre
 * @param {number} line viewport y of the reading line
 */
export const fillLength = (first, last, line) =>
  Math.min(Math.max(line - first, 0), Math.max(last - first, 0));
