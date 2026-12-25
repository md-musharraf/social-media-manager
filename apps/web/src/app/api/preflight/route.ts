import { createDefaultRegistry } from "@smms/platforms";
import { ALL_PLATFORMS, POST_FORMATS, buildIdempotencyKey } from "@smms/shared";
import { NextResponse } from "next/server";
import { z } from "zod";

const preflightBodySchema = z.object({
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

  const parsed = preflightBodySchema.safeParse(body);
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

  const results = parsed.data.platforms.map((platform) => {
    const text = parsed.data.overrides[platform] ?? parsed.data.caption;
    const adapter = registry.get(platform);
    const issues = adapter.validate({
      idempotencyKey: buildIdempotencyKey("preview", platform, 1),
      format: parsed.data.format,
      title: parsed.data.title,
      caption: text,
      firstCommentText: parsed.data.firstCommentText,
      bannedWords: parsed.data.bannedWords,
      media,
    });
    return {
      platform,
      displayName: adapter.displayName,
      charCount: text.length,
      maxChars: adapter.capabilities.maxTextLength,
      errorCount: issues.filter((i) => i.severity === "error").length,
      warningCount: issues.filter((i) => i.severity === "warning").length,
      issues,
    };
  });

  return NextResponse.json({ results });
}
