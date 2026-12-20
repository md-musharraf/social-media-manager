import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson, stripTrailingSlash } from "../http.js";
import type {
  PlatformAdapter,
  PublishContext,
  PublishPayload,
  PublishResult,
} from "../types.js";

export interface MastodonCredentials {
  instanceUrl: string;
  accessToken: string;
}

interface MastodonStatus {
  id: string;
  url?: string;
}

export class MastodonAdapter implements PlatformAdapter<MastodonCredentials> {
  readonly id = "mastodon" as const;
  readonly displayName = "Mastodon (ActivityPub)";
  readonly tier = "tier1_open" as const;
  readonly capabilities = {
    formats: ["POST", "THREAD"] as const,
    firstComment: true,
    tokenRefresh: false,
    maxTextLength: 500,
    mediaLimits: {
      maxImages: 4,
      maxVideoSeconds: 300,
      aspectRatios: ["1:1", "4:5", "16:9", "9:16"],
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
        message: "Mastodon status cannot be empty",
      });
    }
    if (payload.caption.length > this.capabilities.maxTextLength) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "error",
        field: "caption",
        message: `Default Mastodon limit is ${this.capabilities.maxTextLength} characters`,
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: MastodonCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const baseUrl = stripTrailingSlash(
      assertSafeHttpsUrl(credentials.instanceUrl, "Mastodon instance URL").toString(),
    );
    const created = await requestJson<MastodonStatus>(
      this.id,
      `${baseUrl}/api/v1/statuses`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${credentials.accessToken}`,
          "Idempotency-Key": payload.idempotencyKey,
        },
        body: JSON.stringify({
          status: payload.caption,
          visibility:
            typeof payload.metadata?.visibility === "string"
              ? payload.metadata.visibility
              : "public",
        }),
      },
      ctx,
    );
    return {
      platform: this.id,
      externalPostId: created.id,
      externalUrl: created.url,
    };
  }

  async publishFirstComment(
    parentResult: PublishResult,
    text: string,
    credentials: MastodonCredentials,
    ctx?: PublishContext,
  ): Promise<{ externalCommentId?: string }> {
    const baseUrl = stripTrailingSlash(
      assertSafeHttpsUrl(credentials.instanceUrl, "Mastodon instance URL").toString(),
    );
    const reply = await requestJson<MastodonStatus>(
      this.id,
      `${baseUrl}/api/v1/statuses`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${credentials.accessToken}`,
        },
        body: JSON.stringify({
          status: text.slice(0, this.capabilities.maxTextLength),
          in_reply_to_id: parentResult.externalPostId,
          visibility: "public",
        }),
      },
      ctx,
    );
    return { externalCommentId: reply.id };
  }
}
