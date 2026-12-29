import test from "node:test";
import assert from "node:assert/strict";
import { initial, score, transition } from "../lib/game.ts";
import { solve, units } from "../lib/solver.ts";
import { bank } from "../lib/bank.ts";

test("all 80 bases and 100 randomized puzzles are valid and unique", () => {
  for (const puzzle of [
    ...bank.flat().map((row) => [...row].map(Number)),
    ...Array.from({ length: 100 }, (_, i) => initial("", i % 5).game.givens),
  ]) {
    const { answer, count } = solve(puzzle);
    assert.equal(count, 1);
    for (const u of units)
      assert.equal(
        u
          .map((i) => answer[i])
          .sort()
          .join(""),
        "123456789",
      );
  }
});
test("reset is free before the first play, then costs 20 even after undo", () => {
  const s = initial(),
    i = s.game.givens.indexOf(0);
  const untouched = transition(s, { type: "restart" });
  assert.equal(untouched.elo, 1000);
  const t = transition(transition(s, { type: "note", i, n: 2 }), {
    type: "undo",
  });
  const r = transition(t, { type: "restart" });
  assert.equal(r.elo, 980);
  assert.deepEqual(r.game.givens, s.game.givens);
  assert.equal(transition(t, { type: "new", level: 0 }).elo, 980);
});
test("mistakes persist after undo, completion scores once and many errors lose Elo", () => {
  let s = initial();
  const solution = solve(s.game.givens).answer;
  const i = s.game.values.indexOf(0);
  for (let e = 0; e < 5; e++) {
    s = transition(s, { type: "put", i, n: (solution[i] % 9) + 1 });
    s = transition(s, { type: "undo" });
  }
  assert.equal(s.game.errors, 5);
  for (const [i, n] of solution.entries())
    s = transition(s, { type: "put", i, n });
  assert.ok(s.game.finished && s.elo < 1000);
  assert.equal(s.wins, 1);
  assert.equal(transition(s, { type: "undo" }), s);
  assert.equal(transition(s, { type: "new", level: 3 }).elo, s.elo);
});
test("hint limits, Elo weighting and immutable givens", () => {
  let s = initial();
  assert.equal(
    transition(s, { type: "erase", i: s.game.givens.findIndex(Boolean) }),
    s,
  );
  for (let j = 0; j < 5; j++)
    s = transition(s, { type: "hint", i: s.game.values.indexOf(0) });
  assert.equal(s.game.hints, 3);
  assert.equal(score(1000, 2, 1, 1), score(1000, 2, 0, 0) - 14);
  assert.ok(score(1000, 4, 0, 0) > score(1000, 0, 0, 0));
  assert.ok(score(1000, 4, 4, 0) < 0);
});
