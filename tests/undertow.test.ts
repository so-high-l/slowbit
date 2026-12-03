import test from "node:test";
import assert from "node:assert/strict";
import { visuals } from "../src/data/catalog.ts";
import { availableVisuals } from "../src/lib/scene-availability.ts";
import { undertowTrackFiles, undertowTrackUrls, trackDisplayName } from "../src/lib/focus-music.ts";
import { normalize } from "../src/lib/preferences.ts";
import { paintUndertow, undertowRoomState } from "../src/components/visuals/Undertow.ts";

test("Undertow is available only in Focus and saved scene choices survive reload", () => {
  assert.ok(availableVisuals(visuals, "focus").some(v => v.id === "undertow"));
  assert.ok(!availableVisuals(visuals, "unwind").some(v => v.id === "undertow"));
  const restored = normalize({ lastVisual: "undertow", favoriteVisuals: ["undertow"], soundMixesByScene: { undertow: { lofi: 0 } } });
  assert.equal(restored.lastVisual, "undertow");
  assert.deepEqual(restored.favoriteVisuals, ["undertow"]);
  assert.equal(restored.soundMixesByScene.undertow?.lofi, 0);
});

test("Undertow uses only the configured R2 objects, with exact filenames", () => {
  assert.deepEqual(undertowTrackUrls(""), []);
  const urls = undertowTrackUrls("https://assets.example///");
  assert.deepEqual(urls, undertowTrackFiles.map(file => `https://assets.example/audio/focus/undertow/${encodeURIComponent(file)}`));
  assert.deepEqual(urls.map(trackDisplayName), [
    "Lost In The City", "Retro Synths", "Saturn", "Back In The 80s", "Drama",
    "Lost In Your Eyes", "Night Life", "Retro Soundtrack", "We Used To Dance",
    "Once More With You",
  ]);
});

test("Undertow is static with reduced motion and bounded through a long session", () => {
  const capture = (t: number, reducedMotion = false, focus = 0) => {
    const calls: unknown[][] = [];
    const gradient = { addColorStop: (...args: unknown[]) => calls.push(["addColorStop", ...args]) };
    const ctx = new Proxy({}, {
      get: (_target, key) => (...args: unknown[]) => {
        calls.push([key, ...args]);
        return key === "createLinearGradient" || key === "createRadialGradient" ? gradient : undefined;
      },
      set: (_target, key, value) => { calls.push(["set", key, value === gradient ? "gradient" : value]);return true; },
    }) as CanvasRenderingContext2D;
    paintUndertow({ ctx, w: 390, h: 844, t, reducedMotion, focus, particles: [] });
    assert.equal(calls.filter(call => call[0] === "save").length, calls.filter(call => call[0] === "restore").length);
    return calls;
  };
  assert.deepEqual(capture(0, true), capture(20_000, true));
  assert.deepEqual(capture(0, true, 1), capture(20_000, true, 1));
  assert.notDeepEqual(capture(0, true), capture(0, true, 1), "reduced motion still permits changing the curtains and room lighting");
  assert.notDeepEqual(capture(0), capture(15));
  const distant = capture(100_000, false, 1);
  assert.equal(distant.length, capture(0, false, 1).length);
  assert.ok(distant.flat().every(value => typeof value !== "number" || Number.isFinite(value)));
});

test("Z lowers the studio curtains across the whole window and warms the lamplight", () => {
  const open = undertowRoomState(0, 0);
  const closed = undertowRoomState(0, 1);
  assert.equal(open.curtainBottom, 129);
  assert.equal(closed.curtainBottom, 695);
  assert.equal(closed.curtain, 1);
  assert.ok(closed.windowLight < open.windowLight);
  assert.ok(closed.lampGlow > open.lampGlow);
  const halfway = undertowRoomState(0, 0.5);
  assert.ok(halfway.curtainBottom > open.curtainBottom && halfway.curtainBottom < closed.curtainBottom);
  assert.equal(undertowRoomState(0, -1).curtain, 0);
  assert.equal(undertowRoomState(0, 2).curtain, 1);
});

test("studio motion cycles continuously and reduced motion freezes every loop", () => {
  const start = undertowRoomState(0);
  assert.ok(Math.abs(undertowRoomState(24).recordAngle - start.recordAngle) < 1e-9);
  assert.ok(Math.abs(undertowRoomState(15).plantSway - start.plantSway) < 1e-9);
  assert.ok(Math.abs(undertowRoomState(18).lampBreath - start.lampBreath) < 1e-9);
  assert.deepEqual(undertowRoomState(0, 1, true), undertowRoomState(100_000, 1, true));
});
