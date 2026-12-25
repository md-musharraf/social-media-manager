"use client";

import type { PlatformId, PostFormat } from "@smms/shared";
import {
  CalendarDays,
  Layers,
  Menu,
  PenSquare,
  Radio,
  Shield,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { AutomationView } from "./AutomationView";
import { BrandView } from "./BrandView";
import { CalendarView } from "./CalendarView";
import { ChannelsView } from "./ChannelsView";
import { ComposerView } from "./ComposerView";
import { StoriesView } from "./StoriesView";
import type { BrandState, NavSection, PlatformInfo, ScheduledSlot } from "./types";

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: typeof PenSquare }> = [
  { id: "composer", label: "Composer", icon: PenSquare },
  { id: "stories", label: "Stories", icon: Layers },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "channels", label: "Channels", icon: Radio },
  { id: "brand", label: "Brand brain", icon: Shield },
  { id: "automation", label: "Automation", icon: SlidersHorizontal },
];

const TITLES: Record<NavSection, string> = {
  composer: "Composer",
  stories: "Story sequence",
  calendar: "Calendar",
  channels: "Channels",
  brand: "Brand brain & approvals",
  automation: "Automation",
};

const INITIAL_BRAND: BrandState = {
  name: "SMMS Studio",
  language: "hinglish",
  toneSummary: "Direct, practical, calm creator voice with zero clickbait hype.",
  bannedWords: ["guaranteed profit", "100% free forever"],
  defaultHashtags: ["#SMMS", "#CreatorTools", "#BuildInPublic"],
  defaultCta: "Apna setup comment mein share karo.",
};

const INITIAL_SLOTS: ScheduledSlot[] = [
  {
    id: "slot-1",
    dayIndex: 0,
    time: "09:30",
    title: "Free API publishing breakdown",
    format: "POST",
    platforms: ["bluesky", "mastodon", "linkedin"],
    status: "scheduled",
  },
  {
    id: "slot-2",
    dayIndex: 1,
    time: "11:00",
    title: "Story hook 01: Multi-posting waste",
    format: "STORY",
    platforms: ["instagram", "whatsapp_status"],
    status: "handoff_pending",
  },
  {
    id: "slot-3",
    dayIndex: 2,
    time: "18:30",
    title: "Vertical safe-zone demo clip",
    format: "REEL",
    platforms: ["instagram", "youtube", "tiktok"],
    status: "ready",
  },
  {
    id: "slot-4",
    dayIndex: 4,
    time: "10:00",
    title: "Architecture notes: idempotent queues",
    format: "ARTICLE",
    platforms: ["devto", "hashnode", "wordpress"],
    status: "scheduled",
  },
];

export function AppShell() {
  const [section, setSection] = useState<NavSection>("composer");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [platforms, setPlatforms] = useState<PlatformInfo[]>([]);
  const [brand, setBrand] = useState<BrandState>(INITIAL_BRAND);
  const [slots, setSlots] = useState<ScheduledSlot[]>(INITIAL_SLOTS);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/platforms");
        if (!res.ok) throw new Error("Failed to load platform registry");
        const data = (await res.json()) as { platforms: PlatformInfo[] };
        setPlatforms(data.platforms);
      } catch {
        setLoadError("Unable to load platform adapters from /api/platforms.");
      }
    })();
  }, []);

  function addSlot(payload: { title: string; format: PostFormat; platforms: PlatformId[] }) {
    setSlots((prev) => [
      ...prev,
      {
        id: `slot-${Date.now()}`,
        dayIndex: 3,
        time: "14:00",
        title: payload.title,
        format: payload.format,
        platforms: payload.platforms,
        status: payload.platforms.includes("whatsapp_status") ? "handoff_pending" : "scheduled",
      },
    ]);
  }

  function moveSlot(slotId: string, delta: number) {
    setSlots((prev) =>
      prev.map((slot) =>
        slot.id === slotId
          ? { ...slot, dayIndex: Math.max(0, Math.min(6, slot.dayIndex + delta)) }
          : slot,
      ),
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full p-4 gap-6">
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-[6px] bg-raised border border-line-strong flex items-center justify-center">
            <span className="w-2 h-2 rounded-full bg-ambercue" />
          </div>
          <span className="text-[16px] font-semibold tracking-tight text-ink">SMMS</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1 text-ink-muted hover:text-ink"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>

      <nav className="flex flex-col gap-1" aria-label="Workspace navigation">
        <p className="px-2 pb-1.5 text-[12px] text-ink-muted">Workspace</p>
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setSection(id);
                setMobileNavOpen(false);
              }}
              className={`h-9 px-2.5 rounded-[8px] flex items-center gap-2.5 text-[14px] transition-colors ${
                active
                  ? "bg-raised text-ink font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                  : "text-ink-secondary hover:text-ink hover:bg-raised/50"
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${active ? "text-ambercue" : "text-ink-muted"}`}
                strokeWidth={1.5}
              />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      <div className="mt-auto px-2 pt-4 border-t border-line flex flex-col gap-1">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-ink-muted">Adapters</span>
          <span className="font-mono tabular-nums text-ink-secondary">{platforms.length}</span>
        </div>
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-ink-muted">Mode</span>
          <span className="font-mono text-ok">Dry-run desk</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Desktop rail */}
      <aside className="hidden lg:block w-[248px] shrink-0 bg-rail border-r border-line sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="w-[248px] bg-rail border-r border-line h-full">{sidebarContent}</div>
          <button
            type="button"
            className="flex-1 bg-black/60"
            onClick={() => setMobileNavOpen(false)}
            aria-label="Close menu backdrop"
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-6 border-b border-line flex items-center justify-between gap-4 sticky top-0 z-20 bg-canvas/95 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-[8px] bg-raised border border-line text-ink-secondary"
              aria-label="Open navigation"
            >
              <Menu className="w-4 h-4" strokeWidth={1.5} />
            </button>
            <h1 className="text-[20px] font-medium text-ink truncate">{TITLES[section]}</h1>
          </div>
          <div className="flex items-center gap-3 text-[12px] text-ink-muted">
            <span className="hidden sm:inline font-mono">{brand.name}</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 h-7 rounded-[6px] bg-card border border-line text-ink-secondary font-mono">
              <span className="w-1.5 h-1.5 rounded-full bg-ok" />
              <span>PWA ready</span>
            </span>
          </div>
        </header>

        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          {loadError && (
            <div className="mb-4 px-4 py-3 rounded-[10px] bg-card border border-bad/40 text-[13px] text-bad">
              {loadError}
            </div>
          )}
          {section === "composer" && (
            <ComposerView platforms={platforms} brand={brand} onAddToCalendar={addSlot} />
          )}
          {section === "stories" && <StoriesView brandName={brand.name} />}
          {section === "calendar" && <CalendarView slots={slots} onMoveDay={moveSlot} />}
          {section === "channels" && <ChannelsView platforms={platforms} />}
          {section === "brand" && <BrandView brand={brand} onChange={setBrand} />}
          {section === "automation" && <AutomationView />}
        </main>
      </div>
    </div>
  );
}
