const STORAGE_KEY = "gambit.bestRush.v1";

export function readBestRush(): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;
    const value = Number(raw);
    return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

export function writeBestRush(score: number): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(Math.floor(score)));
  } catch {
    // A best score is a nice-to-have; the rush still runs without storage.
  }
}
