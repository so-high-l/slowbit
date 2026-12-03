"use client";
import { availableVisuals, landingVisuals } from "@/lib/scene-availability";
import gsap from "gsap";
import { analytics } from "@/lib/analytics";
import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, Moon, Crosshair, Search, X } from "lucide-react";
import MoodAtmosphere from "@/components/checkin/MoodAtmosphere";
import SiteHeader from "@/components/SiteHeader";
import ScenePreview from "@/components/ScenePreview";
import ReleaseAnnouncement from "@/components/ReleaseAnnouncement";
import { currentRelease, type ReleaseAnnouncement as Announcement } from "@/data/releases";
import { visuals } from "@/data/catalog";
import { usePreferences } from "@/hooks/usePreferences";
import { useAudioMixer } from "@/hooks/useAudioMixer";
import { useFullscreen } from "@/hooks/useFullscreen";
import { checkIns, checkInMix, availableCheckInScene, stationOrder } from "@/lib/check-in";
import { sceneSoundscapes } from "@/lib/scene-soundscapes";
import { availableFocusScene, durationForMode, modeDurations, focusMoods } from "@/lib/session-mode";
import type { SessionMode, FocusMood, Mood, VisualId } from "@/lib/types";

const landingAssets = [
  "/images/checkin-rain.png",
  "/images/mood-warm.png",
  "/images/mood-cool.png",
  "/images/mood-sage.png",
];

