import type { PlatformId } from "@smms/shared";
import {
  PlatformError,
  redactSecrets,
  type PlatformRegistry,
  type PublishContext,
  type PublishPayload,
  type PublishResult,
} from "@smms/platforms";

export interface PublishAttemptRecord {
  attemptNumber: number;
  succeeded: boolean;
  statusCode?: number;
  latencyMs: number;
  redactedError?: string;
}

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  onDeadLetter?: (info: {
    platform: PlatformId;
    idempotencyKey: string;
    attempts: PublishAttemptRecord[];
    lastError: string;
  }) => Promise<void> | void;
}

export interface RetryOutcome {
  status: "published" | "partially_published" | "failed";
  result?: PublishResult;
  attempts: PublishAttemptRecord[];
  lastError?: string;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function computeBackoffMs(attempt: number, baseDelayMs: number, maxDelayMs: number): number {
  const exp = baseDelayMs * Math.pow(2, Math.max(0, attempt - 1));
  return Math.min(exp, maxDelayMs);
}

export async function publishWithRetry(
  registry: PlatformRegistry,
  platform: PlatformId,
  payload: PublishPayload,
  credentials: Record<string, unknown>,
  ctx: PublishContext = {},
  options: RetryOptions = {},
): Promise<RetryOutcome> {
  const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
  const baseDelayMs = Math.max(1, options.baseDelayMs ?? 250);
  const maxDelayMs = Math.max(baseDelayMs, options.maxDelayMs ?? 5_000);
  const sleep = options.sleep ?? defaultSleep;
  const attempts: PublishAttemptRecord[] = [];
  let lastError = "";

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const start = Date.now();
    try {
      const result = await registry.publish(platform, payload, credentials, ctx);
      attempts.push({
        attemptNumber: attempt,
        succeeded: true,
        latencyMs: Math.max(0, Date.now() - start),
      });

      // Never retry the parent post if only the first comment failed.
      if (result.firstCommentError) {
        return {
          status: "partially_published",
          result,
          attempts,
          lastError: redactSecrets(result.firstCommentError),
        };
      }
      return { status: "published", result, attempts };
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : "Unknown publish error";
      const safeError = redactSecrets(rawMessage);
      const statusCode = err instanceof PlatformError ? err.statusCode : undefined;
      const retryable = err instanceof PlatformError ? err.retryable : false;

      attempts.push({
        attemptNumber: attempt,
        succeeded: false,
        statusCode,
        latencyMs: Math.max(0, Date.now() - start),
        redactedError: safeError,
      });
      lastError = safeError;

      if (!retryable || attempt >= maxAttempts) {
        break;
      }
      await sleep(computeBackoffMs(attempt, baseDelayMs, maxDelayMs));
    }
  }

  if (options.onDeadLetter) {
    await options.onDeadLetter({
      platform,
      idempotencyKey: payload.idempotencyKey,
      attempts,
      lastError,
    });
  }

  return { status: "failed", attempts, lastError };
}
