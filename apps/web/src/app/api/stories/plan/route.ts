import { buildStorySequenceSchedule } from "@smms/engine";
import { NextResponse } from "next/server";
import { z } from "zod";

const storyPlanSchema = z.object({
  startAtIso: z.string().datetime(),
  spacingMinutes: z.number().int().min(5).max(1440).default(120),
  slides: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        role: z.enum(["hook", "value", "proof", "cta"]),
        text: z.string().trim().min(1).max(700),
        stickerNote: z.string().max(180).optional(),
      }),
    )
    .min(1)
    .max(20),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = storyPlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const schedule = buildStorySequenceSchedule(
    parsed.data.slides,
    parsed.data.startAtIso,
    parsed.data.spacingMinutes,
  );
  return NextResponse.json({ schedule });
}
