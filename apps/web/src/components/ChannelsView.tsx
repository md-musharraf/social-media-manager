"use client";

import type { PlatformTier } from "@smms/shared";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { PlatformInfo } from "./types";

const TIER_LABELS: Record<PlatformTier, string> = {
  tier1_open: "Tier 1 · Open free",
  tier2_review: "Tier 2 · App review",
  tier3_byok: "Tier 3 · BYOK / legacy",
  handoff_only: "Mobile handoff",
};

export function ChannelsView({ platforms }: { platforms: PlatformInfo[] }) {
  const [tierFilter, setTierFilter] = useState<"all" | PlatformTier>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return platforms.filter((p) => {
      if (tierFilter !== "all" && p.tier !== tierFilter) return false;
      if (!q) return true;
      return p.displayName.toLowerCase().includes(q) || p.id.toLowerCase().includes(q);
    });
  }, [platforms, tierFilter, query]);

  return (
    <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-5 enter-fade">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-medium text-ink">Connected adapter registry</h2>
          <p className="text-[12px] text-ink-muted mt-0.5 tabular-nums">
            {platforms.length} platform adapters registered across free, review, BYOK, and handoff tiers.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search
            className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.5}
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            className="w-full h-9 pl-9 pr-3 rounded-[8px] bg-raised border border-line text-[13px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-ambercue"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["all", "All"],
            ["tier1_open", "Tier 1 open"],
            ["tier2_review", "Tier 2 review"],
            ["tier3_byok", "Tier 3 BYOK"],
            ["handoff_only", "Handoff"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTierFilter(key)}
            className={`h-8 px-3 rounded-[8px] text-[12px] border transition-colors ${
              tierFilter === key
                ? "bg-raised border-line-strong text-ink"
                : "bg-rail border-line text-ink-muted hover:text-ink-secondary"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="border-b border-line text-[12px] text-ink-muted">
              <th className="py-2.5 pr-4 font-normal">Platform</th>
              <th className="py-2.5 px-3 font-normal">Tier</th>
              <th className="py-2.5 px-3 font-normal">Formats</th>
              <th className="py-2.5 px-3 font-normal text-right">Max chars</th>
              <th className="py-2.5 px-3 font-normal">1st comment</th>
              <th className="py-2.5 pl-3 font-normal">Token refresh</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-[13px]">
            {filtered.map((p) => (
              <tr key={p.id} className="hover:bg-raised/40 transition-colors">
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        p.tier === "tier1_open"
                          ? "bg-ok"
                          : p.tier === "tier2_review"
                            ? "bg-ink-secondary"
                            : "bg-ambercue"
                      }`}
                    />
                    <span className="text-ink">{p.displayName}</span>
                  </div>
                </td>
                <td className="py-3 px-3 text-[12px] text-ink-secondary">{TIER_LABELS[p.tier]}</td>
                <td className="py-3 px-3 text-[11px] font-mono text-ink-muted">
                  {p.formats.join(", ")}
                </td>
                <td className="py-3 px-3 text-[12px] font-mono tabular-nums text-ink-secondary text-right">
                  {p.maxTextLength.toLocaleString()}
                </td>
                <td className="py-3 px-3 text-[12px] text-ink-secondary">
                  {p.firstComment ? "Supported" : "No"}
                </td>
                <td className="py-3 pl-3 text-[12px] text-ink-secondary">
                  {p.tokenRefresh ? "Auto" : "Static key"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
