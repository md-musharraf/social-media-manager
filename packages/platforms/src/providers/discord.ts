import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import { assertSafeHttpsUrl, requestJson } from "../http.js";
import type {
  PlatformAdapter,
  PublishContext,
  PublishPayload,
  PublishResult,
} from "../types.js";

export interface DiscordCredentials {
  webhookUrl: string;
  username?: string;
}

const ALLOWED_DISCORD_HOSTS = new Set([
  "discord.com",
  "www.discord.com",
  "canary.discord.com",
  "ptb.discord.com",
  "discordapp.com",
]);

interface DiscordMessageResponse {
  id?: string;
  channel_id?: string;
}

export function validateDiscordWebhookUrl(rawUrl: string): URL {
  const parsed = assertSafeHttpsUrl(rawUrl, "Discord webhook URL");
  if (!ALLOWED_DISCORD_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error("Invalid Discord webhook URL: host must be discord.com or discordapp.com");
  }
  if (!parsed.pathname.startsWith("/api/webhooks/")) {
    throw new Error("Invalid Discord webhook URL: path must start with /api/webhooks/");
  }
  return parsed;
}

export class DiscordAdapter implements PlatformAdapter<DiscordCredentials> {
  readonly id = "discord" as const;
  readonly displayName = "Discord Webhook";
  readonly tier = "tier1_open" as const;
  readonly capabilities = {
    formats: ["POST"] as const,
    firstComment: false,
    tokenRefresh: false,
    maxTextLength: 2000,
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
    if (!payload.caption.trim() && !payload.media?.length) {
      issues.push({
        code: "EMPTY_TEXT",
        severity: "error",
        field: "caption",
        message: "Discord message needs content or media",
      });
    }
    if (payload.caption.length > this.capabilities.maxTextLength) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "error",
        field: "caption",
        message: `Discord limit is ${this.capabilities.maxTextLength} characters`,
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    credentials: DiscordCredentials,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const webhookUrl = validateDiscordWebhookUrl(credentials.webhookUrl);
    webhookUrl.searchParams.set("wait", "true");

    const embeds = payload.media
      ?.filter((m) => m.mimeType.startsWith("image/"))
      .slice(0, 4)
      .map((m) => ({ image: { url: assertSafeHttpsUrl(m.url, "Discord embed image").toString() } }));

    const res = await requestJson<DiscordMessageResponse>(
      this.id,
      webhookUrl.toString(),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: payload.caption,
          username: credentials.username,
          embeds: embeds?.length ? embeds : undefined,
        }),
      },
      ctx,
    );

    return {
      platform: this.id,
      externalPostId: res.id ?? payload.idempotencyKey,
      rawMeta: res.channel_id ? { channelId: res.channel_id } : undefined,
    };
  }
}
