import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const postFormat = pgEnum("post_format", ["carousel", "image", "reels"]);

/**
 * Where a post is in its life cycle.
 * - generating: a version is being created (first time or after a rejection)
 * - waiting: the latest version waits for an approver
 * - approved: approved and scheduled
 * - rejected: rejected; a new version will be generated
 * - published: live on Instagram
 */
export const postStatus = pgEnum("post_status", [
  "generating",
  "waiting",
  "approved",
  "rejected",
  "published",
]);

export const reviewDecision = pgEnum("review_decision", ["approved", "rejected"]);

export const reelsStage = pgEnum("reels_stage", [
  "script",
  "silent_video",
  "audio",
  "captions",
  "final_video",
]);

/**
 * - pending: not started
 * - working: automatic work in progress
 * - needs_person: waiting for someone (for example, an audio upload)
 * - done: finished
 * - rejected: rejected at this stage
 */
export const stageStatus = pgEnum("stage_status", [
  "pending",
  "working",
  "needs_person",
  "done",
  "rejected",
]);

export const userRole = pgEnum("user_role", ["admin", "approver", "editor"]);

/**
 * People who use this installation.
 * - admin: everything, including members and accounts
 * - approver: approves and rejects posts
 * - editor: views, comments and uploads audio, but cannot approve
 */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  /** Stored in lower case. */
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: userRole("role").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Login sessions. Only a SHA-256 hash of the cookie token is stored. */
export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenHash: text("token_hash").notNull().unique(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("sessions_user").on(t.userId)],
);

/** Used to slow down password guessing. */
export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    succeeded: boolean("succeeded").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("login_attempts_email_time").on(t.email, t.createdAt)],
);

export const accounts = pgTable("accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  handle: text("handle").notNull().unique(),
  displayName: text("display_name").notNull(),
  /** Sample accounts exist only in demo mode and never publish. */
  isDemo: boolean("is_demo").notNull().default(false),
  /** What the account is about, in the owner's words. Feeds the generation prompt. */
  niche: text("niche").notNull().default(""),
  audience: text("audience").notNull().default(""),
  tone: text("tone").notNull().default(""),
  /** Language of the generated posts, as a BCP 47 tag. */
  language: text("language").notNull().default("pt-BR"),
  /** Colors used by the visual templates for this account's posts. */
  colorBackground: text("color_background").notNull().default("#d9cdb4"),
  colorText: text("color_text").notNull().default("#3a2f1c"),
  /** Daily posting times, "HH:MM" in the server time zone (TZ), in order. */
  postTimes: jsonb("post_times").$type<string[]>().notNull().default(["12:00", "19:00"]),
  /** ElevenLabs voice used to narrate this account's Reels. */
  voiceId: text("voice_id"),
  voiceName: text("voice_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const contentLines = pgTable(
  "content_lines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    /** What posts in this line are about. Feeds the generation prompt. */
    description: text("description").notNull().default(""),
  },
  (t) => [uniqueIndex("content_lines_account_name").on(t.accountId, t.name)],
);

export const rejectionReasons = pgTable(
  "rejection_reasons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
  },
  (t) => [uniqueIndex("rejection_reasons_account_label").on(t.accountId, t.label)],
);

export const posts = pgTable(
  "posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: uuid("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }).notNull(),
    format: postFormat("format").notNull(),
    contentLineId: uuid("content_line_id").references(() => contentLines.id, {
      onDelete: "set null",
    }),
    status: postStatus("status").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Last status change. */
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    /** Why the last generation attempt failed, shown to the team. Cleared on success. */
    generationError: text("generation_error"),
    /** Set while a publish attempt runs, so two workers never publish the same post. */
    publishStartedAt: timestamp("publish_started_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** The Instagram media ID and link, once published. */
    igMediaId: text("ig_media_id"),
    permalink: text("permalink"),
    /** Why the last publish attempt failed, shown to the team. Cleared on success. */
    publishError: text("publish_error"),
    publishAttempts: integer("publish_attempts").notNull().default(0),
    /** Reels only: on-screen text and its timing, adjusted to the narration. */
    reelsCues: jsonb("reels_cues").$type<{ startMs: number; endMs: number; text: string }[]>(),
  },
  (t) => [
    uniqueIndex("posts_account_slot").on(t.accountId, t.scheduledAt),
    index("posts_account_status").on(t.accountId, t.status),
  ],
);

