import { repurposeContent } from "@smms/engine";
import { ALL_PLATFORMS } from "@smms/shared";
import { NextResponse } from "next/server";
import { z } from "zod";

const repurposeSchema = z.object({
  sourceText: z.string().trim().min(5).max(8000),
  platforms: z.array(z.enum(ALL_PLATFORMS)).min(1).max(18),
  language: z.enum(["hinglish", "english", "hindi"]).default("hinglish"),
  toneSummary: z.string().max(400).optional(),
  cta: z.string().max(240).optional(),
  linkUrl: z.string().url().optional(),
  hashtags: z.array(z.string().max(60)).max(20).optional(),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = repurposeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = await repurposeContent(parsed.data, {
    geminiApiKey: process.env.GEMINI_API_KEY,
  });
  return NextResponse.json(result);
}
