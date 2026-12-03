import { Chess } from "chess.js";
import { evaluate } from "../engine/evaluate";
import type { Color, GameState } from "./chess";

const MATE_SCORE = 100_000;
const MIN_SWING = 20;

export interface ReviewFinding {
  moveIndex: number;
  moveNumber: number;
  color: Color;
  san: string;
  before: number;
  after: number;
  change: number;
  replySan: string | null;
}

export interface GameReview {
  mistake: ReviewFinding | null;
  turningPoint: ReviewFinding | null;
  retryPoint: ReviewFinding | null;
}

interface AnalyzedMove {
  moveIndex: number;
  moveNumber: number;
  color: Color;
  san: string;
  before: number;
  after: number;
  change: number;
}

function playerEval(chess: Chess, playerColor: Color): number {
  if (chess.isCheckmate()) {
    return chess.turn() === playerColor ? -MATE_SCORE : MATE_SCORE;
  }
  if (chess.isGameOver()) return 0;
  const whiteEval = evaluate(chess);
  return playerColor === "w" ? whiteEval : -whiteEval;
}

function moveNumber(index: number): number {
  return Math.floor(index / 2) + 1;
}

/**
 * A quick material-and-position review, not a deep engine report. It follows
 * the moves that were actually played, so the mistake is the player's move
 * that cost the most by the next time they were on move.
 */
export function buildGameReview(
  game: GameState,
  playerColor: Color,
): GameReview {
  const chess = new Chess(game.startFen);
  const analyzed: AnalyzedMove[] = [];
  let before = playerEval(chess, playerColor);

  for (let index = 0; index < game.inputs.length; index += 1) {
    let move;
    try {
      move = chess.move(game.inputs[index]);
    } catch {
      break;
    }
    const after = playerEval(chess, playerColor);
    analyzed.push({
      moveIndex: index,
      moveNumber: moveNumber(index),
      color: move.color as Color,
      san: move.san,
      before,
      after,
      change: after - before,
    });
    before = after;
  }

  if (!analyzed.length) {
    return { mistake: null, turningPoint: null, retryPoint: null };
  }

  const turning = [...analyzed].sort(
    (a, b) => Math.abs(b.change) - Math.abs(a.change),
  )[0];

  let worstMistake: ReviewFinding | null = null;
  for (let index = 0; index < analyzed.length; index += 1) {
    const played = analyzed[index];
    if (played.color !== playerColor) continue;

    const nextPlayerMove = analyzed
      .slice(index + 1)
      .find((candidate) => candidate.color === playerColor);
    const afterReply = nextPlayerMove
      ? nextPlayerMove.before
      : analyzed[analyzed.length - 1].after;
    const change = afterReply - played.before;
    const reply = analyzed[index + 1];
    const replySan =
      reply && reply.color !== playerColor ? reply.san : null;

    if (!worstMistake || change < worstMistake.change) {
      worstMistake = {
        ...played,
        after: afterReply,
        change,
        replySan,
      };
    }
  }

  const mistake = worstMistake && worstMistake.change < 0 ? worstMistake : null;
  const lastPlayerMove = [...analyzed]
    .reverse()
    .find((candidate) => candidate.color === playerColor);
  const retryPoint =
    mistake ??
    (turning.color === playerColor
      ? { ...turning, replySan: null }
      : lastPlayerMove
        ? { ...lastPlayerMove, replySan: null }
        : null);

  return {
    mistake,
    turningPoint:
      Math.abs(turning.change) >= MIN_SWING
        ? { ...turning, replySan: null }
        : null,
    retryPoint,
  };
}

export function formatEval(score: number): string {
  if (score >= MATE_SCORE - 1_000) return "mate";
  if (score <= -MATE_SCORE + 1_000) return "-mate";
  const pawns = score / 100;
  if (Math.abs(pawns) < 0.05) return "level";
  return `${pawns > 0 ? "+" : ""}${pawns.toFixed(1)}`;
}

export function formatSwing(score: number): string {
  if (Math.abs(score) >= MATE_SCORE - 1_000) return "mate";
  return `${(Math.abs(score) / 100).toFixed(1)} ${
    Math.abs(score) / 100 === 1 ? "pawn" : "pawns"
  }`;
}

export function moveLabel(finding: ReviewFinding): string {
  return `${finding.moveNumber}${
    finding.color === "w" ? "." : "..."
  } ${finding.san}`;
}
