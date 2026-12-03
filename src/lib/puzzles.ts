import raw from "../data/puzzles.json";

interface PuzzleBase {
  id: string;
  title: string;
  theme: string;
  fen: string;
  hint: string;
  source?: string;
}

export interface MatePuzzle extends PuzzleBase {
  kind: "mate";
  mateIn: 1 | 2;
}

export interface TacticPuzzle extends PuzzleBase {
  kind: "tactic";
  goal: string;
  solution: string[];
  replies: string[];
  alternates?: {
    solution: string[];
    replies: string[];
  }[];
}

export type Puzzle = MatePuzzle | TacticPuzzle;

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isPuzzle(value: unknown): value is Puzzle {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  const baseFields =
    typeof candidate.id === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.theme === "string" &&
    typeof candidate.fen === "string" &&
    typeof candidate.hint === "string" &&
    (candidate.source === undefined || typeof candidate.source === "string");
  if (!baseFields) return false;

  if (candidate.kind === "mate") {
    return candidate.mateIn === 1 || candidate.mateIn === 2;
  }

  if (candidate.kind !== "tactic") return false;
  if (typeof candidate.goal !== "string") return false;
  if (!isStringArray(candidate.solution) || !candidate.solution.length) {
    return false;
  }
  if (
    !isStringArray(candidate.replies) ||
    candidate.replies.length !== candidate.solution.length - 1
  ) {
    return false;
  }
  if (candidate.alternates === undefined) return true;
  return (
    Array.isArray(candidate.alternates) &&
    candidate.alternates.every((line) => {
      if (!line || typeof line !== "object") return false;
      const item = line as Record<string, unknown>;
      return (
        isStringArray(item.solution) &&
        item.solution.length > 0 &&
        isStringArray(item.replies) &&
        item.replies.length === item.solution.length - 1
      );
    })
  );
}

const parsed: unknown = raw;
if (!Array.isArray(parsed) || !parsed.every(isPuzzle)) {
  throw new Error("Puzzle data is malformed. Run `npm run puzzles` to rebuild it.");
}

export const PUZZLES: Puzzle[] = parsed;
