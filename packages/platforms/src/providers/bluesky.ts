import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson, stripTrailingSlash } from "../http.js";
import {
  PlatformError,
  type PlatformAdapter,
  type PublishContext,
  type PublishPayload,
  type PublishResult,
} from "../types.js";

export interface BlueskyCredentials {
  identifier: string;
  appPassword: string;
  pdsUrl?: string;
}

interface BskySession {
  did: string;
  accessJwt: string;
  handle?: string;
}

interface BskyCreateRecordResponse {
  uri: string;
  cid: string;
}

export class BlueskyAdapter implements PlatformAdapter<BlueskyCredentials> {
  readonly id = "bluesky" as const;
  readonly displayName = "Bluesky (AT Protocol)";
  readonly tier = "tier1_open" as const;
  readonly capabilities = {
    formats: ["POST", "THREAD"] as const,
    firstComment: true,
    tokenRefresh: true,
    maxTextLength: 300,
    mediaLimits: {
      maxImages: 4,
      maxVideoSeconds: 180,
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
        message: "Bluesky post text cannot be empty",
      });
    }
    if (payload.caption.length > this.capabilities.maxTextLength) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "error",
        field: "caption",
        message: `Bluesky limit is ${this.capabilities.maxTextLength} characters (got ${payload.caption.length})`,
      });
    }
    return issues;
  }

  private getBaseUrl(creds: BlueskyCredentials): string {
    const raw = creds.pdsUrl ?? "https://bsky.social";
    return stripTrailingSlash(assertSafeHttpsUrl(raw, "Bluesky PDS URL").toString());
  }

  private async createSession(
    baseUrl: string,
    creds: BlueskyCredentials,
    ctx?: PublishContext,
  ): Promise<BskySession> {
    return requestJson<BskySession>(
      this.id,
      `${baseUrl}/xrpc/com.atproto.server.createSession`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: creds.identifier,
          password: creds.appPassword,
        }),
      },
      ctx,
    );
  }

  async publish(
    payload: PublishPayload,
    credentials: BlueskyCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const baseUrl = this.getBaseUrl(credentials);
    const session = await this.createSession(baseUrl, credentials, ctx);
    const record = await requestJson<BskyCreateRecordResponse>(
      this.id,
      `${baseUrl}/xrpc/com.atproto.repo.createRecord`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessJwt}`,
        },
        body: JSON.stringify({
          repo: session.did,
          collection: "app.bsky.feed.post",
          record: {
            $type: "app.bsky.feed.post",
            text: payload.caption,
            createdAt: new Date().toISOString(),
          },
        }),
      },
      ctx,
    );

    const rkey = record.uri.split("/").pop() ?? "";
    const handle = session.handle ?? credentials.identifier;
    return {
      platform: this.id,
      externalPostId: record.uri,
      externalUrl: rkey ? `https://bsky.app/profile/${encodeURIComponent(handle)}/post/${rkey}` : undefined,
      rawMeta: { cid: record.cid, did: session.did },
    };
  }

  async publishFirstComment(
    parentResult: PublishResult,
    text: string,
    credentials: BlueskyCredentials,
    ctx?: PublishContext,
  ): Promise<{ externalCommentId?: string }> {
    const cid = parentResult.rawMeta?.cid;
    if (typeof cid !== "string" || !cid) {
      throw new PlatformError(this.id, "Missing parent CID required for Bluesky reply", {
        retryable: false,
      });
    }
    const baseUrl = this.getBaseUrl(credentials);
    const session = await this.createSession(baseUrl, credentials, ctx);
    const reply = await requestJson<BskyCreateRecordResponse>(
      this.id,
      `${baseUrl}/xrpc/com.atproto.repo.createRecord`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessJwt}`,
        },
        body: JSON.stringify({
          repo: session.did,
          collection: "app.bsky.feed.post",
          record: {
            $type: "app.bsky.feed.post",
            text: text.slice(0, this.capabilities.maxTextLength),
            createdAt: new Date().toISOString(),
            reply: {
              root: { uri: parentResult.externalPostId, cid },
              parent: { uri: parentResult.externalPostId, cid },
            },
          },
        }),
      },
      ctx,
    );
    return { externalCommentId: reply.uri };
  }
}
