CREATE TABLE "app_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "niche" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "audience" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "tone" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "language" text DEFAULT 'pt-BR' NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "color_background" text DEFAULT '#d9cdb4' NOT NULL;--> statement-breakpoint
ALTER TABLE "accounts" ADD COLUMN "color_text" text DEFAULT '#3a2f1c' NOT NULL;--> statement-breakpoint
ALTER TABLE "content_lines" ADD COLUMN "description" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "post_versions" ADD COLUMN "slides" jsonb;--> statement-breakpoint
ALTER TABLE "post_versions" ADD COLUMN "script" jsonb;--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "generation_error" text;