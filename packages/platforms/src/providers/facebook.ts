import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson } from "../http.js";
import type {
  PlatformAdapter,
  PublishContext,
  PublishPayload,
  PublishResult,
} from "../types.js";

export interface FacebookCredentials {
  pageId: string;
  pageAccessToken: string;
  graphVersion?: string;
}

interface FacebookPostResponse {
  id: string;
  post_id?: string;
}

export class FacebookAdapter implements PlatformAdapter<FacebookCredentials> {
  readonly id = "facebook" as const;
  readonly displayName = "Facebook Pages (Graph API)";
  readonly tier = "tier2_review" as const;
  readonly capabilities = {
    formats: ["POST", "REEL", "STORY", "CAROUSEL"] as const,
    firstComment: true,
    tokenRefresh: true,
    maxTextLength: 63_206,
    mediaLimits: {
      maxImages: 10,
      maxVideoSeconds: 240,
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
        message: "Facebook Page post needs text or media",
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: FacebookCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const version = credentials.graphVersion ?? "v22.0";
    const base = `https://graph.facebook.com/${version}/${encodeURIComponent(credentials.pageId)}`;
    const first = payload.media?.[0];

    let endpoint = `${base}/feed`;
    const params = new URLSearchParams({ access_token: credentials.pageAccessToken });

    if (first && first.mimeType.startsWith("image/")) {
      endpoint = `${base}/photos`;
      params.set("url", assertSafeHttpsUrl(first.url, "Facebook photo URL").toString());
      if (payload.caption) params.set("caption", payload.caption);
    } else if (first && first.mimeType.startsWith("video/")) {
      endpoint = `${base}/videos`;
      params.set("file_url", assertSafeHttpsUrl(first.url, "Facebook video URL").toString());
      if (payload.caption) params.set("description", payload.caption);
    } else {
      params.set("message", payload.caption);
      if (payload.canonicalUrl) {
        params.set("link", assertSafeHttpsUrl(payload.canonicalUrl, "Facebook link URL").toString());
      }
    }

    const res = await requestJson<FacebookPostResponse>(
      this.id,
      endpoint,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
      },
      ctx,
    );

    const id = res.post_id ?? res.id;
    return {
      platform: this.id,
      externalPostId: id,
      externalUrl: `https://www.facebook.com/${id}`,
    };
  }

  async publishFirstComment(
    parentResult: PublishResult,
    text: string,
    credentials: FacebookCredentials,
    ctx?: PublishContext,
  ): Promise<{ externalCommentId?: string }> {
    const version = credentials.graphVersion ?? "v22.0";
    const params = new URLSearchParams({
      message: text,
      access_token: credentials.pageAccessToken,
    });
    const res = await requestJson<FacebookPostResponse>(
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
