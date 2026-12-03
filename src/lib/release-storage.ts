const seenThisVisit = new Set<string>();
const storageKey = (id: string) => `slowbit:release-seen:${id}`;
type ReleaseStorage = Pick<Storage, "getItem" | "setItem">;

export function hasSeenRelease(id: string, storage?: ReleaseStorage): boolean {
  if (seenThisVisit.has(id)) return true;
  try {
    return (storage ?? window.localStorage).getItem(storageKey(id)) !== null;
  } catch {
    return false;
  }
}

export function rememberRelease(id: string, storage?: ReleaseStorage): void {
  // Still avoid repeats during client navigation if browser storage is blocked.
  seenThisVisit.add(id);
  try {
    (storage ?? window.localStorage).setItem(storageKey(id), "1");
  } catch {
    // The announcement must never prevent someone from starting a session.
  }
}
