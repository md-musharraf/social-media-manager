"use client";

import { VERTICAL_SAFE_ZONES } from "@smms/shared/browser";
import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

interface SafeZonePreviewProps {
  caption: string;
  brandName: string;
  modeDefault?: "reels" | "shorts" | "story";
}

export function SafeZonePreview({
  caption,
  brandName,
  modeDefault = "reels",
}: SafeZonePreviewProps) {
  const [mode, setMode] = useState<"reels" | "shorts" | "story">(modeDefault);
  const [showGuides, setShowGuides] = useState(true);
  const spec = VERTICAL_SAFE_ZONES[mode];

  const topPct = (spec.topPx / spec.height) * 100;
  const bottomPct = (spec.bottomPx / spec.height) * 100;
  const leftPct = (spec.leftPx / spec.width) * 100;
  const rightPct = (spec.rightPx / spec.width) * 100;

  return (
    <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[14px] font-medium text-ink">Safe-zone proof frame</h2>
          <p className="text-[12px] text-ink-muted font-mono tabular-nums mt-0.5">
            {spec.aspectRatio} · {spec.width}×{spec.height}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowGuides((prev) => !prev)}
          className="h-8 px-2.5 rounded-[8px] bg-raised border border-line text-[12px] text-ink-secondary hover:text-ink transition-colors inline-flex items-center gap-1.5"
        >
          {showGuides ? <Eye className="w-4 h-4" strokeWidth={1.5} /> : <EyeOff className="w-4 h-4" strokeWidth={1.5} />}
          <span>{showGuides ? "Guides on" : "Guides off"}</span>
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1 p-1 bg-rail rounded-[8px] border border-line">
        {(["reels", "shorts", "story"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setMode(item)}
            className={`h-7 rounded-[6px] text-[12px] font-medium capitalize transition-colors ${
              mode === item
                ? "bg-raised text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                : "text-ink-muted hover:text-ink-secondary"
            }`}
          >
            {item}
          </button>
        ))}
      </div>

      <div className="mx-auto w-full max-w-[260px] aspect-[9/16] relative rounded-[12px] overflow-hidden border border-line-strong bg-[#101012]">
        {/* Neutral editorial mockup frame background */}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,#2a2621_0%,#141415_68%)]" />

        {/* Central safe box preview text */}
        <div
          className="absolute flex flex-col justify-center gap-2 p-3"
          style={{
            top: `${topPct}%`,
            bottom: `${bottomPct}%`,
            left: `${leftPct}%`,
            right: `${rightPct}%`,
          }}
        >
          <span className="text-[11px] font-mono text-ambercue">{brandName || "Brand"}</span>
          <p className="text-[13px] leading-[1.45] text-ink line-clamp-6 break-words">
            {caption.trim() || "Write a master caption to preview how your hook sits inside the 9:16 safe area."}
          </p>
        </div>

        {/* Safe-zone guide overlays */}
        {showGuides && (
          <>
            <div
              className="absolute inset-x-0 top-0 bg-bad/15 border-b border-dashed border-bad/50 flex items-end justify-between px-2 pb-1"
              style={{ height: `${topPct}%` }}
            >
              <span className="text-[10px] font-mono text-ink-secondary">Top UI</span>
              <span className="text-[10px] font-mono text-ink-muted tabular-nums">{spec.topPx}px</span>
            </div>
            <div
              className="absolute inset-x-0 bottom-0 bg-bad/15 border-t border-dashed border-bad/50 flex items-start justify-between px-2 pt-1"
              style={{ height: `${bottomPct}%` }}
            >
              <span className="text-[10px] font-mono text-ink-secondary">Caption bar</span>
              <span className="text-[10px] font-mono text-ink-muted tabular-nums">{spec.bottomPx}px</span>
            </div>
            <div
              className="absolute right-0 bg-ambercue/15 border-l border-dashed border-ambercue/50 flex items-center justify-center"
              style={{
                top: `${topPct}%`,
                bottom: `${bottomPct}%`,
                width: `${rightPct}%`,
              }}
            >
              <span className="text-[10px] font-mono text-ambercue [writing-mode:vertical-rl]">Rail</span>
            </div>
            <div
              className="absolute border border-ok/40 rounded-[4px] pointer-events-none"
              style={{
                top: `${topPct}%`,
                bottom: `${bottomPct}%`,
                left: `${leftPct}%`,
                right: `${rightPct}%`,
              }}
            />
          </>
        )}
      </div>

      <p className="text-[12px] leading-[1.5] text-ink-secondary">{spec.notes}</p>
    </div>
  );
}
