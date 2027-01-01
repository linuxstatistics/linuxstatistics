CREATE TABLE "indexnow_snapshots" (
	"origin" text PRIMARY KEY NOT NULL,
	"version" integer NOT NULL,
	"pages" jsonb NOT NULL
);
