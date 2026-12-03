import { writeFileSync } from "node:fs";
import { Chess } from "chess.js";

const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

const matePuzzles = [
  {
    id: "back-rank",
    kind: "mate",
    title: "The long corridor",
    theme: "Back rank",
    fen: "6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1",
    mateIn: 1,
    hint: "His own pawns block the door. One rook move ends it.",
  },
  {
    id: "last-rank",
    kind: "mate",
    title: "The last rank",
    theme: "Back rank",
    fen: "7k/5ppp/8/8/8/1Q6/8/6K1 w - - 0 1",
    mateIn: 1,
    hint: "The queen can reach the back rank. Nothing on the board can take her.",
  },
  {
    id: "smothered",
    kind: "mate",
    title: "No way out",
    theme: "Smothered mate",
    fen: "6rk/6pp/8/6N1/8/1Q6/8/6K1 w - - 0 1",
    mateIn: 1,
    hint: "The knight has a square the king cannot guard.",
  },
  {
    id: "arabian",
    kind: "mate",
    title: "Horse and rook",
    theme: "Arabian mate",
    fen: "7k/R7/5N2/8/8/8/8/6K1 w - - 0 1",
    mateIn: 1,
    hint: "The rook belongs on the seventh. The knight watches the corner.",
  },
  {
    id: "anastasia",
    kind: "mate",
    title: "The quiet rook",
    theme: "Anastasia's mate",
    fen: "7r/4N1pk/8/8/8/8/K7/R7 w - - 0 1",
    mateIn: 1,
    hint: "Bring the rook across. The knight covers the corner square.",
  },
  {
    id: "corner",
    kind: "mate",
    title: "A crowded corner",
    theme: "Corner mate",
    fen: "k7/p7/2K5/8/8/8/8/3R4 w - - 0 1",
    mateIn: 1,
    hint: "The king is hemmed in by his own pawn. The rook takes the eighth rank.",
  },
  {
    id: "pawn-power",
    kind: "mate",
    title: "Pawn takes the stage",
    theme: "Pawn mate",
    fen: "7k/6pp/5K1P/8/2B5/8/8/8 w - - 0 1",
    mateIn: 1,
    hint: "The pawn on h6 can capture on g7. The king and bishop seal the corner.",
  },
  {
    id: "queen-knight",
    kind: "mate",
    title: "The knight's shoulder",
    theme: "Queen & knight",
    fen: "7k/6pp/7Q/5N2/8/8/8/6K1 w - - 0 1",
    mateIn: 1,
    hint: "The queen lands beside the king, with the knight guarding her.",
  },
  {
    id: "damiano",
    kind: "mate",
    title: "The bishop's cover",
    theme: "Dovetail mate",
    fen: "6k1/5ppp/6P1/7Q/1B6/8/8/6K1 w - - 0 1",
    mateIn: 1,
    hint: "Take the pawn on h7. The pawn on g6 guards the queen.",
  },
  {
    id: "epaulette",
    kind: "mate",
    title: "Shoulders of stone",
    theme: "Epaulette mate",
    fen: "3rkr2/8/8/6Q1/1B6/8/8/6K1 w - - 0 1",
    mateIn: 1,
    hint: "The king's own rooks take away his shoulders. The queen takes the square between them.",
  },
  {
    id: "greek-gift",
    kind: "mate",
    title: "The gift on h7",
    theme: "Supported queen",
    fen: "5bk1/5ppp/8/6NQ/8/3B4/8/6K1 w - - 0 1",
    mateIn: 1,
    hint: "The queen takes h7. The knight on g5 is her bodyguard.",
  },
  {
    id: "smother-sac",
    kind: "mate",
    title: "The queen's invitation",
    theme: "Queen sacrifice",
    fen: "5r1k/6pp/7N/8/8/1Q6/8/6K1 w - - 0 1",
    mateIn: 2,
    hint: "Offer the queen on g8. The rook has to take, and the knight shuts the door.",
  },
  {
    id: "opera",
    kind: "mate",
    title: "The opera game",
    theme: "Queen sacrifice",
    fen: "4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16",
    mateIn: 2,
    source: "Morphy – Duke Karl & Count Isouard, Paris 1858",
    hint: "The queen goes to b8 and drags the knight away. The rook finishes on d8.",
  },
  {
    id: "immortal",
    kind: "mate",
    title: "The immortal finish",
    theme: "Queen sacrifice",
    fen: "r1bk2nr/p2p1pNp/n2B4/1p1NP2P/6P1/3P1Q2/P1P1K3/q5b1 w - - 1 22",
    mateIn: 2,
    source: "Anderssen – Kieseritzky, London 1851",
    hint: "Give the queen on f6. The bishop delivers the last word.",
  },
];