export default function Home() {
  const router = useRouter();
  const { preferences: p, ready, update, updateImmediately } = usePreferences();
  const [selectedMode, setSelectedMode] = useState<SessionMode | null>(null);
  const transitionRoot = useRef<HTMLElement>(null);
  const modePositions = useRef<DOMRect[]>([]);
  const transitionTimeline = useRef<gsap.core.Timeline | null>(null);
  const hasMode = selectedMode !== null;
  const questionRef = useRef<HTMLHeadingElement>(null);
  const [entered, setEntered] = useState(false);
  const [focusMood, setFocusMood] = useState<FocusMood>("fresh");
  const focusRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [mood, setMood] = useState<Mood>("fried");
  const [duration, setDuration] = useState<number | null>(10);
  const [assetProgress, setAssetProgress] = useState(0);
  const [customScene, setCustomScene] = useState<VisualId | null>(null);
  const [choosingScene, setChoosingScene] = useState(false);
  const [sceneQuery, setSceneQuery] = useState("");
  const fullscreen = useFullscreen();
  const stationRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const sceneDialog = useRef<HTMLDialogElement>(null);
  const profile = checkIns[mood];
  const unwindRecommended = availableCheckInScene(mood, p.hiddenVisuals);
  const focusRecommended = availableFocusScene(focusMood, p.hiddenVisuals);
  const recommended = selectedMode === "focus" ? focusRecommended : unwindRecommended;
  const recommendedVisual = visuals.find(v => v.id === recommended);
  const recommendationLabel = selectedMode === "focus"
    ? focusMoods.find(item => item.id === focusMood)?.label ?? "Focus"
    : profile.label;
  const modeScenes = landingVisuals(visuals, selectedMode ?? "unwind", p.hiddenVisuals);
  const scene = customScene && modeScenes.some(v => v.id === customScene) ? customScene : recommended;
  const visual = visuals.find(v => v.id === scene);
  const availableScenes = modeScenes;
  const prioritizedScenes = [...availableScenes].sort((a, b) => {
    const aRecommended = selectedMode === "focus" ? Number(a.id === recommended) : Number(a.recommendedMoods.includes(mood));
    const bRecommended = selectedMode === "focus" ? Number(b.id === recommended) : Number(b.recommendedMoods.includes(mood));
    return bRecommended - aRecommended;
  });
  const normalizedSceneQuery = sceneQuery.trim().toLocaleLowerCase();
  const filteredScenes = normalizedSceneQuery
    ? prioritizedScenes.filter(item => [item.name, item.subtitle, ...item.tags].join(" ").toLocaleLowerCase().includes(normalizedSceneQuery))
    : prioritizedScenes;
  const useMoodMix = scene === profile.scene;
  const pace = useMoodMix ? profile.pace : 1;
  const audio = useAudioMixer(p, entered, 0.18, scene ?? "rain", useMoodMix && !sceneSoundscapes[scene ?? "rain"] ? checkInMix(mood) : undefined, false, selectedMode ?? "unwind");
  const assetsReady = ready && assetProgress === 100;
  useEffect(() => {
    let loaded = 0;
    let cancelled = false;
    const images = landingAssets.map(src => {
      const image = new Image();
      let counted = false;
      const complete = () => {
        if (counted) return;
        counted = true;
        loaded += 1;
        if (!cancelled)
          setAssetProgress(Math.min(100, Math.round((loaded / landingAssets.length) * 100)));
      };
      image.onload = complete;
      image.onerror = complete;
      image.src = src;
      if (image.complete) complete();
      return image;
    });
    return () => {
      cancelled = true;
      images.forEach(image => {
        image.onload = null;
        image.onerror = null;
      });
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const initialMood = p.lastMood ?? "fried";
    setMood(initialMood);
    setFocusMood(p.focusMood ?? "fresh");
    setCustomScene(p.lastVisual ?? availableCheckInScene(initialMood, p.hiddenVisuals) ?? null);
    setDuration(p.defaultSessionDuration);
    if (document.fullscreenElement) setEntered(true);
  }, [ready]);
  useEffect(() => {
    if (entered) void audio.start();
  }, [entered, audio.start]);
  useEffect(() => {
    if (choosingScene) sceneDialog.current?.showModal();
    else {
      sceneDialog.current?.close();
      setSceneQuery("");
    }
  }, [choosingScene]);
  const enter = useCallback(async () => {
    // Both calls start in this user gesture, before awaiting fullscreen.
    void audio.start();
    await fullscreen.toggle();
    setEntered(true);
  }, [audio.start, fullscreen.toggle]);
  useEffect(() => {
    if (entered || !ready) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "f" || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (document.querySelector("dialog[open]")) return;
      if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable="true"]')) return;
      event.preventDefault();
      void enter();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [entered, ready, enter]);
  useLayoutEffect(() => {
    if (!hasMode || !transitionRoot.current) return;
    const root = transitionRoot.current;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const context = gsap.context(() => {
      const timeline = gsap.timeline({ onComplete: () => questionRef.current?.focus({ preventScroll: true }) });
      transitionTimeline.current = timeline;
      timeline.to(".mode-step", { opacity: 0, duration: reduced ? 0 : 0.35, ease: "power2.out" }, 0);
      const switches = root.querySelectorAll<HTMLElement>(".mode-switch button");
      switches.forEach((button, index) => {
        const from = modePositions.current[index];
        const to = button.getBoundingClientRect();
        timeline.fromTo(button, {
          opacity: 0, x: reduced || !from ? 0 : from.left - to.left,
          y: reduced || !from ? 0 : from.top - to.top,
          scale: reduced ? 1 : 1.35,
        }, { opacity: 1, x: 0, y: 0, scale: 1, duration: reduced ? 0 : 0.95, ease: "power3.inOut", clearProps: "transform,opacity" }, reduced ? 0 : 0.15);
      });
      timeline.fromTo(".mode-question, .mode-mood-layer .mood-choice, .checkin-duration, .checkin-begin, .checkin-empty", {
        opacity: 0, y: reduced ? 0 : 12,
      }, {
        opacity: 1, y: 0, duration: reduced ? 0 : 0.85,
        stagger: reduced ? 0 : 0.045, ease: "power2.out", clearProps: "transform,opacity",
      }, reduced ? 0 : 0.6);
    }, root);
    return () => { context.revert(); transitionTimeline.current = null; };
  }, [hasMode]);
  function selectMode(mode: SessionMode) {
    if (selectedMode !== mode) {
      const nextScene = availableVisuals(visuals, mode, p.hiddenVisuals)[0];
      analytics.modeSelected(mode, selectedMode ?? undefined, selectedMode ? "mode_switch" : "mode_picker", 0, {
        ...(visual ? { previousScene: visual.name } : {}),
        ...(nextScene ? { nextScene: nextScene.name } : {}),
        ...(scene && sceneSoundscapes[scene]?.playlist ? { previousPlaylist: sceneSoundscapes[scene]?.playlist } : {}),
      });
      setCustomScene(null);
    }
    if (!selectedMode) {
      modePositions.current = Array.from(transitionRoot.current?.querySelectorAll(".mode-choice") ?? []).map(el => el.getBoundingClientRect());
    }
    setSelectedMode(mode);
    setDuration(current => durationForMode(mode, current));
  }
  function tune(next: Mood) {
    if (next !== mood) analytics.moodSelected(next, "unwind");
    setMood(next);
    // A new check-in should start from that mood's recommendation. Visitors
    // can still choose any other scene afterward in the scene picker.
    setCustomScene(null);
  }
  function tuneFocus(next: FocusMood) {
    if (next !== focusMood) analytics.moodSelected(next, "focus");
    setFocusMood(next);
    setCustomScene(null);
  }
  function begin() {
    if (!visual || !selectedMode) return;
    updateImmediately({ focusMood, mode: selectedMode, lastMood: mood, lastVisual: visual.id, defaultSessionDuration: duration });
    audio.prepareSession({ mode: selectedMode, mood: selectedMode === "focus" ? focusMood : mood, duration, pace, opening: selectedMode === "focus" ? ["You’re here to focus.", "You chose " + visual.name.toLowerCase() + ".", "Settle in. Change anything as you go."] : useMoodMix ? [...profile.opening] : [profile.opening[0], "You chose " + visual.name.toLowerCase() + ".", "We’ll start there. You can change anything as you go."] });
    router.push("/session/");
  }
  function tryReleaseScene(action: NonNullable<Announcement["action"]>) {
    const target = visuals.find(item => item.id === action.scene);
    if (!target) return;
    updateImmediately({
      mode: action.mode,
      lastVisual: action.scene,
      hiddenVisuals: p.hiddenVisuals.filter(id => id !== action.scene),
    });
    // Unlock audio in the click gesture, just as the usual landing entry does.
    void audio.start();
    audio.prepareSession({
      mode: action.mode,
      mood: action.mode === "focus" ? p.focusMood ?? "fresh" : p.lastMood ?? "fried",
      duration: p.defaultSessionDuration,
      pace: 1,
      opening: [action.mode === "focus" ? "You’re here to focus." : "A little room to unwind.", `Settle into ${target.name}.`, "Make yourself at home."],
    });
    router.push("/session/");
  }
  return (
    <main className={`checkin-room ${entered ? "has-entered" : "at-door"}`} data-mood={mood} data-mode={selectedMode ?? "unwind"}>
      <MoodAtmosphere mood={mood} />
      {!entered ? (
        <div className="entry-gate">
          {!assetsReady ? (
            <div className="asset-loader" role="status" aria-live="polite" aria-label={`Loading assets ${assetProgress}%`}>
              <span className="asset-loader-track"><span style={{ width: `${assetProgress}%` }} /></span>
              <span>{assetProgress}%</span>
            </div>
          ) : (
            <button className="enter-fullscreen" onClick={enter} aria-keyshortcuts="f" aria-label="Go fullscreen — press F or click">
              <span>go fullscreen</span><kbd>F</kbd>
            </button>
          )}
        </div>
      ) : (
        <div className="checkin-layout">
          <SiteHeader />
          <section ref={transitionRoot} className={`checkin-main mode-flow ${hasMode ? "has-mode" : ""}`} aria-labelledby={hasMode ? "checkin-question" : "mode-question"}>
            <div className="mode-step" inert={hasMode} aria-hidden={hasMode}>
              <h1 id="mode-question">what do you need right now?</h1>
              <div className="mood-list" aria-label="Session mode">
                {(["unwind", "focus"] as const).map(mode => <button key={mode} className="mood-choice mode-choice" onClick={() => selectMode(mode)}>
                  <span className="mood-marker" aria-hidden="true" />
                  <span className="mode-option-name">{mode === "unwind" ? <Moon size={20} aria-hidden="true" /> : <Crosshair size={20} aria-hidden="true" />}{mode === "unwind" ? "Unwind" : "Focus"}{mode === "focus" && <span className="mode-new-label">new</span>}</span>
                </button>)}
              </div>
            </div><div className="mode-configuration" inert={!hasMode} aria-hidden={!hasMode}>
            <div className="mode-switch" role="group" aria-label="Session mode">
              {(["unwind", "focus"] as const).map(mode => <button key={mode} aria-pressed={selectedMode === mode} onClick={() => selectMode(mode)}><span className="mode-selection-dot" aria-hidden="true" />{mode === "unwind" ? <Moon size={14} aria-hidden="true" /> : <Crosshair size={14} aria-hidden="true" />}<span>{mode}</span>{mode === "focus" && <span className="mode-new-label">new</span>}</button>)}
            </div>
            <h1 className="mode-question" id="checkin-question" ref={questionRef} tabIndex={-1}>how are you arriving?</h1>
            <div className="mode-mood-stack">
            <div className="mood-list mode-mood-layer" data-visible={selectedMode === "unwind"} inert={selectedMode !== "unwind"} aria-hidden={selectedMode !== "unwind"} role="radiogroup" aria-label="Unwind mood">
              {stationOrder.map((id, index) => <button
                key={id} ref={el => { stationRefs.current[index] = el; }}
                className={`mood-choice ${mood === id ? "is-selected" : ""}`}
                role="radio" aria-checked={mood === id} tabIndex={mood === id ? 0 : -1}
                onClick={() => tune(id)}
                onKeyDown={e => {
                  let target = index;
                  if (e.key === "ArrowRight" || e.key === "ArrowDown") target = (index + 1) % stationOrder.length;
                  else if (e.key === "ArrowLeft" || e.key === "ArrowUp") target = (index + stationOrder.length - 1) % stationOrder.length;
                  else if (e.key === "Home") target = 0;
                  else if (e.key === "End") target = stationOrder.length - 1;
                  else return;
                  e.preventDefault(); tune(stationOrder[target]); stationRefs.current[target]?.focus();
                }}>
                <span className="mood-marker" aria-hidden="true" />
                <span>{checkIns[id].label}</span>
              </button>)}
            </div>
            <div className="mood-list mode-mood-layer" data-visible={selectedMode === "focus"} inert={selectedMode !== "focus"} aria-hidden={selectedMode !== "focus"} role="radiogroup" aria-label="Focus mood">
              {focusMoods.map((item, index) => <button
                key={item.id} ref={el => { focusRefs.current[index] = el; }}
                className={`mood-choice ${focusMood === item.id ? "is-selected" : ""}`}
                role="radio" aria-checked={focusMood === item.id} tabIndex={focusMood === item.id ? 0 : -1}
                onClick={() => tuneFocus(item.id)}
                onKeyDown={e => {
                  let target = index;
                  if (e.key === "ArrowRight" || e.key === "ArrowDown") target = (index + 1) % focusMoods.length;
                  else if (e.key === "ArrowLeft" || e.key === "ArrowUp") target = (index + focusMoods.length - 1) % focusMoods.length;
                  else if (e.key === "Home") target = 0;
                  else if (e.key === "End") target = focusMoods.length - 1;
                  else return;
                  e.preventDefault(); tuneFocus(focusMoods[target].id); focusRefs.current[target]?.focus();
                }}><span className="mood-marker" aria-hidden="true" /><span>{item.label}</span></button>)}
            </div>
            </div>
            <fieldset className="checkin-duration">
              <legend className="sr-only">Session length</legend>
              {modeDurations[selectedMode ?? "unwind"].map(d => <button key={String(d)} type="button" aria-pressed={duration === d} onClick={() => setDuration(d)}>{d === null ? "no timer" : `${d} min`}</button>)}
            </fieldset>
            <button className="checkin-begin" disabled={!visual} onClick={begin}>begin <ArrowRight size={21} strokeWidth={1.3} /></button>
            {!visual && <p className="checkin-empty" role="status">All scenes are hidden. <Link href="/settings/">Restore a scene in Settings.</Link></p>}
            </div>
          </section>
          <footer className="checkin-footer" style={{ visibility: selectedMode ? "visible" : "hidden" }}>
            <button className="checkin-scene" onClick={() => setChoosingScene(true)} aria-label={`Choose a scene. Current scene: ${visual?.name ?? "none"}`}>
              <span>scene:</span> {visual?.name ?? "choose one"} <ArrowRight size={16} strokeWidth={1.4} />
            </button>
          </footer>
          {(fullscreen.message || audio.error) && <p className="checkin-notice" role="status">{fullscreen.message || <button onClick={() => void audio.start()}>{audio.error}</button>}</p>}
        </div>
      )}
      <dialog ref={sceneDialog} className="scene-picker" aria-labelledby="scene-picker-title" aria-describedby="scene-picker-description" onCancel={() => setChoosingScene(false)} onClose={() => setChoosingScene(false)} onClick={e => { if (e.target === e.currentTarget) setChoosingScene(false); }}>
        <div><header><div><h2 id="scene-picker-title">Choose a space</h2><p id="scene-picker-description">Find the atmosphere that fits right now.</p></div><button aria-label="Close scene selection" onClick={() => setChoosingScene(false)}><X size={20} /></button></header>
          <label className="scene-picker-search">
            <Search size={17} aria-hidden="true" />
            <span className="sr-only">Search scenes</span>
            <input autoFocus type="search" value={sceneQuery} onChange={event => setSceneQuery(event.target.value)} placeholder="Search by name or feeling" />
          </label>
          <div className="scene-picker-options">{filteredScenes.map(v => <button key={v.id} aria-pressed={scene === v.id} onClick={() => { if (scene !== v.id) analytics.sceneSelected(v, selectedMode ?? "unwind", visual, "scene_picker"); setCustomScene(v.id); setChoosingScene(false); }}>
            <ScenePreview scene={v.id} />
            <span className="scene-picker-option-copy"><strong>{v.name}</strong><small>{v.subtitle}</small><em>{v.tags.slice(0, 3).join(" · ")}</em></span>
            <span className="scene-picker-option-state" aria-hidden="true">{scene === v.id ? <Check size={16} /> : <ArrowRight size={16} />}</span>
          </button>)}</div>
          {!filteredScenes.length && <p className="scene-picker-empty" role="status">No spaces match “{sceneQuery}”. Try another word.</p>}
          {!visual && <Link href="/settings/">Restore scenes in Settings</Link>}
          {recommendedVisual && <button className="scene-picker-reset" onClick={() => { if (scene !== recommended) analytics.sceneSelected(recommendedVisual, selectedMode ?? "unwind", visual, "mood_recommendation"); setCustomScene(null); setChoosingScene(false); }}>Suggested for {recommendationLabel}: {recommendedVisual.name}</button>}
        </div>
      </dialog>
      <ReleaseAnnouncement release={currentRelease} ready={assetsReady && entered && fullscreen.fullscreen} onTry={tryReleaseScene} />
      <footer className="landing-legal-footer"><Link href="/credits/">Music Credits</Link><span aria-hidden="true">·</span><Link href="/privacy/">Privacy</Link></footer>
    </main>
  );
}
