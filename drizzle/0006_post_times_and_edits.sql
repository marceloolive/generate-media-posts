ALTER TABLE "accounts" ADD COLUMN "post_times" jsonb DEFAULT '["12:00","19:00"]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "post_versions" ADD COLUMN "edited_by" text;