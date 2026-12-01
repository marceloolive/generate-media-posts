CREATE TYPE "public"."post_format" AS ENUM('carousel', 'image', 'reels');--> statement-breakpoint
CREATE TYPE "public"."post_status" AS ENUM('generating', 'waiting', 'approved', 'rejected', 'published');--> statement-breakpoint
CREATE TYPE "public"."reels_stage" AS ENUM('script', 'silent_video', 'audio', 'captions', 'final_video');--> statement-breakpoint
CREATE TYPE "public"."review_decision" AS ENUM('approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."stage_status" AS ENUM('pending', 'working', 'needs_person', 'done', 'rejected');--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"handle" text NOT NULL,
	"display_name" text NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_handle_unique" UNIQUE("handle")
);
--> statement-breakpoint
CREATE TABLE "content_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "post_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"hook" text NOT NULL,
	"caption" text NOT NULL,
	"hashtags" text DEFAULT '' NOT NULL,
	"alt_text" text DEFAULT '' NOT NULL,
	"slide_count" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"scheduled_at" timestamp with time zone NOT NULL,
	"format" "post_format" NOT NULL,
	"content_line_id" uuid,
	"status" "post_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reels_stages" (
	"post_id" uuid NOT NULL,
	"stage" "reels_stage" NOT NULL,
	"status" "stage_status" DEFAULT 'pending' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reels_stages_post_id_stage_pk" PRIMARY KEY("post_id","stage")
);
--> statement-breakpoint
CREATE TABLE "rejection_reasons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"label" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_version_id" uuid NOT NULL,
	"decision" "review_decision" NOT NULL,
	"reason_id" uuid,
	"note" text,
	"author_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "content_lines" ADD CONSTRAINT "content_lines_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_versions" ADD CONSTRAINT "post_versions_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_content_line_id_content_lines_id_fk" FOREIGN KEY ("content_line_id") REFERENCES "public"."content_lines"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reels_stages" ADD CONSTRAINT "reels_stages_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rejection_reasons" ADD CONSTRAINT "rejection_reasons_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_post_version_id_post_versions_id_fk" FOREIGN KEY ("post_version_id") REFERENCES "public"."post_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_reason_id_rejection_reasons_id_fk" FOREIGN KEY ("reason_id") REFERENCES "public"."rejection_reasons"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "content_lines_account_name" ON "content_lines" USING btree ("account_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "post_versions_post_version" ON "post_versions" USING btree ("post_id","version");--> statement-breakpoint
CREATE UNIQUE INDEX "posts_account_slot" ON "posts" USING btree ("account_id","scheduled_at");--> statement-breakpoint
CREATE INDEX "posts_account_status" ON "posts" USING btree ("account_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "rejection_reasons_account_label" ON "rejection_reasons" USING btree ("account_id","label");--> statement-breakpoint
CREATE INDEX "reviews_post_version" ON "reviews" USING btree ("post_version_id");