export const postVersions = pgTable(
  "post_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    version: integer("version").notNull(),
    hook: text("hook").notNull(),
    caption: text("caption").notNull(),
    hashtags: text("hashtags").notNull().default(""),
    altText: text("alt_text").notNull().default(""),
    /** Number of slides for carousels; 1 for images and Reels. */
    slideCount: integer("slide_count").notNull().default(1),
    /** Text of each carousel slide, cover first. */
    slides: jsonb("slides").$type<{ title: string; body: string }[]>(),
    /** Reels script: what is said or shown, by time. */
    script: jsonb("script").$type<{ at: string; line: string }[]>(),
    /** Set when a person edited the text instead of the AI writing it. */
    editedBy: text("edited_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("post_versions_post_version").on(t.postId, t.version)],
);

/** Every approval and rejection, kept as the audit record. */
export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postVersionId: uuid("post_version_id")
      .notNull()
      .references(() => postVersions.id, { onDelete: "cascade" }),
    decision: reviewDecision("decision").notNull(),
    reasonId: uuid("reason_id").references(() => rejectionReasons.id, {
      onDelete: "set null",
    }),
    note: text("note"),
    /** Kept as text so the record survives if the person is removed. */
    authorName: text("author_name").notNull(),
    reviewerId: uuid("reviewer_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    /** Set when the decision was undone within the undo window. The row is kept. */
    undoneAt: timestamp("undone_at", { withTimezone: true }),
  },
  (t) => [index("reviews_post_version").on(t.postVersionId)],
);

export const reelsStages = pgTable(
  "reels_stages",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    stage: reelsStage("stage").notNull(),
    status: stageStatus("status").notNull().default("pending"),
    /** Why the last automatic attempt at this stage failed (for example, rendering). */
    error: text("error"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.stage] })],
);

/**
 * Installation settings, such as the AI provider. Secret values are stored
 * encrypted (see src/lib/crypto.ts) and never sent to the browser.
 */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * The Instagram professional account connected to an account of the studio.
 * The access token is encrypted (see src/lib/crypto.ts).
 */
export const instagramConnections = pgTable("instagram_connections", {
  accountId: uuid("account_id")
    .primaryKey()
    .references(() => accounts.id, { onDelete: "cascade" }),
  igUserId: text("ig_user_id").notNull().unique(),
  username: text("username").notNull(),
  accessToken: text("access_token").notNull(),
  tokenExpiresAt: timestamp("token_expires_at", { withTimezone: true }).notNull(),
  permissions: text("permissions").notNull().default(""),
  connectedAt: timestamp("connected_at", { withTimezone: true }).notNull().defaultNow(),
  refreshedAt: timestamp("refreshed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const reelsMediaKind = pgEnum("reels_media_kind", [
  "narration",
  "music",
  "silent_video",
  "final_video",
]);

/**
 * Files of a Reels: audio uploaded by the team and videos rendered by the app.
 * Stored under STORAGE_DIR, never in the public folder. One file per kind.
 */
export const reelsMedia = pgTable(
  "reels_media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    kind: reelsMediaKind("kind").notNull(),
    /** Path relative to STORAGE_DIR. */
    filePath: text("file_path").notNull(),
    contentType: text("content_type").notNull(),
    bytes: integer("bytes").notNull(),
    durationMs: integer("duration_ms").notNull(),
    uploadedBy: uuid("uploaded_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("reels_media_post_kind").on(t.postId, t.kind)],
);
