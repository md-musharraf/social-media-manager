import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson } from "../http.js";
import type {
  PlatformAdapter,
  PublishContext,
  PublishPayload,
  PublishResult,
} from "../types.js";

export interface ThreadsCredentials {
  threadsUserId: string;
  accessToken: string;
}

interface ThreadsIdResponse {
  id: string;
}

export class ThreadsAdapter implements PlatformAdapter<ThreadsCredentials> {
  readonly id = "threads" as const;
  readonly displayName = "Threads (Meta API)";
  readonly tier = "tier2_review" as const;
  readonly capabilities = {
    formats: ["POST", "THREAD", "CAROUSEL"] as const,
    firstComment: true,
    tokenRefresh: true,
    maxTextLength: 500,
    mediaLimits: {
      maxImages: 20,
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
    if (!payload.caption.trim() && !payload.media?.length) {
      issues.push({
        code: "EMPTY_TEXT",
        severity: "error",
        field: "caption",
        message: "Threads post needs text or media",
      });
    }
    if (payload.caption.length > this.capabilities.maxTextLength) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "error",
        field: "caption",
        message: `Threads limit is ${this.capabilities.maxTextLength} characters`,
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: ThreadsCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const base = `https://graph.threads.net/v1.0/${encodeURIComponent(credentials.threadsUserId)}`;
    const first = payload.media?.[0];
    const params = new URLSearchParams({
      access_token: credentials.accessToken,
      text: payload.caption,
    });

    if (first?.mimeType.startsWith("video/")) {
      params.set("media_type", "VIDEO");
      params.set("video_url", assertSafeHttpsUrl(first.url, "Threads video URL").toString());
    } else if (first?.mimeType.startsWith("image/")) {
      params.set("media_type", "IMAGE");
      params.set("image_url", assertSafeHttpsUrl(first.url, "Threads image URL").toString());
    } else {
      params.set("media_type", "TEXT");
    }

    const container = await requestJson<ThreadsIdResponse>(
      this.id,
      `${base}/threads`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      },
      ctx,
    );

    const published = await requestJson<ThreadsIdResponse>(
      this.id,
      `${base}/threads_publish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          creation_id: container.id,
          access_token: credentials.accessToken,
        }).toString(),
      },
      ctx,
    );

    return {
      platform: this.id,
      externalPostId: published.id,
    };
  }

  async publishFirstComment(
    parentResult: PublishResult,
    text: string,
    credentials: ThreadsCredentials,
    ctx?: PublishContext,
  ): Promise<{ externalCommentId?: string }> {
    const base = `https://graph.threads.net/v1.0/${encodeURIComponent(credentials.threadsUserId)}`;
    const container = await requestJson<ThreadsIdResponse>(
      this.id,
      `${base}/threads`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          media_type: "TEXT",
          text: text.slice(0, this.capabilities.maxTextLength),
          reply_to_id: parentResult.externalPostId,
          access_token: credentials.accessToken,
        }).toString(),
      },
      ctx,
    );
    const published = await requestJson<ThreadsIdResponse>(
      this.id,
      `${base}/threads_publish`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          creation_id: container.id,
          access_token: credentials.accessToken,
        }).toString(),
      },
      ctx,
    );
    return { externalCommentId: published.id };
  }
}
