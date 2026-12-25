export type StoryRole = "hook" | "value" | "proof" | "cta";

export interface StorySlideInput {
  id: string;
  role: StoryRole;
  text: string;
  stickerNote?: string;
}

export interface ScheduledStorySlide extends StorySlideInput {
  index: number;
  scheduledAt: string;
  offsetMinutes: number;
}

export function buildStorySequenceSchedule(
  slides: readonly StorySlideInput[],
  startAtIso: string,
  spacingMinutes = 120,
): ScheduledStorySlide[] {
  const start = new Date(startAtIso);
  if (Number.isNaN(start.getTime())) {
    throw new Error("Invalid startAtIso timestamp");
  }
  if (!Number.isFinite(spacingMinutes) || spacingMinutes < 5 || spacingMinutes > 1440) {
    throw new Error("spacingMinutes must be between 5 and 1440");
  }

  return slides.map((slide, index) => {
    const offsetMinutes = index * spacingMinutes;
    const scheduled = new Date(start.getTime() + offsetMinutes * 60_000);
    return {
      ...slide,
      index,
      offsetMinutes,
      scheduledAt: scheduled.toISOString(),
    };
  });
}
