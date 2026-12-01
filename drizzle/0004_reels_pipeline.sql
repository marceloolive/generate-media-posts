CREATE TYPE "public"."reels_media_kind" AS ENUM('narration', 'music', 'silent_video', 'final_video');--> statement-breakpoint
CREATE TABLE "reels_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"kind" "reels_media_kind" NOT NULL,
	"file_path" text NOT NULL,
	"content_type" text NOT NULL,
	"bytes" integer NOT NULL,
	"duration_ms" integer NOT NULL,
	"uploaded_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "posts" ADD COLUMN "reels_cues" jsonb;--> statement-breakpoint
ALTER TABLE "reels_stages" ADD COLUMN "error" text;--> statement-breakpoint
ALTER TABLE "reels_media" ADD CONSTRAINT "reels_media_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reels_media" ADD CONSTRAINT "reels_media_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reels_media_post_kind" ON "reels_media" USING btree ("post_id","kind");