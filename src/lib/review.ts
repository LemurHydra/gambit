import { Chess, type Move, type Square } from "chess.js";
import { evaluate, PIECE_VALUES } from "../engine/evaluate";
import type { Color, GameState } from "./chess";

const MATE_SCORE = 100_000;
const MIN_SWING = 20;

/** Milliseconds the whole review may spend searching. */
const REVIEW_BUDGET_MS = 900;
/** Milliseconds a single position may spend searching. */
const POSITION_BUDGET_MS = 12;
/** Plies that can still be graded as opening theory. */
const BOOK_PLIES = 12;

const TIMEOUT = new Error("review-timeout");

export type MoveClass =
  | "brilliant"
  | "great"
  | "book"
  | "best"
  | "excellent"
  | "good"
  | "inaccuracy"
  | "mistake"
  | "miss"
  | "blunder";

export interface MoveClassMeta {
  label: string;
  mark: string;
}

/** Display order for the review sheet. */
export const MOVE_CLASS_ORDER: MoveClass[] = [
  "brilliant",
  "great",
  "book",
  "best",
  "excellent",
  "good",
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
];

/** Grades that count as a losing move for the player. */
const LOSING: MoveClass[] = ["mistake", "miss", "blunder"];

/** Grades worth letting the player rewind to. */
export const RETRYABLE: MoveClass[] = ["inaccuracy", ...LOSING];

export const MOVE_CLASS_META: Record<MoveClass, MoveClassMeta> = {
  brilliant: { label: "Brilliant", mark: "!!" },
  great: { label: "Great", mark: "!" },
  book: { label: "Book", mark: "🕮" },
  best: { label: "Best", mark: "★" },
  excellent: { label: "Excellent", mark: "👍" },
  good: { label: "Good", mark: "✓" },
  inaccuracy: { label: "Inaccuracy", mark: "?!" },
  mistake: { label: "Mistake", mark: "?" },
  miss: { label: "Miss", mark: "✗" },
  blunder: { label: "Blunder", mark: "??" },
};

export interface MoveReport {
  moveIndex: number;
  moveNumber: number;
  color: Color;
  san: string;
  moveClass: MoveClass;
  /** Best-play evaluation before the move, from the player's side. */
  before: number;
  /** Evaluation after the move as played, from the player's side. */
  after: number;
  /** Win probability, in percent, the mover gave up. */
  drop: number;
  accuracy: number;
  bestSan: string | null;
  /** Position after the move, so the review board can be stepped through. */
  fenAfter: string;
  playedFrom: string;
  playedTo: string;
  /** The engine's preferred move, as squares, when there was one. */
  bestFrom: string | null;
  bestTo: string | null;
}

export interface SideReport {
  /** Null when the side had no graded moves to average. */
  accuracy: number | null;
  counts: Record<MoveClass, number>;
}

export interface GameReview {
  player: SideReport;
  opponent: SideReport;
  moves: MoveReport[];
  mistake: MoveReport | null;
  turningPoint: MoveReport | null;
}

interface RootScore {
  move: Move;
  score: number;
}

interface Clock {
  deadline: number;
  nodes: number;
}

function sideEval(chess: Chess): number {
  const score = evaluate(chess);
  return chess.turn() === "w" ? score : -score;
}

function tick(clock: Clock): void {
  clock.nodes += 1;
  if ((clock.nodes & 63) === 0 && performance.now() > clock.deadline) {
    throw TIMEOUT;
  }
}

function moveOrderScore(move: Move): number {
  let score = 0;
  if (move.captured) {
    score += 10 * PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece];
  }
  if (move.promotion) score += 800;
  if (move.san.includes("#")) score += 5_000;
  else if (move.san.includes("+")) score += 90;
  return score;
}

function ordered(moves: Move[]): Move[] {
  return [...moves].sort((a, b) => moveOrderScore(b) - moveOrderScore(a));
}

/**
 * Static evaluation of the position a move leads to, from the mover's side.
 * Spotting a mate threat costs a move generation per legal reply, so callers
 * ask for it only where a grade depends on it.
 */
