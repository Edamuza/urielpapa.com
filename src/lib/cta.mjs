// The site's one call to action is "Book a call" (GLOSSARY.md). The old label,
// "Work with me", must not come back on any page: scripts/check-html.mjs runs
// this over every built page.

import { plain } from "../utils/linkTitles.mjs";

const LINK = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
const OLD_LABEL = /^work with me\b/i;

/**
 * Links in a page whose visible text is the retired "Work with me" label.
 * @param {string} html
 * @returns {{ href: string, text: string }[]}
 */
export function retiredCtaLinks(html) {
  return [...html.matchAll(LINK)]
    .map(([, attrs, inner]) => ({
      href:
        /\shref=(?:"([^"]*)"|'([^']*)')/i.exec(attrs)?.slice(1).find(Boolean) ??
        "",
      text: plain(inner),
    }))
    .filter(link => OLD_LABEL.test(link.text));
}
