// Speech recognizers can add punctuation, smart quotes and extra spaces.
const question = /^(what|how|why|is|can|do|does|paano|ano|magkano)\b/i;
const refusal = /^(no|skip|ayoko|rather not|pass)$/i;
const introduction = /^(?:my name is|i'm|i am|call me|ako (?:po )?si|si)\s+/i;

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

/** @returns {{name?:string,question?:string}} */
export function nameReply(raw) {
  const text = raw
    .normalize("NFKC")
    .replace(/[’‘]/g, "'")
    .trim()
    .replace(/\s+/g, " ");
  if (text.includes("?") || question.test(text) || text.split(" ").length > 5)
    return { question: raw };
  const clean = text
    .replace(/<[^>]*>/g, "")
    .replace(/[^\p{L} '-]/gu, "")
    .trim()
    .replace(/ +/g, " ");
  if (!introduction.test(clean) && clean.split(" ").length > 2) return {};
  const name = validName(clean.replace(introduction, ""));
  return name ? { name } : {};
}

// Do not persist the visitor's name even if the model addresses them by
// first name alone. Only validated letters can enter the expression.
export function withoutName(text, raw) {
  const name = validName(raw);
  if (!name) return text;
  const parts = name.split(/[ '-]/).join("|");
  return text
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .replace(
      new RegExp(`(?<!\\p{L})(?:${parts})(?!\\p{L})`, "giu"),
      "[visitor]"
    );
}
