// The homepage "How I work" board: its five stages (Grill, Spec, Design,
// Test, Review; Uriel, 11 Dec 2026), the card each stage
// shows, who works on each line, and where the board is at any moment of
// its animation. Plain JavaScript with no DOM, so the component
// (src/components/HowIWork.astro) and the tests (tests/how-i-work.test.mjs)
// share it. The component only draws whatever position this file returns.
//
// The animation is one timeline that plays by itself: for each stage after
// the first, the card slides into its column; then that stage's lines
// appear one beat at a time, each written by me or by one of the AI agents,
// whose cursors move over the card while they work.

/** Who works on the card. Their cursors carry these names. */
export const ACTORS = {
  uriel: "Uriel",
  agent1: "Agent 1",
  agent2: "Agent 2",
  agent3: "Agent 3",
  agent4: "Agent 4",
};

/**
 * One line on the card. It shows from beat `at` of its stage onward, written
 * by `by` (no one for lines that arrive with the card or come from the
 * client). `crew` are more agents working on the same line at the same
 * time (a second pair of hands: checking, drafting alongside), so several
 * cursors build each stage together. `mark` highlights the line from that
 * beat on, done by `markBy`. `carry` marks a line repeated from the
 * previous stage (what it hands over): it hides when the columns sit side
 * by side, since the line is right there in the column before.
 * @typedef {{ kind: "request" | "question" | "answer" | "problem" | "spec"
 *   | "ticket" | "test" | "fail" | "code" | "pass" | "note" | "check"
 *   | "signoff" | "context" | "design", label?: string, text: string, at: number,
 *   by?: keyof typeof ACTORS, crew?: (keyof typeof ACTORS)[], mark?: number,
 *   carry?: boolean,
 *   markBy?: keyof typeof ACTORS }} CardItem
 */

/**
 * @typedef {{ id: string, column: string, title: string, description: string,
 *   chip: string, items: CardItem[], beats: number[] }} Stage
 */

/** The feature the card follows through every stage. */
export const FEATURE = "Answer from our own documents";

/**
 * The five stages, in order. `beats[b]` is how long beat b stays on screen,
 * in milliseconds; lines with more to read get longer.
 * @type {Stage[]}
 */
