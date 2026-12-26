import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

function source(path) {
  const text = readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
  return ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
}

function findNodes(root, matches) {
  const found = [];
  function visit(node) {
    if (matches(node)) found.push(node);
    ts.forEachChild(node, visit);
  }
  visit(root);
  return found;
}

function one(root, matches, description) {
  const found = findNodes(root, matches);
  assert.equal(found.length, 1, description);
  return found[0];
}

const compact = node => node.getText().replace(/\s+/g, "");
const calls = (node, name) =>
  ts.isCallExpression(node) && compact(node.expression) === name;

function callsInGesture(fn, name) {
  const call = one(fn.body, node => calls(node, name), `call to ${name}`);
  const enclosingFunction = node =>
    ts.findAncestor(node.parent, ts.isFunctionLike);
  assert.ok(enclosingFunction(call) === fn, `${name} must run in the gesture`);
  const earlierAwaits = findNodes(
    fn.body,
    node =>
      ts.isAwaitExpression(node) &&
      node.getStart() < call.getStart() &&
      enclosingFunction(node) === fn
  );
  assert.equal(earlierAwaits.length, 0, `${name} must run before await`);
  return call;
}

function micClick(node) {
  return (
    calls(node, "mic.addEventListener") &&
    node.arguments.length >= 2 &&
    ts.isStringLiteral(node.arguments[0]) &&
    node.arguments[0].text === "click"
  );
}

test("the microphone click unlocks and starts recognition in the same gesture", () => {
  const chat = source("scripts/chat.ts");
  const orb = source("scripts/chat-orb.ts");
  const binding = one(chat, micClick, "mic has a click handler");
  const handler = binding.arguments[1];
  assert.ok(ts.isArrowFunction(handler) || ts.isFunctionExpression(handler));
  callsInGesture(handler, "orb.start");

  // Follow the call through the orb so an await moved into a helper is caught.
  const orbFunction = name =>
    one(
      orb,
      node => ts.isFunctionDeclaration(node) && node.name?.text === name,
      name
    );
  callsInGesture(orbFunction("start"), "move");
  const move = orbFunction("move");
  const unlock = callsInGesture(move, "chat.voice.unlock");
  const listen = callsInGesture(move, "listen");
  assert.ok(unlock.getStart() < listen.getStart(), "unlock before listening");
  callsInGesture(orbFunction("listen"), "chat.voice.listen");
});

function conjuncts(expression) {
  if (ts.isParenthesizedExpression(expression))
    return conjuncts(expression.expression);
  if (
    ts.isBinaryExpression(expression) &&
    expression.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
  )
    return [...conjuncts(expression.left), ...conjuncts(expression.right)];
  return [expression];
}

function guardMock(node) {
  const conditions = [];
  for (let child = node; child.parent; child = child.parent) {
    const parent = child.parent;
    if (ts.isIfStatement(parent) && parent.thenStatement === child)
      conditions.push(...conjuncts(parent.expression));
  }
  const mockEnabled = condition => {
    if (
      !ts.isBinaryExpression(condition) ||
      condition.operatorToken.kind !== ts.SyntaxKind.EqualsEqualsEqualsToken
    )
      return false;
    return [
      [condition.left, condition.right],
      [condition.right, condition.left],
    ].some(
      ([flag, value]) =>
        compact(flag) === "process.env.CHAT_MOCK" &&
        ts.isStringLiteral(value) &&
        value.text === "1"
    );
  };
  assert.ok(
    conditions.some(condition => compact(condition) === "import.meta.env.DEV"),
    `${node.getText()} requires Astro DEV`
  );
  assert.ok(
    conditions.some(mockEnabled),
    `${node.getText()} requires CHAT_MOCK === "1"`
  );
}

test("both chat API handlers guard their mock paths with DEV and CHAT_MOCK=1", () => {
  for (const [file, mock] of [
    ["chat.ts", "mockChat"],
    ["chat-session.ts", "mockSession"],
  ]) {
    const api = source(`pages/api/${file}`);
    guardMock(
      one(
        api,
        node =>
          ts.isCallExpression(node) &&
          node.expression.kind === ts.SyntaxKind.ImportKeyword &&
          node.arguments.length > 0 &&
          ts.isStringLiteral(node.arguments[0]) &&
          node.arguments[0].text === "@/lib/chat/mock",
        `${file} mock import`
      )
    );
    guardMock(one(api, node => calls(node, mock), `${file} mock call`));

    if (mock === "mockSession") {
      // GET advertises the dev-only session even when real services are absent.
      guardMock(
        one(
          api,
          node =>
            ts.isPropertyAssignment(node) &&
            node.name.getText() === "enabled" &&
            node.initializer.kind === ts.SyntaxKind.TrueKeyword,
          "mock session availability"
        )
      );
    }
  }
});
