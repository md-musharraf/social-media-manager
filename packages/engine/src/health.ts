import type { PlatformId } from "@smms/shared";

export interface AccountExpirySnapshot {
  id: string;
  workspaceId: string;
  platform: PlatformId;
  displayName: string;
  expiresAt: Date | null;
  expiryAlertSentAt: Date | null;
}

export interface ExpiryAlert {
  accountId: string;
  workspaceId: string;
  platform: PlatformId;
  displayName: string;
  healthStatus: "expiring_soon" | "expired";
  daysRemaining: number;
}

const MS_PER_DAY = 86_400_000;

export function findExpiringAccounts(
  accounts: readonly AccountExpirySnapshot[],
  now: Date = new Date(),
  warnDays = 7,
  alertCooldownHours = 24,
): ExpiryAlert[] {
  const alerts: ExpiryAlert[] = [];
  const cooldownMs = alertCooldownHours * 3_600_000;

  for (const account of accounts) {
    if (!account.expiresAt) continue;

    if (account.expiryAlertSentAt && now.getTime() - account.expiryAlertSentAt.getTime() < cooldownMs) {
      continue;
    }

    const diffMs = account.expiresAt.getTime() - now.getTime();
    const daysRemaining = Math.ceil(diffMs / MS_PER_DAY);

    if (diffMs <= 0) {
      alerts.push({
        accountId: account.id,
        workspaceId: account.workspaceId,
        platform: account.platform,
        displayName: account.displayName,
        healthStatus: "expired",
        daysRemaining: 0,
      });
    } else if (diffMs <= warnDays * MS_PER_DAY) {
      alerts.push({
        accountId: account.id,
        workspaceId: account.workspaceId,
        platform: account.platform,
        displayName: account.displayName,
        healthStatus: "expiring_soon",
        daysRemaining,
      });
    }
  }

  return alerts;
}
