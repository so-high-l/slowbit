"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import type { ReleaseAnnouncement as Announcement } from "@/data/releases";
import { hasSeenRelease, rememberRelease } from "@/lib/release-storage";

export default function ReleaseAnnouncement({ release, ready, onTry }: {
  release: Announcement | null;
  ready: boolean;
  onTry: (action: NonNullable<Announcement["action"]>) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const primaryButton = useRef<HTMLButtonElement>(null);
  const [visibleRelease, setVisibleRelease] = useState<Announcement | null>(null);

  useEffect(() => {
    if (!ready) { setVisibleRelease(null); return; }
    if (release && !hasSeenRelease(release.id)) setVisibleRelease(release);
  }, [ready, release]);

  useEffect(() => {
    const element = dialog.current;
    if (!visibleRelease || !element) return;
    element.showModal();
    primaryButton.current?.focus({ preventScroll: true });
    // A view counts as seen, even if the visitor refreshes without dismissing.
    rememberRelease(visibleRelease.id);
    return () => element.close();
  }, [visibleRelease]);

  if (!visibleRelease) return null;
  const dismiss = () => setVisibleRelease(null);
  const action = visibleRelease.action;

  return (
    <dialog ref={dialog} className="release-announcement" aria-labelledby="release-title" aria-describedby="release-description"
      onCancel={dismiss} onClose={dismiss}
      onClick={event => { if (event.target === event.currentTarget) dismiss(); }}>
      <div className="release-announcement-content">
        <button type="button" className="release-announcement-close" aria-label="Close update" onClick={dismiss}><X size={18} aria-hidden="true" /></button>
        <h2 id="release-title">{visibleRelease.title}</h2>
        <p id="release-description">{visibleRelease.description}</p>
        <div className="release-announcement-actions">
          {action ? <>
            <button ref={primaryButton} type="button" className="release-announcement-try" onClick={() => { dismiss(); onTry(action); }}>{action.label}<ArrowRight size={17} aria-hidden="true" /></button>
            <button type="button" className="release-announcement-dismiss" onClick={dismiss}>Not now</button>
          </> : <button ref={primaryButton} type="button" className="release-announcement-try" onClick={dismiss}>Got it</button>}
        </div>
      </div>
    </dialog>
  );
}
