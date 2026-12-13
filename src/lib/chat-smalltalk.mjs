import { nameReply, normalizeChat, withoutGreeting } from "./chat-name.mjs";

const invite = "What would you like to know about my work?";

/** Match a complete conversational turn, never a keyword in a question. */
export function smallTalk(raw, name = "", voice = false) {
  const text = normalizeChat(raw)
    .toLowerCase()
    .replace(/[.,!?:;…]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(?: po| um| uh| please)+$/, "");
  const address = name ? `, ${name}` : "";
  // If the entire turn consists of greetings/fillers, retain the last
  // greeting or acknowledgment instead of stripping it along with the rest.
  const core =
    withoutGreeting(text) ||
    text.replace(
      /^(?:(?:oh|um|uh|well|okay|so|yes|yeah|sure|po|hi|hello|hey) )+(?=hi\b|hello\b|hey\b|good\b|kumusta\b|okay\b)/,
      ""
    );
  if (
    /^(?:hi(?: there)?|hello|hey|good (?:morning|afternoon|evening)|kumusta)$/.test(
      core
    )
  )
    return `Hi${address}. ${invite}`;
  if (
    /^(?:thanks(?: a lot)?|thank you(?: very much)?|(?:maraming )?salamat)$/.test(
      core
    )
  )
    return `You're welcome${address}.`;
  if (/^(?:bye|goodbye|paalam)$/.test(core)) return `Goodbye${address}.`;
  if (
    /^(?:can you hear me|are you there|naririnig mo (?:po )?ba ako|nandiyan ka ba)$/.test(
      core
    )
  )
    return `Yes, ${voice ? "I can hear you" : "I'm here"}${address}. ${invite}`;
  if (/^(?:how are you|kumusta (?:po )?(?:ka|kayo))$/.test(core))
    return `I'm ready to help${address}. ${invite}`;
  if (
    /^(?:who are you|what are you|are you (?:(?:a|an) )?(?:bot|ai|human|real)|sino ka|ano ka|(?:bot|ai|tao) ka ba)$/.test(
      core
    )
  )
    return `I'm an AI assistant on Uriel's website${address}. I answer from his pages, so I may miss things. You can book a call to talk with him.`;
  if (
    /^(?:what can you do|help|ano(?:ng| ang) kaya mong gawin|tulong)$/.test(
      core
    )
  )
    return `I can help${address}. Ask me about projects, services, writing on AI, automation, SEO, websites or booking a call.`;
  if (/^(?:ok|okay|cool|nice|great|wow|sige)$/.test(core))
    return `Okay${address}. ${invite}`;
  return null;
}

/** @returns {{name?:string,reply:string}|{name?:string,question:string}} */
export function localTurn(text, visitor = "", voice = false, forName = false) {
  const reply = smallTalk(text, visitor, voice);
  if (reply) return { reply };
  const parsed = nameReply(text, forName);
  if (parsed.name) {
    const { name, question } = parsed;
    if (!question)
      return { name, reply: `Nice to meet you, ${name}. ${invite}` };
    const follow = smallTalk(question, name, voice);
    return follow ? { name, reply: follow } : { name, question };
  }
  if (forName && !parsed.question)
    return { reply: "No problem. What would you like to know?" };
  return { question: parsed.question || text };
}