function staticAfter(move: Move, mateAware = false): number {
  const next = new Chess(move.after);
  if (next.isCheckmate()) return MATE_SCORE;
  if (next.isGameOver()) return 0;
  if (mateAware) {
    for (const reply of next.moves({ verbose: true })) {
      if (reply.san.includes("#")) return -MATE_SCORE + 100;
    }
  }
  return -sideEval(next);
}

function staticScores(moves: Move[]): RootScore[] {
  return moves
    .map((move) => ({ move, score: staticAfter(move) }))
    .sort((a, b) => b.score - a.score);
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  depth: number,
  clock: Clock,
): number {
  tick(clock);
  if (chess.isCheckmate()) return -MATE_SCORE;
  if (chess.isDraw()) return 0;

  const inCheck = chess.isCheck();
  if (!inCheck) {
    const stand = sideEval(chess);
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (depth >= 2) return alpha;
  } else if (depth >= 2) {
    return Math.max(alpha, sideEval(chess));
  }

  const moves = chess.moves({ verbose: true });
  let candidates: Move[];
  if (inCheck) {
    candidates = moves;
  } else if (depth === 0) {
    // Quiet checks have to be in the first reply, otherwise a mate threat like
    // Qh4# after g4 is invisible and the move that allowed it looks harmless.
    candidates = moves.filter(
      (move) =>
        move.captured ||
        move.promotion ||
        move.san.includes("+") ||
        move.san.includes("#"),
    );
  } else {
    candidates = moves.filter((move) => move.captured || move.promotion);
  }
  if (!candidates.length) return alpha;

  for (const move of ordered(candidates)) {
    chess.move(move);
    const score = -quiescence(chess, -beta, -alpha, depth + 1, clock);
    chess.undo();
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

interface PositionScores {
  scores: RootScore[];
  /** False when at least one move was scored without searching it. */
  exact: boolean;
}

/**
 * Scores every legal move at one position, best first, from the side to move.
 * Positions that run out of time fall back to a static read so the comparison
 * between the played move and the best move stays consistent.
 */
function scorePosition(chess: Chess, budget: number): PositionScores {
  const moves = chess.moves({ verbose: true });
  if (!moves.length) return { scores: [], exact: true };
  if (budget <= 2) return { scores: staticScores(moves), exact: false };

  const rootFen = chess.fen();
  const clock: Clock = { deadline: performance.now() + budget, nodes: 0 };
  const results: RootScore[] = [];
  let timedOut = false;

  for (const move of moves) {
    if (timedOut) {
      results.push({ move, score: staticAfter(move) });
      continue;
    }

    chess.move(move);
    try {
      const score = -quiescence(chess, -Infinity, Infinity, 0, clock);
      chess.undo();
      results.push({ move, score });
    } catch {
      timedOut = true;
      chess.load(rootFen);
      results.push({ move, score: staticAfter(move) });
    }
  }

  results.sort((a, b) => b.score - a.score);
  return { scores: results, exact: !timedOut };
}

/**
 * Material the side to move can win on a square, using a short static exchange
 * of least valuable attackers. Used to spot sacrifices. Not a full SEE.
 */
function exchangeGain(chess: Chess, square: Square, depth: number): number {
  if (depth >= 6) return 0;
  const target = chess.get(square);
  if (!target) return 0;

  const captures = chess
    .moves({ verbose: true })
    .filter((move) => move.to === square && move.captured);
  if (!captures.length) return 0;

  captures.sort((a, b) => PIECE_VALUES[a.piece] - PIECE_VALUES[b.piece]);
  const capture = captures[0];
  const taken = capture.captured;
  const gained = taken ? PIECE_VALUES[taken] : 0;

  chess.move(capture);
  const reply = exchangeGain(chess, square, depth + 1);
  chess.undo();

  return Math.max(0, gained - reply);
}

/** Win probability for a centipawn score, in percent. */
function winProbability(score: number): number {
  if (score >= MATE_SCORE - 1_000) return 100;
  if (score <= -MATE_SCORE + 1_000) return 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score)) - 1);
}

