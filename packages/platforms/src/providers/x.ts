import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { requestJson } from "../http.js";
import type {
  PlatformAdapter,
  PublishContext,
  PublishPayload,
  PublishResult,
} from "../types.js";

export interface XCredentials {
  accessToken: string;
}

interface XCreateTweetResponse {
  data?: {
    id: string;
    text?: string;
  };
}

export class XAdapter implements PlatformAdapter<XCredentials> {
  readonly id = "x" as const;
  readonly displayName = "X / Twitter (BYOK Pay-per-use)";
  readonly tier = "tier3_byok" as const;
  readonly capabilities = {
    formats: ["POST", "THREAD"] as const,
    firstComment: true,
    tokenRefresh: true,
    maxTextLength: 280,
    mediaLimits: {
      maxImages: 4,
      maxVideoSeconds: 140,
      aspectRatios: ["16:9", "1:1", "4:5"],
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
    if (!payload.caption.trim()) {
      issues.push({
        code: "EMPTY_TEXT",
        severity: "error",
        field: "caption",
        message: "X post text cannot be empty",
      });
    }
    if (payload.caption.length > this.capabilities.maxTextLength) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "error",
        field: "caption",
        message: `X standard limit is ${this.capabilities.maxTextLength} characters`,
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: XCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const res = await requestJson<XCreateTweetResponse>(
      this.id,
      "https://api.x.com/2/tweets",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${credentials.accessToken}`,
        },
        body: JSON.stringify({ text: payload.caption }),
      },
      ctx,
    );

    const id = res.data?.id ?? payload.idempotencyKey;
    return {
      platform: this.id,
      externalPostId: id,
      externalUrl: res.data?.id ? `https://x.com/i/web/status/${res.data.id}` : undefined,
    };
  }

  async publishFirstComment(
    parentResult: PublishResult,
    text: string,
    credentials: XCredentials,
    ctx?: PublishContext,
  ): Promise<{ externalCommentId?: string }> {
    const res = await requestJson<XCreateTweetResponse>(
      this.id,
      "https://api.x.com/2/tweets",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${credentials.accessToken}`,
        },
        body: JSON.stringify({
          text: text.slice(0, this.capabilities.maxTextLength),
          reply: { in_reply_to_tweet_id: parentResult.externalPostId },
        }),
      },
      ctx,
    );
    return { externalCommentId: res.data?.id };
  }
}
