"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  CircleHelp,
  Eraser,
  Grid3x3,
  Keyboard,
  Lightbulb,
  Moon,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Sun,
  Timer,
  Trophy,
  Undo2,
  UserRound,
  X,
  Check,
  Info,
} from "lucide-react";
import {
  digits,
  initial,
  levels,
  related,
  score,
  transition,
  type Action,
  type State,
} from "@/lib/game";

const storageKey = "nueve:practice:v1";
const formatTime = (n: number) =>
  [Math.floor(n / 60), n % 60].map((v) => String(v).padStart(2, "0")).join(":");
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const center = (s: State) =>
  Array.from({ length: 81 }, (_, i) => i)
    .filter((i) => !s.game.givens[i])
    .sort(
      (a, b) =>
        Math.hypot((a % 9) - 4, Math.floor(a / 9) - 4) -
        Math.hypot((b % 9) - 4, Math.floor(b / 9) - 4),
    )[0] ?? 40;
type Panel =
  | "help"
  | "keys"
  | "ranking"
  | "profile"
  | "login"
  | "elo"
  | "restart"
  | "new"
  | "won"
  | "hint"
  | "pause";
type Ranking = {
  rows: Pick<State, "alias" | "wins" | "elo">[];
  rank: number | null;
};
type Move = Action | { type: "rename"; alias: string };
const titles = {
  help: "Cómo jugar",
  keys: "Atajos de teclado",
  ranking: "Ranking global",
  profile: "Mi perfil",
  login: "Iniciar sesión",
  elo: "Cómo funciona el Elo",
  restart: "Reiniciar partida",
  new: "Nueva partida",
  won: "¡Sudoku resuelto!",
  hint: "¿Usar una pista?",
  pause: "Partida en pausa",
};

