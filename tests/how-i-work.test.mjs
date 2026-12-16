import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ACTORS,
  DURATION,
  EXAMPLES,
  FEATURE,
  STAGES,
  askLine,
  completeAt,
  counter,
  cursorsAt,
  lastBeat,
  positionAt,
  parallelAt,
  PARALLEL_DURATION,
  startOf,
  stubOf,
} from "../src/lib/how-i-work.mjs";

test("five distinct cursors start together and build every non-repeated line in order", () => {
  const start = parallelAt(0);
  assert.equal(new Set(start.map(lane => lane.actor)).size, 5);
  assert.equal(start.at(-1).actor, "uriel");
  STAGES.forEach((stage, i) => {
    const visible = stage.items.filter(item => !item.carry).map(item => item.at);
    const seen = new Set();
    for (let ms = 0; ms < PARALLEL_DURATION; ms += 50) {
      const lane = parallelAt(ms)[i];
      assert.equal(lane.actor, start[i].actor);
      seen.add(lane.beat);
    }
    assert.deepEqual([...seen], visible);
    assert.equal(parallelAt(PARALLEL_DURATION)[i].beat, visible.at(-1));
  });
});

/** The board every 10 ms from start to end. */
const frames = () =>
  Array.from({ length: Math.ceil(DURATION / 10) + 1 }, (_, i) =>
    positionAt(i * 10)
  );

test("five stages in order, each beat showing something", () => {
  assert.deepEqual(
    STAGES.map(s => s.column),
    ["Grill", "Spec", "Design", "Test", "Review"]
  );
  for (const s of STAGES) {
    // A beat either reveals a line or highlights one.
    const beats = new Set(
      s.items.flatMap(i => (i.mark === undefined ? [i.at] : [i.at, i.mark]))
    );
    assert.deepEqual(
      [...beats].sort(),
      s.beats.map((_, i) => i),
      s.id
    );
  }
});

test("the test stage fails before the code, and the code before the pass", () => {
  const at = kind => STAGES[3].items.find(i => i.kind === kind).at;
  assert.ok(at("fail") < at("code"));
  assert.ok(at("code") < at("pass"));
});

test("the animation starts on the first beat and ends on the sign-off", () => {
  assert.deepEqual(positionAt(0), { stage: 0, beat: 0, pos: 0 });
  assert.deepEqual(positionAt(DURATION), {
    stage: 4,
    beat: lastBeat(4),
    pos: 4,
  });
  assert.deepEqual(positionAt(-5), positionAt(0));
  assert.deepEqual(positionAt(DURATION * 3), positionAt(DURATION));
  assert.deepEqual(positionAt(NaN), positionAt(0));
});

test("it plays every beat of every stage, in order, once", () => {
  const seen = [];
  for (const { stage, beat } of frames()) {
    const key = `${stage}.${beat}`;
    if (seen.at(-1) !== key) seen.push(key);
  }
  assert.deepEqual(
    seen,
    STAGES.flatMap((s, i) => s.beats.map((_, b) => `${i}.${b}`))
  );
});

test("the card only moves forward, smoothly, and lands on its stage", () => {
  let prev = positionAt(0);
  for (const now of frames()) {
    assert.ok(now.pos >= prev.pos - 1e-9, "never slides back");
    assert.ok(now.pos - prev.pos < 0.05, "no jumps between frames");
    if (Number.isInteger(now.pos)) {
      assert.equal(now.pos, now.stage);
    } else {
      // While sliding, it still shows the stage it left, complete.
      assert.equal(now.stage, Math.floor(now.pos));
      assert.equal(now.beat, lastBeat(now.stage));
    }
    prev = now;
  }
});

test("picking a stage shows it complete in its column; play restarts it", () => {
  STAGES.forEach((_, i) => {
    assert.deepEqual(positionAt(completeAt(i)), {
      stage: i,
      beat: lastBeat(i),
      pos: i,
    });
    assert.ok(startOf(i) < completeAt(i));
    // Just after a stage starts, the card is leaving the column before it.
    assert.equal(positionAt(startOf(i) + 1).stage, Math.max(i - 1, 0));
  });
  assert.equal(startOf(0), 0);
  assert.equal(completeAt(9), completeAt(4));
});

test("several agents work at once, and every cursor points at a visible line", () => {
  let most = 0;
  STAGES.forEach((s, stage) => {
    s.beats.forEach((_, beat) => {
      const cursors = cursorsAt(stage, beat);
      most = Math.max(most, cursors.length);
      for (const c of cursors) {
        assert.ok(c.actor in ACTORS);
        assert.ok(s.items[c.item].at <= beat, `${s.id} beat ${beat}`);
      }
      // One cursor per person.
      assert.equal(new Set(cursors.map(c => c.actor)).size, cursors.length);
    });
  });
  assert.ok(most >= 4, "a whole crew of cursors builds at once");
  // Testing: one agent writes the code while another reruns the test, each
  // with a second agent alongside.
  assert.deepEqual(
    cursorsAt(3, 2)
      .map(c => c.actor)
      .sort(),
    ["agent1", "agent2", "agent3", "agent4"]
  );
});

test("I own the review: only my cursor works there, and it ends on the sign-off", () => {
  for (let b = 0; b <= lastBeat(4); b++) {
    assert.ok(cursorsAt(4, b).every(c => c.actor === "uriel"));
  }
  const end = cursorsAt(4, lastBeat(4));
  assert.equal(end.length, 1);
  assert.equal(STAGES[4].items[end[0].item].kind, "signoff");
});

test("the counter reads 01 / 05", () => {
  assert.equal(counter(0), "01 / 05");
  assert.equal(counter(4), "05 / 05");
});

test("every finished stage leaves its key line in its column; the last leaves none", () => {
  assert.deepEqual(stubOf(0), {
    chip: "Business Analysis",
    label: "Real problem",
    text: "Answers must come from our documents, or it says it doesn't know.",
  });
  assert.equal(stubOf(1)?.label, "Done when");
  assert.equal(stubOf(2)?.label, "Solution");
  assert.equal(stubOf(3)?.label, "Pass");
  assert.equal(stubOf(STAGES.length - 1), null);
});

test("every example fills every line of the board, and the first is the default", () => {
  assert.equal(EXAMPLES[0].feature, FEATURE);
  assert.equal(askLine(EXAMPLES[0]), STAGES[0].description);
  assert.deepEqual(
    EXAMPLES.map(e => e.id),
    ["rag", "load-balancer", "api"]
  );
  for (const ex of EXAMPLES) {
    assert.equal(ex.lines.length, STAGES.length, ex.id);
    ex.lines.forEach((lines, s) => {
      assert.equal(lines.length, STAGES[s].items.length, `${ex.id} stage ${s}`);
      for (const line of lines) assert.ok(line.trim().length > 0);
    });
    // The Spec stage restates the problem found in Grill, word for word.
    assert.equal(ex.lines[1][0], ex.lines[0][3], ex.id);
    // The design starts from the plan's "done when".
    assert.equal(ex.lines[2][0], ex.lines[1][3], ex.id);
    // Every review ends on the same sign-off.
    assert.equal(ex.lines[4].at(-1), "Approved to ship", ex.id);
  }
});
