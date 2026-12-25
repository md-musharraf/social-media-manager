"use client";

import { POST_FORMATS, type PlatformId, type PostFormat } from "@smms/shared/browser";
import { AlertTriangle, Check, CheckCircle2, Play, ShieldCheck, Wand2, XCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { SafeZonePreview } from "./SafeZonePreview";
import type { BrandState, PlatformInfo, PreflightResultItem } from "./types";

interface DryRunOutcome {
  platform: PlatformId;
  idempotencyKey: string;
  status: "published" | "partially_published" | "failed";
  externalPostId?: string;
  firstCommentPosted: boolean;
  attempts: Array<{ attemptNumber: number; succeeded: boolean; latencyMs: number }>;
  lastError?: string;
}

interface ComposerViewProps {
  platforms: PlatformInfo[];
  brand: BrandState;
  onAddToCalendar: (payload: { title: string; format: PostFormat; platforms: PlatformId[] }) => void;
}

const DEFAULT_SELECTED: PlatformId[] = ["bluesky", "mastodon", "instagram", "linkedin", "x", "telegram"];

const SHORT_LABELS: Record<PlatformId, string> = {
  bluesky: "Bluesky",
  mastodon: "Mastodon",
  telegram: "Telegram",
  discord: "Discord",
  youtube: "YouTube",
  devto: "Dev.to",
  hashnode: "Hashnode",
  wordpress: "WordPress",
  tumblr: "Tumblr",
  instagram: "Instagram",
  facebook: "Facebook",
  threads: "Threads",
  linkedin: "LinkedIn",
  pinterest: "Pinterest",
  tiktok: "TikTok",
  x: "X",
  reddit: "Reddit",
  whatsapp_status: "WhatsApp Status",
};

export function ComposerView({ platforms, brand, onAddToCalendar }: ComposerViewProps) {
  const [selected, setSelected] = useState<PlatformId[]>(DEFAULT_SELECTED);
  const [format, setFormat] = useState<PostFormat>("POST");
  const [title, setTitle] = useState("Shipping one publishing desk for free social APIs");
  const [caption, setCaption] = useState(
    "Ek hi master draft likho aur har platform ke native limit, tone aur first-comment rules ke saath schedule karo. #SMMS #CreatorTools #हिंदी",
  );
  const [firstComment, setFirstComment] = useState("Full setup guide: https://github.com/md-musharraf/social-media-manager");
  const [mediaUrl, setMediaUrl] = useState("https://cdn.example.com/launch-frame.jpg");
  const [mediaMimeType, setMediaMimeType] = useState("image/jpeg");
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [activeOverride, setActiveOverride] = useState<PlatformId | null>(null);

  const [preflight, setPreflight] = useState<PreflightResultItem[]>([]);
  const [repurposeMode, setRepurposeMode] = useState<string | null>(null);
  const [dryRunOutcomes, setDryRunOutcomes] = useState<DryRunOutcome[] | null>(null);
  const [busy, setBusy] = useState<"preflight" | "repurpose" | "dryrun" | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const platformMap = useMemo(
    () => new Map(platforms.map((p) => [p.id, p])),
    [platforms],
  );

  useEffect(() => {
    if (selected.length === 0) {
      setPreflight([]);
      return;
    }
    const timer = setTimeout(() => {
      void runPreflight();
    }, 280);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caption, title, firstComment, format, selected, overrides, mediaUrl, mediaMimeType, brand.bannedWords]);

  async function runPreflight() {
    setBusy("preflight");
    try {
      const res = await fetch("/api/preflight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platforms: selected,
          format,
          title: title || undefined,
          caption,
          firstCommentText: firstComment || undefined,
          bannedWords: brand.bannedWords,
          overrides,
          mediaUrl: mediaUrl.trim() || undefined,
          mediaMimeType: mediaMimeType || undefined,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { results: PreflightResultItem[] };
        setPreflight(data.results);
      }
    } finally {
      setBusy(null);
    }
  }

  async function handleRepurpose() {
    if (selected.length === 0 || !caption.trim()) return;
    setBusy("repurpose");
    setFeedback(null);
    try {
      const res = await fetch("/api/repurpose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText: caption,
          platforms: selected,
          language: brand.language,
          toneSummary: brand.toneSummary,
          cta: brand.defaultCta,
          hashtags: brand.defaultHashtags,
          linkUrl: firstComment.match(/https?:\/\/[^\s]+/)?.[0],
        }),
      });
      if (!res.ok) {
        setFeedback("Could not generate native variants. Check your caption length.");
        return;
      }
      const data = (await res.json()) as {
        mode: "gemini" | "local_template";
        drafts: Array<{ platform: PlatformId; caption: string; firstCommentText?: string }>;
      };
      const next: Record<string, string> = { ...overrides };
      for (const draft of data.drafts) {
        next[draft.platform] = draft.caption;
      }
      setOverrides(next);
      setRepurposeMode(data.mode);
      setActiveOverride(data.drafts[0]?.platform ?? null);
      setFeedback(
        data.mode === "gemini"
          ? `Generated ${data.drafts.length} channel variants via Gemini.`
          : `Generated ${data.drafts.length} channel variants using local templates. Add GEMINI_API_KEY in server env for model rewriting.`,
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleDryRun() {
    if (selected.length === 0) return;
    setBusy("dryrun");
    setFeedback(null);
    try {
      const res = await fetch("/api/publish/dry-run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platforms: selected,
          format,
          title: title || undefined,
          caption,
          firstCommentText: firstComment || undefined,
          bannedWords: brand.bannedWords,
          overrides,
          mediaUrl: mediaUrl.trim() || undefined,
          mediaMimeType: mediaMimeType || undefined,
        }),
      });
      if (!res.ok) {
        setFeedback("Dry-run request failed validation.");
        return;
      }
      const data = (await res.json()) as { outcomes: DryRunOutcome[] };
      setDryRunOutcomes(data.outcomes);
      const passed = data.outcomes.filter((o) => o.status === "published").length;
      setFeedback(`Dry-run completed: ${passed}/${data.outcomes.length} channels validated with idempotency keys.`);
    } finally {
      setBusy(null);
    }
  }

  function togglePlatform(id: PlatformId) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  const totalErrors = preflight.reduce((sum, item) => sum + item.errorCount, 0);
  const totalWarnings = preflight.reduce((sum, item) => sum + item.warningCount, 0);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_312px] gap-6 items-start enter-fade">
      <div className="flex flex-col gap-5 min-w-0">
        {/* Summary bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-card border border-line rounded-[12px] p-4">
            <p className="text-[12px] text-ink-muted">Selected channels</p>
            <p className="text-[28px] leading-none font-medium tabular-nums text-ink mt-2">
              {selected.length}
            </p>
          </div>
          <div className="bg-card border border-line rounded-[12px] p-4">
            <p className="text-[12px] text-ink-muted">Errors</p>
            <p className={`text-[28px] leading-none font-medium tabular-nums mt-2 ${totalErrors > 0 ? "text-bad" : "text-ink"}`}>
              {totalErrors}
            </p>
          </div>
          <div className="bg-card border border-line rounded-[12px] p-4">
            <p className="text-[12px] text-ink-muted">Warnings</p>
            <p className={`text-[28px] leading-none font-medium tabular-nums mt-2 ${totalWarnings > 0 ? "text-ambercue" : "text-ink"}`}>
              {totalWarnings}
            </p>
          </div>
          <div className="bg-card border border-line rounded-[12px] p-4">
            <p className="text-[12px] text-ink-muted">Overrides</p>
            <p className="text-[28px] leading-none font-medium tabular-nums text-ink mt-2">
              {Object.keys(overrides).length}
            </p>
          </div>
        </div>

        {/* Main composer card */}
        <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-medium text-ink">Master draft</h2>
              <p className="text-[12px] text-ink-muted mt-0.5">
                Write once, then tailor or auto-adapt per channel.
              </p>
            </div>
            <div className="flex flex-wrap gap-1 p-1 bg-rail border border-line rounded-[8px]">
              {POST_FORMATS.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFormat(f)}
                  className={`h-7 px-2.5 rounded-[6px] text-[11px] font-mono transition-colors ${
                    format === f
                      ? "bg-raised text-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                      : "text-ink-muted hover:text-ink-secondary"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] leading-4 text-ink-secondary">Title (YouTube, Dev.to, Hashnode, WordPress, Reddit)</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Post or article title"
                className="block w-full h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-ambercue"
              />
            </label>
            <div className="grid grid-cols-[minmax(0,1fr)_124px] gap-2 items-end">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] leading-4 text-ink-secondary">Media HTTPS URL</span>
                <input
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  placeholder="https://cdn.example.com/clip.mp4"
                  className="block w-full h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-ambercue"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] leading-4 text-ink-secondary">Mime</span>
                <select
                  value={mediaMimeType}
                  onChange={(e) => setMediaMimeType(e.target.value)}
                  className="block w-full h-9 px-2.5 rounded-[8px] bg-raised border border-line text-[12px] font-mono leading-9 text-ink focus:outline-none focus:border-ambercue"
                >
                  <option value="image/jpeg">image/jpeg</option>
                  <option value="image/png">image/png</option>
                  <option value="video/mp4">video/mp4</option>
                </select>
              </label>
            </div>
          </div>

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-ink-secondary">Master caption</span>
              <span className="text-[12px] font-mono tabular-nums text-ink-muted">
                {caption.length} chars
              </span>
            </div>
            <textarea
              rows={5}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write your core update in English, Hinglish, or Hindi."
              className="w-full p-3 rounded-[8px] bg-raised border border-line text-[14px] leading-[1.5] text-ink placeholder:text-ink-muted focus:outline-none focus:border-ambercue resize-y"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-ink-secondary">
              First comment / auto-plug (keeps links out of main IG, LinkedIn, and X posts)
            </span>
            <input
              value={firstComment}
              onChange={(e) => setFirstComment(e.target.value)}
              placeholder="Link: https://..."
              className="h-9 px-3 rounded-[8px] bg-raised border border-line text-[13px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-ambercue"
            />
          </label>

          {/* Channel selection */}
          <div className="flex flex-col gap-2">
            <span className="text-[12px] text-ink-secondary">Target channels</span>
            <div className="flex flex-wrap gap-2">
              {platforms.map((platform) => {
                const isSelected = selected.includes(platform.id);
                const pf = preflight.find((r) => r.platform === platform.id);
                const hasError = (pf?.errorCount ?? 0) > 0;
                const hasWarn = (pf?.warningCount ?? 0) > 0;
                return (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => togglePlatform(platform.id)}
                    className={`h-8 px-2.5 rounded-[8px] border text-[12px] inline-flex items-center gap-1.5 transition-colors ${
                      isSelected
                        ? "bg-raised border-line-strong text-ink"
                        : "bg-rail border-line text-ink-muted hover:text-ink-secondary"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        !isSelected
                          ? "bg-ink-muted/40"
                          : hasError
                            ? "bg-bad"
                            : hasWarn
                              ? "bg-ambercue"
                              : "bg-ok"
                      }`}
                    />
                    <span>{SHORT_LABELS[platform.id]}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-ink-secondary" strokeWidth={1.5} />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-line">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void handleRepurpose()}
                disabled={busy !== null || selected.length === 0}
                className="h-9 px-3.5 rounded-[8px] bg-raised border border-line-strong text-[13px] font-medium text-ink hover:bg-[#2c2c2f] transition-colors inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Wand2 className="w-4 h-4 text-ink-secondary" strokeWidth={1.5} />
                <span>Repurpose per channel</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddToCalendar({
                    title: title.trim() || caption.slice(0, 42) || "Scheduled draft",
                    format,
                    platforms: selected,
                  });
                  setFeedback("Added to the sample weekly calendar.");
                }}
                disabled={selected.length === 0}
                className="h-9 px-3.5 rounded-[8px] bg-raised border border-line text-[13px] text-ink-secondary hover:text-ink transition-colors disabled:opacity-50"
              >
                Queue on calendar
              </button>
            </div>
            <button
              type="button"
              onClick={() => void handleDryRun()}
              disabled={busy !== null || selected.length === 0}
              className="h-9 px-4 rounded-[8px] bg-ambercue hover:bg-ambercue-hover text-[#141415] text-[13px] font-medium transition-colors inline-flex items-center gap-2 disabled:opacity-50"
            >
              <Play className="w-4 h-4" strokeWidth={1.5} />
              <span>{busy === "dryrun" ? "Running..." : "Run dry-run publish"}</span>
            </button>
          </div>

          {feedback && (
            <p className="text-[12px] text-ink-secondary bg-rail border border-line rounded-[8px] px-3 py-2">
              {feedback}
            </p>
          )}
        </div>

        {/* Per-channel override editor */}
        {selected.length > 0 && (
          <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-[14px] font-medium text-ink">Channel overrides</h3>
                <p className="text-[12px] text-ink-muted">
                  {repurposeMode === "gemini"
                    ? "Tailored with Gemini. Edit any channel before publishing."
                    : repurposeMode === "local_template"
                      ? "Generated via local template mode. Edit any channel freely."
                      : "Click a channel to customize copy independently from the master draft."}
                </p>
              </div>
              {Object.keys(overrides).length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setOverrides({});
                    setRepurposeMode(null);
                  }}
                  className="text-[12px] text-ink-muted hover:text-ink transition-colors"
                >
                  Clear overrides
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selected.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveOverride(id)}
                  className={`h-7 px-2.5 rounded-[6px] text-[12px] capitalize border transition-colors ${
                    activeOverride === id
                      ? "bg-raised border-line-strong text-ink"
                      : "bg-rail border-line text-ink-muted hover:text-ink-secondary"
                  }`}
                >
                  {SHORT_LABELS[id]}
                  {overrides[id] !== undefined ? " · edited" : ""}
                </button>
              ))}
            </div>
            {activeOverride && (
              <div className="flex flex-col gap-1.5 pt-1">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-ink-secondary">
                    {platformMap.get(activeOverride)?.displayName ?? activeOverride}
                  </span>
                  <span className="font-mono tabular-nums text-ink-muted">
                    {(overrides[activeOverride] ?? caption).length} /{" "}
                    {platformMap.get(activeOverride)?.maxTextLength ?? 0}
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={overrides[activeOverride] ?? caption}
                  onChange={(e) =>
                    setOverrides((prev) => ({ ...prev, [activeOverride]: e.target.value }))
                  }
                  className="w-full p-3 rounded-[8px] bg-raised border border-line text-[13px] text-ink focus:outline-none focus:border-ambercue"
                />
              </div>
            )}
          </div>
        )}

        {/* Pre-flight guard results */}
        <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-ink-secondary" strokeWidth={1.5} />
            <h3 className="text-[14px] font-medium text-ink">Pre-flight guard</h3>
          </div>
          {preflight.length === 0 ? (
            <p className="text-[13px] text-ink-muted">Select at least one channel to validate rules.</p>
          ) : (
            <div className="divide-y divide-line">
              {preflight.map((item) => (
                <div key={item.platform} className="py-2.5 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      {item.errorCount > 0 ? (
                        <XCircle className="w-4 h-4 text-bad shrink-0" strokeWidth={1.5} />
                      ) : item.warningCount > 0 ? (
                        <AlertTriangle className="w-4 h-4 text-ambercue shrink-0" strokeWidth={1.5} />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-ok shrink-0" strokeWidth={1.5} />
                      )}
                      <span className="text-[13px] text-ink truncate">{item.displayName}</span>
                    </div>
                    <span className="text-[12px] font-mono tabular-nums text-ink-muted shrink-0">
                      {item.charCount}/{item.maxChars}
                    </span>
                  </div>
                  {item.issues.length > 0 && (
                    <ul className="pl-6 flex flex-col gap-1">
                      {item.issues.map((issue, idx) => (
                        <li
                          key={`${issue.code}-${idx}`}
                          className={`text-[12px] ${issue.severity === "error" ? "text-bad" : "text-ambercue"}`}
                        >
                          {issue.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dry-run publish trace */}
        {dryRunOutcomes && (
          <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-3">
            <h3 className="text-[14px] font-medium text-ink">Dry-run queue trace</h3>
            <div className="divide-y divide-line">
              {dryRunOutcomes.map((row) => (
                <div key={row.platform} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        row.status === "published" ? "bg-ok" : "bg-bad"
                      }`}
                    />
                    <span className="text-ink">{SHORT_LABELS[row.platform]}</span>
                    <span className="font-mono text-ink-muted">key:{row.idempotencyKey.slice(0, 8)}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums">
                    {row.externalPostId && <span className="text-ink-secondary">{row.externalPostId}</span>}
                    {row.firstCommentPosted && <span className="text-ok">1st comment</span>}
                    <span className={row.status === "published" ? "text-ok" : "text-bad"}>
                      {row.status}
                    </span>
                  </div>
                  {row.lastError && <p className="w-full text-bad text-[12px] pl-3.5">{row.lastError}</p>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right column: Safe-zone proof frame */}
      <SafeZonePreview
        caption={activeOverride ? overrides[activeOverride] ?? caption : caption}
        brandName={brand.name}
      />
    </div>
  );
}
