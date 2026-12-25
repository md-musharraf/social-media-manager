"use client";

import {
  evaluateGrowthRules,
  findExpiringAccounts,
  rankEvergreenCandidates,
  type GrowthRule,
} from "@smms/engine/rules";
import { useMemo, useState } from "react";

const INITIAL_RULES: GrowthRule[] = [
  {
    id: "rule-auto-plug",
    name: "Auto-plug link comment on viral Reel",
    enabled: true,
    metric: "views",
    threshold: 10000,
    action: "auto_plug_first_comment",
  },
  {
    id: "rule-comment-dm",
    name: "Comment-to-DM guide trigger",
    enabled: true,
    metric: "comments",
    threshold: 1,
    action: "send_comment_dm",
    keyword: "GUIDE",
  },
  {
    id: "rule-repost-story",
    name: "Repost winning post to Story",
    enabled: true,
    metric: "saves",
    threshold: 75,
    action: "repost_story",
  },
];

const SAMPLE_EVERGREEN = [
  {
    postId: "li-checklist-04",
    platform: "linkedin" as const,
    publishedAt: new Date("2026-09-02T10:00:00Z"),
    caption: "7-point release checklist for solo founders",
    reach: 4200,
    likes: 112,
    comments: 31,
    shares: 29,
    saves: 94,
  },
  {
    postId: "ig-carousel-19",
    platform: "instagram" as const,
    publishedAt: new Date("2026-08-18T12:00:00Z"),
    caption: "Hinglish hooks that hold attention past 3 seconds",
    reach: 8900,
    likes: 340,
    comments: 46,
    shares: 88,
    saves: 215,
  },
];

const SAMPLE_ACCOUNTS = [
  {
    id: "acc-ig",
    workspaceId: "demo",
    platform: "instagram" as const,
    displayName: "Instagram Business (sample)",
    expiresAt: new Date(Date.now() + 3 * 86_400_000),
    expiryAlertSentAt: null,
  },
  {
    id: "acc-li",
    workspaceId: "demo",
    platform: "linkedin" as const,
    displayName: "LinkedIn Page (sample)",
    expiresAt: new Date(Date.now() - 86_400_000),
    expiryAlertSentAt: null,
  },
];

export function AutomationView() {
  const [rules, setRules] = useState<GrowthRule[]>(INITIAL_RULES);
  const [views, setViews] = useState(12400);
  const [saves, setSaves] = useState(82);
  const [comments, setComments] = useState(14);
  const [commentText, setCommentText] = useState("Send me the GUIDE link please");

  const triggered = useMemo(
    () =>
      evaluateGrowthRules(rules, {
        views,
        likes: 410,
        saves,
        comments,
        shares: 25,
        incomingCommentText: commentText,
      }),
    [rules, views, saves, comments, commentText],
  );

  const evergreen = useMemo(
    () => rankEvergreenCandidates(SAMPLE_EVERGREEN, { now: new Date("2026-12-25T10:00:00Z") }),
    [],
  );

  const expiryAlerts = useMemo(() => findExpiringAccounts(SAMPLE_ACCOUNTS), []);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start enter-fade">
      <div className="flex flex-col gap-5">
        {/* IF-THEN Rules simulator */}
        <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-4">
          <div>
            <h2 className="text-[15px] font-medium text-ink">IF-THEN growth rules</h2>
            <p className="text-[12px] text-ink-muted mt-0.5">
              Adjust sample metrics below to test which rules trigger live.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] text-ink-secondary">Views</span>
              <input
                type="number"
                value={views}
                onChange={(e) => setViews(Math.max(0, Number(e.target.value) || 0))}
                className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] font-mono tabular-nums text-ink focus:outline-none focus:border-ambercue"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] text-ink-secondary">Saves</span>
              <input
                type="number"
                value={saves}
                onChange={(e) => setSaves(Math.max(0, Number(e.target.value) || 0))}
                className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] font-mono tabular-nums text-ink focus:outline-none focus:border-ambercue"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] text-ink-secondary">Comments</span>
              <input
                type="number"
                value={comments}
                onChange={(e) => setComments(Math.max(0, Number(e.target.value) || 0))}
                className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] font-mono tabular-nums text-ink focus:outline-none focus:border-ambercue"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] text-ink-secondary">Latest comment</span>
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[12px] text-ink focus:outline-none focus:border-ambercue"
              />
            </label>
          </div>

          <div className="divide-y divide-line">
            {rules.map((rule) => {
              const hit = triggered.find((t) => t.ruleId === rule.id);
              return (
                <div key={rule.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) =>
                        setRules((prev) =>
                          prev.map((item) =>
                            item.id === rule.id ? { ...item, enabled: e.target.checked } : item,
                          ),
                        )
                      }
                      className="mt-1 accent-[#d9922b]"
                    />
                    <div className="min-w-0">
                      <p className="text-[13px] text-ink">{rule.name}</p>
                      <p className="text-[12px] font-mono text-ink-muted">
                        when {rule.metric} &gt;= {rule.threshold}
                        {rule.keyword ? ` · keyword "${rule.keyword}"` : ""}
                      </p>
                      {hit && <p className="text-[12px] text-ok mt-0.5">Matched: {hit.reason}</p>}
                    </div>
                  </div>
                  <span
                    className={`text-[12px] font-mono shrink-0 ${
                      hit ? "text-ok" : "text-ink-muted"
                    }`}
                  >
                    {hit ? "Triggered" : rule.enabled ? "Waiting" : "Paused"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Evergreen recycler */}
        <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-3">
          <div>
            <h3 className="text-[14px] font-medium text-ink">Evergreen recycle candidates</h3>
            <p className="text-[12px] text-ink-muted mt-0.5">
              Ranked by weighted saves, shares, and comments after the 60-day age window (sample data).
            </p>
          </div>
          <div className="divide-y divide-line">
            {evergreen.map((item) => (
              <div key={item.postId} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[13px] text-ink font-mono">{item.postId}</p>
                  <p className="text-[12px] text-ink-secondary">{item.reason}</p>
                </div>
                <span className="text-[13px] font-mono tabular-nums text-ambercue">
                  Score {item.score}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Token health watch */}
      <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-3">
        <div>
          <h3 className="text-[14px] font-medium text-ink">Token expiry watch</h3>
          <p className="text-[12px] text-ink-muted mt-0.5">
            Proactive 7-day alert prevents silent missed posts (sample accounts).
          </p>
        </div>
        <div className="divide-y divide-line">
          {expiryAlerts.map((alert) => (
            <div key={alert.accountId} className="py-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-[13px] text-ink">{alert.displayName}</p>
                <p className="text-[12px] text-ink-muted font-mono">
                  {alert.healthStatus === "expired"
                    ? "Reconnect required"
                    : `${alert.daysRemaining}d remaining`}
                </p>
              </div>
              <span
                className={`w-2 h-2 rounded-full ${
                  alert.healthStatus === "expired" ? "bg-bad" : "bg-ambercue"
                }`}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
