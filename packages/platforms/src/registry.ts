import type { PlatformId, ValidationIssue } from "@smms/shared";
import { BlueskyAdapter } from "./providers/bluesky.js";
import { DevToAdapter } from "./providers/devto.js";
import { DiscordAdapter } from "./providers/discord.js";
import { FacebookAdapter } from "./providers/facebook.js";
import { HashnodeAdapter } from "./providers/hashnode.js";
import { InstagramAdapter } from "./providers/instagram.js";
import { LinkedInAdapter } from "./providers/linkedin.js";
import { MastodonAdapter } from "./providers/mastodon.js";
import { PinterestAdapter } from "./providers/pinterest.js";
import { RedditAdapter } from "./providers/reddit.js";
import { TelegramAdapter } from "./providers/telegram.js";
import { ThreadsAdapter } from "./providers/threads.js";
import { TikTokAdapter } from "./providers/tiktok.js";
import { TumblrAdapter } from "./providers/tumblr.js";
import { WhatsAppStatusAdapter } from "./providers/whatsapp_status.js";
import { WordPressAdapter } from "./providers/wordpress.js";
import { XAdapter } from "./providers/x.js";
import { YouTubeAdapter } from "./providers/youtube.js";
import {
  PlatformError,
  type PlatformAdapter,
  type PublishContext,
  type PublishPayload,
  type PublishResult,
} from "./types.js";

export class PlatformRegistry {
  private readonly adapters = new Map<PlatformId, PlatformAdapter<any>>();

  register<TCreds>(adapter: PlatformAdapter<TCreds>): this {
    this.adapters.set(adapter.id, adapter);
    return this;
  }

  get(id: PlatformId): PlatformAdapter<any> {
    const adapter = this.adapters.get(id);
    if (!adapter) {
      throw new PlatformError(id, `No adapter registered for platform "${id}"`, {
        retryable: false,
      });
    }
    return adapter;
  }

  has(id: PlatformId): boolean {
    return this.adapters.has(id);
  }

  list(): PlatformAdapter<any>[] {
    return Array.from(this.adapters.values());
  }

  validate(id: PlatformId, payload: PublishPayload): ValidationIssue[] {
    return this.get(id).validate(payload);
  }

  async publish(
    id: PlatformId,
    payload: PublishPayload,
    credentials: Record<string, unknown>,
    ctx?: PublishContext,
  ): Promise<PublishResult> {
    const adapter = this.get(id);
    const issues = adapter.validate(payload);
    const errors = issues.filter((i) => i.severity === "error");
    if (errors.length > 0) {
      throw new PlatformError(
        id,
        `Pre-flight validation failed: ${errors.map((e) => e.message).join("; ")}`,
        { retryable: false },
      );
    }

    if (ctx?.dryRun) {
      return {
        platform: id,
        externalPostId: `dryrun_${id}_${payload.idempotencyKey.slice(0, 12)}`,
        firstCommentPosted: Boolean(payload.firstCommentText && adapter.capabilities.firstComment),
        dryRun: true,
      };
    }

    const result = await adapter.publish(payload, credentials, ctx);

    if (payload.firstCommentText && adapter.publishFirstComment) {
      try {
        await adapter.publishFirstComment(result, payload.firstCommentText, credentials, ctx);
        return { ...result, firstCommentPosted: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : "First comment failed";
        return { ...result, firstCommentPosted: false, firstCommentError: message };
      }
    }

    return result;
  }
}

export function createDefaultRegistry(): PlatformRegistry {
  return new PlatformRegistry()
    // Tier 1: Free & open (no heavy app review)
    .register(new BlueskyAdapter())
    .register(new MastodonAdapter())
    .register(new TelegramAdapter())
    .register(new DiscordAdapter())
    .register(new YouTubeAdapter())
    .register(new DevToAdapter())
    .register(new HashnodeAdapter())
    .register(new WordPressAdapter())
    .register(new TumblrAdapter())
    // Tier 2: Free official APIs (app review for public SaaS)
    .register(new InstagramAdapter())
    .register(new FacebookAdapter())
    .register(new ThreadsAdapter())
    .register(new LinkedInAdapter())
    .register(new PinterestAdapter())
    .register(new TikTokAdapter())
    // Tier 3: BYOK / legacy OAuth / hybrid mobile handoff
    .register(new XAdapter())
    .register(new RedditAdapter())
    .register(new WhatsAppStatusAdapter());
}
