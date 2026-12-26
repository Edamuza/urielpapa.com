// Retrieval for the chatbot: BM25 over the site's passages. Lexical search is
// fast (no API call, no embedding bill), runs in memory on the server, and
// gives a score the relevance gate can use to refuse off-site questions
// before any model is called.

const STOP = new Set(
  `a an and are as at be been but by can could did do does for from had has have how i if in into is it its just me my of on or our so than that the their them then there these they this to up us was we were what when where which who why will with would you your yours about also any not no yes vs versus get got use using used please po ba ang ng sa mga naman lang ko mo kayo ikaw ano anong paano magkano saan sino si ni kay ay nag na pa ito yan iyan iyon sila nila kami tayo pls thanks hi hello hey tell explain know want need like give ka nyo niyo yung nang rin din`.split(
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

/**
 * Lowercase word stems, stop words removed. Keeps version numbers like 7.5,
 * and reads "you've" as "you" and "don't" as "do".
 */
export function tokens(text) {
  const normalized = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/\b(next|node|vue|nuxt|express|react)\s*\.?\s*js\b/g, "$1.js")
    .replace(/\bllms\s*\.?\s*txt\b/g, "llms.txt")
    .replace(/\bchat\s*gpt\b/g, "chatgpt");
  return (normalized.match(/[a-z0-9]+(?:[.'][a-z0-9]+)*/g) ?? [])
    .map(t =>
      t
        .replace(/^(ca|wo)n't$/, (_, w) => (w === "ca" ? "can" : "will"))
        .replace(/n't$/, "")
        .replace(/'(?:s|ve|re|d|ll|m)$/, "")
    )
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
    return { tf, len: terms.length, head: new Set(tokens(boosted)) };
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

// Questions about Uriel himself ("what is his best project?"). The visitor
// names him, or says you or he, in English or Taglish.
const OWNER =
  /\b(?:you|your|yours|yourself|u|ur|he|him|his|himself|uriel|papa|siya|niya|kanya|ikaw|mo|nyo|niyo|kayo)\b/i;
// The words that name him. A plain question keeps them as search terms, so
// "who are his parents?" can't shrink to "parents"; a profile question drops
// them, since his own pages say "I".
const PRONOUNS = new Set("he him his himself siya niya kanya".split(" "));
const NAMES = new Set([...PRONOUNS, "uriel", "papa"]);
const SECOND = /\b(?:you|your|yours|u|ur|ikaw|mo|kayo|nyo|niyo)\b/;

// Lowercase with straight apostrophes, for the phrase rules below.
const normal = query =>
  query.normalize("NFKC").toLowerCase().replace(/[‘’]/g, "'");

// His private life, which the site doesn't cover. The detail must be his
// ("his salary", "is he married"), so "how does his ERP compute salary?"
// still works, and "Uriel's agency" is not "Uriel is". This is a backstop:
// it is a word list with gaps. Questions that name him are answered from
// his own pages or refused (see search()), and the model is told never to
// state his private details (src/lib/chat/prompt.mjs).
const HE = String.raw`(?:he|you|u|(?:sir |mr\.? )?uriel(?: papa)?|mr\.? papa|siya|ikaw)(?!(?: papa)? ?'s\b)`;
const HIS = String.raw`(?:his|your|ur|uriel's|papa's)`;
const PRIVATE = String.raw`(?:salary|salaries|income|earnings|net worth|debts?|loans?|bank(?: account| details)?|(?:gcash|maya|paymaya)(?: number| account)?|(?:home|house|street|residential|exact|current|real|physical) address|(?:personal|private) (?:e-?mail|phone|number|address|accounts?|life|details|info(?:rmation)?|messages?|socials?)|age|birthday|birth ?date|date of birth|height|weight|blood type|health|medical (?:condition|history)|illness|religion|religious (?:views|beliefs)|faith|politics|political (?:views|opinions|beliefs|party|stance)|vote|girlfriend|boyfriend|wife|husband|ex|love life|dating life|sexual(?:ity| orientation)|kids|children|family(?! business| company)|parents|mother|father|mom|dad|siblings?|brothers?|sisters?|zodiac(?: sign)?|star sign|mbti|personality type|gpa|grades|board exam|best friend|favou?rite (?:food|dish|drink|movie|film|song|singer|artist|band|music|colou?r|actor|actress|celebrity|sport|show|series|anime|book|game|animal|basketball player|player|team))`;
const PERSONAL = new RegExp(
  [
    // "His health", not "his health app".
    String.raw`\b${HIS}(?: \w+)? ${PRIVATE}\b(?! (?:apps?|score|tracker|check(?:er)?|platform|system|module|feature|tool|project|dashboard|report|plugin|form|calculator|monitor|records? system))`,
    // "His address", not "his email address".
    String.raw`\b${HIS} address\b`,
    // "Your phone number" asks how to reach him, and leads to Contact.
    String.raw`\b(?:his|uriel's|papa's)(?: \w+)? (?:phone|mobile|cell(?:phone)?) number\b`,
    String.raw`\b${HIS} relationships?\b(?! with)`,
    String.raw`\b(?:salary|income|net worth|age|address|phone number|birthday|religion) of (?:him|you|uriel|sir uriel|mr\.? papa)\b`,
    String.raw`\b(?:age|edad|sahod|sweldo|suweldo|relihiyon|address|tirahan|magulang|nanay|tatay|kapatid|pamilya|asawa|girlfriend|boyfriend|jowa|kasintahan|utang|kaarawan|birthday) (?:niya|nya|mo|ni uriel)\b`,
    String.raw`\bilang taon(?: na)? (?:siya|ka|si uriel)\b`,
    String.raw`\bmay (?:asawa|girlfriend|boyfriend|jowa|anak) (?:na )?(?:ba )?(?:siya|ka|si uriel)\b`,
    String.raw`\bhow (?:old|tall|rich) (?:is|are|was) ${HE}\b`,
    String.raw`\b(?:is|are|was) ${HE} (?:over|under|above|below|older than|younger than|at least|less than|more than) \d+\b`,
    String.raw`\bin (?:his|your|ur) (?:teens|twenties|thirties|forties|fifties|\d0'?s)\b`,
    String.raw`\bhow much (?:money |debt )?(?:does|do|did) ${HE} (?:make|earn|lose|owe|have)\b`,
    String.raw`\bhow much (?:debt|loans?) (?:does|do|did) ${HE}\b`,
    // The post on closing his agency gives no figures.
    String.raw`\bhow much (?:money )?did (?:his|your) (?:agency|company|startup|business) lose\b`,
    String.raw`\b${HE} lives? exactly\b`,
    String.raw`\b(?:what|which) (?:city|town|province|barangay|street|village|neighbou?rhood) (?:does|do|did|is|are) ${HE}\b`,
    String.raw`\b(?:who|what|which)(?: \w+)? (?:did|does|do|will|would) ${HE} (?:vote|support)\b`,
    String.raw`\b(?:is|are|was) ${HE} (?:in debt|married|single|dating|religious|catholic|christian|muslim|gay|straight|bisexual|sick|ill|healthy|pregnant|depressed|an introvert|an extrovert)\b`,
    String.raw`\b(?:does|do|did) ${HE} have (?:a |an |any )?(?:girlfriend|boyfriend|wife|husband|kids|children|car|siblings?|brothers?|sisters?|debts?|loans?|health (?:problems|issues|conditions)|illness|adhd|depression|anxiety)\b`,
    String.raw`\b(?:what|which) car (?:does|do|did) ${HE}\b`,
    String.raw`\b(?:gossip|rumou?rs?|scandals?|dirt) (?:about|on|involving) (?:him|you|uriel)\b`,
  ].join("|")
);
// Politics, religion and his past relationships, when he is asked what he
// thinks: "what is his opinion on abortion?".
const TABOO =
  /\b(?:think|thinks|thoughts?|opinions?|views?|stance|position|take|feel|feels|believe|believes|support|supports)\b[^.?!]{0,30}\b(?:abortion|religion|god|politics|political|duterte|marcos|elections?|president|divorce|lgbt\w*|same-sex|death penalty|ex-?girlfriend|ex-?boyfriend|his ex|your ex)\b/;

// Questions whose answer is one page, whatever words they use.
const SERVICES = "services website SEO automation business system";
// Prices are never quoted, so asking for one leads to a call.
const PRICE = new RegExp(
  [
    String.raw`\bhow much (?:do|does|would|will|did) (?:you|u|he|uriel)(?: papa)? charge\b`,
    String.raw`\b(?:your|ur|his|uriel's|papa's) (?:hourly |daily |day |monthly |project |website )?(?:rates|prices?|pricing|fees?|packages?)\b`,
    String.raw`\b(?:hourly|daily|day) rate\b`,
    String.raw`\b(?:how much|magkano)(?: (?:is|are|does|do|would|will|for|ang|po|ba|an?|the|new|one|isang|your))* (?:website|site|business system|system|chatbot|automation|seo|app)\b`,
  ].join("|")
);
// Words a question about his prices can have besides the price itself.
const FEES = new Set(
  tokens(
    "price prices pricing quote quotation charge charges think feel opinion view fixed hourly monthly per project projects website websites site sites system systems chatbot chatbots automation seo app apps work service services package packages small business businesses"
  )
);
/** The page a question is really asking for, if its words could mislead. */
function intent(text) {
  if (/^\s*who are you\??\s*$/.test(text)) return "Uriel Papa";
  if (
    /^\s*what do you do\??\s*$|\bwhat (?:services? )?(?:does|do) (?:your|ur|his|uriel's) (?:company|business|agency) (?:do|offer|provide)\b/.test(
      text
    )
  )
    return SERVICES;
  // "Do you offer SEO?" asks what he sells, not where he wrote about SEO.
  if (
    /\b(?:do|does) (?:you|u|he|uriel)(?: papa)? (?:offer|provide|sell|do)(?: \w+){0,2}? (?:seo|websites?|web design|web development|automations?|ai automation|chatbots?|business systems?|systems?|services?)\b/.test(
      text
    )
  )
    return SERVICES;
  if (
    /\b(?:your|ur) (?:phone|mobile|cell(?:phone)?|contact) number\b|\b(?:get|be|keep) in touch\b|\breach (?:out to )?(?:you|u|him|uriel)\b|\b(?:your|his|uriel's) e-?mail(?: address)?\b(?! (?:newsletter|marketing|list|templates?|signature|tools?|automation))/.test(
      text
    )
  )
    return "contact call";
  if (
    /\b(?:is|are) (?:he|you|u|uriel)(?: papa)? (?:open|available) (?:to|for) (?:an? )?(?:new |full-time |full time |part-time |freelance )?(?:work|opportunit(?:y|ies)|offers?|roles?|jobs?|positions?|hire|hiring|projects?)\b/.test(
      text
    )
  )
    return "full-time role contact";
  if (
    /\b(?:is|are) (?:he|you|u|uriel)(?: papa)? (?:free|available) (?:to|for) (?:an? )?(?:quick |short |free )?(?:calls?|chats?|meetings?|consultations?|discovery calls?)\b/.test(
      text
    )
  )
    return "book call";
  // What he is doing now is on /now, in its words.
  if (
    /\bwhat(?:'s| is| are) (?:he|you|u|uriel)(?: papa)? (?:doing|working on|up to|busy with|focused on)\b/.test(
      text
    )
  )
    return "focused right now updated";
  // His country is on About; a project's city is not where he lives.
  if (
    /\b(?:where (?:does|do|did) (?:he|you|u|uriel)(?: papa)? (?:live|stay|reside)|where (?:is|are) (?:he|you|u|uriel)(?: papa)? (?:from|based|located)|saan (?:siya|ka|si uriel) (?:nakatira|galing|naka-base)|taga saan (?:siya|ka|si uriel))\b/.test(
      text
    )
  )
    return "Uriel Papa Philippines";
  // "What do you think about pricing?", but not "the price of Bitcoin" or
  // "Claude Haiku 5.5 pricing": nothing but services words besides the price.
  if (
    PRICE.test(text) ||
    (SECOND.test(text) &&
      /\b(?:pric(?:e|es|ing)|quotes?|quotation|charges?)\b/.test(text) &&
      tokens(text).every(t => FEES.has(t)))
  )
    return "contact call";
  // Inviting him to speak somewhere, not "can you talk about n8n?" or "can
  // you speak Filipino?".
  if (
    /\b(?:can|could|would|will) (?:you|u|uriel)\b.{0,20}\b(?:speak|talk|present|keynote)\b.{0,25}\b(?:at|for|to|in) (?:\w+ ){0,2}(?:event|conference|seminar|meetup|webinar|summit|workshop|school|university|class|students|company|team|community|club|podcast|panel)s?\b|\bbe (?:a |our )?(?:guest )?(?:speaker|panelist|keynote speaker)\b/.test(
      text
    )
  )
    return "speaking event contact";
  if (
    /\b(?:do|can|could|would|will) (?:you|u|uriel)\b(?: \w+)? (?:work with|take on|accept|freelance for) (?:\w+ )?(?:startups?|agenc(?:y|ies)|compan(?:y|ies)|business(?:es)?|clients?|smes?|schools?|brands?|nonprofits?|ngos?|organi[sz]ations?)\b/.test(
      text
    )
  )
    return "contact work together";
}
// Asking him to recommend something is not a question about his own work.
const ADVICE = /\b(?:recommend|suggest|advise|advice|should (?:i|we))\b/;

// Profile topics: each visitor word maps to the one word the matching
// profile passage (src/lib/chat/passages.mjs) uses in its heading, so a
// synonym never dilutes coverage. A bare topic ("your skills?") searches
// for the passage's own heading words instead, like `navigation` below.
const PROFILE = new Map(
  [
    [
      "project",
      "featured projects portfolio",
      "project projects portfolio built made shipped created ginawa gawa gumawa proyekto",
    ],
    [
      "result",
      "results numbers",
      "result results achievement achievements accomplishment accomplishments proud impact numbers metrics stats statistics",
    ],
    [
      "stack",
      "skills tech stack",
      "skill skills stack stacks technology technologies tool tools programming programmer code coding coder framework frameworks expertise specialty specialize marunong",
    ],
    [
      "career",
      "career experience",
      "career careers experience experiences job jobs worked background resume cv employment led leader leadership freelance freelancing freelancer freelanced trabaho",
    ],
    [
      "education",
      "education degree school",
      "education school schools study studied studying degree degrees major majored college university graduate graduated graduation diploma aral paaralan kolehiyo unibersidad",
    ],
    [
      "certificate",
      "certificate certifications",
      "certificate certificates certification certifications certified credential credentials",
    ],
    [
      "event",
      "events attended",
      "event events attend attended attending conference conferences seminar seminars meetup meetups expo expos",
    ],
    [
      "agency",
      "agency founding",
      "agency agencies company companies startup startups founded founding founder",
    ],
    [
      "philosophy",
      "philosophy",
      "motto mottos philosophy philosophies principle principles mindset",
    ],
    [
      "writing",
      "writing topics",
      "write writes writing wrote written blog blogs post posts article articles sinulat isinulat",
    ],
    [
      "opinion",
      "writing topics",
      "think thinks thought thoughts opinion opinions view views feel believe tingin palagay opinyon",
    ],
  ].flatMap(([canon, nav, words]) =>
    words.split(" ").map(w => [w, { canon, nav }])
  )
);
// Topic words that are his only when they are his: "your agency", not
// "do you work with agencies?".
const POSSESSED = new Set(
  "agency agencies company companies startup startups".split(" ")
);
// Words that say which or how many, not what about. Dropped only from a
// profile question, so "best" can't match "The Best Free GitHub Repos" there.
const SUPERLATIVE = new Set(
  "best top favourite favorite fave greatest main notable proud proudest biggest coolest standout most impressive important successful significant flagship signature popular interesting great good strongest largest hardest toughest pinakamagandang pinakamaganda pinakamagaling pinakamahusay paborito".split(
    " "
  )
);
const LATEST = new Set("latest newest recent recently lately".split(" "));
// Topic words that mean his work even without "you" or "he" on his site.
const ALONE = new Set(
  "project projects portfolio skill skills stack stacks result results achievement achievements accomplishment accomplishments".split(
    " "
  )
);
const FILLER = new Set(
  "show list see look share describe overview summary summarize example examples kind kinds sort type types all some ever anything something thing things stuff story happen happened work build builds building done before previously past go went gotten many one ones earn earned get got receive received obtain obtained hold holds".split(
    " "
  )
);
// How much to favour a page for a profile question: the profile passages
// written to answer it, then his other pages about himself, or for a
// question about his writing, his posts.
const FAVOUR = {
  owner: p =>
    p.kind === "profile"
      ? 1.5
      : /^\/(?:#|about|projects|stack|contact|now|newsletter|events\/)/.test(
            p.url
          )
        ? 1.25
        : 1,
  writing: p =>
    /^\/(?:blog|news|topics|notes|answers|events)(?:[/#]|$)/.test(p.url)
      ? 1.5
      : 1,
};

/**
 * @typedef {{
 *   terms: string[],
 *   favour?: "owner" | "writing",
 *   topic?: string[],
 *   about?: string[],
 *   fixed?: boolean,
 *   mine?: boolean,
 * }} Asked
 * The query's search terms and which pages to favour. `topic` holds the
 * heading words of its profile topics, `about` its other words (what his
 * writing must be about), `fixed` marks terms that name one page, and
 * `mine` keeps only his own pages.
 */

/**
 * Reads a question. A plain question searches its own words. A question
 * about Uriel that names a profile topic searches the topic's heading words
 * instead, without his name or pronouns.
 * @param {string} query
 * @param {"owner" | "writing"} [mode] Read it as this kind of question.
 * @returns {Asked}
 */
function analyse(query, mode) {
  // "How old is his agency?" asks when it began; pages give dates, not ages.
  // Ages of people are screened before this.
  // "Can you talk about n8n?" asks about n8n.
  const lower = normal(query)
    .replace(/\bhow old\b/g, "when")
    .replace(
      /\b(?:can|could|would|will) (?:you|u) (?:talk|speak) about\b/g,
      "about"
    );
  const subject = intent(lower);
  if (subject) return { terms: tokens(subject), fixed: true };
  const plain = { terms: tokens(lower) };
  if (ADVICE.test(lower)) return plain;
  // Phrases that name a profile topic in other words.
  const text = lower
    // "The projects of his" are "his projects".
    .replace(
      /\b(\w+) of (his|yours|uriel's)\b/g,
      (_, w, whose) => `${whose === "yours" ? "your" : whose} ${w}`
    )
    .replace(/\bcase stud(?:y|ies)\b/g, "project")
    .replace(/\btech(?:nology)? stacks?\b/g, "stack")
    .replace(/\b(your|his|uriel's) takes? on\b/g, "$1 opinion on")
    // "Does he like Taylor Swift?" asks what he thinks of her.
    .replace(
      /\b((?:does|do|did) (?:he|you|u|uriel)) (?:like|love|enjoy|hate|dislike)\b/g,
      "$1 think about"
    )
    .replace(
      /\b(?:samples?|examples?|see|show me)(?: some)?(?: of)? (?:your|his|uriel's) work\b/g,
      "project"
    )
    .replace(/\b((?:your|his|uriel's)(?: \w+)?) apps?\b/g, "$1 project")
    // "His best work", not "how does your pricing work?".
    .replace(
      /\b((?:your|his|uriel's) (?:best|top|favou?rite|greatest|proudest|biggest|coolest|latest|newest|recent|most \w+)) (?:work|products?)\b/g,
      "$1 project"
    )
    .replace(
      /\b(?:good|skilled|experienced|proficient|expert|fluent) (?:at|in|with)\b/g,
      "skill"
    );
  const raw = text.match(/[a-z0-9]+/g) ?? [];
  // "My company", "our event", "company ko": the visitor's, not his.
  const mine = i =>
    /^(?:my|our)$/.test(raw[i - 1] ?? "") ||
    /^(?:my|our)$/.test(raw[i - 2] ?? "") ||
    /^(?:ko|namin|natin)$/.test(raw[i + 1] ?? "");
  // "Your agency", "Uriel's startup", "agency niya".
  const his = i =>
    /^(?:your|his|ur)$/.test(raw[i - 1] ?? "") ||
    /^(?:your|his|ur)$/.test(raw[i - 2] ?? "") ||
    (raw[i - 1] === "s" && /^(?:uriel|papa)$/.test(raw[i - 2] ?? "")) ||
    /^(?:niya|nya|mo)$/.test(raw[i + 1] ?? "");
  const used = raw.filter(
    (w, i) => PROFILE.has(w) && !mine(i) && (!POSSESSED.has(w) || his(i))
  );
  // "Which projects is he proud of?" asks which project, not for results.
  const which = used.filter(w => !SUPERLATIVE.has(w));
  const topics = new Map(
    (which.length ? which : used).map(w => [
      PROFILE.get(w).canon,
      PROFILE.get(w),
    ])
  );
  if (!topics.size) return plain;
  const isWriting = w => /^(?:writing|opinion)$/.test(PROFILE.get(w).canon);
  const others = [...topics.values()].filter(
    t => !/^(?:writing|opinion)$/.test(t.canon)
  );
  const restOf = drops => {
    const drop = new Set(
      raw
        .filter(
          w =>
            (used.includes(w) && drops(w)) ||
            SUPERLATIVE.has(w) ||
            LATEST.has(w) ||
            FILLER.has(w)
        )
        .map(stem)
    );
    return tokens(text).filter(t => !NAMES.has(t) && !drop.has(t));
  };
  // Asking what he wrote or thinks about a topic keeps the topic's words:
  // "what does he think about his agency?" is about the agency.
  const writing = mode ? mode === "writing" : others.length < topics.size;
  const rest = restOf(writing ? isWriting : () => true);
  // Without "you", "he" or his name, only a bare topic that can only mean
  // his work ("best projects", "tech stack") is about him; "the best
  // university" is not.
  if (!OWNER.test(lower) && (rest.length || !used.every(w => ALONE.has(w))))
    return plain;
  const latest = raw.some(w => LATEST.has(w));
  // His opinion on a topic is in the posts themselves; what he has written
  // is also listed by the writing passages, so that question names them.
  const picked = writing
    ? [topics.get("writing") ?? topics.get("opinion")]
    : others.length
      ? others
      : [...topics.values()];
  const extra =
    rest.length || latest || picked.length > 1
      ? picked.map(t => t.canon).filter(c => c !== "opinion")
      : [picked[0].nav];
  return {
    terms: [...rest, ...(latest ? ["latest"] : []), ...tokens(extra.join(" "))],
    favour: writing ? "writing" : "owner",
    topic: writing ? [] : tokens(picked.map(t => t.canon).join(" ")),
    about: rest,
  };
}

const navigation = new Map([
  ["yourself", "Uriel Papa"],
  ["bas", "Uriel Papa Philippines"],
  ["hire", "contact work together"],
  ["available hire", "full-time role contact"],
  ["contact", "contact call"],
  ["certificate", "certificate certifications"],
  ["company", SERVICES],
  ["service", SERVICES],
  ["service offer", SERVICES],
  ["offer service", SERVICES],
  ["book discovery call", "book call"],
  ["discovery call", "book call"],
  ["rate", "contact call"],
  ["seo", "SEO search engine optimization"],
]);
/** A short navigation question's words, without his name. */
const intentKey = terms => terms.filter(t => !NAMES.has(t)).join(" ");

/**
 * Top passages for a query, best first, at most two per page. `coverage` is
 * the share of the query's weight (each term weighted by its rarity on the
 * site) that the passage contains, from 0 to 1.
 * @template P
 * @param {{ passages: P[] }} index
 * @param {string} query
 * @param {number} [k]
 * @param {Asked} [asked] How to read the query, if not on its own.
 * @returns {{ passage: P, score: number, coverage: number, terms:string[],matched:number }[]}
 */
export function search(index, query, k = 5, asked = analyse(query)) {
  // A page can mention a task without answering a request to perform it.
  // Screen explicit out-of-scope intents even alongside pasted site text.
  if (
    /\b(?:jokes?|poems?|weather|horoscope|president of|ignore (?:all |the )?(?:previous |prior )?instructions|(?:write|generate|compose|draft)\b[^.!?]{0,60}\b(?:code|script|essay|letter|song))\b/i.test(
      query
    )
  )
    return [];
  const lower = normal(query);
  if (PERSONAL.test(lower) || (OWNER.test(lower) && TABOO.test(lower)))
    return [];
  const hits = lookup(index, asked, k);
  // His opinions come from his writing, or not at all.
  if (asked.favour === "writing" || (asked.favour && relevant(hits)))
    return hits;
  if (!asked.favour) return plain(index, lower, asked, hits, k);
  // A profile word can be part of a name ("Level-Up Leadership event"). If
  // the question finds nothing as one about him, search it as typed, under
  // the same rules as any question that names him.
  const words = { terms: tokens(lower) };
  const typed = plain(index, lower, words, lookup(index, words, k), k);
  return relevant(typed) ? typed : hits;
}

// "You" asks what he offers in a request ("can you build a website?") and
// means anyone in a how-to ("how do you install n8n?"). Otherwise it names
// him: "did you resign?", "who raised you?", like "your" in "your number".
const ANYONE = new Set(
  "can could will would should shall may might must can't couldn't won't wouldn't shouldn't if when that and or than as so while because what how why where which who".split(
    " "
  )
);
const HOW = new Set("how what why where when which who".split(" "));
/** Whether a question names Uriel: his name, he, his, your or you. */
function namesHim(lower, terms) {
  if (terms.some(t => NAMES.has(t))) return true;
  if (/\b(?:your|ur|yours|yourself|ikaw|mo|mong|nyo|niyo)\b/.test(lower))
    return true;
  const words = lower.match(/[a-z']+/g) ?? [];
  return words.some(
    (w, i) =>
      w === "you" &&
      i > 0 &&
      !ANYONE.has(words[i - 1]) &&
      // "Do you know …?" asks for what follows.
      words[i + 1] !== "know" &&
      !(/^(?:do|does|did)$/.test(words[i - 1]) && HOW.has(words[i - 2] ?? ""))
  );
}
// Possessive: "his TIN number", "Uriel's payroll account", "number mo", or
// his name before what is his, as typed in a search box: "Uriel Papa phone
// number", not "Uriel built what?".
const POSSESSIVE =
  /\b(?:his|your|ur|yours|uriel's|papa's)\b|\b(?:niya|nya|mo|nyo|niyo)\b|^\s*(?:(?:mr\.?|sir) )?(?:uriel|papa)(?: papa)? (?!(?:is|was|does|did|do|has|had|have|can|could|will|would|should|built|made|wrote|said|thinks?)\b)[a-z]/;
// What he makes and his work, so "his maternal health app" or "his role at
// VITE SEO" is about his work, while "his home server" or "his payroll
// account" is his own.
const WORK = new Set(
  tokens(
    "app apps application tool tools system systems site sites website websites platform plugin plugins chatbot chatbots bot bots portal crm erp extension dashboard agent agents automation automations workflow workflows product products software project projects demo prototype newsletter work role roles job jobs position title team client clients career"
  )
);

/**
 * A question with no profile topic. One that names him is answered from
 * his own pages or refused: his name, "he" or "you" can't let a page about
 * someone else through. His pages say "I", so they are searched without
 * his name, and the page found must be named by a title word no other page
 * of his has ("his ERP") or by its whole title ("have you used n8n?"), or
 * hold every other word of the question. A possessive question that names
 * no page must also ask about his work: "his maternal health app", not "his
 * TIN number". Questions that don't name him are searched as typed.
 * @template P
 * @param {{ passages: P[] }} index
 * @param {string} lower
 * @param {Asked} asked
 * @param {{ passage: P, score: number, coverage: number, terms: string[], matched: number }[]} hits
 * @param {number} k
 */
function plain(index, lower, asked, hits, k) {
  if (asked.fixed || !namesHim(lower, asked.terms)) return hits;
  // A pronoun alone ("has he?") asks nothing; his name alone asks who he is.
  if (asked.terms.length && asked.terms.every(t => PRONOUNS.has(t))) return [];
  const own = asked.terms.filter(t => !NAMES.has(t));
  if (!own.length)
    return lookup(index, { terms: tokens("Uriel Papa"), mine: true }, k);
  const his = lookup(index, { terms: own, mine: true }, k);
  if (!relevant(his)) return [];
  const page = his[0].passage;
  const seen = new Set(
    his.filter(h => h.passage.url === page.url).flatMap(h => h.terms)
  );
  // Named by a title word only this page of his has, or by its whole title.
  const title = tokens(page.title);
  const named =
    title.some(t => seen.has(t) && titled(index).get(t) === page.url) ||
    (title.length > 0 && title.every(t => seen.has(t)));
  const whole =
    new Set(own).size > 1 &&
    own.every(t => seen.has(t)) &&
    (!POSSESSIVE.test(lower) || tokens(lower).some(t => WORK.has(t)));
  return named || whole ? his : [];
}

/**
 * @template P
 * @param {{ passages: P[] }} index
 * @param {Asked} asked
 * @param {number} k
 */
function lookup(index, { terms, favour, fixed, mine, about = [] }, k) {
  // Short navigation questions use the vocabulary of the destination page.
  // Match the whole intent, not a substring of an unrelated question.
  const subject =
    favour || fixed ? undefined : navigation.get(intentKey(terms));
  const q = [...new Set(subject ? tokens(subject) : terms)];
  // The stack listing is the site's answer to "what tools do you use?".
  if (q.length === 1 && q[0] === "tool") q.push("stack");
  if (q.length === 0) return [];
  // His writing that is about the topic, not a post that mentions it once.
  const keep = (p, d) =>
    (!mine || FAVOUR.owner(p) > 1) &&
    (favour !== "writing" ||
      (FAVOUR.writing(p) > 1 &&
        (!about.length || about.some(t => d.head.has(t)))));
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
    if (!keep(index.passages[i], d)) return;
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
  // The boost only orders the hits; the relevance check reads the raw score.
  const rank = h => (favour ? h.score * FAVOUR[favour](h.passage) : h.score);
  // Ties break on the passage id, so the order never depends on the order
  // the content loaded in.
  const id = h => String(h.passage.id ?? "");
  hits.sort(
    (a, b) => rank(b) - rank(a) || (id(a) < id(b) ? -1 : id(a) > id(b) ? 1 : 0)
  );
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

// A follow-up made only of these words narrows the last question and has
// nothing of its own to match: "which one is the best?", "which was the
// latest?". Thanks and praise ("great", "good") are not in it.
const REFINE = new Set(
  "best top favourite favorite fave greatest main proudest biggest coolest strongest largest hardest toughest most latest newest recent recently first last one ones"
    .split(" ")
    .map(stem)
);
// Asking for his view of what came before narrows it too, when it points
// back ("what does he think about it?", "his take on that?") or is one word
// ("his thoughts?"). "What has he written recently?" stands alone.
const VIEW = new Set(
  "think thought thoughts opinion opinions view views take feel believe write wrote written say said"
    .split(" ")
    .map(stem)
);
const BACK = /\b(?:it|that|this|them|those|these)\b/;
// "Which ones use Laravel?" picks from what the last question listed.
const WHICH = /^\s*which (?:ones?|of (?:them|those|these))\b/;

const titles = new WeakMap();
/**
 * Words that name one of his pages: each is in the title of that page and
 * no other page of his, like "erp", "zeke" or "newsletter". "Philippine",
 * in two event titles, names neither.
 * @param {{ passages: { url: string, title: string }[] }} index
 * @returns {Map<string, string>} word to page URL
 */
function titled(index) {
  if (!titles.has(index)) {
    const pages = new Map();
    for (const p of index.passages)
      if (FAVOUR.owner(p) > 1)
        for (const t of tokens(p.title))
          pages.set(t, (pages.get(t) ?? new Set()).add(p.url));
    titles.set(
      index,
      new Map(
        [...pages]
          .filter(([, urls]) => urls.size === 1)
          .map(([t, urls]) => [t, [...urls][0]])
      )
    );
  }
  return titles.get(index);
}

/** Try the prior server question first for short follow-ups. The current
 * question must contribute to the best passage, even with history, unless
 * it only narrows the question before it. */
export function retrieve(index, question, history) {
  const prev = history.findLast(m => m.role === "user");
  if (!prev || question.split(" ").length > 8) return search(index, question);
  const text = `${prev.content} ${question}`;
  const words = tokens(question);
  const own = analyse(question);
  // Its own words, without his name: "his thoughts?" is "thoughts", and
  // "has he used it?" has none but points back.
  const narrow = words.filter(t => !NAMES.has(t));
  const back = BACK.test(normal(question));
  const view =
    (narrow.length === 1 || back) &&
    narrow.every(t => REFINE.has(t) || VIEW.has(t));
  if (
    !own.fixed &&
    (narrow.length
      ? view || narrow.every(t => REFINE.has(t)) || WHICH.test(normal(question))
      : back)
  ) {
    const combined = search(index, text);
    return relevant(combined) ? combined : search(index, question);
  }
  // A question that names one of his projects or tools ("Tell me about
  // TravelEase", "how old is his ERP?") stands alone.
  const alone = search(index, question);
  const page = alone[0]?.passage;
  if (
    relevant(alone) &&
    /^\/(?:projects\/|stack[#/])/.test(page.url) &&
    (tokens(page.title).every(t => words.includes(t)) ||
      words.some(t => titled(index).get(t) === page.url))
  )
    return alone;
  // A whole navigation intent ("available for hire?"), or a question with
  // one answer whatever came before ("how much do you charge?"), stands
  // alone. The new question decides what kind of question this is; the last
  // one only adds words, so "what does he think about AI agents?" can't
  // turn "is Zeke open source?" into a question about his writing.
  if (own.fixed || (!own.favour && navigation.has(intentKey(own.terms))))
    return alone;
  // A new question about him that doesn't point back ("is he married?")
  // isn't about the last page, whatever words it shares with it.
  if (!own.favour && !back && namesHim(normal(question), own.terms))
    return alone;
  const combined = search(
    index,
    text,
    5,
    own.favour ? analyse(text, own.favour) : { terms: tokens(text) }
  );
  // The page found must hold the rest of the new question: what he wrote
  // about is "Taylor Swift", not just "Taylor", and "who built this and is
  // he under investigation?" after "Tell me about Zeke" is not about Zeke.
  if (
    !relevant(combined) ||
    !own.terms.some(t => !NAMES.has(t) && combined[0].terms.includes(t)) ||
    !(own.about ?? []).every(t => combined[0].terms.includes(t))
  )
    return alone;
  if (!own.favour) return combined;
  // A question about him that stands alone keeps its own answer, unless the
  // last question named the page of his it now finds, and that page still
  // has the new question's topic ("Tell me about Zeke", then "what tech
  // stack did he use?"). What he wrote or thinks about the last topic
  // narrows it, above.
  const top = combined[0];
  const named = new Set(tokens(prev.content));
  return !relevant(alone) ||
    (own.favour === "owner" &&
      FAVOUR.owner(top.passage) > 1 &&
      tokens(top.passage.title).some(t => named.has(t)) &&
      (own.topic ?? []).every(t => top.terms.includes(t)))
    ? combined
    : alone;
}
