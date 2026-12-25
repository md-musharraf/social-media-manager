import { createDefaultRegistry } from "@smms/platforms";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  const registry = createDefaultRegistry();
  const platforms = registry.list().map((adapter) => ({
    id: adapter.id,
    displayName: adapter.displayName,
    tier: adapter.tier,
    formats: [...adapter.capabilities.formats],
    firstComment: adapter.capabilities.firstComment,
    tokenRefresh: adapter.capabilities.tokenRefresh,
    maxTextLength: adapter.capabilities.maxTextLength,
    mediaLimits: {
      maxImages: adapter.capabilities.mediaLimits.maxImages,
      maxVideoSeconds: adapter.capabilities.mediaLimits.maxVideoSeconds,
      aspectRatios: [...adapter.capabilities.mediaLimits.aspectRatios],
    },
  }));
  return NextResponse.json({ platforms });
}
