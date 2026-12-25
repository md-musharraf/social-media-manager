import { issueApprovalLink } from "@smms/engine";
import { NextResponse } from "next/server";
import { z } from "zod";

const approvalCreateSchema = z.object({
  postId: z.string().trim().min(2).max(80),
  ttlHours: z.number().int().min(1).max(720).default(72),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = approvalCreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const origin = new URL(req.url).origin;
  const issued = issueApprovalLink(origin, parsed.data.postId, parsed.data.ttlHours);

  return NextResponse.json({
    postId: parsed.data.postId,
    url: issued.url,
    tokenHashPrefix: issued.tokenHash.slice(0, 16),
    expiresAt: issued.expiresAt.toISOString(),
  });
}
