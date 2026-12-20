export const TIER1_PLATFORMS = [
  "bluesky",
  "mastodon",
  "telegram",
  "discord",
  "youtube",
  "devto",
  "hashnode",
  "wordpress",
  "tumblr",
] as const;

export const TIER2_PLATFORMS = [
  "instagram",
  "facebook",
  "threads",
  "linkedin",
  "pinterest",
  "tiktok",
] as const;

export const TIER3_PLATFORMS = ["x", "reddit", "whatsapp_status"] as const;

export const ALL_PLATFORMS = [
  ...TIER1_PLATFORMS,
  ...TIER2_PLATFORMS,
  ...TIER3_PLATFORMS,
] as const;

export type PlatformId = (typeof ALL_PLATFORMS)[number];
export type PlatformTier = "tier1_open" | "tier2_review" | "tier3_byok" | "handoff_only";

export const POST_FORMATS = [
  "POST",
  "REEL",
  "SHORT",
  "STORY",
  "CAROUSEL",
  "THREAD",
  "ARTICLE",
] as const;
export type PostFormat = (typeof POST_FORMATS)[number];

export const WORKSPACE_ROLES = ["owner", "admin", "editor", "viewer"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const POST_STATUSES = [
  "draft",
  "pending_approval",
  "changes_requested",
  "approved",
  "scheduled",
  "publishing",
  "published",
  "partially_published",
  "failed",
] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const TARGET_STATUSES = [
  "draft",
  "scheduled",
  "queued",
  "publishing",
  "published",
  "handoff_pending",
  "failed",
  "cancelled",
] as const;
export type TargetStatus = (typeof TARGET_STATUSES)[number];

export type ValidationSeverity = "error" | "warning";

export interface ValidationIssue {
  code: string;
  severity: ValidationSeverity;
  message: string;
  field?: string;
}

export interface SafeZoneSpec {
  aspectRatio: string;
  width: number;
  height: number;
  topPx: number;
  bottomPx: number;
  leftPx: number;
  rightPx: number;
  notes: string;
}
