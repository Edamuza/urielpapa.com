import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const widget = readFileSync(
  new URL("../src/components/chat/ChatWidget.astro", import.meta.url),
  "utf8"
).replace(/<!--[\s\S]*?-->/g, "");

const styles = {
  "ChatWidget.astro": [...widget.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)]
    .map(([, css]) => css)
    .join("\n"),
  "chat-orb.css": readFileSync(
    new URL("../src/scripts/chat-orb.css", import.meta.url),
    "utf8"
  ),
};

// Track rule ancestry so a nearby media query cannot count as a guard.
function cssRules(css) {
  const blocks = [];
  const keyframes = [];
  const declarations = [];
  const uncommented = css.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const [, body, delimiter] of uncommented.matchAll(/([^{};]*)([{};])/g)) {
    const text = body.trim();
    if (delimiter === "{") {
      const name = /^@(?:-webkit-)?keyframes\s+([\w-]+)$/i.exec(text)?.[1];
      if (name) keyframes.push({ name, blocks: [...blocks] });
      blocks.push(text.replace(/\s+/g, " "));
      continue;
    }
    const declaration = /^([\w-]+)\s*:\s*([\s\S]+)$/.exec(text);
    if (declaration && blocks.length) {
      const [, property, value] = declaration;
      declarations.push({ property, value, blocks: [...blocks] });
    }
    if (delimiter === "}") blocks.pop();
  }
  return { declarations, keyframes };
}

const cssByFile = Object.entries(styles).map(([file, css]) => ({
  file,
  ...cssRules(css),
}));

test("chat uses flat fills and neutral shadows", () => {
  const gradient = /\b(?:radial|conic|linear)-gradient\s*\(/i;
  const neutralColor = /\b(?:black|white|gr[ae]y|transparent)\b/gi;
  const neutralHex =
    /#(?:([\da-f])\1\1[\da-f]?|([\da-f]{2})\2\2(?:[\da-f]{2})?)\b/gi;
  const neutralRgb =
    /\brgba?\(\s*([\d.]+%?)(?:\s*,\s*|\s+)\1(?:\s*,\s*|\s+)\1(?:\s*[,/]\s*[\d.]+%?)?\s*\)/gi;
  const neutralToken =
    /var\(\s*--(?:background|foreground|border|control-border|muted|muted-foreground)\s*\)/gi;
  for (const { file, declarations } of cssByFile) {
    for (const { property, value } of declarations) {
      assert.doesNotMatch(value, gradient, `${file}: ${property}: ${value}`);
      if (property !== "box-shadow") continue;
      // Require an explicit neutral color. Unspecified colors use currentColor.
      const shadows = value
        .replace(/\s*!important$/i, "")
        .replace(neutralRgb, "black")
        .split(",");
      assert.ok(
        shadows.every(shadow => {
          if (shadow === "none") return true;
          const geometry = shadow
            .replace(neutralToken, "")
            .replace(neutralHex, "")
            .replace(neutralColor, "");
          return (
            geometry !== shadow &&
            /^\s*(?:inset\b|-?(?:\d*\.)?\d+(?:px|rem|em)?\b|\s)+$/i.test(
              geometry
            )
          );
        }),
        `${file}: box-shadow: ${value}`
      );
    }
  }
});

test("chat uses only square, 12px and pill corners", () => {
  const radius = /^(?:0|12px|999px)$/;
  for (const { file, declarations } of cssByFile) {
    const tokens = new Set(["--radius-xl"]); // Tailwind's 12px radius at 1rem = 16px.
    for (const { property, value } of declarations) {
      if (property.startsWith("--") && radius.test(value)) tokens.add(property);
    }
    for (const { property, value } of declarations) {
      if (tokens.has(property) && !radius.test(value)) tokens.delete(property);
    }
    for (const { property, value } of declarations) {
      if (!/^border(?:-[\w-]+)?-radius$/.test(property)) continue;
      const resolved = value
        .replace(
          /var\(\s*(--[\w-]+)\s*(?:,\s*(0|12px|999px)\s*)?\)/g,
          (reference, name) => (tokens.has(name) ? "12px" : reference)
        )
        .replace(/\s*!important$/i, "");
      assert.ok(
        resolved.split(/[\s/]+/).every(part => radius.test(part)),
        `${file}: ${property}: ${value}`
      );
    }
  }
});

test("chat keyframe animations respect prefers-reduced-motion", () => {
  const noPreference =
    /^@media\s*\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)$/i;
  const reduce = /^@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)$/i;
  const animationRules = cssByFile.map(({ file, declarations, keyframes }) => ({
    file,
    keyframes,
    animations: declarations.filter(({ property }) =>
      /^(?:-webkit-)?animation(?:-name)?$/.test(property)
    ),
  }));
  const mentionedNames = new Set(
    animationRules.flatMap(({ animations }) =>
      animations.flatMap(({ value }) => value.match(/[\w-]+/g) ?? [])
    )
  );
  for (const { file, keyframes, animations } of animationRules) {
    for (const { name, blocks } of keyframes) {
      assert.ok(
        blocks.some(block => noPreference.test(block)) ||
          mentionedNames.has(name),
        `${file}: @keyframes ${name} needs a reduced-motion guard or a guarded animation rule`
      );
    }
    for (const [index, { property, value, blocks }] of animations.entries()) {
      if (
        /^none(?:\s*!important)?$/i.test(value) ||
        blocks.some(block => noPreference.test(block))
      )
        continue;

      const disabledInReducedMotion = animations
        .slice(index + 1)
        .some(
          rule =>
            rule.blocks.some(block => reduce.test(block)) &&
            rule.blocks.filter(block => !reduce.test(block)).join("\n") ===
              blocks.join("\n") &&
            rule.property.startsWith("-webkit-") ===
              property.startsWith("-webkit-") &&
            /^none(?:\s*!important)?$/i.test(rule.value) &&
            (!/!important$/i.test(value) || /!important$/i.test(rule.value))
        );
      assert.ok(
        disabledInReducedMotion,
        `${file}: ${blocks.at(-1)} uses ${property}: ${value}`
      );
    }
  }
});

test("chat preserves its indexing and replay masks and its noscript message", () => {
  const panel = widget.match(/<Panel\b[^>]*>/)?.[0];
  assert.ok(panel, "chat panel is present");
  assert.match(panel, /\sdata-pagefind-ignore(?=\s|=|>)/);
  assert.match(panel, /\sdata-clarity-mask\s*=\s*["']true["']/);
  assert.match(widget, /<noscript\b[^>]*>\s*[^\s<][^<]*<\/noscript\s*>/i);
});

test("the chat launcher has visible text or an explicit accessible name", () => {
  const launcher = [
    ...widget.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button\s*>/g),
  ].find(([, attributes]) => /\sid\s*=\s*["']chat-open["']/.test(attributes));
  assert.ok(launcher, "chat-open button is present");
  const [, attributes, content] = launcher;
  const [, doubleQuotedLabel, singleQuotedLabel] =
    /\saria-label\s*=\s*(?:"([^"]*)"|'([^']*)')/.exec(attributes) ?? [];
  assert.ok(
    (doubleQuotedLabel ?? singleQuotedLabel)?.trim() ||
      content.replace(/<[^>]*>/g, "").trim(),
    "chat-open needs button text or a non-empty aria-label"
  );
});
