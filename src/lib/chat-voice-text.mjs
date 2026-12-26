/** Strip numbered sources from speech and the live transcript.
 * @param {string} text
 */
export const stripCitations = text =>
  text.replace(/\s*\[\d+(?:,\s*\d+)*\]/g, "").trim();

/** Keep browser utterances short without splitting decimals, domains or
 * common abbreviations at a period. Prefer whitespace over cutting a word.
 * @param {string} text
 */
export function speechParts(text) {
  return stripCitations(text)
    .replace(/\s+/g, " ")
    .split(/(?<!\b(?:e\.g|i\.e|Mr|Mrs|Ms|Dr)\.)(?<=[.!?]) /i)
    .flatMap(sentence => sentence.match(/.{1,145}(?: |$)|.{1,145}/gu) ?? [])
    .map(part => part.trim())
    .filter(Boolean);
}

/** Roughly 15 characters per second plus a little startup slack.
 * @param {string} text
 */
export const partTime = text => 1500 + Math.ceil((text.length * 1000) / 15);
