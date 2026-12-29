import { and, asc, count, lt, desc, eq, gt, or } from "drizzle-orm";
import { z } from "zod";
import { getChatGPTUser } from "../../chatgpt-auth";
import { getDb } from "@/db";
import { players } from "@/db/schema";
import { initial, transition, type State } from "@/lib/game";

export const dynamic = "force-dynamic";
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const active = or(gt(players.wins, 0), gt(players.quits, 0));
const index = z.number().int().min(0).max(80);
const action = z.union([
  z.object({
    type: z.enum(["note", "put"]),
    i: index,
    n: z.number().int().min(1).max(9),
  }),
  z.object({ type: z.enum(["hint", "erase"]), i: index }),
  z.object({ type: z.enum(["restart", "undo"]) }),
  z.object({ type: z.literal("new"), level: z.number().int().min(0).max(4) }),
  z.object({
    type: z.literal("rename"),
    alias: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_]{3,16}$/),
  }),
]);
const payload = z.object({
  version: z.number().int().nonnegative(),
  action,
  seconds: z.number().int().min(0).max(31536000),
});

async function read(id: string): Promise<State | null> {
  const [row] = await getDb().select().from(players).where(eq(players.id, id));
  if (!row) return null;
  const { game, elo, wins, quits, version, alias } = row;
  return { game: JSON.parse(game), elo, wins, quits, version, alias };
}

export async function GET(request: Request) {
  const user = await getChatGPTUser();
  if (new URL(request.url).searchParams.has("ranking")) {
    const db = getDb();
    const rows = await db
      .select({ alias: players.alias, elo: players.elo, wins: players.wins })
      .from(players)
      .where(active)
      .orderBy(desc(players.elo), desc(players.wins), asc(players.alias))
      .limit(100);
    const me = user && (await read(user.userId));
    let rank = null;
    if (me && me.wins + me.quits > 0) {
      const [ahead] = await db
        .select({ total: count() })
        .from(players)
        .where(
          and(
            active,
            or(
              gt(players.elo, me.elo),
              and(eq(players.elo, me.elo), gt(players.wins, me.wins)),
              and(
                eq(players.elo, me.elo),
                eq(players.wins, me.wins),
                lt(players.alias, me.alias),
              ),
            ),
          ),
        );
      rank = ahead.total + 1;
    }
    return reply({ rows, rank });
  }
  if (!user) return reply(null);
  const id = user.userId;
  let current = await read(id);
  if (!current) {
    const alias =
      "Nueve_" + crypto.randomUUID().replaceAll("-", "").slice(0, 9);
    await getDb()
      .insert(players)
      .values({ id, alias, game: JSON.stringify(initial().game) })
      .onConflictDoNothing();
    current = await read(id);
    if (!current) return reply({ error: "No se pudo crear el perfil." }, 503);
  }
  return reply(current);
}

export async function POST(request: Request) {
  const user = await getChatGPTUser();
  if (!user) return reply({ error: "Tu sesión venció. Volvé a entrar." }, 401);
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply({}, 403);
  const body = payload.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return reply({ error: "Revisá los datos e intentá de nuevo." }, 400);
  const { version, action, seconds } = body.data;
  const id = user.userId;
  const state = await read(id);
  if (!state || state.version !== version)
    return reply(
      { error: "La partida cambió en otra pestaña. Recargá para continuar." },
      409,
    );
  if (!state.game.finished)
    state.game.seconds = Math.max(state.game.seconds, seconds);
  const next =
    action.type === "rename"
      ? { ...state, alias: action.alias, version: version + 1 }
      : transition(state, action);
  if (next === state) return reply(state);
  try {
    const rows = await getDb()
      .update(players)
      .set({ ...next, game: JSON.stringify(next.game) })
      .where(and(eq(players.id, id), eq(players.version, version)))
      .returning({ version: players.version });
    if (!rows.length)
      return reply(
        { error: "La partida cambió. Recargá para continuar." },
        409,
      );
    return reply(next);
  } catch (e) {
    if (
      action.type === "rename" &&
      String(e instanceof Error ? e.cause : e).includes("UNIQUE")
    )
      return reply({ error: "Ese alias ya está en uso." }, 422);
    throw e;
  }
}