export const STAGES = [
  {
    id: "grill",
    column: "Grill",
    title: "Find the real problem",
    description:
      'You say "add an AI chatbot." I keep asking why until we both find the real problem.',
    chip: "Business Analysis",
    items: [
      {
        kind: "request",
        label: "Request",
        text: "Add an AI chatbot to our help page.",
        at: 0,
      },
      {
        kind: "question",
        label: "I ask",
        text: "What should it do when it doesn't know the answer?",
        at: 1,
        by: "uriel",
      },
      {
        kind: "answer",
        label: "They say",
        text: "Last time, a bot made up a refund policy.",
        at: 2,
      },
      {
        kind: "problem",
        label: "Real problem",
        text: "Answers must come from our documents, or it says it doesn't know.",
        at: 3,
        by: "uriel",
      },
    ],
    beats: [1200, 1700, 1500, 2100],
  },
  {
    id: "spec",
    column: "Spec",
    title: "Write down what we'll build",
    description:
      "I write down the goal, the limits and how we'll know it works. No technical brief needed.",
    chip: "Spec-Driven Development",
    items: [
      {
        kind: "context",
        carry: true,
        label: "Problem",
        text: "Answers must come from our documents, or it says it doesn't know.",
        at: 0,
      },
      {
        kind: "spec",
        label: "Goal",
        text: "Answer from the policy documents and show the source.",
        at: 1,
        by: "agent1",
        crew: ["agent3"],
      },
      {
        kind: "spec",
        label: "Limit",
        text: "No source found, no answer.",
        at: 2,
        by: "agent2",
        crew: ["agent4"],
      },
      {
        kind: "spec",
        label: "Done when",
        text: "Every answer links to the page it came from.",
        at: 3,
        by: "uriel",
      },
    ],
    beats: [1100, 1300, 1300, 2100],
  },
  {
    id: "design",
    column: "Design",
    title: "Design the fix",
    description:
      "What solves the real problem, how it works, and what it's built with.",
    chip: "System design",
    items: [
      {
        kind: "context",
        carry: true,
        label: "Done when",
        text: "Every answer links to the page it came from.",
        at: 0,
      },
      {
        kind: "design",
        label: "Solution",
        text: "The AI only answers from our own policy pages.",
        at: 1,
        by: "agent1",
        crew: ["agent4"],
      },
      {
        kind: "design",
        label: "How",
        text: "Embed page chunks; under a 0.75 match score, it refuses.",
        at: 2,
        by: "agent2",
        crew: ["agent3"],
      },
      {
        kind: "design",
        label: "Built with",
        text: "Postgres + pgvector search, citations on every answer.",
        at: 3,
        by: "uriel",
      },
    ],
    beats: [1100, 1500, 1500, 2100],
  },
  {
    id: "test",
    column: "Test",
    title: "Test first, then build",
    description:
      "One AI agent writes a check that fails. The other writes code until it passes.",
    chip: "Test-Driven Development",
    items: [
      {
        kind: "test",
        label: "Test",
        text: "A question the documents don't answer.",
        at: 0,
        by: "agent2",
      },
      {
        kind: "fail",
        label: "Fail",
        text: "it made up a refund rule",
        at: 1,
        by: "agent2",
        crew: ["agent3"],
      },
      {
        kind: "code",
        label: "Code",
        text: "Refuse when nothing relevant is found",
        at: 2,
        by: "agent1",
        crew: ["agent4"],
      },
      {
        kind: "pass",
        label: "Pass",
        text: "said it doesn't know",
        at: 3,
        by: "agent2",
        crew: ["agent3"],
      },
    ],
    beats: [1300, 1500, 1500, 2000],
  },
  {
    id: "review",
    column: "Review",
    title: "I check every change",
    description:
      "The agents write the code. Nothing goes live until I've read it and said yes.",
    chip: "Human-in-the-loop",
    items: [
      {
        kind: "context",
        label: "Reviewing",
        text: "The search code and its tests",
        at: 0,
      },
      {
        kind: "note",
        label: "Uriel",
        text: "Leave out old versions of a policy when searching.",
        at: 1,
        by: "uriel",
      },
      { kind: "check", text: "Works as we agreed", at: 2, by: "uriel" },
      {
        kind: "check",
        text: "Every answer shows its source",
        at: 3,
        by: "uriel",
      },
      { kind: "signoff", text: "Approved to ship", at: 4, by: "uriel" },
    ],
    // The sign-off holds a while before the board stops.
    beats: [1100, 1700, 1200, 1200, 1800],
  },
];

/**
 * Other problems the same board can walk through. Each has the same lines
 * as STAGES (same kinds, beats and people), only the words change, so the
 * timeline and the cursors stay identical. `lines[stage][item]` replaces
 * STAGES[stage].items[item].text; `ask` is the request in the Grill
 * stage's explanation. All are made-up scenarios, not client work.
 * @typedef {{ id: string, label: string, feature: string, ask: string,
 *   lines: string[][] }} Example
 */

/** @type {Example} */
const DEFAULT = {
  id: "rag",
  label: "AI chatbot (RAG)",
  feature: FEATURE,
  ask: "add an AI chatbot",
  lines: STAGES.map(s => s.items.map(i => i.text)),
};

