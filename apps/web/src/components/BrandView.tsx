"use client";

import { Check, Copy, Link2 } from "lucide-react";
import { useState } from "react";
import type { BrandState } from "./types";

interface BrandViewProps {
  brand: BrandState;
  onChange: (next: BrandState) => void;
}

export function BrandView({ brand, onChange }: BrandViewProps) {
  const [bannedDraft, setBannedDraft] = useState(brand.bannedWords.join(", "));
  const [hashtagsDraft, setHashtagsDraft] = useState(brand.defaultHashtags.join(" "));
  const [postId, setPostId] = useState("launch-post-01");
  const [ttlHours, setTtlHours] = useState(72);
  const [approval, setApproval] = useState<{
    url: string;
    tokenHashPrefix: string;
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  async function generateApproval() {
    const res = await fetch("/api/approval/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId: postId.trim() || "draft-01", ttlHours }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        url: string;
        tokenHashPrefix: string;
        expiresAt: string;
      };
      setApproval(data);
      setCopied(false);
    }
  }

  async function copyLink() {
    if (!approval) return;
    await navigator.clipboard.writeText(approval.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start enter-fade">
      <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-4">
        <div>
          <h2 className="text-[15px] font-medium text-ink">Brand brain</h2>
          <p className="text-[12px] text-ink-muted mt-0.5">
            Changes apply immediately to pre-flight checks and channel repurposing.
          </p>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-ink-secondary">Brand name</span>
          <input
            value={brand.name}
            onChange={(e) => onChange({ ...brand, name: e.target.value })}
            className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] text-ink focus:outline-none focus:border-ambercue"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-ink-secondary">Primary language</span>
          <select
            value={brand.language}
            onChange={(e) =>
              onChange({
                ...brand,
                language: e.target.value as BrandState["language"],
              })
            }
            className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] text-ink focus:outline-none focus:border-ambercue"
          >
            <option value="hinglish">Hinglish</option>
            <option value="english">English</option>
            <option value="hindi">Hindi</option>
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-ink-secondary">Voice and tone</span>
          <textarea
            rows={3}
            value={brand.toneSummary}
            onChange={(e) => onChange({ ...brand, toneSummary: e.target.value })}
            className="w-full p-3 rounded-[8px] bg-raised border border-line text-[13px] text-ink focus:outline-none focus:border-ambercue"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-ink-secondary">
            Banned terms (comma-separated, blocked in Composer pre-flight)
          </span>
          <input
            value={bannedDraft}
            onChange={(e) => {
              setBannedDraft(e.target.value);
              onChange({
                ...brand,
                bannedWords: e.target.value
                  .split(",")
                  .map((w) => w.trim())
                  .filter(Boolean),
              });
            }}
            className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] text-ink focus:outline-none focus:border-ambercue"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-ink-secondary">Default hashtags</span>
          <input
            value={hashtagsDraft}
            onChange={(e) => {
              setHashtagsDraft(e.target.value);
              onChange({
                ...brand,
                defaultHashtags: e.target.value
                  .split(/\s+/)
                  .map((t) => t.trim())
                  .filter(Boolean),
              });
            }}
            className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] font-mono text-ink focus:outline-none focus:border-ambercue"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-ink-secondary">Default CTA</span>
          <input
            value={brand.defaultCta}
            onChange={(e) => onChange({ ...brand, defaultCta: e.target.value })}
            className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] text-ink focus:outline-none focus:border-ambercue"
          />
        </label>
      </div>

      <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-4">
        <div>
          <h2 className="text-[15px] font-medium text-ink">No-login client approval link</h2>
          <p className="text-[12px] text-ink-muted mt-0.5">
            Issues a CSPRNG opaque token and stores only its SHA-256 digest in PostgreSQL.
          </p>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_110px] gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-ink-secondary">Draft ID</span>
            <input
              value={postId}
              onChange={(e) => setPostId(e.target.value)}
              className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] font-mono text-ink focus:outline-none focus:border-ambercue"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-ink-secondary">TTL (hours)</span>
            <input
              type="number"
              min={1}
              max={720}
              value={ttlHours}
              onChange={(e) => setTtlHours(Math.max(1, Math.min(720, Number(e.target.value) || 72)))}
              className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] font-mono tabular-nums text-ink focus:outline-none focus:border-ambercue"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() => void generateApproval()}
          className="h-9 px-4 self-start rounded-[8px] bg-ambercue hover:bg-ambercue-hover text-[#141415] text-[13px] font-medium inline-flex items-center gap-2 transition-colors"
        >
          <Link2 className="w-4 h-4" strokeWidth={1.5} />
          <span>Generate approval link</span>
        </button>

        {approval && (
          <div className="bg-rail border border-line rounded-[10px] p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-[12px]">
              <span className="text-ink-secondary">Generated link</span>
              <span className="font-mono text-ink-muted">
                sha256:{approval.tokenHashPrefix}...
              </span>
            </div>
            <p className="font-mono text-[12px] text-ink break-all bg-card border border-line rounded-[6px] p-2.5">
              {approval.url}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[12px] font-mono tabular-nums text-ink-muted">
                Expires {new Date(approval.expiresAt).toLocaleString()}
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={approval.url}
                  target="_blank"
                  rel="noreferrer"
                  className="h-8 px-3 rounded-[6px] bg-raised border border-line text-[12px] text-ink hover:bg-[#2c2c2f] transition-colors inline-flex items-center"
                >
                  Open preview
                </a>
                <button
                  type="button"
                  onClick={() => void copyLink()}
                  className="h-8 px-3 rounded-[6px] bg-raised border border-line text-[12px] text-ink hover:bg-[#2c2c2f] transition-colors inline-flex items-center gap-1.5"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-ok" strokeWidth={1.5} /> : <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
