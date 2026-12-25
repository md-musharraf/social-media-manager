import type { PlatformId } from "@smms/shared";

export interface EvergreenPostMetric {
  postId: string;
  platform: PlatformId;
  publishedAt: Date;
  lastRecycledAt?: Date | null;
  caption: string;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
}

export interface EvergreenCandidate {
  postId: string;
  platform: PlatformId;
  score: number;
  reason: string;
  suggestedHookPrefix: string;
}

const MS_PER_DAY = 86_400_000;

export function rankEvergreenCandidates(
  posts: readonly EvergreenPostMetric[],
  options: { now?: Date; minAgeDays?: number; cooldownDays?: number; limit?: number } = {},
): EvergreenCandidate[] {
  const now = options.now ?? new Date();
  const minAgeMs = (options.minAgeDays ?? 60) * MS_PER_DAY;
  const cooldownMs = (options.cooldownDays ?? 90) * MS_PER_DAY;
  const limit = options.limit ?? 10;

  return posts
    .filter((post) => {
      if (now.getTime() - post.publishedAt.getTime() < minAgeMs) return false;
      if (post.lastRecycledAt && now.getTime() - post.lastRecycledAt.getTime() < cooldownMs) {
        return false;
      }
      return post.reach > 0;
    })
    .map((post) => {
      // Weight high-intent signals (saves, shares, comments) above passive likes.
      const weighted = post.likes * 1 + post.comments * 3 + post.shares * 4 + post.saves * 5;
      const score = Number(((weighted / post.reach) * 100).toFixed(2));
      const saveRate = ((post.saves / post.reach) * 100).toFixed(1);
      return {
        postId: post.postId,
        platform: post.platform,
        score,
        reason: `Weighted engagement ${score} (${saveRate}% save rate across ${post.reach} reach)`,
        suggestedHookPrefix: "Quick refresher for new followers:",
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
