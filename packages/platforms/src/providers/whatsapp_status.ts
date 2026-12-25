import { runPreflightChecks, type ValidationIssue } from "@smms/shared";
import type {
  PlatformAdapter,
  PublishContext,
  PublishPayload,
  PublishResult,
} from "../types.js";

export class WhatsAppStatusAdapter implements PlatformAdapter<Record<string, unknown>> {
  readonly id = "whatsapp_status" as const;
  readonly displayName = "WhatsApp Status (Hybrid Handoff)";
  readonly tier = "handoff_only" as const;
  readonly capabilities = {
    formats: ["STORY"] as const,
    firstComment: false,
    tokenRefresh: false,
    maxTextLength: 700,
    mediaLimits: {
      maxImages: 1,
      maxVideoSeconds: 30,
      aspectRatios: ["9:16"],
    },
  };

  validate(payload: PublishPayload): ValidationIssue[] {
    const issues = runPreflightChecks({
      platform: this.id,
      format: payload.format,
      text: payload.caption,
      bannedWords: payload.bannedWords,
    });
    if (payload.caption.length > this.capabilities.maxTextLength) {
      issues.push({
        code: "TEXT_TOO_LONG",
        severity: "warning",
        field: "caption",
        message: `WhatsApp Status captions work best under ${this.capabilities.maxTextLength} characters`,
      });
    }
    return issues;
  }

  async publish(
    payload: PublishPayload,
    _credentials: Record<string, unknown>,
    _ctx?: PublishContext,
  ): Promise<PublishResult> {
    return {
      platform: this.id,
      externalPostId: `handoff_whatsapp_${payload.idempotencyKey.slice(0, 12)}`,
      rawMeta: {
        handoffStatus: "handoff_pending",
        checklist: [
          "Save prepared 9:16 media to phone",
          "Copy caption to clipboard",
          "Open WhatsApp Status and attach interactive link/text",
        ],
      },
    };
  }
}
