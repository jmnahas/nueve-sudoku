// Offline generator. Only keep boards with exactly one completion.
import { writeFileSync } from "node:fs";
import { shuffle, solve, units } from "../lib/solver.ts";

function classify(board) {
  const a = [...board];
  let hidden = 0;
  while (a.includes(0)) {
    const opts = a.map((v, i) =>
      v
        ? 0
        : 1022 &
          ~units
            .filter((u) => u.includes(i))
            .flat()
            .reduce((mask, k) => mask | (1 << a[k]), 0),
    );
    const k = opts.findIndex((m) => m && !(m & (m - 1)));
    if (k >= 0) {
      a[k] = Math.log2(opts[k]);
      continue;
    }
    let found = false;
    outer: for (const u of units)
      for (let n = 1; n <= 9; n++) {
        const slots = u.filter((i) => opts[i] & (1 << n));
        if (slots.length === 1) {
          a[slots[0]] = n;
          hidden++;
          found = true;
          break outer;
        }
      }
    if (!found) return Infinity;
  }
  return hidden;
}

const bank = [];
for (const [level, givens] of [45, 37, 32, 28, 25].entries()) {
  const list = [];
  while (list.length < 16) {
    const a = solve(Array(81).fill(0), true).answer;
    let count = 81;
    for (const k of shuffle([...a.keys()])) {
      const prev = a[k];
      a[k] = 0;
      if (solve(a).count !== 1) a[k] = prev;
      else if (--count === givens) break;
    }
    if (count !== givens) continue;
    const h = classify(a);
    if (
      [
        h === 0,
        h <= 2,
        h >= 2 && h <= 6,
        h > 6 && h < Infinity,
        h === Infinity,
      ][level]
    )
      list.push(a.join(""));
  }
  bank.push(list);
  console.log(level, list.length);
}
writeFileSync(
  "lib/bank.ts",
  "// Generated with node scripts/puzzles.mjs\nexport const bank = " +
    JSON.stringify(bank, null, 2) +
    ";\n",
);
