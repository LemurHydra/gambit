import { Chess, type Move } from "chess.js";
import { evaluate, PIECE_VALUES } from "./evaluate";

export type BotId =
  | "pip"
  | "mara"
  | "nomad"
  | "vesper"
  | "kestrel"
  | "oracle";

export interface BotMove {
  from: string;
  to: string;
  promotion?: string;
  san: string;
}

const MATE = 100_000;
const TIMEOUT = new Error("search-timeout");

interface SearchContext {
  deadline: number;
  nodes: number;
}

interface BotConfig {
  depth: number;
  timeMs: number;
  noise: number;
  captureBias?: number;
  checkBias?: number;
  pawnBias?: number;
  openingBias?: number;
  openings?: string[];
}

const BOT_CONFIG: Record<BotId, BotConfig> = {
  pip: {
    depth: 2,
    timeMs: 900,
    noise: 250,
    pawnBias: 55,
    checkBias: 18,
    openingBias: 500,
    openings: ["h4", "d5"],
  },
  mara: {
    depth: 3,
    timeMs: 1500,
    noise: 30,
    openingBias: 160,
    openings: ["e4", "e5"],
  },
  nomad: {
    depth: 3,
    timeMs: 1700,
    noise: 70,
    captureBias: 18,
    pawnBias: 50,
    openingBias: 240,
    openings: ["g3", "d6"],
  },
  vesper: {
    depth: 3,
    timeMs: 1900,
    noise: 14,
    captureBias: 80,
    checkBias: 22,
    openingBias: 160,
    openings: ["d4", "Nc6"],
  },
  kestrel: {
    depth: 4,
    timeMs: 2600,
    noise: 5,
    openingBias: 90,
    openings: ["Nf3", "Nf6"],
  },
  oracle: {
    depth: 5,
    timeMs: 4200,
    noise: 1,
    openingBias: 500,
    openings: ["c4", "c5"],
  },
};

function tick(context: SearchContext): void {
  context.nodes += 1;
  if (
    (context.nodes & 1023) === 0 &&
    performance.now() > context.deadline
  ) {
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

function evaluateForSide(chess: Chess): number {
  const score = evaluate(chess);
  return chess.turn() === "w" ? score : -score;
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  depth: number,
  ply: number,
  context: SearchContext,
): number {
  tick(context);
  if (chess.isCheckmate()) return -MATE + ply;
  if (chess.isDraw()) return 0;

  const inCheck = chess.isCheck();
  if (!inCheck) {
    const standPat = evaluateForSide(chess);
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    if (depth >= 3) return alpha;
  } else if (depth >= 4) {
    return evaluateForSide(chess);
  }

  const moves = chess.moves({ verbose: true });
  const candidates = inCheck
    ? moves
    : moves.filter((move) => move.captured || move.promotion);
  if (!candidates.length) return alpha;

  for (const move of ordered(candidates)) {
    chess.move(move);
    const score = -quiescence(
      chess,
      -beta,
      -alpha,
      depth + 1,
      ply + 1,
      context,
    );
    chess.undo();
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  ply: number,
  context: SearchContext,
): number {
  tick(context);
  if (chess.isCheckmate()) return -MATE + ply;
  if (chess.isDraw()) return 0;
  if (depth <= 0) {
    return quiescence(chess, alpha, beta, 0, ply, context);
  }

  const moves = chess.moves({ verbose: true });
  if (!moves.length) return 0;

  let best = -Infinity;
  for (const move of ordered(moves)) {
    chess.move(move);
    const score = -negamax(
      chess,
      depth - 1,
      -beta,
      -alpha,
      ply + 1,
      context,
    );
    chess.undo();
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

function searchRoot(
  chess: Chess,
  depth: number,
  context: SearchContext,
): { move: Move; score: number }[] {
  const moves = ordered(chess.moves({ verbose: true }));
  const results: { move: Move; score: number }[] = [];

  for (const move of moves) {
    chess.move(move);
    // Search every root move with a full window. Root scores must be exact so
    // the level noise below cannot promote an unscored or failed-low move.
    const score = -negamax(
      chess,
      depth - 1,
      -Infinity,
      Infinity,
      1,
      context,
    );
    chess.undo();
    results.push({ move, score });
  }
  return results;
}

function toBotMove(move: Move): BotMove {
  return {
    from: move.from,
    to: move.to,
    promotion: move.promotion,
    san: move.san,
  };
}

function rootBias(
  move: Move,
  config: BotConfig,
  fullmove: number,
): number {
  let bonus = 0;
  if (move.captured) bonus += config.captureBias ?? 0;
  if (move.piece === "p") bonus += config.pawnBias ?? 0;
  if (move.san.includes("+")) bonus += config.checkBias ?? 0;
  if (fullmove <= 2 && config.openings?.includes(move.san)) {
    bonus += config.openingBias ?? 0;
  }
  return bonus;
}

export function chooseMove(fen: string, bot: BotId): BotMove | null {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (!legal.length) return null;

  const config = BOT_CONFIG[bot];
  const fullmove = Number(chess.fen().split(" ")[5]);
  const context: SearchContext = {
    deadline: performance.now() + config.timeMs,
    nodes: 0,
  };

  let scored: { move: Move; score: number }[] = [];

  for (let depth = 1; depth <= config.depth; depth += 1) {
    try {
      const results = searchRoot(chess, depth, context);
      if (results.length) scored = results;
    } catch (error) {
      if (error !== TIMEOUT) throw error;
      break;
    }
  }

  if (!scored.length) {
    return toBotMove(legal[Math.floor(Math.random() * legal.length)]);
  }

  const candidates = scored.map((entry) => ({
    move: entry.move,
    jitter:
      entry.score +
      rootBias(entry.move, config, fullmove) +
      (Math.random() * 2 - 1) * config.noise,
  }));

  candidates.sort((a, b) => b.jitter - a.jitter);
  return toBotMove(candidates[0].move);
}
