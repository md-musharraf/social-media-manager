import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { redactSecrets, requestJson } from "../http.js";
import {
  PlatformError,
  type PlatformAdapter,
  type PublishContext,
  type PublishPayload,
  type PublishResult,
} from "../types.js";

export interface LinkedInCredentials {
  accessToken: string;
  authorUrn: string;
  apiVersion?: string;
}

interface LinkedInCommentResponse {
  id?: string;
}

export class LinkedInAdapter implements PlatformAdapter<LinkedInCredentials> {
  readonly id = "linkedin" as const;
  readonly displayName = "LinkedIn (Posts API)";
  readonly tier = "tier2_review" as const;
  readonly capabilities = {
    formats: ["POST", "CAROUSEL", "ARTICLE"] as const,
    firstComment: true,
    tokenRefresh: true,
    maxTextLength: 3000,
    mediaLimits: {
      maxImages: 9,
      maxVideoSeconds: 600,
      aspectRatios: ["1:1", "4:5", "16:9"],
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
        message: "LinkedIn post commentary cannot be empty",
      });
    }
    if (payload.caption.length > this.capabilities.maxTextLength) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "error",
        field: "caption",
        message: `LinkedIn limit is ${this.capabilities.maxTextLength} characters`,
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: LinkedInCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const fetcher = ctx?.fetchImpl ?? fetch;
    const version = credentials.apiVersion ?? "202504";

    let res: Response;
    try {
      res = await fetcher("https://api.linkedin.com/rest/posts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${credentials.accessToken}`,
          "X-Restli-Protocol-Version": "2.0.0",
          "LinkedIn-Version": version,
        },
        body: JSON.stringify({
          author: credentials.authorUrn,
          commentary: payload.caption,
          visibility: "PUBLIC",
          distribution: {
            feedDistribution: "MAIN_FEED",
            targetEntities: [],
            thirdPartyDistributionChannels: [],
          },
          lifecycleState: "PUBLISHED",
          isReshareDisabledByAuthor: false,
        }),
        signal: AbortSignal.timeout(ctx?.timeoutMs ?? 15_000),
      });
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Network error";
      throw new PlatformError(this.id, redactSecrets(`LinkedIn request failed: ${raw}`), {
        retryable: true,
      });
    }

    if (!res.ok) {
      const errBody = redactSecrets((await res.text()).slice(0, 300));
      throw new PlatformError(this.id, `HTTP ${res.status} from linkedin: ${errBody}`, {
        statusCode: res.status,
        retryable: res.status === 429 || res.status >= 500,
      });
    }

    const postUrn = res.headers.get("x-restli-id") ?? payload.idempotencyKey;
    return {
      platform: this.id,
      externalPostId: postUrn,
      externalUrl: postUrn.startsWith("urn:li:")
        ? `https://www.linkedin.com/feed/update/${encodeURIComponent(postUrn)}/`
        : undefined,
    };
  }

  async publishFirstComment(
    parentResult: PublishResult,
    text: string,
    credentials: LinkedInCredentials,
    ctx?: PublishContext,
  ): Promise<{ externalCommentId?: string }> {
    const version = credentials.apiVersion ?? "202504";
    const encodedUrn = encodeURIComponent(parentResult.externalPostId);
    const res = await requestJson<LinkedInCommentResponse>(
      this.id,
      `https://api.linkedin.com/rest/socialActions/${encodedUrn}/comments`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${credentials.accessToken}`,
          "X-Restli-Protocol-Version": "2.0.0",
          "LinkedIn-Version": version,
        },
        body: JSON.stringify({
          actor: credentials.authorUrn,
          message: { text: text.slice(0, 1250) },
        }),
      },
      ctx,
    );
    return { externalCommentId: res.id };
  }
}
