import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson } from "../http.js";
import {
  PlatformError,
  type PlatformAdapter,
  type PublishContext,
  type PublishPayload,
  type PublishResult,
} from "../types.js";

export interface InstagramCredentials {
  igUserId: string;
  accessToken: string;
  graphVersion?: string;
}

interface MetaIdResponse {
  id: string;
}

interface MetaPermalinkResponse {
  permalink?: string;
}

export class InstagramAdapter implements PlatformAdapter<InstagramCredentials> {
  readonly id = "instagram" as const;
  readonly displayName = "Instagram (Meta Graph API)";
  readonly tier = "tier2_review" as const;
  readonly capabilities = {
    formats: ["POST", "CAROUSEL", "REEL", "STORY"] as const,
    firstComment: true,
    tokenRefresh: true,
    maxTextLength: 2200,
    mediaLimits: {
      maxImages: 10,
      maxVideoSeconds: 90,
      aspectRatios: ["1:1", "4:5", "9:16", "1.91:1"],
    },
  };

  validate(payload: PublishPayload): ValidationIssue[] {
    const issues = runPreflightChecks({
      platform: this.id,
      format: payload.format,
      text: payload.caption,
      firstCommentText: payload.firstCommentText,
      bannedWords: payload.bannedWords,
    });
    if (!payload.media?.length) {
      issues.push({
        code: "MISSING_MEDIA",
        severity: "error",
        field: "media",
        message: "Instagram API requires at least one image or video URL",
      });
    }
    if (payload.caption.length > this.capabilities.maxTextLength) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "error",
        field: "caption",
        message: `Instagram caption limit is ${this.capabilities.maxTextLength} characters`,
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: InstagramCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const first = payload.media?.[0];
    if (!first) {
      throw new PlatformError(this.id, "Instagram requires at least one media item", {
        retryable: false,
      });
    }
    const version = credentials.graphVersion ?? "v22.0";
    const base = `https://graph.facebook.com/${version}/${encodeURIComponent(credentials.igUserId)}`;
    const safeMediaUrl = assertSafeHttpsUrl(first.url, "Instagram media URL").toString();

    const createParams = new URLSearchParams({
      access_token: credentials.accessToken,
      caption: payload.format === "STORY" ? "" : payload.caption,
    });
    if (payload.format === "REEL") {
      createParams.set("media_type", "REELS");
      createParams.set("video_url", safeMediaUrl);
    } else if (payload.format === "STORY") {
      createParams.set("media_type", "STORIES");
      createParams.set(first.mimeType.startsWith("video/") ? "video_url" : "image_url", safeMediaUrl);
    } else if (first.mimeType.startsWith("video/")) {
      createParams.set("media_type", "VIDEO");
      createParams.set("video_url", safeMediaUrl);
    } else {
      createParams.set("image_url", safeMediaUrl);
    }

    const container = await requestJson<MetaIdResponse>(
      this.id,
      `${base}/media`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: createParams.toString(),
      },
      ctx,
    );

    const publishParams = new URLSearchParams({
      creation_id: container.id,
      access_token: credentials.accessToken,
    });
    const published = await requestJson<MetaIdResponse>(
      this.id,
      `${base}/media_publish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: publishParams.toString(),
      },
      ctx,
    );

    let externalUrl: string | undefined;
    try {
      const meta = await requestJson<MetaPermalinkResponse>(
        this.id,
        `https://graph.facebook.com/${version}/${encodeURIComponent(published.id)}?fields=permalink&access_token=${encodeURIComponent(credentials.accessToken)}`,
        { method: "GET" },
        ctx,
      );
      externalUrl = meta.permalink;
    } catch {
      externalUrl = undefined;
    }

    return {
      platform: this.id,
      externalPostId: published.id,
      externalUrl,
    };
  }

  async publishFirstComment(
    parentResult: PublishResult,
    text: string,
    credentials: InstagramCredentials,
    ctx?: PublishContext,
  ): Promise<{ externalCommentId?: string }> {
    const version = credentials.graphVersion ?? "v22.0";
    const params = new URLSearchParams({
      message: text.slice(0, this.capabilities.maxTextLength),
      access_token: credentials.accessToken,
    });
    const res = await requestJson<MetaIdResponse>(
      this.id,
      `https://graph.facebook.com/${version}/${encodeURIComponent(parentResult.externalPostId)}/comments`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      },
      ctx,
    );
    return { externalCommentId: res.id };
  }
}
