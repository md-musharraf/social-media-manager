import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson } from "../http.js";
import type {
  PlatformAdapter,
  PublishContext,
  PublishPayload,
  PublishResult,
} from "../types.js";

export interface TumblrCredentials {
  blogIdentifier: string;
  accessToken: string;
}

interface TumblrResponse {
  response?: {
    id_string?: string;
    id?: number;
  };
}

export class TumblrAdapter implements PlatformAdapter<TumblrCredentials> {
  readonly id = "tumblr" as const;
  readonly displayName = "Tumblr (NPF API v2)";
  readonly tier = "tier1_open" as const;
  readonly capabilities = {
    formats: ["POST", "ARTICLE"] as const,
    firstComment: false,
    tokenRefresh: true,
    maxTextLength: 100_000,
    mediaLimits: {
      maxImages: 10,
      aspectRatios: ["1:1", "4:5", "16:9", "9:16"],
    },
  };

  validate(payload: PublishPayload): ValidationIssue[] {
    const issues = runPreflightChecks({
      platform: this.id,
      format: payload.format,
      text: payload.caption,
      bannedWords: payload.bannedWords,
    });
    if (!payload.caption.trim() && !payload.media?.length) {
      issues.push({
        code: "EMPTY_TEXT",
        severity: "error",
        field: "caption",
        message: "Tumblr post requires text or media",
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: TumblrCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const content: Array<Record<string, unknown>> = [];
    if (payload.title?.trim()) {
      content.push({ type: "text", subtype: "heading1", text: payload.title.trim() });
    }
    if (payload.caption.trim()) {
      content.push({ type: "text", text: payload.caption });
    }
    for (const item of payload.media ?? []) {
      if (item.mimeType.startsWith("image/")) {
        content.push({
          type: "image",
          media: [{ url: assertSafeHttpsUrl(item.url, "Tumblr image URL").toString() }],
          alt_text: item.altText,
        });
      }
    }

    const blog = encodeURIComponent(credentials.blogIdentifier);
    const res = await requestJson<TumblrResponse>(
      this.id,
      `https://api.tumblr.com/v2/blog/${blog}/posts`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${credentials.accessToken}`,
        },
        body: JSON.stringify({
          content,
          tags: payload.tags?.join(","),
        }),
      },
      ctx,
    );

    const id = res.response?.id_string ?? (res.response?.id ? String(res.response.id) : payload.idempotencyKey);
    return {
      platform: this.id,
      externalPostId: id,
    };
  }
}