async function api<T = State>(path = "", body?: object) {
  const r = await fetch(
    "/api/game" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const data = await r.json();
  if (!r.ok)
    throw new Error(
      (data as { error?: string })?.error ||
        "No se pudo conectar. Volvé a intentarlo.",
    );
  return data as T;
}

export default function Sudoku({
  login,
  logout,
}: {
  login: string;
  logout: string;
}) {
  const [state, setState] = useState<State | null>(null);
  const [dark, setDark] = useState(false);
  const [sel, select] = useState(40);
  const [notes, setNotes] = useState(false);
  const [time, setTime] = useState(0);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [level, setLevel] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ranking, setRanking] = useState<Ranking | null>(null);
  const [rankError, setRankError] = useState(false);
  const [localWarning, setLocalWarning] = useState(false);
  const [hidden, setHidden] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const lock = useRef(false);
  const pending = useRef<Move[]>([]);
  const seconds = useRef(0);
  const game = state?.game;
  const ranked = !!state?.alias;
  const active = game?.started && !game.finished;
  const frozen = panel === "pause" || hidden;

  useEffect(() => {
    const visibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", visibility);
    try {
      setDark(
        (localStorage.getItem("nueve:theme") ??
          (matchMedia("(prefers-color-scheme: dark)").matches
            ? "dark"
            : "light")) === "dark",
      );
    } catch {}
    let live = true;
    api()
      .then((data) => {
        if (!live) return;
        let s: State = data;
        if (!s) {
          try {
            const saved = JSON.parse(
              localStorage.getItem(storageKey) || "null",
            );
            s =
              saved?.game?.givens?.length === 81 && saved.alias === ""
                ? saved
                : initial();
            localStorage.setItem(storageKey, JSON.stringify(s));
          } catch {
            s = initial();
            setLocalWarning(true);
          }
        }
        seconds.current = s.game.seconds;
        setTime(seconds.current);
        setState(s);
        select(center(s));
        setLevel(s.game.level);
        if (s.game.finished) setPanel("won");
      })
      .catch(() =>
        setError("No pudimos abrir tu partida. Comprobá tu conexión."),
      );
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  useEffect(() => {
    if (!active || frozen) return;
    const timer = setInterval(() => setTime(++seconds.current), 1000);
    return () => clearInterval(timer);
  }, [active, frozen, game?.id]);
  useEffect(() => {
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  }, [panel]);

  const loadRanks = useCallback(() => {
    setRankError(false);
    setRanking(null);
    api<Ranking>("?ranking")
      .then(setRanking)
      .catch(() => setRankError(true));
  }, []);
  function open(p: Panel) {
    setPanel(p);
    if (p === "ranking") loadRanks();
    if (p === "new") setLevel(game?.level ?? 2);
  }
  function close() {
    setPanel(null);
  }

  async function send(action: Move, base = state) {
    if (!base) return;
    if (lock.current) {
      if (
        ["note", "put", "erase", "undo"].includes(action.type) &&
        pending.current.length < 20
      )
        pending.current.push(action);
      return;
    }
    const game = base.game;
    let next: State | undefined;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (ranked)
        next = await api<State>("", {
          action,
          version: base.version,
          seconds: seconds.current,
        });
      else {
        if (action.type === "rename") return;
        next = transition(
          { ...base, game: { ...game, seconds: seconds.current } },
          action,
        );
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          setLocalWarning(true);
        }
      }
      setState(next);
      if (next.game.id !== game.id) {
        seconds.current = 0;
        setTime(0);
        select(center(next));
        setLevel(next.game.level);
        setNotes(false);
      }
      if (action.type === "undo") select(game.history.at(-1)?.i ?? sel);
      if (action.type === "hint") select(action.i);
      if (next.game.finished && !game.finished) setPanel("won");
      else if (["rename", "new", "restart", "hint"].includes(action.type))
        close();
    } catch (e) {
      setError(
        e instanceof Error &&
          !e.message.includes("fetch") &&
          !(e instanceof SyntaxError)
          ? e.message
          : "No se pudo confirmar la jugada. Recargá para sincronizar.",
      );
    } finally {
      lock.current = false;
      if (!next || next.game.finished || next.game.id !== game.id)
        pending.current = [];
      const later = pending.current.shift();
      if (later && next) void send(later, next);
      else setBusy(false);
    }
  }

  function put(n: number) {
    if (!game || game.finished || game.givens[sel]) return;
    void send({ type: notes ? "note" : "put", i: sel, n });
  }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (!game || panel || e.altKey || e.target instanceof HTMLSelectElement)
        return;
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key !== "z") return;
      const dir: Record<string, number> = {
        arrowleft: -1,
        arrowright: 1,
        arrowup: -9,
        arrowdown: 9,
      };
      if (key in dir) {
        let i = sel + dir[key];
        if (
          i < 0 ||
          i >= 81 ||
          (Math.abs(dir[key]) === 1 &&
            Math.floor(sel / 9) !== Math.floor(i / 9))
        )
          i = sel;
        select(i);
        cells.current[i]?.focus({ preventScroll: true });
      } else if (/^[1-9]$/.test(key)) put(Number(key));
      else if (key === "delete" || key === "backspace")
        void send({ type: "erase", i: sel });
      else if (key === "z" && (e.metaKey || e.ctrlKey))
        void send({ type: "undo" });
      else if (key === "n" && !e.repeat) setNotes((v) => !v);
      else if (key === "p" && !game.finished && !e.repeat) open("pause");
      else if (key === "?") open("keys");
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  });

  const hintIndex =
    game && (!game.values[sel] || game.wrong.includes(sel))
      ? sel
      : (game?.wrong[0] ?? game?.values.indexOf(0) ?? -1);
  const progress = game?.values.filter(Boolean).length ?? 0;
  const errorBox = error && (
    <p role="alert" className="error">
      {error} <button onClick={() => location.reload()}>Recargar</button>
    </p>
  );
  const levelOptions = levels.map((l, i) => (
    <option value={i} key={i}>
      {l}
    </option>
  ));
  const loginLink = (
    <a className="primary" href={login} target="_top">
      Continuar con ChatGPT
    </a>
  );

  return (
    <div className={dark ? "site dark" : "site"}>
      {game && (
        <a
          className="skip"
          href="#tablero"
          onClick={(e) => {
            e.preventDefault();
            cells.current[sel]?.focus();
          }}
        >
          Saltar al tablero
        </a>
      )}
      <header>
        <div className="bar">
          <a className="brand" href="/" aria-label="Nueve, inicio">
            <img width="35" height="35" alt="" src="/favicon.svg" />
            Nueve
          </a>
          <nav aria-label="Principal">
            <a href="/" aria-current="page">
              <Grid3x3 />
              Jugar
            </a>
            <button onClick={() => open("ranking")}>
              <Trophy />
              Ranking
            </button>
          </nav>
          <div className="account">
            <button
              className="icon theme"
              aria-label={dark ? "Modo claro" : "Modo oscuro"}
              onClick={() => {
                try {
                  localStorage.setItem("nueve:theme", dark ? "light" : "dark");
                } catch {}
                setDark(!dark);
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              className="signin"
              onClick={() => open(ranked ? "profile" : "login")}
            >
              <UserRound />
              <span>{ranked ? state?.alias : "Iniciar sesión"}</span>
              <b>{ranked ? "Perfil" : "Entrar"}</b>
            </button>
          </div>
        </div>
      </header>

      {!state || !game ? (
        <main className="loading">{errorBox || "Preparando tablero…"}</main>
      ) : (
        <main>
          <section className="left" aria-label="Partida">
            <div className="status">
              <h1>Sudoku</h1>
              <label className="level">
                <select
                  aria-label="Dificultad"
                  value={game.level}
                  disabled={busy}
                  onChange={(e) => {
                    const level = Number(e.target.value);
                    e.target.blur();
                    if (!active) void send({ type: "new", level });
                    else {
                      setLevel(level);
                      setPanel("new");
                    }
                  }}
                >
                  {levelOptions}
                </select>
                <ChevronDown />
              </label>
              <span className="mistakes" aria-live="polite">
                Errores <strong>{game.errors}</strong>
              </span>
              <span className="time">
                <Timer />
                {formatTime(time)}
              </span>
              <button
                className="icon pause"
                aria-label={game.finished ? "Ver resultado" : "Pausar"}
                onClick={() => open(game.finished ? "won" : "pause")}
              >
                {game.finished ? <Check /> : <Pause fill="currentColor" />}
              </button>
            </div>
            <div
              className="board"
              id="tablero"
              role="group"
              aria-label="Sudoku de 9 por 9. Usá las flechas para moverte."
              aria-busy={busy}
            >
              {game.values.map((v, i) => {
                const fixed = !!game.givens[i],
                  wrong = game.wrong.includes(i),
                  chosen = i === sel;
                const same = v !== 0 && v === game.values[sel];
                const marks = digits.filter((n) => game.notes[i] & (1 << n));
                return (
                  <button
                    key={i}
                    ref={(el) => {
                      cells.current[i] = el;
                    }}
                    tabIndex={chosen ? 0 : -1}
                    className={[
                      "cell",
                      chosen
                        ? "selected"
                        : same
                          ? "same"
                          : related(i, sel)
                            ? "related"
                            : "",
                      fixed ? "fixed" : "",
                      wrong ? "wrong" : "",
                    ].join(" ")}
                    aria-label={`Fila ${1 + Math.floor(i / 9)}, columna ${1 + (i % 9)}, ${v || "vacía"}${fixed ? ", fija" : wrong ? ", incorrecta" : ""}${marks.length ? ", notas " + marks.join(", ") : ""}`}
                    aria-pressed={chosen}
                    onClick={() => select(i)}
                  >
                    {!frozen &&
                      (v ? (
                        <span key={v} className={fixed ? undefined : "ink"}>
                          {v}
                        </span>
                      ) : marks.length > 0 ? (
                        <small>
                          {digits.map((n) => (
                            <span key={n}>{marks.includes(n) ? n : ""}</span>
                          ))}
                        </small>
                      ) : null)}
                  </button>
                );
              })}
            </div>
          </section>
          <aside aria-label="Controles de juego">
            <img
              className="fuji"
              src="/fuji.webp"
              width="1100"
              height="367"
              alt=""
            />
            <div className="tools">
              <button
                onClick={() => void send({ type: "undo" })}
                disabled={!game.history.length || game.finished}
              >
                <Undo2 />
                Deshacer
              </button>
              <button
                onClick={() => void send({ type: "erase", i: sel })}
                disabled={
                  !!game.givens[sel] ||
                  game.finished ||
                  (!game.values[sel] && !game.notes[sel])
                }
              >
                <Eraser />
                Borrar
              </button>
              <button
                aria-pressed={notes}
                onClick={() => setNotes(!notes)}
                disabled={game.finished}
              >
                <Pencil />
                Notas
              </button>
              <button
                onClick={() => open("hint")}
                disabled={busy || game.finished || game.hints >= 3}
              >
                <Lightbulb />
                Pista
              </button>
            </div>
            <div className="pad">
              {digits.map((n) => {
                const remaining =
                  9 -
                  game.values.filter(
                    (v, i) => n === v && !game.wrong.includes(i),
                  ).length;
                return (
                  <button
                    key={n}
                    aria-label={`${n}, quedan ${remaining}`}
                    disabled={game.finished || (remaining === 0 && !notes)}
                    className={game.values[sel] === n ? "matching" : ""}
                    onClick={() => put(n)}
                  >
                    {n}
                    <small>{remaining}</small>
                  </button>
                );
              })}
            </div>
            <div className="actions">
              <button
                className="primary"
                disabled={busy}
                onClick={() => open("new")}
              >
                <Plus />
                Nueva partida
              </button>
              <button
                className="restart"
                disabled={busy}
                aria-label="Reiniciar partida"
                title="Reiniciar partida"
                onClick={() => open("restart")}
              >
                <RotateCcw />
              </button>
            </div>
          </aside>
          <div className="foot">
            <button onClick={() => open("help")}>
              <CircleHelp />
              Cómo jugar
            </button>
            <button onClick={() => open("keys")} className="keys">
              <Keyboard />
              Atajos de teclado
            </button>
            <button className="rating" onClick={() => open("elo")}>
              <span>{ranked ? "Tu Elo" : "Elo de práctica"}</span>
              <strong>{state.elo}</strong>
              <Info />
            </button>
          </div>
          <div className="feedback">
            {!panel && errorBox}
            {busy && (
              <span className="saving" role="status">
                Guardando jugada…
              </span>
            )}
            {localWarning && (
              <p role="status">
                El navegador bloqueó el guardado. Si salís, vas a perder la
                práctica.
              </p>
            )}
            <span className="sr" role="status">
              {progress - game.wrong.length} de 81 casillas correctas.{" "}
              {notes ? "Notas activadas" : ""}
            </span>
          </div>
        </main>
      )}
      <dialog
        ref={dialog}
        aria-labelledby="dialog-title"
        onCancel={close}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        {panel && (
          <article>
            <div className="dialog-header">
              <h2 id="dialog-title">{titles[panel]}</h2>
              <button aria-label="Cerrar" className="icon" onClick={close}>
                <X />
              </button>
            </div>
            {panel === "login" && (
              <>
                <p>
                  Entrá con tu cuenta de ChatGPT para guardar tus partidas en la
                  nube y competir en el ranking global.
                </p>
                <p>
                  Empezás con 1000 Elo y un alias público que podés cambiar. Tu
                  práctica queda en este navegador.
                </p>
                {loginLink}
              </>
            )}
            {panel === "help" && (
              <>
                <p>
                  Completá cada fila, columna y bloque de 3 × 3 con los números
                  del 1 al 9, sin repetirlos.
                </p>
                <p>
                  Seleccioná una casilla vacía y elegí un número. La cifra
                  pequeña de cada tecla indica cuántas veces falta colocar ese
                  número.
                </p>
                <p>
                  Usá <b>Notas</b> para anotar candidatos. Los errores se
                  subrayan y cuentan aunque los borres. Tenés tres pistas por
                  partida.
                </p>
                <button className="primary" onClick={() => open("elo")}>
                  Ver reglas del Elo
                </button>
              </>
            )}
            {panel === "keys" && (
              <dl>
                {[
                  ["Mover selección", "↑ ↓ ← →"],
                  ["Escribir", "1 – 9"],
                  ["Borrar", "Supr / ⌫"],
                  ["Notas", "N"],
                  ["Deshacer", "Ctrl / ⌘ + Z"],
                  ["Pausar", "P"],
                  ["Cerrar ventana", "Esc"],
                ].map(([label, key]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      <kbd>{key}</kbd>
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {panel === "ranking" && (
              <>
                <p>
                  Los 100 mejores por Elo. En caso de empate, cuenta la cantidad
                  de sudokus resueltos y después el alias.
                </p>
                {rankError ? (
                  <p role="alert">
                    No se pudo cargar el ranking.{" "}
                    <button className="link" onClick={loadRanks}>
                      Reintentar
                    </button>
                  </p>
                ) : !ranking ? (
                  <p>Cargando posiciones…</p>
                ) : (
                  <>
                    {ranking.rank && (
                      <p>
                        <b>Puesto {ranking.rank}</b> con {state?.elo} Elo
                      </p>
                    )}
                    {ranking.rows.length ? (
                      <div className="table-wrap">
                        <table>
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>Jugador</th>
                              <th>Victorias</th>
                              <th>Elo</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ranking.rows.map((r, i) => (
                              <tr
                                className={r.alias === state?.alias ? "me" : ""}
                                key={r.alias}
                              >
                                <td>{i + 1}</td>
                                <td>{r.alias}</td>
                                <td>{r.wins}</td>
                                <td>{r.elo}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p>
                        Todavía no hay partidas puntuadas. El primer puesto está
                        libre.
                      </p>
                    )}
                  </>
                )}
                {!ranked && (
                  <button className="primary" onClick={() => open("login")}>
                    Iniciar sesión
                  </button>
                )}
              </>
            )}
            {state && game && (
              <>
                {panel === "profile" && (
                  <>
                    <p>
                      <b>{state.elo} Elo</b>
                    </p>
                    <dl>
                      <div>
                        <dt>Victorias</dt>
                        <dd>{state.wins}</dd>
                      </div>
                      <div>
                        <dt>Abandonos</dt>
                        <dd>{state.quits}</dd>
                      </div>
                    </dl>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void send({
                          type: "rename",
                          alias: String(
                            new FormData(e.currentTarget).get("alias"),
                          ),
                        });
                      }}
                    >
                      <label>
                        Alias público
                        <input
                          name="alias"
                          defaultValue={state.alias}
                          required
                          pattern="[a-zA-Z0-9_]{3,16}"
                          minLength={3}
                          maxLength={16}
                          autoComplete="nickname"
                        />
                      </label>
                      <p>
                        Usá de 3 a 16 letras sin tilde, números o guion bajo.
                      </p>
                      <button disabled={busy} className="primary">
                        Guardar alias
                      </button>
                    </form>
                    <a href={logout} target="_top" className="signout">
                      Cerrar sesión
                    </a>
                  </>
                )}
                {panel === "elo" && (
                  <>
                    <p>
                      {ranked ? "Tu Elo" : "Tu Elo de práctica"} es{" "}
                      <b>{state.elo}</b>.{" "}
                      {ranked
                        ? "Tu alias aparece en el ranking al terminar o abandonar una partida."
                        : "La práctica es local. Iniciá sesión para competir en el ranking global."}
                    </p>
                    <p>
                      Todos empiezan con 1000 puntos. Resolver un tablero más
                      difícil que tu nivel da más puntos. Cada error resta 8 y
                      cada pista resta 6, hasta perder un máximo de 40 por
                      partida resuelta.
                    </p>
                    <p>
                      Reiniciar o cambiar un tablero después de escribir un
                      número o una nota cuesta 20 puntos.
                    </p>
                    <p>
                      {game.finished
                        ? "Último resultado"
                        : "Si terminás sin más errores ni pistas"}{" "}
                      <b>
                        {signed(
                          game.finished
                            ? game.delta
                            : score(
                                state.elo,
                                game.level,
                                game.errors,
                                game.hints,
                              ),
                        )}{" "}
                        Elo
                      </b>
                      .
                    </p>
                    <button className="primary" onClick={() => open("ranking")}>
                      Ver ranking global
                    </button>
                  </>
                )}
                {panel === "pause" && (
                  <>
                    <p>
                      {levels[game.level]} en {formatTime(time)}
                    </p>
                    <p>
                      Errores acumulados <b>{game.errors}</b>
                    </p>
                    <button className="primary" onClick={close}>
                      <Play />
                      Continuar
                    </button>
                  </>
                )}
                {panel === "hint" && (
                  <>
                    <p>
                      Revelá la casilla de la fila{" "}
                      {Math.floor(hintIndex / 9) + 1}, columna{" "}
                      {(hintIndex % 9) + 1}. Te quedan {3 - game.hints} de 3
                      pistas.
                    </p>
                    <p>
                      Usar una pista resta 6 puntos al resultado, incluso si
                      deshacés la jugada.
                    </p>
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() => void send({ type: "hint", i: hintIndex })}
                    >
                      Revelar número
                    </button>
                  </>
                )}
                {(panel === "new" || panel === "restart") && (
                  <>
                    {panel === "new" ? (
                      <label className="difficulty">
                        Dificultad
                        <select
                          value={level}
                          onChange={(e) => setLevel(Number(e.target.value))}
                        >
                          {levelOptions}
                        </select>
                        <ChevronDown />
                      </label>
                    ) : (
                      <p>Vas a empezar de cero con el mismo tablero.</p>
                    )}
                    {active && (
                      <p className="warning">
                        Vas a abandonar esta partida y perder{" "}
                        <b>20 puntos de Elo{ranked ? "" : " de práctica"}</b>.
                        Tu progreso se borrará.
                      </p>
                    )}
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() =>
                        void send(
                          panel === "new"
                            ? { type: "new", level }
                            : { type: "restart" },
                        )
                      }
                    >
                      {panel === "new" ? "Empezar partida" : "Reiniciar"}
                      {active ? " (−20 Elo)" : ""}
                    </button>
                    <button className="cancel" onClick={close}>
                      Cancelar
                    </button>
                  </>
                )}
                {panel === "won" && (
                  <>
                    <div className="finish-art">
                      <img
                        className="fuji"
                        src="/fuji.webp"
                        width="1100"
                        height="367"
                        alt=""
                      />
                      <span className="stamp" aria-hidden="true">
                        <Check />
                      </span>
                    </div>
                    <p>
                      {levels[game.level]} en {formatTime(time)}
                    </p>
                    <dl>
                      <div>
                        <dt>Errores</dt>
                        <dd>{game.errors}</dd>
                      </div>
                      <div>
                        <dt>Pistas</dt>
                        <dd>{game.hints}</dd>
                      </div>
                    </dl>
                    <p>
                      <b className="delta">{signed(game.delta)} Elo</b> para un
                      total de {state.elo} puntos{ranked ? "" : " de práctica"}
                    </p>
                    <button className="primary" onClick={() => open("new")}>
                      Nueva partida
                    </button>
                    <button className="cancel" onClick={close}>
                      Ver tablero
                    </button>
                  </>
                )}
              </>
            )}
            {errorBox}
          </article>
        )}
      </dialog>
    </div>
  );
}
