import { publishWithRetry } from "@smms/engine";
import { createDefaultRegistry } from "@smms/platforms";
import { ALL_PLATFORMS, POST_FORMATS, buildIdempotencyKey } from "@smms/shared";
import { NextResponse } from "next/server";
import { z } from "zod";

const dryRunSchema = z.object({
  platforms: z.array(z.enum(ALL_PLATFORMS)).min(1).max(18),
  format: z.enum(POST_FORMATS).default("POST"),
  title: z.string().max(300).optional(),
  caption: z.string().max(100_000),
  firstCommentText: z.string().max(2200).optional(),
  bannedWords: z.array(z.string().max(60)).max(100).default([]),
  overrides: z.record(z.string(), z.string()).default({}),
  mediaUrl: z.string().url().optional(),
  mediaMimeType: z.string().max(100).optional(),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = dryRunSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const registry = createDefaultRegistry();
  const media = parsed.data.mediaUrl
    ? [{ url: parsed.data.mediaUrl, mimeType: parsed.data.mediaMimeType ?? "image/jpeg" }]
    : undefined;

  const outcomes = await Promise.all(
    parsed.data.platforms.map(async (platform) => {
      const idempotencyKey = buildIdempotencyKey("demo-workspace", platform, Date.now());
      const outcome = await publishWithRetry(
        registry,
        platform,
        {
          idempotencyKey,
          format: parsed.data.format,
          title: parsed.data.title,
          caption: parsed.data.overrides[platform] ?? parsed.data.caption,
          firstCommentText: parsed.data.firstCommentText,
          bannedWords: parsed.data.bannedWords,
          media,
        },
        {},
        { dryRun: true },
        { maxAttempts: 2, baseDelayMs: 50 },
      );
      return {
        platform,
        idempotencyKey,
        status: outcome.status,
        externalPostId: outcome.result?.externalPostId,
        firstCommentPosted: outcome.result?.firstCommentPosted ?? false,
        attempts: outcome.attempts,
        lastError: outcome.lastError,
      };
    }),
  );

  return NextResponse.json({ dryRun: true, outcomes });
}