/** @type {Example[]} */
export const EXAMPLES = [
  DEFAULT,
  {
    id: "load-balancer",
    label: "Load balancer",
    feature: "Keep the shop up on sale days",
    ask: "get us a bigger server",
    lines: [
      [
        "Get us a bigger server.",
        "When does the site go down?",
        "Every payday sale, when traffic jumps.",
        "One server can't take sale-day traffic, and if it fails, everything stops.",
      ],
      [
        "One server can't take sale-day traffic, and if it fails, everything stops.",
        "Spread traffic across two or more servers.",
        "Checkouts in progress must not drop.",
        "If one server fails, the shop stays up.",
      ],
      [
        "If one server fails, the shop stays up.",
        "Two servers behind a load balancer, no single point of failure.",
        "Health check every 5s; a failing server leaves the rotation.",
        "Nginx in front, Redis for carts and logins.",
      ],
      [
        "Shut down one server during a checkout.",
        "the checkout was lost",
        "Keep sessions in a shared store",
        "checkout finished on the other server",
      ],
      [
        "The server setup and its tests",
        "Make Redis redundant too, or it becomes the new weak spot.",
        "Works as we agreed",
        "A failed server stops getting traffic",
        "Approved to ship",
      ],
    ],
  },
  {
    id: "api",
    label: "Courier API",
    feature: "Send orders to the courier",
    ask: "make our shop talk to the courier",
    lines: [
      [
        "Make our shop talk to the courier.",
        "What do you do by hand today?",
        "We copy every order into the courier's website.",
        "Staff retype every order, and typos send parcels to the wrong address.",
      ],
      [
        "Staff retype every order, and typos send parcels to the wrong address.",
        "Send each paid order to the courier's API.",
        "Never book the same order twice.",
        "A paid order gets a tracking number by itself.",
      ],
      [
        "A paid order gets a tracking number by itself.",
        "Paid orders join a queue that books the courier for us.",
        "Retries back off; the order number is the idempotency key.",
        "Laravel queue worker, courier REST API, key in server env.",
      ],
      [
        "The same order is sent twice.",
        "two pickups were booked",
        "Use the order number as a one-time key",
        "one pickup booked",
      ],
      [
        "The queue worker and its tests",
        "Alert us when an order still fails after 3 retries.",
        "Works as we agreed",
        "The API key stays on the server",
        "Approved to ship",
      ],
    ],
  },
];

/** The Grill stage's explanation for an example. */
export const askLine = (/** @type {Example} */ ex) =>
  `You say "${ex.ask}." I keep asking why until we both find the real problem.`;

/**
 * What a finished stage leaves behind in its column once the card moves on,
 * so the board fills up as the request travels: the stage's chip and its key
 * line. The last stage leaves nothing (the card stays there).
 */
const STUB_KIND = {
  grill: "problem",
  spec: "spec",
  design: "design",
  test: "pass",
};

/** @returns {{ chip: string, label: string, text: string } | null} */
export const stubOf = stage => {
  const s = STAGES[stage];
  const kind = STUB_KIND[/** @type {keyof typeof STUB_KIND} */ (s.id)];
  if (!kind) return null;
  const lines = s.items.filter(i => i.kind === kind);
  // A plan's last line says when it's done; a design's first is the solution.
  const item = kind === "spec" ? lines[lines.length - 1] : lines[0];
  return { chip: s.chip, label: item.label ?? "", text: item.text };
};

// Desktop: spread each lane's unique lines over the same time window.
// Repeated context is hidden at this width, so it must not cost a beat.
const owners = ["agent1", "agent2", "agent3", "agent4", "uriel"];
const lanes = STAGES.map(({ items }, i) => ({
  actor: owners[i],
  beats: items.filter(item => !item.carry).map(item => item.at),
}));
export const PARALLEL_DURATION = 8000;

/** @param {number} ms */
export function parallelAt(ms) {
  const progress = Math.max(0, Math.min(1, ms / PARALLEL_DURATION));
  return lanes.map(({ actor, beats }) => ({
    actor,
    beat: beats[
      Math.min(beats.length - 1, Math.floor(progress * beats.length))
    ],
  }));
}

/** The card's slide into the next column, in milliseconds. */
export const TRAVEL = 750;

