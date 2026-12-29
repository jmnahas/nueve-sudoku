import { bank } from "./bank.ts";
import { shuffle, solve } from "./solver.ts";

export const levels = ["Inicial", "Fácil", "Medio", "Difícil", "Experto"];
export const ratings = [700, 900, 1100, 1300, 1550];
export const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
export type Action =
  | { type: "put"; i: number; n: number }
  | { type: "note"; i: number; n: number }
  | { type: "erase"; i: number }
  | { type: "hint"; i: number }
  | { type: "undo" }
  | { type: "restart" }
  | { type: "new"; level: number };

type Cells = { values: number[]; notes: number[]; wrong: number[] };
export type Game = Cells & {
  givens: number[];
  level: number;
  errors: number;
  hints: number;
  started: boolean;
  finished: boolean;
  delta: number;
  history: (Cells & { i: number })[];
  seconds: number;
  id: string;
};
export type State = {
  game: Game;
  elo: number;
  wins: number;
  quits: number;
  version: number;
  alias: string;
};

export function related(a: number, b: number) {
  return (
    a % 9 === b % 9 ||
    Math.floor(a / 9) === Math.floor(b / 9) ||
    (Math.floor(a / 27) === Math.floor(b / 27) &&
      Math.floor((a % 9) / 3) === Math.floor((b % 9) / 3))
  );
}

function makePuzzle(level: number) {
  const group = () => shuffle([0, 1, 2]);
  const order = () => group().flatMap((i) => group().map((j) => i * 3 + j));
  const rows = order(),
    cols = order(),
    transpose = Math.random() < 0.5;
  const digitsMap = [0, ...shuffle([...digits])];
  const list = bank[level],
    board = list[Math.floor(Math.random() * list.length)];
  return rows.flatMap((i) =>
    cols.map(
      (j) => digitsMap[Number(board[transpose ? 9 * j + i : 9 * i + j])],
    ),
  );
}

function fresh(level: number, givens = makePuzzle(level)): Game {
  return {
    level,
    givens,
    values: givens.slice(),
    notes: Array(81).fill(0),
    wrong: [],
    errors: 0,
    hints: 0,
    started: false,
    finished: false,
    delta: 0,
    history: [],
    seconds: 0,
    id: crypto.randomUUID(),
  };
}

export function initial(alias = "", level = 2): State {
  return {
    alias,
    elo: 1000,
    wins: 0,
    quits: 0,
    game: fresh(level),
    version: 0,
  };
}

export function score(
  elo: number,
  level: number,
  errors: number,
  hints: number,
) {
  const expected = 1 / (1 + 10 ** ((ratings[level] - elo) / 400));
  return Math.max(
    -40,
    Math.max(1, Math.round(32 * (1 - expected))) - 8 * errors - 6 * hints,
  );
}

export function transition(state: State, action: Action): State {
  const s = { ...state, version: state.version + 1 };
  const g = (s.game = { ...state.game });
  if (action.type === "new" || action.type === "restart") {
    if (g.started && !g.finished) {
      s.elo -= 20;
      s.quits++;
    }
    s.game =
      action.type === "new" ? fresh(action.level) : fresh(g.level, g.givens);
    return s;
  }
  if (g.finished) return state;
  if (action.type === "undo") {
    const prev = g.history.at(-1);
    if (!prev) return state;
    g.history = g.history.slice(0, -1);
    g.notes = prev.notes;
    g.wrong = prev.wrong;
    g.values = prev.values;
    return s;
  }
  const { i } = action;
  if (g.givens[i]) return state;
  const before = { values: g.values, notes: g.notes, wrong: g.wrong, i };
  g.values = g.values.slice();
  g.notes = g.notes.slice();
  g.wrong = g.wrong.filter((k) => k !== i);
  if (action.type === "erase") {
    if (!g.values[i] && !g.notes[i]) return state;
    g.values[i] = g.notes[i] = 0;
  } else if (action.type === "note") {
    if (g.values[i]) return state;
    g.notes[i] ^= 1 << action.n;
  } else {
    const hint = action.type === "hint";
    if (hint && (g.hints >= 3 || (g.values[i] && !before.wrong.includes(i))))
      return state;
    const correct = solve(g.givens).answer[i];
    const n = hint ? correct : action.n;
    if (g.values[i] === n) return state;
    if (hint) g.hints++;
    g.values[i] = n;
    g.notes[i] = 0;
    if (n !== correct) {
      g.errors++;
      g.wrong.push(i);
    } else {
      for (let j = 0; j < 81; j++) if (related(i, j)) g.notes[j] &= ~(1 << n);
      if (!g.wrong.length && !g.values.includes(0)) {
        g.finished = true;
        g.delta = score(s.elo, g.level, g.errors, g.hints);
        s.elo += g.delta;
        s.wins++;
      }
    }
  }
  g.started = true;
  g.history = [...g.history.slice(-39), before];
  return s;
}
