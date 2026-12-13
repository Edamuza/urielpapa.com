import { question, refusal, validName } from "./chat-valid-name.mjs";
export { validName };

// Keep a real question intact (especially the question mark) for the API.
export const normalizeChat = raw =>
  raw.normalize("NFKC").replace(/[’‘]/g, "'").trim().replace(/\s+/g, " ");
export const withoutGreeting = text =>
  text.replace(
    /^(?:(?:hi(?: there)?|hello|hey|good (?:morning|afternoon|evening)|kumusta(?! (?:po )?(?:ka|kayo)\b)|oh|um|uh|well|okay|so|yes|yeah|sure|po)\b[\s,!.?:;-]*)+/i,
    ""
  );
const trimFillers = text =>
  text
    .replace(/[\s,.!?:;]+$/g, "")
    .replace(
      /(?:[\s,.!?:;]+(?:po|um|uh|okay|yeah|yes|sure|well|oh|so))+$/i,
      ""
    );
const strongIntro =
  /\b((?:i want to tell you (?:that )?)?my name(?: is|'s)|name's|(?:you can )?call me|ako (?:po )?si|ako'y|(?:ang )?pangalan ko ay)\s+/i;
const weakIntro = /\b(i'?m|i am|this is|it's|si)\s+/i;
const notName =
  /^(?:the|a|an|i|me|your|you|my|it|this|that|we|back|tomorrow|today|later|now|please|hi|hey|hello|thanks|thank|salamat|help|no|yes|po|ok|okay|what|who|where|when|which|why|are|will|would|could|should|tell|show|book|ai|seo|automation|websites?|projects?|services?|pricing|contact|cost|prices?|n8n|business|web|about|how|and|or|for|on|to|in|at|with|interested in|looking for)\b/i;
const nonNameState =
  /^(?:interested|looking|from|here|fine|good|new|curious|trying|wondering|not|just|also|building|running|working|starting|planning|happy|glad|sorry|back|ready|great|nice|cool|wow|doing|very|really|busy|well|available|thinking|asking|learning|using|having|going|want|need|like|unable|sure|unsure|confused|stuck|testing|only|still|currently|based|seeking|hiring|excited|free|important|awesome|amazing|useful|helpful|wrong|right|true|false)\b/i;
// Speech recognition often omits the comma between a name and a question.
const boundary =
  /\s*[,;:.!?]+\s*|\s+(?:and )?(?=(?:what|who|how|where|when|which|why|is|are|do|does|did|can|could|would|will|should|tell|show|help|paano|ano|magkano|sino|saan|mayroon|i)\b)/i;

/** @returns {{name?:string,question?:string}} */
export function nameReply(raw, forName = false) {
  const text = withoutGreeting(normalizeChat(raw));
  const pass = { question: text || raw };
  const clean = trimFillers(text);
  if (!text || refusal.test(clean)) return {};
  if (text.split(" ").length > 12) return pass;
  const suffix = /\s+ang pangalan ko\b/i.exec(clean);
  const strong = strongIntro.exec(text);
  const match = strong ?? weakIntro.exec(text);
  if (!match && !suffix) {
    if (
      !forName ||
      text.includes("?") ||
      question.test(text) ||
      notName.test(clean) ||
      nonNameState.test(clean)
    )
      return pass;
    const bare = clean
      .replace(/<[^>]*>/g, "")
      .replace(/\p{Extended_Pictographic}/gu, "")
      .trim()
      .replace(/ +/g, " ");
    if (/\b(?:ignore|instructions?|prompt|system)\b/i.test(bare)) return {};
    if (bare.split(" ").length > 2 || /\d/.test(bare)) return pass;
    const name = validName(bare);
    return name ? { name } : {};
  }
  if (match && /^(?:it's|si)$/i.test(match[1]) && !forName) return pass;
  let candidate, rest;
  if (suffix) {
    candidate = clean.slice(0, suffix.index);
    rest = text.slice(suffix.index + suffix[0].length);
  } else if (match) {
    const before = text.slice(0, match.index).trim();
    // “Can you call me back?” isn't an introduction. A complete question
    // before the introduction is still a question we should answer.
    if (question.test(before) && !before.endsWith("?")) return pass;
    const after = text.slice(match.index + match[0].length);
    const split = boundary.exec(trimFillers(after));
    candidate = split ? after.slice(0, split.index) : after;
    rest = split ? after.slice(split.index + split[0].length) : "";
    if (before.endsWith("?")) rest = `${before} ${rest}`.trim();
  } else return pass;
  const name = validName(trimFillers(candidate));
  if (
    !name ||
    notName.test(name) ||
    (!strong && !suffix && nonNameState.test(name))
  )
    return pass;
  const remaining = rest.replace(/^[\s,.!?:;]+(?:and )?/i, "").trim();
  return remaining && withoutGreeting(remaining)
    ? { name, question: remaining }
    : { name };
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