const tacticPuzzles = [
  {
    id: "knight-fork",
    kind: "tactic",
    title: "The knight's landing",
    theme: "Knight fork",
    fen: "6k1/5q2/8/5N2/8/8/8/R5K1 w - - 0 1",
    goal: "Win the queen",
    solution: ["Nh6+", "Nxf7"],
    replies: ["Kf8"],
    hint: "Find a check that also touches the queen. The knight lands on the rim.",
  },
  {
    id: "pinned-queen",
    kind: "tactic",
    title: "The pinned queen",
    theme: "Pin",
    fen: "4k3/3q4/8/1B6/8/8/8/6KR w - - 0 1",
    goal: "Win the queen",
    solution: ["Bxd7+"],
    replies: [],
    hint: "The queen and king share a diagonal. The bishop can take the lady.",
  },
  {
    id: "through-the-king",
    kind: "tactic",
    title: "Through the king",
    theme: "Skewer",
    fen: "7q/6k1/8/8/8/8/3B4/R5K1 w - - 0 1",
    goal: "Win the queen",
    solution: ["Bc3+", "Bxh8"],
    replies: ["Kg6"],
    hint: "Check the king on the long diagonal. The queen is hiding behind him.",
  },
  {
    id: "revealed-rook",
    kind: "tactic",
    title: "The revealed rook",
    theme: "Discovered attack",
    fen: "4k3/7q/8/8/4B3/8/8/4R1K1 w - - 0 1",
    goal: "Win the queen",
    solution: ["Bxh7"],
    replies: [],
    hint: "The bishop can take the queen and uncover the rook's check at the same time.",
  },
  {
    id: "counting-game",
    kind: "tactic",
    title: "The counting game",
    theme: "Exchange tactic",
    fen: "3q2k1/3r1ppp/8/8/6Q1/8/8/3R2K1 w - - 0 1",
    goal: "Win a rook",
    solution: ["Qxd7", "Rxd7"],
    replies: ["Qxd7"],
    alternates: [
      {
        solution: ["Rxd7", "Qxd7"],
        replies: ["Qxd7"],
      },
    ],
    hint: "The rook on d7 is defended only by the queen. Take it, and count the exchanges.",
  },
  {
    id: "queen-fork",
    kind: "tactic",
    title: "The queen's fork",
    theme: "Queen fork",
    fen: "6k1/8/2r5/8/4Q3/8/8/6K1 w - - 0 1",
    goal: "Win a rook",
    solution: ["Qe8+", "Qxc6"],
    replies: ["Kh7"],
    alternates: [
      {
        solution: ["Qxc6"],
        replies: [],
      },
    ],
    hint: "A check on the back rank also eyes the rook on c6.",
  },
  {
    id: "last-pawn",
    kind: "tactic",
    title: "The last pawn",
    theme: "Promotion",
    fen: "r5k1/1P6/8/8/8/8/8/6K1 w - - 0 1",
    goal: "Promote and win a rook",
    solution: ["bxa8=Q+"],
    replies: [],
    hint: "The pawn on b7 can take the rook on a8, and become a queen with check.",
  },
  {
    id: "black-knight-fork",
    kind: "tactic",
    title: "A fork in the dark",
    theme: "Knight fork",
    fen: "1k5r/8/8/8/2n5/8/2Q5/1K6 b - - 0 1",
    goal: "Win the queen",
    solution: ["Na3+", "Nxc2"],
    replies: ["Kc1"],
    hint: "The knight on c4 can check the king and touch the queen. The rim square does both.",
  },
];

const allPuzzles = [...matePuzzles, ...tacticPuzzles];

function firstMovesThatMateWithin(chess, mateIn) {
  const winners = [];
  for (const move of chess.moves({ verbose: true })) {
    chess.move(move);
    let good = false;
    if (chess.isCheckmate()) {
      good = true;
    } else if (mateIn > 1 && !chess.isGameOver()) {
      const replies = chess.moves({ verbose: true });
      good =
        replies.length > 0 &&
        replies.every((reply) => {
          chess.move(reply);
          const stillWins =
            !chess.isGameOver() &&
            firstMovesThatMateWithin(chess, mateIn - 1).length > 0;
          chess.undo();
          return stillWins;
        });
    }
    chess.undo();
    if (good) winners.push(move.san);
  }
  return winners;
}

function sideNotToMoveInCheck(fen) {
  const parts = fen.split(" ");
  parts[1] = parts[1] === "w" ? "b" : "w";
  return new Chess(parts.join(" ")).isCheck();
}

function sampleLine(fen, mateIn) {
  const chess = new Chess(fen);
  const line = [];
  let movesLeft = mateIn;
  while (movesLeft > 0) {
    const winners = firstMovesThatMateWithin(chess, movesLeft);
    if (!winners.length) break;
    const move = chess.move(winners[0]);
    line.push(move.san);
    if (chess.isCheckmate()) break;
    movesLeft -= 1;
    if (movesLeft === 0) break;
    const replies = chess.moves({ verbose: true });
    if (!replies.length) break;
    const reply = chess.move(replies[Math.floor(replies.length / 2)]);
    line.push(reply.san);
  }
  return line;
}

