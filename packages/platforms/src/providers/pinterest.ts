import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson } from "../http.js";
import {
  PlatformError,
  type PlatformAdapter,
  type PublishContext,
  type PublishPayload,
  type PublishResult,
} from "../types.js";

export interface PinterestCredentials {
  accessToken: string;
  boardId: string;
}

interface PinterestPinResponse {
  id: string;
}

export class PinterestAdapter implements PlatformAdapter<PinterestCredentials> {
  readonly id = "pinterest" as const;
  readonly displayName = "Pinterest (API v5)";
  readonly tier = "tier2_review" as const;
  readonly capabilities = {
    formats: ["POST", "SHORT"] as const,
    firstComment: false,
    tokenRefresh: true,
    maxTextLength: 500,
    mediaLimits: {
      maxImages: 1,
      aspectRatios: ["2:3", "1:1", "9:16"],
    },
  };

  validate(payload: PublishPayload): ValidationIssue[] {
    const issues = runPreflightChecks({
      platform: this.id,
      format: payload.format,
      text: payload.caption,
      bannedWords: payload.bannedWords,
    });
    if (!payload.media?.length) {
      issues.push({
        code: "MISSING_MEDIA",
        severity: "error",
        field: "media",
        message: "Pinterest Pin requires an image URL",
      });
    }
    if (payload.caption.length > this.capabilities.maxTextLength) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "error",
        field: "caption",
        message: `Pinterest description limit is ${this.capabilities.maxTextLength} characters`,
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: PinterestCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const image = payload.media?.[0];
    if (!image) {
      throw new PlatformError(this.id, "Pinterest Pin requires an image URL", { retryable: false });
    }
    const res = await requestJson<PinterestPinResponse>(
      this.id,
      "https://api.pinterest.com/v5/pins",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${credentials.accessToken}`,
        },
        body: JSON.stringify({
          board_id: credentials.boardId,
          title: payload.title?.slice(0, 100),
          description: payload.caption,
          link: payload.canonicalUrl
            ? assertSafeHttpsUrl(payload.canonicalUrl, "Pinterest link URL").toString()
            : undefined,
          media_source: {
            source_type: "image_url",
            url: assertSafeHttpsUrl(image.url, "Pinterest image URL").toString(),
          },
        }),
      },
      ctx,
    );

    return {
      platform: this.id,
      externalPostId: res.id,
      externalUrl: `https://www.pinterest.com/pin/${res.id}/`,
    };
  }
}