/** How many beats a stage has. */
export const beatCount = stage => STAGES[stage].beats.length;

/** The beat that shows a stage's whole card. */
export const lastBeat = stage => beatCount(stage) - 1;

/**
 * The timeline, built once: every stage's slide (none for the first) and
 * beats, as [from, to) ranges in milliseconds.
 */
const TIMELINE = (() => {
  const steps = [];
  let at = 0;
  STAGES.forEach((s, stage) => {
    if (stage > 0) {
      steps.push({ stage, beat: -1, from: at, to: (at += TRAVEL) });
    }
    s.beats.forEach((ms, beat) => {
      steps.push({ stage, beat, from: at, to: (at += ms) });
    });
  });
  return steps;
})();

/** How long the whole animation runs, in milliseconds. */
export const DURATION = TIMELINE[TIMELINE.length - 1].to;

/** Slow at both ends, like a hand moving a card. */
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

const clampStage = n =>
  Math.min(Math.max(Math.trunc(n) || 0, 0), STAGES.length - 1);

/**
 * Where the board is, some milliseconds into the animation.
 * - stage, beat: what the counter, copy, column and card show.
 * - pos: the card's column as a number; between two columns while it slides.
 * While the card slides into a stage, it still shows the previous stage
 * complete: everything switches together when it lands.
 * @param {number} ms
 * @returns {{ stage: number, beat: number, pos: number }}
 */
export function positionAt(ms) {
  const t = Math.min(Math.max(Number(ms) || 0, 0), DURATION);
  const step =
    TIMELINE.find(s => t >= s.from && t < s.to) ??
    TIMELINE[TIMELINE.length - 1];
  if (step.beat === -1) {
    const prev = step.stage - 1;
    const k = ease((t - step.from) / (step.to - step.from));
    return { stage: prev, beat: lastBeat(prev), pos: prev + k };
  }
  return { stage: step.stage, beat: step.beat, pos: step.stage };
}

/**
 * The moment a stage shows complete: the middle of its last beat. Picking a
 * stage jumps here.
 * @param {number} stage
 * @returns {number}
 */
export function completeAt(stage) {
  const s = clampStage(stage);
  const step = TIMELINE.find(t => t.stage === s && t.beat === lastBeat(s));
  return (step.from + step.to) / 2;
}

/**
 * The moment a stage starts: when the card leaves for its column (0 for the
 * first). Play after a pick replays that stage from here.
 * @param {number} stage
 * @returns {number}
 */
export function startOf(stage) {
  const s = clampStage(stage);
  return TIMELINE.find(t => t.stage === s).from;
}

/**
 * Every cursor on the card at a stage and beat: who, and which line they
 * are working on. A cursor arrives on the beat its line appears and leaves
 * one beat after its last line in the stage.
 * @param {number} stage
 * @param {number} beat
 * @returns {{ actor: keyof typeof ACTORS, item: number }[]}
 */
export function cursorsAt(stage, beat) {
  const work = STAGES[stage].items.flatMap((it, item) => [
    ...(it.by ? [{ actor: it.by, item, at: it.at }] : []),
    ...(it.crew ?? []).map(actor => ({ actor, item, at: it.at })),
    ...(it.markBy && it.mark !== undefined
      ? [{ actor: it.markBy, item, at: it.mark }]
      : []),
  ]);
  return /** @type {(keyof typeof ACTORS)[]} */ (Object.keys(ACTORS)).flatMap(
    actor => {
      const latest = work
        .filter(w => w.actor === actor && w.at <= beat)
        .sort((a, b) => b.at - a.at)[0];
      return latest && beat - latest.at <= 1
        ? [{ actor, item: latest.item }]
        : [];
    }
  );
}

/** "01 / 05" for stage index 0. */
export const counter = stage =>
  `${String(stage + 1).padStart(2, "0")} / ${String(STAGES.length).padStart(2, "0")}`;
