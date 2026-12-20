import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson } from "../http.js";
import type {
  PlatformAdapter,
  PublishContext,
  PublishPayload,
  PublishResult,
} from "../types.js";

export interface DevToCredentials {
  apiKey: string;
}

interface DevToArticleResponse {
  id: number;
  url?: string;
}

export class DevToAdapter implements PlatformAdapter<DevToCredentials> {
  readonly id = "devto" as const;
  readonly displayName = "Dev.to";
  readonly tier = "tier1_open" as const;
  readonly capabilities = {
    formats: ["ARTICLE", "POST"] as const,
    firstComment: false,
    tokenRefresh: false,
    maxTextLength: 100_000,
    mediaLimits: {
      maxImages: 1,
      aspectRatios: ["16:9"],
    },
  };

  validate(payload: PublishPayload): ValidationIssue[] {
    const issues = runPreflightChecks({
      platform: this.id,
      format: payload.format,
      text: payload.caption,
      bannedWords: payload.bannedWords,
    });
    if (!payload.title?.trim()) {
      issues.push({
        code: "MISSING_TITLE",
        severity: "error",
        field: "title",
        message: "Dev.to article requires a title",
      });
    }
    if (!payload.caption.trim()) {
      issues.push({
        code: "EMPTY_TEXT",
        severity: "error",
        field: "caption",
        message: "Dev.to article body cannot be empty",
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: DevToCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const tags = (payload.tags ?? [])
      .map((t) => t.toLowerCase().replace(/[^a-z0-9]/g, ""))
      .filter(Boolean)
      .slice(0, 4);

    const res = await requestJson<DevToArticleResponse>(
      this.id,
      "https://dev.to/api/articles",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": credentials.apiKey,
        },
        body: JSON.stringify({
          article: {
            title: payload.title,
            body_markdown: payload.caption,
            published: payload.metadata?.published !== false,
            tags,
            canonical_url: payload.canonicalUrl
              ? assertSafeHttpsUrl(payload.canonicalUrl, "Dev.to canonical URL").toString()
              : undefined,
            main_image: payload.media?.[0]?.url
              ? assertSafeHttpsUrl(payload.media[0].url, "Dev.to cover image URL").toString()
              : undefined,
          },
        }),
      },
      ctx,
    );

    return {
      platform: this.id,
      externalPostId: String(res.id),
      externalUrl: res.url,
    };
  }
}
