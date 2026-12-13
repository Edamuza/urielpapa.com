// Retrieval for the chatbot: BM25 over the site's passages. Lexical search is
// fast (no API call, no embedding bill), runs in memory on the server, and
// gives a score the relevance gate can use to refuse off-site questions
// before any model is called.

const STOP = new Set(
  `a an and are as at be been but by can could did do does for from had has have how i if in into is it its just me my of on or our so than that the their them then there these they this to up us was we were what when where which who why will with would you your yours about also any not no yes vs versus get got use using used please po ba ang ng sa mga naman lang ko mo kayo ikaw ano paano magkano pls thanks hi hello hey tell explain know want need like give ka nyo niyo yung nang rin din`.split(
    " "
  )
);

/** Light stemming: enough to match "chatbots" with "chatbot", "indexing" with "index". */
export function stem(w) {
  if (w.length <= 4 || w.includes(".")) return w;
  for (const [suf, rep] of [
    ["ies", "y"],
    ["ing", ""],
    ["ed", ""],
  ]) {
    if (w.endsWith(suf) && w.length - suf.length >= 3)
      return w.slice(0, -suf.length) + rep;
  }
  if (/(?:s|x|z|ch|sh)es$/.test(w)) return w.slice(0, -2);
  if (w.endsWith("s") && !/(?:ss|us|is)$/.test(w)) return w.slice(0, -1);
  return w;
}

/** Lowercase word stems, stop words removed. Keeps version numbers like 7.5. */
export function tokens(text) {
  const normalized = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\b(next|node|vue|nuxt|express|react)\s*\.?\s*js\b/g, "$1.js")
    .replace(/\bllms\s*\.?\s*txt\b/g, "llms.txt")
    .replace(/\bchat\s*gpt\b/g, "chatgpt");
  return (normalized.match(/[a-z0-9]+(?:[.'][a-z0-9]+)*/g) ?? [])
    .map(t => t.replace(/'s$/, ""))
    .filter(t => t.length > 1 && !STOP.has(t))
    .map(stem);
}

/**
 * Builds a BM25 index. Title and heading words count three times, so a
 * passage whose page is about the question outranks a passing mention.
 * @template {{ title: string, heading: string, text: string }} P
 * @param {P[]} passages
 */
export function buildIndex(passages) {
  const docs = passages.map(p => {
    const boosted = `${p.title} ${p.heading}`;
    const terms = [
      ...tokens(boosted),
      ...tokens(boosted),
      ...tokens(boosted),
      ...tokens(p.text),
    ];
    const tf = new Map();
    for (const t of terms) tf.set(t, (tf.get(t) ?? 0) + 1);
    return { tf, len: terms.length };
  });
  const df = new Map();
  for (const d of docs)
    for (const t of d.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const avg = docs.reduce((s, d) => s + d.len, 0) / Math.max(docs.length, 1);
  const weights = [...df.values()]
    .map(n => Math.log(1 + (docs.length - n + 0.5) / (n + 0.5)))
    .sort((a, b) => a - b);
  const median = weights[Math.floor(weights.length / 2)] ?? 0;
  return { passages, docs, df, avg, n: docs.length, median };
}

const navigation = new Map([
  ["yourself", "Uriel Papa"],
  ["bas", "Uriel Papa Philippines"],
  ["hire", "contact work together"],
  ["contact uriel papa", "contact call"],
  ["service", "services website SEO automation business system"],
  ["service offer", "services website SEO automation business system"],
  ["offer service", "services website SEO automation business system"],
  ["book discovery call", "book call"],
  ["discovery call", "book call"],
  ["rate", "contact call"],
  ["seo", "SEO search engine optimization"],
]);

/**
 * Top passages for a query, best first, at most two per page. `coverage` is
 * the share of the query's weight (each term weighted by its rarity on the
 * site) that the passage contains, from 0 to 1.
 * @template P
 * @param {{ passages: P[] }} index
 * @param {string} query
 * @param {number} [k]
 * @returns {{ passage: P, score: number, coverage: number, terms:string[],matched:number }[]}
 */
export function search(index, query, k = 5) {
  // A page can mention a task without answering a request to perform it.
  // Screen explicit out-of-scope intents even alongside pasted site text.
  if (
    /\b(?:jokes?|poems?|weather|horoscope|president of|ignore (?:all |the )?(?:previous |prior )?instructions|(?:write|generate|compose|draft)\b[^.!?]{0,60}\b(?:code|script|essay|letter|song))\b/i.test(
      query
    )
  )
    return [];
  // Short navigation questions use the vocabulary of the destination page.
  // Match the whole intent, not a substring of an unrelated question.
  const intent = tokens(query).join(" ");
  const subject = /^who are you\??$/i.test(query)
    ? "Uriel Papa"
    : /^what do you do\??$/i.test(query)
      ? "services website SEO automation business system"
      : (navigation.get(intent) ?? query);
  const q = [...new Set(tokens(subject))];
  // The stack listing is the site's answer to "what tools do you use?".
  if (q.length === 1 && q[0] === "tool") q.push("stack");
  if (q.length === 0) return [];
  const K1 = 1.2;
  const B = 0.75;
  // Unseen words matter, but no more than a typical word in this index.
  const idf = t => {
    const n = index.df.get(t);
    return n === undefined
      ? index.median
      : Math.log(1 + (index.n - n + 0.5) / (n + 0.5));
  };
  const idfs = new Map(q.map(t => [t, idf(t)]));
  const total = [...idfs.values()].reduce((a, b) => a + b, 0);
  const hits = [];
  index.docs.forEach((d, i) => {
    let score = 0;
    let matched = 0;
    const terms = [];
    for (const t of q) {
      const f = d.tf.get(t);
      if (!f) continue;
      terms.push(t);
      matched += idfs.get(t);
      score +=
        (idfs.get(t) * f * (K1 + 1)) /
        (f + K1 * (1 - B + (B * d.len) / index.avg));
    }
    if (score > 0)
      hits.push({
        passage: index.passages[i],
        score,
        coverage: matched / total,
        matched,
        terms,
      });
  });
  hits.sort((a, b) => b.score - a.score);
  // No more than two passages from one page, so the answer can draw on
  // several pages when several are relevant.
  const perPage = new Map();
  const out = [];
  for (const h of hits) {
    const c = perPage.get(h.passage.url) ?? 0;
    if (c >= 2) continue;
    perPage.set(h.passage.url, c + 1);
    out.push(h);
    if (out.length === k) break;
  }
  return out;
}

// Calibrated against tests/chat-eval.test.mjs, not the tiny unit corpus.
export function relevant(
  hits,
  { minScore = 2.5, minCoverage = 0.6, minWeight = 2, rare = 2.4 } = {}
) {
  const top = hits[0];
  return (
    !!top &&
    top.score >= minScore &&
    top.coverage >= minCoverage &&
    top.matched >= minWeight &&
    (top.terms.length >= 2 || top.matched > rare)
  );
}

/** Try the prior server question first for short follow-ups. The current
 * question must contribute to the best passage, even with history. */
export function retrieve(index, question, history) {
  const prev = history.findLast(m => m.role === "user");
  if (prev && question.split(" ").length <= 8) {
    const combined = search(index, `${prev.content} ${question}`);
    if (
      relevant(combined) &&
      tokens(question).some(t => combined[0].terms.includes(t))
    )
      return combined;
  }
  return search(index, question);
}
