"use client";

import type { StoryRole, ScheduledStorySlide } from "@smms/engine/rules";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { SafeZonePreview } from "./SafeZonePreview";

interface SlideDraft {
  id: string;
  role: StoryRole;
  text: string;
  stickerNote: string;
}

const INITIAL_SLIDES: SlideDraft[] = [
  {
    id: "slide-1",
    role: "hook",
    text: "Har platform pe alag-alag copy paste karke roz 1 ghanta waste hota hai.",
    stickerNote: "Poll: Kitne channels manage karte ho?",
  },
  {
    id: "slide-2",
    role: "value",
    text: "Ek master draft se Bluesky, Mastodon, IG, LinkedIn aur X sabke native limits check karo.",
    stickerNote: "Screen recording clip inside safe box",
  },
  {
    id: "slide-3",
    role: "cta",
    text: "Free setup checklist chahiye toh reply mein SETUP likho.",
    stickerNote: "Link sticker in mobile handoff",
  },
];

export function StoriesView({ brandName }: { brandName: string }) {
  const [slides, setSlides] = useState<SlideDraft[]>(INITIAL_SLIDES);
  const [spacingMinutes, setSpacingMinutes] = useState(120);
  const [startLocal, setStartLocal] = useState("2026-12-26T09:00");
  const [activeSlideId, setActiveSlideId] = useState("slide-1");
  const [schedule, setSchedule] = useState<ScheduledStorySlide[]>([]);

  useEffect(() => {
    const startDate = new Date(startLocal);
    if (Number.isNaN(startDate.getTime()) || slides.length === 0) return;

    const timer = setTimeout(async () => {
      const res = await fetch("/api/stories/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startAtIso: startDate.toISOString(),
          spacingMinutes,
          slides: slides.map((s) => ({
            id: s.id,
            role: s.role,
            text: s.text.trim() || "Story slide",
            stickerNote: s.stickerNote || undefined,
          })),
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { schedule: ScheduledStorySlide[] };
        setSchedule(data.schedule);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [slides, spacingMinutes, startLocal]);

  const activeSlide = slides.find((s) => s.id === activeSlideId) ?? slides[0];

  function addSlide() {
    const id = `slide-${Date.now()}`;
    setSlides((prev) => [
      ...prev,
      { id, role: "value", text: "New slide copy", stickerNote: "" },
    ]);
    setActiveSlideId(id);
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_312px] gap-6 items-start enter-fade">
      <div className="bg-card border border-line rounded-[14px] p-5 flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-medium text-ink">Story sequence planner</h2>
            <p className="text-[12px] text-ink-muted mt-0.5">
              Space slides evenly so your profile returns to the front of the Story tray.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] text-ink-secondary">First slide</span>
              <input
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                className="h-9 px-2.5 rounded-[8px] bg-raised border border-line text-[12px] font-mono text-ink focus:outline-none focus:border-ambercue"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[12px] text-ink-secondary">Spacing (min)</span>
              <input
                type="number"
                min={5}
                max={1440}
                value={spacingMinutes}
                onChange={(e) => setSpacingMinutes(Math.max(5, Math.min(1440, Number(e.target.value) || 60)))}
                className="h-9 w-24 px-2.5 rounded-[8px] bg-raised border border-line text-[12px] font-mono tabular-nums text-ink focus:outline-none focus:border-ambercue"
              />
            </label>
            <button
              type="button"
              onClick={addSlide}
              className="h-9 px-3 rounded-[8px] bg-ambercue hover:bg-ambercue-hover text-[#141415] text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              <span>Add slide</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {slides.map((slide, idx) => {
            const slot = schedule.find((item) => item.id === slide.id);
            const selected = slide.id === activeSlide?.id;
            return (
              <div
                key={slide.id}
                onClick={() => setActiveSlideId(slide.id)}
                className={`p-4 rounded-[12px] border transition-colors cursor-pointer ${
                  selected ? "bg-raised border-line-strong" : "bg-rail border-line hover:border-line-strong"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono tabular-nums text-[12px] text-ink-muted">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <select
                      value={slide.role}
                      onChange={(e) =>
                        setSlides((prev) =>
                          prev.map((item) =>
                            item.id === slide.id
                              ? { ...item, role: e.target.value as StoryRole }
                              : item,
                          ),
                        )
                      }
                      className="h-7 px-2 rounded-[6px] bg-card border border-line text-[12px] text-ink capitalize focus:outline-none focus:border-ambercue"
                    >
                      <option value="hook">Hook</option>
                      <option value="value">Value</option>
                      <option value="proof">Proof</option>
                      <option value="cta">CTA</option>
                    </select>
                    {slot && (
                      <span className="text-[12px] font-mono tabular-nums text-ambercue">
                        {new Date(slot.scheduledAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {" · "}+{slot.offsetMinutes}m
                      </span>
                    )}
                  </div>
                  {slides.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSlides((prev) => prev.filter((item) => item.id !== slide.id));
                      }}
                      className="p-1.5 rounded-[6px] text-ink-muted hover:text-bad transition-colors"
                      aria-label="Remove slide"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  )}
                </div>

                <textarea
                  rows={2}
                  value={slide.text}
                  onChange={(e) =>
                    setSlides((prev) =>
                      prev.map((item) =>
                        item.id === slide.id ? { ...item, text: e.target.value } : item,
                      ),
                    )
                  }
                  className="w-full p-2.5 rounded-[8px] bg-card border border-line text-[13px] text-ink focus:outline-none focus:border-ambercue"
                />
                <input
                  value={slide.stickerNote}
                  onChange={(e) =>
                    setSlides((prev) =>
                      prev.map((item) =>
                        item.id === slide.id ? { ...item, stickerNote: e.target.value } : item,
                      ),
                    )
                  }
                  placeholder="Optional mobile handoff note (poll, music, link sticker)"
                  className="mt-2 h-8 w-full px-2.5 rounded-[6px] bg-card border border-line text-[12px] text-ink-secondary placeholder:text-ink-muted focus:outline-none focus:border-ambercue"
                />
              </div>
            );
          })}
        </div>
      </div>

      <SafeZonePreview
        caption={activeSlide?.text ?? ""}
        brandName={brandName}
        modeDefault="story"
      />
    </div>
  );
}
