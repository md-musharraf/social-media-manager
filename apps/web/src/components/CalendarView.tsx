"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ScheduledSlot } from "./types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

interface CalendarViewProps {
  slots: ScheduledSlot[];
  onMoveDay: (slotId: string, delta: number) => void;
}

export function CalendarView({ slots, onMoveDay }: CalendarViewProps) {
  return (
    <div className="flex flex-col gap-5 enter-fade">
      <div className="bg-card border border-line rounded-[14px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-[15px] font-medium text-ink">Weekly schedule</h2>
            <p className="text-[12px] text-ink-muted mt-0.5">
              Sample local queue. Connect PostgreSQL and Redis to persist schedules across workspaces.
            </p>
          </div>
          <div className="flex items-center gap-4 text-[12px] text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-ok" />
              Scheduled
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-ink-secondary" />
              Ready
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-ambercue" />
              Mobile handoff
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
          {DAYS.map((day, dayIndex) => {
            const items = slots.filter((slot) => slot.dayIndex === dayIndex);
            return (
              <div
                key={day}
                className="bg-rail border border-line rounded-[12px] p-3 min-h-[220px] flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between pb-2 border-b border-line">
                  <span className="text-[13px] font-medium text-ink">{day}</span>
                  <span className="text-[12px] font-mono tabular-nums text-ink-muted">
                    {items.length}
                  </span>
                </div>
                {items.length === 0 ? (
                  <p className="text-[12px] text-ink-muted pt-2">Open slot</p>
                ) : (
                  items.map((slot) => (
                    <div
                      key={slot.id}
                      className="bg-card border border-line rounded-[8px] p-2.5 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono tabular-nums text-ink-muted">
                          {slot.time}
                        </span>
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            slot.status === "scheduled"
                              ? "bg-ok"
                              : slot.status === "handoff_pending"
                                ? "bg-ambercue"
                                : "bg-ink-secondary"
                          }`}
                        />
                      </div>
                      <p className="text-[12px] leading-[1.4] text-ink break-words">{slot.title}</p>
                      <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                        <span className="text-[10px] font-mono text-ink-muted whitespace-nowrap">
                          {slot.format} · {slot.platforms.length}ch
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onMoveDay(slot.id, -1)}
                            disabled={dayIndex === 0}
                            aria-label="Move post earlier"
                            className="p-1 rounded-[4px] text-ink-muted hover:text-ink hover:bg-raised disabled:opacity-30 transition-colors"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveDay(slot.id, 1)}
                            disabled={dayIndex === 6}
                            aria-label="Move post later"
                            className="p-1 rounded-[4px] text-ink-muted hover:text-ink hover:bg-raised disabled:opacity-30 transition-colors"
                          >
                            <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
