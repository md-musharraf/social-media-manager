import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson } from "../http.js";
import {
  PlatformError,
  type PlatformAdapter,
  type PublishContext,
  type PublishPayload,
  type PublishResult,
} from "../types.js";

export interface TelegramCredentials {
  botToken: string;
  chatId: string;
}

interface TelegramApiResponse {
  ok: boolean;
  result?: {
    message_id?: number;
    chat?: { username?: string };
  };
}

export class TelegramAdapter implements PlatformAdapter<TelegramCredentials> {
  readonly id = "telegram" as const;
  readonly displayName = "Telegram Bot API";
  readonly tier = "tier1_open" as const;
  readonly capabilities = {
    formats: ["POST", "SHORT", "REEL"] as const,
    firstComment: false,
    tokenRefresh: false,
    maxTextLength: 4096,
    mediaLimits: {
      maxImages: 10,
      aspectRatios: ["1:1", "4:5", "16:9", "9:16"],
    },
  };

  validate(payload: PublishPayload): ValidationIssue[] {
    const issues = runPreflightChecks({
      platform: this.id,
      format: payload.format,
      text: payload.caption,
      bannedWords: payload.bannedWords,
    });
    const hasMedia = Boolean(payload.media?.length);
    const maxLen = hasMedia ? 1024 : this.capabilities.maxTextLength;

    if (!payload.caption.trim() && !hasMedia) {
      issues.push({
        code: "EMPTY_TEXT",
        severity: "error",
        field: "caption",
        message: "Telegram post needs text or media",
      });
    }
    if (payload.caption.length > maxLen) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "error",
        field: "caption",
        message: `Telegram limit is ${maxLen} characters for ${hasMedia ? "media captions" : "text posts"}`,
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: TelegramCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const base = `https://api.telegram.org/bot${credentials.botToken}`;
    const firstMedia = payload.media?.[0];

    let endpoint = "sendMessage";
    let body: Record<string, unknown> = {
      chat_id: credentials.chatId,
      text: payload.caption,
    };

    if (firstMedia) {
      const safeMediaUrl = assertSafeHttpsUrl(firstMedia.url, "Telegram media URL").toString();
      if (firstMedia.mimeType.startsWith("video/")) {
        endpoint = "sendVideo";
        body = {
          chat_id: credentials.chatId,
          video: safeMediaUrl,
          caption: payload.caption || undefined,
        };
      } else {
        endpoint = "sendPhoto";
        body = {
          chat_id: credentials.chatId,
          photo: safeMediaUrl,
          caption: payload.caption || undefined,
        };
      }
    }

    const res = await requestJson<TelegramApiResponse>(
      this.id,
      `${base}/${endpoint}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      ctx,
    );

    if (res.ok === false) {
      throw new PlatformError(this.id, "Telegram returned ok=false", { retryable: false });
    }
    const msgId = res.result?.message_id;
    const username = res.result?.chat?.username;
    return {
      platform: this.id,
      externalPostId: String(msgId ?? payload.idempotencyKey),
      externalUrl: username && msgId ? `https://t.me/${username}/${msgId}` : undefined,
    };
  }
}
