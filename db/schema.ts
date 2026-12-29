import { integer, sqliteTable, text, index } from "drizzle-orm/sqlite-core";

export const players = sqliteTable(
  "players",
  {
    id: text("id").primaryKey(),
    alias: text("alias").notNull().unique(),
    elo: integer("elo").notNull().default(1000),
    wins: integer("wins").notNull().default(0),
    quits: integer("quits").notNull().default(0),
    game: text("game").notNull(),
    version: integer("version").notNull().default(0),
  },
  (table) => [index("leaderboard").on(table.elo, table.wins)],
);
