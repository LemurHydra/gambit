import type { Chess, PieceSymbol } from "chess.js";

export const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

const KING_MID = [
  -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40,
  -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40,
  -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20,
  -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20,
];

const KING_END = [
  -50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30,
  -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30,
  0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50,
];

const PIECE_SQUARE: Record<PieceSymbol, number[]> = {
  p: [
    0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30,
    20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5,
    -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0,
    0, 0,
  ],
  n: [
    -50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15,
    20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0,
    -20, -40, -50, -40, -30, -30, -30, -30, -40, -50,
  ],
  b: [
    -20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10,
    0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10,
    10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20,
  ],
  r: [
    0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0,
    0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0,
    0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0,
  ],
  q: [
    -20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0,
    5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10,
    5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5,
    -10, -10, -20,
  ],
  k: KING_MID,
};

/**
 * Static evaluation in centipawns, from White's point of view.
 */
export function evaluate(chess: Chess): number {
  const board = chess.board();
  const bishops = { w: 0, b: 0 };
  const pawnFiles: Record<"w" | "b", number[]> = {
    w: new Array(8).fill(0),
    b: new Array(8).fill(0),
  };

  type Entry = {
    row: number;
    col: number;
    type: PieceSymbol;
    color: "w" | "b";
  };
  const entries: Entry[] = [];
  let nonPawnMaterial = 0;

  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const cell = board[row][col];
      if (!cell) continue;
      entries.push({ row, col, type: cell.type, color: cell.color });
      if (cell.type === "b") bishops[cell.color] += 1;
      if (cell.type === "p") pawnFiles[cell.color][col] += 1;
      if (cell.type !== "p" && cell.type !== "k") {
        nonPawnMaterial += PIECE_VALUES[cell.type];
      }
    }
  }

  const endgame = nonPawnMaterial <= 1600;
  let score = 0;

  for (const entry of entries) {
    const isWhite = entry.color === "w";
    const index = isWhite
      ? entry.row * 8 + entry.col
      : (7 - entry.row) * 8 + entry.col;
    const table =
      entry.type === "k"
        ? endgame
          ? KING_END
          : KING_MID
        : PIECE_SQUARE[entry.type];
    const value = PIECE_VALUES[entry.type] + table[index];
    score += isWhite ? value : -value;
  }

  for (const color of ["w", "b"] as const) {
    const sign = color === "w" ? 1 : -1;
    if (bishops[color] >= 2) score += sign * 28;

    const files = pawnFiles[color];
    for (let file = 0; file < 8; file += 1) {
      const count = files[file];
      if (count > 1) score += sign * -14 * (count - 1);
      if (count > 0) {
        const left = file > 0 ? files[file - 1] : 0;
        const right = file < 7 ? files[file + 1] : 0;
        if (left === 0 && right === 0) score += sign * -16;
      }
    }
  }

  return score;
}
