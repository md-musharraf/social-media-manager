import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson } from "../http.js";
import {
  PlatformError,
  type PlatformAdapter,
  type PublishContext,
  type PublishPayload,
  type PublishResult,
} from "../types.js";

export interface TikTokCredentials {
  accessToken: string;
  mode?: "direct" | "inbox_draft";
}

interface TikTokInitResponse {
  data?: {
    publish_id?: string;
  };
  error?: {
    code?: string;
    message?: string;
  };
}

export class TikTokAdapter implements PlatformAdapter<TikTokCredentials> {
  readonly id = "tiktok" as const;
  readonly displayName = "TikTok (Content Posting API)";
  readonly tier = "tier2_review" as const;
  readonly capabilities = {
    formats: ["REEL", "SHORT", "POST"] as const,
    firstComment: false,
    tokenRefresh: true,
    maxTextLength: 2200,
    mediaLimits: {
      maxImages: 0,
      maxVideoSeconds: 600,
      aspectRatios: ["9:16"],
    },
  };

  validate(payload: PublishPayload): ValidationIssue[] {
    const issues = runPreflightChecks({
      platform: this.id,
      format: payload.format,
      text: payload.caption,
      bannedWords: payload.bannedWords,
    });
    const video = payload.media?.find((m) => m.mimeType.startsWith("video/"));
    if (!video) {
      issues.push({
        code: "MISSING_VIDEO",
        severity: "error",
        field: "media",
        message: "TikTok Content Posting API requires a video media item",
      });
    }
    if (payload.caption.length > this.capabilities.maxTextLength) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "error",
        field: "caption",
        message: `TikTok caption limit is ${this.capabilities.maxTextLength} characters`,
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: TikTokCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const video = payload.media?.find((m) => m.mimeType.startsWith("video/"));
    if (!video) {
      throw new PlatformError(this.id, "TikTok requires a video media item", { retryable: false });
    }
    const mode = credentials.mode ?? "inbox_draft";
    const endpoint =
      mode === "direct"
        ? "https://open.tiktokapis.com/v2/post/publish/video/init/"
        : "https://open.tiktokapis.com/v2/post/publish/inbox/video/init/";

    const body =
      mode === "direct"
        ? {
            post_info: {
              title: payload.caption.slice(0, this.capabilities.maxTextLength),
              privacy_level:
                typeof payload.metadata?.privacyLevel === "string"
                  ? payload.metadata.privacyLevel
                  : "SELF_ONLY",
            },
            source_info: {
              source: "PULL_FROM_URL",
              video_url: assertSafeHttpsUrl(video.url, "TikTok video URL").toString(),
            },
          }
        : {
            source_info: {
              source: "PULL_FROM_URL",
              video_url: assertSafeHttpsUrl(video.url, "TikTok video URL").toString(),
            },
          };

    const res = await requestJson<TikTokInitResponse>(
      this.id,
      endpoint,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=UTF-8",
          Authorization: `Bearer ${credentials.accessToken}`,
        },
        body: JSON.stringify(body),
      },
      ctx,
    );

    if (res.error?.code && res.error.code !== "ok") {
      throw new PlatformError(
        this.id,
        `TikTok error (${res.error.code}): ${res.error.message ?? "Unknown error"}`,
        { retryable: false },
      );
    }

    return {
      platform: this.id,
      externalPostId: res.data?.publish_id ?? payload.idempotencyKey,
      rawMeta: { mode },
    };
  }
}
