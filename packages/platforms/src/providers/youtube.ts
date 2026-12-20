import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, redactSecrets, requestJson } from "../http.js";
import {
  PlatformError,
  type PlatformAdapter,
  type PublishContext,
  type PublishPayload,
  type PublishResult,
} from "../types.js";

export interface YouTubeCredentials {
  accessToken?: string;
  refreshToken?: string;
  clientId?: string;
  clientSecret?: string;
}

interface GoogleTokenResponse {
  access_token: string;
}

interface YouTubeUploadResponse {
  id?: string;
}

export class YouTubeAdapter implements PlatformAdapter<YouTubeCredentials> {
  readonly id = "youtube" as const;
  readonly displayName = "YouTube & Shorts (Data API v3)";
  readonly tier = "tier1_open" as const;
  readonly capabilities = {
    formats: ["POST", "SHORT"] as const,
    firstComment: false,
    tokenRefresh: true,
    maxTextLength: 5000,
    mediaLimits: {
      maxImages: 0,
      maxVideoSeconds: 43_200,
      aspectRatios: ["16:9", "9:16"],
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
        message: "YouTube video requires a title",
      });
    } else if (payload.title.length > 100) {
      issues.push({
        code: "TITLE_TOO_LONG",
        severity: "error",
        field: "title",
        message: "YouTube title limit is 100 characters",
      });
    }
    if (payload.caption.length > this.capabilities.maxTextLength) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "error",
        field: "caption",
        message: `YouTube description limit is ${this.capabilities.maxTextLength} characters`,
      });
    }
    const video = payload.media?.find((m) => m.mimeType.startsWith("video/"));
    if (!video) {
      issues.push({
        code: "MISSING_VIDEO",
        severity: "error",
        field: "media",
        message: "YouTube upload requires a video media item",
      });
    }
    return issues;
  }

  private async resolveAccessToken(
    creds: YouTubeCredentials,
    ctx?: PublishContext,
  ): Promise<string> {
    if (creds.accessToken) return creds.accessToken;
    if (!creds.refreshToken || !creds.clientId || !creds.clientSecret) {
      throw new PlatformError(
        this.id,
        "YouTube requires accessToken or refreshToken + clientId + clientSecret",
        { retryable: false },
      );
    }
    const body = new URLSearchParams({
      client_id: creds.clientId,
      client_secret: creds.clientSecret,
      refresh_token: creds.refreshToken,
      grant_type: "refresh_token",
    });
    const token = await requestJson<GoogleTokenResponse>(
      this.id,
      "https://oauth2.googleapis.com/token",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
      },
      ctx,
    );
    return token.access_token;
  }

  async publish(
    payload: PublishPayload,
    credentials: YouTubeCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const video = payload.media?.find((m) => m.mimeType.startsWith("video/"));
    if (!video) {
      throw new PlatformError(this.id, "YouTube upload requires a video media item", {
        retryable: false,
      });
    }
    const videoUrl = assertSafeHttpsUrl(video.url, "YouTube source video URL").toString();
    const accessToken = await this.resolveAccessToken(credentials, ctx);
    const fetcher = ctx?.fetchImpl ?? fetch;

    const title = payload.title?.trim() ?? "Untitled Video";
    const description =
      payload.format === "SHORT" && !payload.caption.toLowerCase().includes("#shorts")
        ? `${payload.caption}\n#Shorts`.trim()
        : payload.caption;

    const privacyStatus =
      payload.metadata?.privacyStatus === "private" || payload.metadata?.privacyStatus === "unlisted"
        ? payload.metadata.privacyStatus
        : "public";

    let initRes: Response;
    try {
      initRes = await fetcher(
        "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json; charset=UTF-8",
            "X-Upload-Content-Type": video.mimeType,
          },
          body: JSON.stringify({
            snippet: {
              title,
              description,
              tags: payload.tags,
              categoryId:
                typeof payload.metadata?.categoryId === "string"
                  ? payload.metadata.categoryId
                  : "22",
            },
            status: { privacyStatus },
          }),
          signal: AbortSignal.timeout(ctx?.timeoutMs ?? 15_000),
        },
      );
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Network error";
      throw new PlatformError(this.id, redactSecrets(`YouTube init failed: ${raw}`), {
        retryable: true,
      });
    }

    if (!initRes.ok) {
      const errBody = redactSecrets((await initRes.text()).slice(0, 300));
      throw new PlatformError(this.id, `YouTube resumable init failed (${initRes.status}): ${errBody}`, {
        statusCode: initRes.status,
        retryable: initRes.status === 429 || initRes.status >= 500,
      });
    }

    const uploadUrl = initRes.headers.get("location");
    if (!uploadUrl) {
      throw new PlatformError(this.id, "YouTube did not return a resumable upload Location header", {
        retryable: false,
      });
    }
    const safeUploadUrl = assertSafeHttpsUrl(uploadUrl, "YouTube upload URL").toString();

    let mediaRes: Response;
    try {
      mediaRes = await fetcher(videoUrl, {
        signal: AbortSignal.timeout(ctx?.timeoutMs ?? 30_000),
      });
    } catch (err) {
      const raw = err instanceof Error ? err.message : "Network error";
      throw new PlatformError(this.id, redactSecrets(`Failed to fetch source video: ${raw}`), {
        retryable: true,
      });
    }
    if (!mediaRes.ok) {
      throw new PlatformError(this.id, `Failed to fetch source video (HTTP ${mediaRes.status})`, {
        retryable: mediaRes.status >= 500,
      });
    }
    const videoBytes = await mediaRes.arrayBuffer();

    const uploadData = await requestJson<YouTubeUploadResponse>(
      this.id,
      safeUploadUrl,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": video.mimeType,
        },
        body: videoBytes,
      },
      ctx,
    );

    const videoId = uploadData.id ?? payload.idempotencyKey;
    return {
      platform: this.id,
      externalPostId: videoId,
      externalUrl: uploadData.id ? `https://www.youtube.com/watch?v=${uploadData.id}` : undefined,
    };
  }
}
