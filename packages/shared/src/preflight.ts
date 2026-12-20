import type { PlatformId, PostFormat, SafeZoneSpec, ValidationIssue } from "./types.js";

const URL_REGEX = /https?:\/\/[^\s]+/gi;
const HASHTAG_REGEX = /(^|\s)#[\p{L}\p{M}\p{N}_]+/gu;

export const VERTICAL_SAFE_ZONES: Record<"reels" | "shorts" | "story", SafeZoneSpec> = {
  reels: {
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
    topPx: 220,
    bottomPx: 420,
    leftPx: 60,
    rightPx: 140,
    notes: "Keep hooks and captions away from top header and bottom caption/right action rail.",
  },
  shorts: {
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
    topPx: 180,
    bottomPx: 400,
    leftPx: 60,
    rightPx: 140,
    notes: "Avoid lower title bar and right-side engagement buttons.",
  },
  story: {
    aspectRatio: "9:16",
    width: 1080,
    height: 1920,
    topPx: 250,
    bottomPx: 250,
    leftPx: 60,
    rightPx: 60,
    notes: "Keep stickers and text inside central box away from profile bar and reply bar.",
  },
};

export interface PreflightInput {
  platform: PlatformId;
  format: PostFormat;
  text: string;
  firstCommentText?: string;
  bannedWords?: string[];
  linkCountOverride?: number;
}

export function extractUrls(text: string): string[] {
  return text.match(URL_REGEX) ?? [];
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(HASHTAG_REGEX) ?? [];
  return matches.map((m) => m.trim());
}

export function runPreflightChecks(input: PreflightInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const lower = input.text.toLowerCase();

  if (input.bannedWords?.length) {
    for (const word of input.bannedWords) {
      const normalized = word.trim().toLowerCase();
      if (!normalized) continue;
      if (lower.includes(normalized)) {
        issues.push({
          code: "BRAND_BANNED_WORD",
          severity: "error",
          field: "caption",
          message: `Caption contains banned brand term: "${word}"`,
        });
      }
    }
  }

  const hashtags = extractHashtags(input.text);
  if (hashtags.length > 15 && (input.platform === "instagram" || input.platform === "threads" || input.platform === "linkedin")) {
    issues.push({
      code: "HASHTAG_OVERLOAD",
      severity: "warning",
      field: "caption",
      message: `${hashtags.length} hashtags detected; consider keeping <= 15 for cleaner reach.`,
    });
  }

  const urls = extractUrls(input.text);
  const linkCount = input.linkCountOverride ?? urls.length;

  if (linkCount > 0 && input.platform === "x") {
    issues.push({
      code: "X_LINK_API_COST_WARNING",
      severity: "warning",
      field: "caption",
      message:
        "X API charges significantly more for posts containing URLs ($0.20 vs $0.015 text post). Consider moving the URL to a reply.",
    });
  }

  if (linkCount > 0 && (input.platform === "linkedin" || input.platform === "instagram") && !input.firstCommentText) {
    issues.push({
      code: "LINK_IN_MAIN_CAPTION",
      severity: "warning",
      field: "firstCommentText",
      message: `External link found in main ${input.platform} caption. Moving it to first comment can protect reach.`,
    });
  }

  const proseOnly = input.text.replace(URL_REGEX, " ").replace(HASHTAG_REGEX, " ");
  if (proseOnly.length >= 20) {
    const letters = proseOnly.replace(/[^a-zA-Z]/g, "");
    const upper = letters.replace(/[^A-Z]/g, "");
    if (letters.length >= 16 && upper.length / letters.length > 0.75) {
      issues.push({
        code: "EXCESSIVE_CAPS",
        severity: "warning",
        field: "caption",
        message: "Caption uses mostly uppercase letters, which can look spammy.",
      });
    }
  }

  return issues;
}
