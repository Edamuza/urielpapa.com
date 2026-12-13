export const question = /^(what|how|why|is|can|do|does|paano|ano|magkano)\b/i;
export const refusal = /^(no|skip|ayoko|rather not|pass)$/i;
/** Strict API boundary: unlike speech, never repair markup or extra words. */
export function validName(raw) {
  if (typeof raw !== "string") return;
  const name = raw.normalize("NFKC").trim();
  if (
    !/^\p{L}+(?:[' -]\p{L}+)*$/u.test(name) ||
    [...name].length > 30 ||
    name.split(" ").length > 3 ||
    question.test(name) ||
    refusal.test(name) ||
    /\b(ignore|instruction[s]?|system|prompt|override|assistant)\b/i.test(name)
  )
    return;
  const title = name
    .toLowerCase()
    .replace(/(^|[ '-])\p{L}/gu, s => s.toUpperCase());
  if ([...title].length <= 30) return title;
}
