import { z } from "zod";
import { ALL_PLATFORMS, POST_FORMATS, WORKSPACE_ROLES } from "./types.js";

export const workspaceSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(48)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must contain lowercase letters, numbers, and hyphens");

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: workspaceSlugSchema,
  timezone: z.string().trim().min(2).max(64).default("Asia/Kolkata"),
  mode: z.enum(["personal", "agency", "saas"]).default("personal"),
});

export const brandProfileSchema = z.object({
  name: z.string().trim().min(1).max(80),
  primaryLanguage: z.string().trim().min(2).max(32).default("hinglish"),
  toneSummary: z.string().trim().min(3).max(500),
  bannedWords: z.array(z.string().trim().min(1).max(40)).max(100).default([]),
  defaultHashtags: z.array(z.string().trim().min(2).max(60)).max(30).default([]),
  defaultCta: z.string().trim().max(240).optional(),
  watermarkText: z.string().trim().max(40).optional(),
});

export const mediaItemSchema = z.object({
  url: z.string().url(),
  mimeType: z.string().trim().min(3).max(120),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  durationSeconds: z.number().positive().optional(),
  altText: z.string().trim().max(1000).optional(),
});

export const createPostTargetSchema = z.object({
  socialAccountId: z.string().uuid(),
  platform: z.enum(ALL_PLATFORMS),
  format: z.enum(POST_FORMATS).default("POST"),
  title: z.string().trim().max(200).optional(),
  caption: z.string().max(100_000).default(""),
  firstCommentText: z.string().trim().max(2200).optional(),
  scheduledAt: z.string().datetime().optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(25).default([]),
  media: z.array(mediaItemSchema).max(20).default([]),
  canonicalUrl: z.string().url().optional(),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export const createPostSchema = z.object({
  brandProfileId: z.string().uuid().optional(),
  masterCaption: z.string().max(100_000),
  storySequenceGroup: z.string().uuid().optional(),
  storySequenceIndex: z.number().int().nonnegative().max(50).optional(),
  targets: z.array(createPostTargetSchema).min(1).max(50),
});

export const approvalDecisionSchema = z.object({
  token: z.string().min(24).max(200),
  decision: z.enum(["approved", "changes_requested"]),
  comment: z.string().trim().max(1000).optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().email().toLowerCase(),
  role: z.enum(WORKSPACE_ROLES).default("editor"),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type BrandProfileInput = z.infer<typeof brandProfileSchema>;
export type CreatePostInput = z.infer<typeof createPostSchema>;
export type CreatePostTargetInput = z.infer<typeof createPostTargetSchema>;
export type MediaItemInput = z.infer<typeof mediaItemSchema>;
