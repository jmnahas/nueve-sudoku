CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`alias` text NOT NULL,
	`elo` integer DEFAULT 1000 NOT NULL,
	`wins` integer DEFAULT 0 NOT NULL,
	`quits` integer DEFAULT 0 NOT NULL,
	`game` text NOT NULL,
	`version` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `players_alias_unique` ON `players` (`alias`);--> statement-breakpoint
CREATE INDEX `leaderboard` ON `players` (`elo`,`wins`);