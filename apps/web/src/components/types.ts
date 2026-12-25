import type { PlatformId, PlatformTier, PostFormat, ValidationIssue } from "@smms/shared";

export type NavSection =
  | "composer"
  | "stories"
  | "calendar"
  | "channels"
  | "brand"
  | "automation";

export interface PlatformInfo {
  id: PlatformId;
  displayName: string;
  tier: PlatformTier;
  formats: PostFormat[];
  firstComment: boolean;
  tokenRefresh: boolean;
  maxTextLength: number;
  mediaLimits: {
    maxImages: number;
    maxVideoSeconds?: number;
    aspectRatios: string[];
  };
}

export interface BrandState {
  name: string;
  language: "hinglish" | "english" | "hindi";
  toneSummary: string;
  bannedWords: string[];
  defaultHashtags: string[];
  defaultCta: string;
}

export interface PreflightResultItem {
  platform: PlatformId;
  displayName: string;
  charCount: number;
  maxChars: number;
  errorCount: number;
  warningCount: number;
  issues: ValidationIssue[];
}

export interface ScheduledSlot {
  id: string;
  dayIndex: number; // 0 = Mon .. 6 = Sun
  time: string;
  title: string;
  format: PostFormat;
  platforms: PlatformId[];
  status: "scheduled" | "ready" | "handoff_pending";
}
