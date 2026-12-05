import { Chess, type Move } from "chess.js";

export type Color = "w" | "b";
export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

export interface BoardPiece {
  id: string;
  type: PieceType;
  color: Color;
  square: string;
}

export interface MoveInput {
  from: string;
  to: string;
  promotion?: string;
}

export interface GameState {
  startFen: string;
  chess: Chess;
  fen: string;
  pieces: BoardPiece[];
  lastMove: { from: string; to: string } | null;
  inputs: MoveInput[];
  moves: Move[];
}

export const START_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

let pieceSequence = 0;

function nextPieceId(): string {
  pieceSequence += 1;
  return `piece-${pieceSequence}`;
}

export function piecesFromFen(fen: string): BoardPiece[] {
  const chess = new Chess(fen);
  const pieces: BoardPiece[] = [];
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell) continue;
      pieces.push({
        id: nextPieceId(),
        type: cell.type as PieceType,
        color: cell.color as Color,
        square: cell.square,
      });
    }
  }
  return pieces;
}

function removePieceAt(pieces: BoardPiece[], square: string): void {
  const index = pieces.findIndex((piece) => piece.square === square);
  if (index >= 0) pieces.splice(index, 1);
}

function movePiece(pieces: BoardPiece[], from: string, to: string): void {
  const piece = pieces.find((candidate) => candidate.square === from);
  if (piece) piece.square = to;
}

export function applyMoveToPieces(
  pieces: BoardPiece[],
  move: Move,
): BoardPiece[] {
  const next = pieces.map((piece) => ({ ...piece }));
  const moving = next.find((piece) => piece.square === move.from);
  if (!moving) return piecesFromFen(move.after);

  if (move.flags.includes("e")) {
    removePieceAt(next, `${move.to[0]}${move.from[1]}`);
  } else {
    removePieceAt(next, move.to);
  }

  moving.square = move.to;
  if (move.promotion) moving.type = move.promotion as PieceType;

  if (move.flags.includes("k")) {
    movePiece(next, `h${move.from[1]}`, `f${move.from[1]}`);
  }
  if (move.flags.includes("q")) {
    movePiece(next, `a${move.from[1]}`, `d${move.from[1]}`);
  }

  return next;
}

export function buildGame(startFen: string, inputs: MoveInput[]): GameState {
  const chess = new Chess(startFen);
  const moves: Move[] = [];
  for (const input of inputs) {
    moves.push(chess.move(input));
  }
  const last = moves.length ? moves[moves.length - 1] : null;
  return {
    startFen,
    chess,
    fen: chess.fen(),
    pieces: piecesFromFen(chess.fen()),
    lastMove: last ? { from: last.from, to: last.to } : null,
    inputs,
    moves,
  };
}

export function newGame(startFen: string = START_FEN): GameState {
  return buildGame(startFen, []);
}

export function playMove(state: GameState, input: MoveInput): GameState | null {
  const chess = new Chess(state.startFen);
  for (const previous of state.inputs) {
    chess.move(previous);
  }

  let move: Move;
  try {
    move = chess.move(input);
  } catch {
    return null;
  }

  return {
    startFen: state.startFen,
    chess,
    fen: chess.fen(),
    pieces: applyMoveToPieces(state.pieces, move),
    lastMove: { from: move.from, to: move.to },
    inputs: [
      ...state.inputs,
      { from: input.from, to: input.to, promotion: input.promotion },
    ],
    moves: [...state.moves, move],
  };
}

export function undoToPlayer(state: GameState, playerColor: Color): GameState {
  if (!state.inputs.length) return state;

  let cut = state.inputs.length - 1;
  let rebuilt = buildGame(state.startFen, state.inputs.slice(0, cut));

  while (cut > 0 && rebuilt.chess.turn() !== playerColor) {
    cut -= 1;
    rebuilt = buildGame(state.startFen, state.inputs.slice(0, cut));
  }

  if (rebuilt.chess.turn() !== playerColor) return state;
  return rebuilt;
}

export function kingSquare(chess: Chess): string | null {
  const turn = chess.turn();
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.type === "k" && cell.color === turn) return cell.square;
    }
  }
  return null;
}

export interface GameResult {
  title: string;
  detail: string;
  outcome: "win" | "loss" | "draw";
  reason:
    | "checkmate"
    | "stalemate"
    | "material"
    | "repetition"
    | "fifty"
    | "draw";
}

export function resultOf(
  state: GameState,
  playerColor: Color,
  opponentName = "Gambit",
): GameResult | null {
  const chess = state.chess;
  if (!chess.isGameOver()) return null;

  if (chess.isCheckmate()) {
    const winner = chess.turn() === "w" ? "b" : "w";
    const moveNumber = Math.max(1, Math.ceil(state.moves.length / 2));
    if (winner === playerColor) {
      return {
        title: "You win.",
        detail: `Checkmate on move ${moveNumber}.`,
        outcome: "win",
        reason: "checkmate",
      };
    }
    return {
      title: `${opponentName} wins.`,
      detail: `Checkmate on move ${moveNumber}. Line up another.`,
      outcome: "loss",
      reason: "checkmate",
    };
  }

  if (chess.isStalemate()) {
    return {
      title: "Draw.",
      detail: "Stalemate — no legal moves, no check.",
      outcome: "draw",
      reason: "stalemate",
    };
  }
  if (chess.isInsufficientMaterial()) {
    return {
      title: "Draw.",
      detail: "Insufficient material left to mate.",
      outcome: "draw",
      reason: "material",
    };
  }
  if (chess.isThreefoldRepetition()) {
    return {
      title: "Draw.",
      detail: "Threefold repetition.",
      outcome: "draw",
      reason: "repetition",
    };
  }
  if (chess.isDrawByFiftyMoves()) {
    return {
      title: "Draw.",
      detail: "Fifty-move rule.",
      outcome: "draw",
      reason: "fifty",
    };
  }
  return {
    title: "Draw.",
    detail: "The game is drawn.",
    outcome: "draw",
    reason: "draw",
  };
}

export function pieceName(type: PieceType): string {
  switch (type) {
    case "p":
      return "pawn";
    case "n":
      return "knight";
    case "b":
      return "bishop";
    case "r":
      return "rook";
    case "q":
      return "queen";
    case "k":
      return "king";
  }
}
