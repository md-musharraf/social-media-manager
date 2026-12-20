import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const workspaceModeEnum = pgEnum("workspace_mode", ["personal", "agency", "saas"]);
export const workspaceRoleEnum = pgEnum("workspace_role", ["owner", "admin", "editor", "viewer"]);
export const platformEnum = pgEnum("platform_id", [
  "bluesky",
  "mastodon",
  "telegram",
  "discord",
  "youtube",
  "devto",
  "hashnode",
  "wordpress",
  "tumblr",
  "instagram",
  "facebook",
  "threads",
  "linkedin",
  "pinterest",
  "tiktok",
  "x",
  "reddit",
  "whatsapp_status",
]);
export const postFormatEnum = pgEnum("post_format", [
  "POST",
  "REEL",
  "SHORT",
  "STORY",
  "CAROUSEL",
  "THREAD",
  "ARTICLE",
]);
export const postStatusEnum = pgEnum("post_status", [
  "draft",
  "pending_approval",
  "changes_requested",
  "approved",
  "scheduled",
  "publishing",
  "published",
  "partially_published",
  "failed",
]);
export const targetStatusEnum = pgEnum("target_status", [
  "draft",
  "scheduled",
  "queued",
  "publishing",
  "published",
  "handoff_pending",
  "failed",
  "cancelled",
]);
export const accountHealthEnum = pgEnum("account_health", [
  "healthy",
  "expiring_soon",
  "expired",
  "error",
]);
export const automationTypeEnum = pgEnum("automation_type", [
  "evergreen_recycle",
  "if_then_growth",
  "comment_to_dm",
]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash"),
  emailVerified: boolean("email_verified").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const workspaces = pgTable(
  "workspaces",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    mode: workspaceModeEnum("mode").notNull().default("personal"),
    planTier: text("plan_tier").notNull().default("free"),
    timezone: text("timezone").notNull().default("Asia/Kolkata"),
    settings: jsonb("settings").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("workspaces_slug_idx").on(table.slug)],
);

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: workspaceRoleEnum("role").notNull().default("editor"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("workspace_members_ws_user_idx").on(table.workspaceId, table.userId),
    index("workspace_members_user_idx").on(table.userId),
  ],
);

export const brandProfiles = pgTable(
  "brand_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    primaryLanguage: text("primary_language").notNull().default("hinglish"),
    toneSummary: text("tone_summary").notNull(),
    bannedWords: jsonb("banned_words").$type<string[]>().notNull().default([]),
    defaultHashtags: jsonb("default_hashtags").$type<string[]>().notNull().default([]),
    defaultCta: text("default_cta"),
    watermarkText: text("watermark_text"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("brand_profiles_ws_idx").on(table.workspaceId)],
);

export const socialAccounts = pgTable(
  "social_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    brandProfileId: uuid("brand_profile_id").references(() => brandProfiles.id, {
      onDelete: "set null",
    }),
    platform: platformEnum("platform").notNull(),
    displayName: text("display_name").notNull(),
    externalAccountId: text("external_account_id").notNull(),
    encryptedCredentials: text("encrypted_credentials").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    expiryAlertSentAt: timestamp("expiry_alert_sent_at", { withTimezone: true }),
    healthStatus: accountHealthEnum("health_status").notNull().default("healthy"),
    capabilities: jsonb("capabilities").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("social_accounts_ws_platform_ext_idx").on(
      table.workspaceId,
      table.platform,
      table.externalAccountId,
    ),
    index("social_accounts_expiry_idx").on(table.expiresAt),
  ],
);

export const mediaAssets = pgTable(
  "media_assets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    originalKey: text("original_key").notNull(),
    mimeType: text("mime_type").notNull(),
    byteSize: integer("byte_size").notNull(),
    width: integer("width"),
    height: integer("height"),
    durationSeconds: integer("duration_seconds"),
    variants: jsonb("variants").$type<Record<string, string>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("media_assets_ws_idx").on(table.workspaceId)],
);

export const posts = pgTable(
  "posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    brandProfileId: uuid("brand_profile_id").references(() => brandProfiles.id, {
      onDelete: "set null",
    }),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    masterCaption: text("master_caption").notNull().default(""),
    storySequenceGroup: uuid("story_sequence_group"),
    storySequenceIndex: integer("story_sequence_index"),
    status: postStatusEnum("status").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("posts_ws_status_idx").on(table.workspaceId, table.status),
    index("posts_story_seq_idx").on(table.storySequenceGroup),
  ],
);

export const postTargets = pgTable(
  "post_targets",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    socialAccountId: uuid("social_account_id")
      .notNull()
      .references(() => socialAccounts.id, { onDelete: "cascade" }),
    platform: platformEnum("platform").notNull(),
    format: postFormatEnum("format").notNull().default("POST"),
    title: text("title"),
    captionOverride: text("caption_override").notNull().default(""),
    firstCommentText: text("first_comment_text"),
    mediaAssetIds: jsonb("media_asset_ids").$type<string[]>().notNull().default([]),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    canonicalUrl: text("canonical_url"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
    status: targetStatusEnum("status").notNull().default("draft"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    retryCount: integer("retry_count").notNull().default(0),
    externalPostId: text("external_post_id"),
    externalUrl: text("external_url"),
    firstCommentPostedAt: timestamp("first_comment_posted_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("post_targets_due_idx").on(table.status, table.scheduledAt),
    index("post_targets_ws_idx").on(table.workspaceId, table.postId),
  ],
);

export const publishAttempts = pgTable(
  "publish_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    postTargetId: uuid("post_target_id")
      .notNull()
      .references(() => postTargets.id, { onDelete: "cascade" }),
    attemptNumber: integer("attempt_number").notNull(),
    succeeded: boolean("succeeded").notNull(),
    httpStatus: integer("http_status"),
    latencyMs: integer("latency_ms"),
    redactedError: text("redacted_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("publish_attempts_target_idx").on(table.postTargetId)],
);

export const approvalTokens = pgTable(
  "approval_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    decision: text("decision"),
    clientComment: text("client_comment"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("approval_tokens_post_idx").on(table.postId)],
);

export const automationRules = pgTable(
  "automation_rules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    workspaceId: uuid("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    type: automationTypeEnum("type").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("automation_rules_ws_idx").on(table.workspaceId, table.enabled)],
);
