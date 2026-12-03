const STORAGE_KEY = "gambit.record.v1";

export interface GameRecord {
  wins: number;
  draws: number;
  losses: number;
}

export type RecordOutcome = "win" | "loss" | "draw";

const EMPTY: GameRecord = { wins: 0, draws: 0, losses: 0 };

export function readRecord(): GameRecord {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return EMPTY;
    const candidate = parsed as Partial<GameRecord>;
    const clean = (value: unknown): number =>
      typeof value === "number" && Number.isFinite(value) && value >= 0
        ? Math.floor(value)
        : 0;
    return {
      wins: clean(candidate.wins),
      draws: clean(candidate.draws),
      losses: clean(candidate.losses),
    };
  } catch {
    return EMPTY;
  }
}

export function writeRecord(record: GameRecord): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Local record is a convenience; the session still works without storage.
  }
}

export function adjustRecord(
  previous: GameRecord,
  outcome: RecordOutcome,
  delta: number,
): GameRecord {
  const key =
    outcome === "win" ? "wins" : outcome === "loss" ? "losses" : "draws";
  return { ...previous, [key]: Math.max(0, previous[key] + delta) };
}
