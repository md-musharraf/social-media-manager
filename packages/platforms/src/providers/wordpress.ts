import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson, stripTrailingSlash } from "../http.js";
import type {
  PlatformAdapter,
  PublishContext,
  PublishPayload,
  PublishResult,
} from "../types.js";

export interface WordPressCredentials {
  siteUrl: string;
  username: string;
  applicationPassword: string;
}

interface WordPressPostResponse {
  id: number;
  link?: string;
}

export class WordPressAdapter implements PlatformAdapter<WordPressCredentials> {
  readonly id = "wordpress" as const;
  readonly displayName = "WordPress REST API";
  readonly tier = "tier1_open" as const;
  readonly capabilities = {
    formats: ["ARTICLE", "POST"] as const,
    firstComment: false,
    tokenRefresh: false,
    maxTextLength: 100_000,
    mediaLimits: {
      maxImages: 10,
      aspectRatios: ["16:9", "4:3", "1:1"],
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
        message: "WordPress post requires a title",
      });
    }
    if (!payload.caption.trim()) {
      issues.push({
        code: "EMPTY_TEXT",
        severity: "error",
        field: "caption",
        message: "WordPress post content cannot be empty",
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: WordPressCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const baseUrl = stripTrailingSlash(
      assertSafeHttpsUrl(credentials.siteUrl, "WordPress site URL").toString(),
    );
    const basic = Buffer.from(
      `${credentials.username}:${credentials.applicationPassword}`,
      "utf8",
    ).toString("base64");

    const status =
      payload.metadata?.status === "draft" || payload.metadata?.status === "private"
        ? payload.metadata.status
        : "publish";

    const res = await requestJson<WordPressPostResponse>(
      this.id,
      `${baseUrl}/wp-json/wp/v2/posts`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${basic}`,
        },
        body: JSON.stringify({
          title: payload.title,
          content: payload.caption,
          status,
        }),
      },
      ctx,
    );

    return {
      platform: this.id,
      externalPostId: String(res.id),
      externalUrl: res.link,
    };
  }
}