function materialTotal(chess, color) {
  let total = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.color === color) total += PIECE_VALUES[cell.type];
    }
  }
  return total;
}

function materialEdge(chess, color) {
  const other = color === "w" ? "b" : "w";
  return materialTotal(chess, color) - materialTotal(chess, other);
}

let failed = false;

for (const puzzle of allPuzzles) {
  const chess = new Chess(puzzle.fen);
  if (sideNotToMoveInCheck(puzzle.fen)) {
    console.error(`${puzzle.id}: illegal position, side not to move is in check`);
    failed = true;
    continue;
  }
  if (chess.isGameOver()) {
    console.error(`${puzzle.id}: position is already over`);
    failed = true;
    continue;
  }

  if (puzzle.kind === "mate") {
    const mate1 = firstMovesThatMateWithin(chess, 1);
    const mate2 = firstMovesThatMateWithin(chess, 2);

    if (puzzle.mateIn === 1 && mate1.length === 0) {
      console.error(`${puzzle.id}: no mate in one`);
      failed = true;
      continue;
    }
    if (puzzle.mateIn === 2 && (mate1.length > 0 || mate2.length === 0)) {
      console.error(
        `${puzzle.id}: expected a mate in two, mate1=[${mate1.join(", ")}] mate2=[${mate2.join(", ")}]`,
      );
      failed = true;
      continue;
    }

    const winners = puzzle.mateIn === 1 ? mate1 : mate2;
    console.log(
      `${puzzle.id.padEnd(16)} mate${puzzle.mateIn}  first=[${winners.join(", ")}]  line=${sampleLine(puzzle.fen, puzzle.mateIn).join(" ")}`,
    );
    continue;
  }

  if (
    !Array.isArray(puzzle.solution) ||
    puzzle.solution.length === 0 ||
    !Array.isArray(puzzle.replies) ||
    puzzle.replies.length !== puzzle.solution.length - 1
  ) {
    console.error(`${puzzle.id}: tactic solution/reply shape is invalid`);
    failed = true;
    continue;
  }

  if (puzzle.alternates !== undefined && !Array.isArray(puzzle.alternates)) {
    console.error(`${puzzle.id}: alternates must be an array`);
    failed = true;
    continue;
  }

  const lines = [
    { solution: puzzle.solution, replies: puzzle.replies },
    ...(puzzle.alternates ?? []),
  ];
  const side = chess.turn();
  const before = materialEdge(chess, side);
  let valid = true;

  for (const candidateLine of lines) {
    if (
      !Array.isArray(candidateLine.solution) ||
      candidateLine.solution.length === 0 ||
      !Array.isArray(candidateLine.replies) ||
      candidateLine.replies.length !== candidateLine.solution.length - 1
    ) {
      console.error(`${puzzle.id}: an accepted line has invalid shape`);
      valid = false;
      break;
    }

    const lineChess = new Chess(puzzle.fen);
    const line = [];
    const solutionSan = [];
    const replySan = [];

    for (let index = 0; index < candidateLine.solution.length; index += 1) {
      try {
        const move = lineChess.move(candidateLine.solution[index]);
        line.push(move.san);
        solutionSan.push(move.san);
      } catch {
        console.error(
          `${puzzle.id}: illegal solution move ${candidateLine.solution[index]}`,
        );
        valid = false;
        break;
      }

      if (index < candidateLine.replies.length) {
        try {
          const reply = lineChess.move(candidateLine.replies[index]);
          line.push(reply.san);
          replySan.push(reply.san);
        } catch {
          console.error(
            `${puzzle.id}: illegal reply ${candidateLine.replies[index]}`,
          );
          valid = false;
          break;
        }
      }
    }
    if (!valid) break;

    const gained = materialEdge(lineChess, side) - before;
    if (gained < 200) {
      console.error(
        `${puzzle.id}: accepted line gains only ${gained} centipawns: ${line.join(" ")}`,
      );
      valid = false;
      break;
    }

    // Store canonical SAN so the trainer compares against the exact notation
    // chess.js produces (including +/# suffixes).
    candidateLine.solution = solutionSan;
    candidateLine.replies = replySan;

    console.log(
      `${puzzle.id.padEnd(16)} tactic  line=${line.join(" ")}  gain=${gained}  goal="${puzzle.goal}"`,
    );
  }

  if (!valid) {
    failed = true;
  } else {
    puzzle.solution = lines[0].solution;
    puzzle.replies = lines[0].replies;
  }
}

if (failed) {
  process.exitCode = 1;
} else {
  writeFileSync(
    new URL("../src/data/puzzles.json", import.meta.url),
    `${JSON.stringify(allPuzzles, null, 2)}\n`,
  );
  console.log(`\nWrote ${allPuzzles.length} validated exercises.`);
}
