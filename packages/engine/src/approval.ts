import { createHash } from "node:crypto";
import { generateOpaqueToken, safeEquals } from "@smms/shared";

export interface IssuedApprovalLink {
  token: string;
  tokenHash: string;
  expiresAt: Date;
  url: string;
}

export function hashApprovalToken(rawToken: string): string {
  return createHash("sha256").update(rawToken, "utf8").digest("hex");
}

export function issueApprovalLink(
  baseUrl: string,
  postId: string,
  ttlHours = 72,
  now: Date = new Date(),
): IssuedApprovalLink {
  if (!Number.isFinite(ttlHours) || ttlHours < 1 || ttlHours > 720) {
    throw new Error("Approval link TTL must be between 1 and 720 hours");
  }
  const token = generateOpaqueToken(32);
  const tokenHash = hashApprovalToken(token);
  const expiresAt = new Date(now.getTime() + ttlHours * 3_600_000);
  const trimmedBase = baseUrl.replace(/\/+$/, "");
  const url = `${trimmedBase}/approve/${encodeURIComponent(postId)}?token=${encodeURIComponent(token)}`;
  return { token, tokenHash, expiresAt, url };
}

export function verifyApprovalToken(
  providedToken: string,
  storedHash: string,
  expiresAt: Date,
  usedAt: Date | null | undefined,
  now: Date = new Date(),
): { valid: boolean; reason?: "expired" | "already_used" | "mismatch" } {
  if (usedAt) return { valid: false, reason: "already_used" };
  if (now.getTime() >= expiresAt.getTime()) return { valid: false, reason: "expired" };
  const candidateHash = hashApprovalToken(providedToken);
  if (!safeEquals(candidateHash, storedHash)) return { valid: false, reason: "mismatch" };
  return { valid: true };
}
