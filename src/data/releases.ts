import type { SessionMode, VisualId } from "@/lib/types";

export type ReleaseAnnouncement = {
  /** Change this for a new announcement; keep it stable across ordinary pushes. */
  id: string;
  title: string;
  description: string;
  action?: { label: string; scene: VisualId; mode: SessionMode };
};

/** Set to null when there is nothing to announce. Only the latest update is shown. */
export const currentRelease: ReleaseAnnouncement | null = {
  id: "2026-12-03-undertow",
  title: "Meet Undertow",
  description: "A new focus scene with melodic synth-pop, a gentle pulse, and an evening studio vibe. For studying with a little more energy.",
  action: { label: "Try Undertow", scene: "undertow", mode: "focus" },
};
