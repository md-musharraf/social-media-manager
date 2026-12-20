import type {
  MediaItemInput,
  PlatformId,
  PlatformTier,
  PostFormat,
  ValidationIssue,
} from "@smms/shared";

export interface PlatformCapabilities {
  formats: readonly PostFormat[];
  firstComment: boolean;
  tokenRefresh: boolean;
  maxTextLength: number;
  mediaLimits: {
    maxImages: number;
    maxVideoSeconds?: number;
    aspectRatios: readonly string[];
  };
}

export interface PublishPayload {
  idempotencyKey: string;
  format: PostFormat;
  title?: string;
  caption: string;
  firstCommentText?: string;
  tags?: string[];
  media?: MediaItemInput[];
  canonicalUrl?: string;
  bannedWords?: string[];
  metadata?: Record<string, unknown>;
}

export interface PublishContext {
  dryRun?: boolean;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface PublishResult {
  platform: PlatformId;
  externalPostId: string;
  externalUrl?: string;
  firstCommentPosted?: boolean;
  firstCommentError?: string;
  dryRun?: boolean;
  rawMeta?: Record<string, unknown>;
}

export interface PlatformAdapter<TCreds = Record<string, unknown>> {
  readonly id: PlatformId;
  readonly displayName: string;
  readonly tier: PlatformTier;
  readonly capabilities: PlatformCapabilities;
  validate(payload: PublishPayload): ValidationIssue[];
  publish(
    payload: PublishPayload,
    credentials: TCreds,
    ctx?: PublishContext,
  ): Promise<PublishResult>;
  publishFirstComment?(
    parentResult: PublishResult,
    text: string,
    credentials: TCreds,
    ctx?: PublishContext,
  ): Promise<{ externalCommentId?: string }>;
}

export class PlatformError extends Error {
  readonly platform: PlatformId;
  readonly statusCode?: number;
  readonly retryable: boolean;

  constructor(
    platform: PlatformId,
    message: string,
    options: { statusCode?: number; retryable?: boolean } = {},
  ) {
    super(message);
    this.name = "PlatformError";
    this.platform = platform;
    this.statusCode = options.statusCode;
    this.retryable = options.retryable ?? false;
  }
}