function moveAccuracy(drop: number): number {
  const value = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return Math.max(0, Math.min(100, value));
}

function sideAccuracy(values: number[]): number {
  if (!values.length) return 0;
  const harmonic = values.reduce(
    (total, value) => total + 1 / Math.max(1, value),
    0,
  );
  return Math.round((values.length / harmonic) * 10) / 10;
}

const BOOK_LINES: string[][] = [
  ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7"],
  ["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "c3", "Nf6", "d4", "exd4"],
  ["e4", "e5", "Nf3", "Nc6", "d4", "exd4", "Nxd4", "Nf6"],
  ["e4", "e5", "Nc3", "Nf6", "f4", "d5", "fxe5", "Nxe4"],
  ["e4", "e5", "f4", "exf4", "Nf3", "g5"],
  ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6", "Nc3", "a6"],
  ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "g6"],
  ["e4", "e6", "d4", "d5", "Nc3", "Bb4", "e5", "c5"],
  ["e4", "c6", "d4", "d5", "Nc3", "dxe4", "Nxe4", "Bf5"],
  ["e4", "d5", "exd5", "Qxd5", "Nc3", "Qa5", "d4", "Nf6"],
  ["d4", "d5", "c4", "e6", "Nc3", "Nf6", "Bg5", "Be7"],
  ["d4", "d5", "c4", "dxc4", "Nf3", "Nf6", "e3", "e6"],
  ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7", "e4", "d6"],
  ["d4", "Nf6", "c4", "e6", "Nc3", "Bb4", "e3", "O-O"],
  ["d4", "f5", "g3", "Nf6", "Bg2", "e6"],
  ["c4", "e5", "Nc3", "Nf6", "g3", "d5"],
  ["Nf3", "d5", "g3", "Nf6", "Bg2", "g6"],
  ["g3", "d5", "Bg2", "Nf6", "Nf3", "g6"],
];

function isBookMove(history: string[]): boolean {
  if (history.length > BOOK_PLIES) return false;
  return BOOK_LINES.some(
    (line) =>
      line.length >= history.length &&
      history.every((san, index) => line[index] === san),
  );
}

function sameMove(a: Move, b: Move): boolean {
  return a.from === b.from && a.to === b.to && a.promotion === b.promotion;
}

interface ClassifyInput {
  book: boolean;
  isBest: boolean;
  loss: number;
  drop: number;
  secondGap: number;
  sacrifice: number;
  playedScore: number;
  bestScore: number;
}

function classifyMove(input: ClassifyInput): MoveClass {
  if (input.book) return "book";

  if (input.isBest) {
    if (input.sacrifice >= 100 && input.drop < 3 && input.playedScore > -80) {
      return "brilliant";
    }
    if (input.secondGap >= 12) return "great";
    return "best";
  }

  if (input.loss <= 10) return "excellent";
  if (input.drop < 5) return "good";
  if (input.drop < 10) return "inaccuracy";
  if (input.drop < 20) return "mistake";
  if (winProbability(input.bestScore) >= 60) return "miss";
  return "blunder";
}

function emptyCounts(): Record<MoveClass, number> {
  const counts = {} as Record<MoveClass, number>;
  for (const moveClass of MOVE_CLASS_ORDER) counts[moveClass] = 0;
  return counts;
}

function sideReport(color: Color, reports: MoveReport[]): SideReport {
  const counts = emptyCounts();
  const accuracies: number[] = [];

  for (const move of reports) {
    if (move.color !== color) continue;
    counts[move.moveClass] += 1;
    if (move.moveClass !== "book") accuracies.push(move.accuracy);
  }

  return {
    counts,
    accuracy: accuracies.length ? sideAccuracy(accuracies) : null,
  };
}

/**
 * Grades every move of the game the way a review board does: a shallow search
 * per position, converted to win probability, with the loss against the best
 * move sorted into brilliancies, mistakes and blunders.
 */
