export type TriggerMetric = "views" | "likes" | "saves" | "comments" | "shares";

export interface GrowthRule {
  id: string;
  name: string;
  enabled: boolean;
  metric: TriggerMetric;
  threshold: number;
  action:
    | "auto_plug_first_comment"
    | "repost_story"
    | "draft_linkedin_case_study"
    | "send_comment_dm";
  keyword?: string;
}

export interface GrowthSnapshot {
  views: number;
  likes: number;
  saves: number;
  comments: number;
  shares: number;
  incomingCommentText?: string;
}

export interface TriggeredRuleAction {
  ruleId: string;
  name: string;
  action: GrowthRule["action"];
  reason: string;
}

export function evaluateGrowthRules(
  rules: readonly GrowthRule[],
  snapshot: GrowthSnapshot,
): TriggeredRuleAction[] {
  const triggered: TriggeredRuleAction[] = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;
    const value = snapshot[rule.metric];
    if (value < rule.threshold) continue;

    if (rule.action === "send_comment_dm" && rule.keyword) {
      const text = (snapshot.incomingCommentText ?? "").toLowerCase();
      if (!text.includes(rule.keyword.toLowerCase())) continue;
    }

    triggered.push({
      ruleId: rule.id,
      name: rule.name,
      action: rule.action,
      reason: `${rule.metric} reached ${value} (threshold ${rule.threshold})`,
    });
  }

  return triggered;
}
