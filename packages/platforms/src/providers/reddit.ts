import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson } from "../http.js";
import {
  PlatformError,
  type PlatformAdapter,
  type PublishContext,
  type PublishPayload,
  type PublishResult,
} from "../types.js";

export interface RedditCredentials {
  accessToken: string;
  subreddit: string;
  userAgent: string;
}

interface RedditSubmitResponse {
  json?: {
    errors?: Array<string[]>;
    data?: {
      id?: string;
      name?: string;
      url?: string;
    };
  };
}

export class RedditAdapter implements PlatformAdapter<RedditCredentials> {
  readonly id = "reddit" as const;
  readonly displayName = "Reddit (Legacy / Pre-approved OAuth)";
  readonly tier = "tier3_byok" as const;
  readonly capabilities = {
    formats: ["POST", "ARTICLE"] as const,
    firstComment: false,
    tokenRefresh: true,
    maxTextLength: 40_000,
    mediaLimits: {
      maxImages: 0,
      aspectRatios: ["16:9", "1:1"],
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
        message: "Reddit post requires a title",
      });
    } else if (payload.title.length > 300) {
      issues.push({
        code: "TITLE_TOO_LONG",
        severity: "error",
        field: "title",
        message: "Reddit title limit is 300 characters",
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: RedditCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const params = new URLSearchParams({
      sr: credentials.subreddit.replace(/^r\//i, ""),
      title: payload.title?.trim() ?? "",
      api_type: "json",
    });

    if (payload.canonicalUrl) {
      params.set("kind", "link");
      params.set("url", assertSafeHttpsUrl(payload.canonicalUrl, "Reddit link URL").toString());
    } else {
      params.set("kind", "self");
      params.set("text", payload.caption);
    }

    const res = await requestJson<RedditSubmitResponse>(
      this.id,
      "https://oauth.reddit.com/api/submit",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Authorization: `Bearer ${credentials.accessToken}`,
          "User-Agent": credentials.userAgent,
        },
        body: params.toString(),
      },
      ctx,
    );

    if (res.json?.errors?.length) {
      throw new PlatformError(this.id, `Reddit submit error: ${res.json.errors.map((e) => e.join(": ")).join("; ")}`, {
        retryable: false,
      });
    }

    return {
      platform: this.id,
      externalPostId: res.json?.data?.name ?? res.json?.data?.id ?? payload.idempotencyKey,
      externalUrl: res.json?.data?.url,
    };
  }
}