export function buildGameReview(
  game: GameState,
  playerColor: Color,
): GameReview {
  const board = new Chess(game.startFen);
  const reports: MoveReport[] = [];
  const history: string[] = [];
  const hardStop = performance.now() + REVIEW_BUDGET_MS;

  for (let index = 0; index < game.inputs.length; index += 1) {
    if (board.isGameOver()) break;

    const mover = board.turn() as Color;
    const moveNumber = Math.floor(index / 2) + 1;
    const budget = Math.min(
      POSITION_BUDGET_MS,
      hardStop - performance.now(),
    );
    const { scores, exact } = scorePosition(board, budget);

    let played: Move;
    try {
      played = board.move(game.inputs[index]);
    } catch {
      break;
    }

    const fallback = -sideEval(board);
    const playedAware = exact ? fallback : staticAfter(played, true);
    let ranked = scores;
    if (!exact && playedAware <= -MATE_SCORE + 1_000) {
      // Only a move that hands over mate needs the reply scan, and the cheap
      // ordering cannot see it, so this rare position gets rescanned in full.
      ranked = scores
        .map((candidate) => ({
          move: candidate.move,
          score: sameMove(candidate.move, played)
            ? playedAware
            : staticAfter(candidate.move, true),
        }))
        .sort((a, b) => b.score - a.score);
    }

    const best = ranked[0] ?? null;
    const entry = ranked.find((candidate) => sameMove(candidate.move, played));
    const bestScore = best ? best.score : fallback;
    const playedScore = entry ? entry.score : fallback;

    const loss = Math.max(0, bestScore - playedScore);
    const drop = Math.max(
      0,
      winProbability(bestScore) - winProbability(playedScore),
    );
    const secondGap =
      ranked.length > 1
        ? winProbability(bestScore) - winProbability(ranked[1].score)
        : 0;
    const isBest = best !== null && sameMove(best.move, played);
    const sacrifice = isBest ? exchangeGain(board, played.to, 0) : 0;

    history.push(played.san);

    const playerBefore = mover === playerColor ? bestScore : -bestScore;
    const playerAfter = mover === playerColor ? playedScore : -playedScore;

    reports.push({
      moveIndex: index,
      moveNumber,
      color: mover,
      san: played.san,
      moveClass: classifyMove({
        book: isBookMove(history),
        isBest,
        loss,
        drop,
        secondGap,
        sacrifice,
        playedScore,
        bestScore,
      }),
      before: playerBefore,
      after: playerAfter,
      drop,
      accuracy: moveAccuracy(drop),
      bestSan: best && !isBest ? best.move.san : null,
      fenAfter: played.after,
      playedFrom: played.from,
      playedTo: played.to,
      bestFrom: best ? best.move.from : null,
      bestTo: best ? best.move.to : null,
    });
  }

  const white = sideReport("w", reports);
  const black = sideReport("b", reports);
  const player = playerColor === "w" ? white : black;
  const opponent = playerColor === "w" ? black : white;

  const mistakes = reports.filter(
    (report) =>
      report.color === playerColor && LOSING.includes(report.moveClass),
  );
  const mistake = mistakes.reduce<MoveReport | null>(
    (worst, report) => (!worst || report.drop > worst.drop ? report : worst),
    null,
  );

  const turning = reports.reduce<MoveReport | null>(
    (widest, report) =>
      Math.abs(report.after - report.before) >= MIN_SWING &&
      (!widest ||
        Math.abs(report.after - report.before) >
          Math.abs(widest.after - widest.before))
        ? report
        : widest,
    null,
  );

  return { player, opponent, moves: reports, mistake, turningPoint: turning };
}

export function formatEval(score: number): string {
  if (score >= MATE_SCORE - 1_000) return "mate";
  if (score <= -MATE_SCORE + 1_000) return "-mate";
  const pawns = score / 100;
  if (Math.abs(pawns) < 0.05) return "level";
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(1)}`;
}

export function formatAccuracy(accuracy: number | null): string {
  return accuracy === null ? "—" : accuracy.toFixed(1);
}

export function moveLabel(move: MoveReport): string {
  return `${move.moveNumber}${move.color === "w" ? "." : "..."} ${move.san}`;
}
