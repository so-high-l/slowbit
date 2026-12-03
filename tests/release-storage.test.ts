import test from "node:test";
import assert from "node:assert/strict";
import { hasSeenRelease, rememberRelease } from "../src/lib/release-storage.ts";

test("a new release is unseen, and showing it persists a separate record for that release", () => {
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
  assert.equal(hasSeenRelease("release-test-first", storage), false);
  rememberRelease("release-test-first", storage);
  assert.equal(values.get("slowbit:release-seen:release-test-first"), "1");
  assert.equal(hasSeenRelease("release-test-first", storage), true);
  assert.equal(hasSeenRelease("release-test-next", storage), false);
});

test("records from a previous visit suppress both current and older releases", () => {
  const storage = { getItem: (key: string) => key.endsWith("saved-current") || key.endsWith("saved-older") ? "1" : null, setItem: () => {} };
  assert.equal(hasSeenRelease("saved-current", storage), true);
  assert.equal(hasSeenRelease("saved-older", storage), true);
  assert.equal(hasSeenRelease("saved-future", storage), false);
});

test("blocked storage cannot break the landing page, and client navigation does not repeat the popup", () => {
  const storage = { getItem: (): string | null => { throw Error("Blocked"); }, setItem: () => { throw Error("Blocked"); } };
  assert.equal(hasSeenRelease("blocked-storage-release", storage), false);
  assert.doesNotThrow(() => rememberRelease("blocked-storage-release", storage));
  assert.equal(hasSeenRelease("blocked-storage-release", storage), true);
});
