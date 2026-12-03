import { useEffect, useMemo, useRef, useState } from "react";
import Board from "./Board";
import { CheckIcon } from "./icons";
import {
  buildGame,
  kingSquare,
  playMove,
  type Color,
  type GameState,
} from "../lib/chess";
import { forcesMateInOne } from "../lib/mate";
import type { Puzzle } from "../lib/puzzles";
import { isFreeMaterialWin } from "../lib/tactics";

type TrainerStatus = "playing" | "failed" | "solved";
type NoteTone = "neutral" | "good" | "bad";

interface TrainerProps {
  puzzle: Puzzle;
  number: number;
  solvedBefore: boolean;
  daily: boolean;
  onSolved: () => void;
  onMiss?: () => void;
  onNext: () => void;
}

function initialMateBudget(puzzle: Puzzle): number {
  return puzzle.kind === "mate" ? puzzle.mateIn : 0;
}

export default function Trainer({
  puzzle,
  number,
  solvedBefore,
  daily,
  onSolved,
  onMiss,
  onNext,
}: TrainerProps) {
  const [game, setGame] = useState<GameState>(() =>
    buildGame(puzzle.fen, []),
  );
  const [side] = useState<Color>(() => game.chess.turn());
  const [remaining, setRemaining] = useState(() => initialMateBudget(puzzle));
  const [step, setStep] = useState(0);
  const [lineIndex, setLineIndex] = useState(0);
  const [status, setStatus] = useState<TrainerStatus>("playing");
  const [thinking, setThinking] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [noteTone, setNoteTone] = useState<NoteTone>("neutral");
  const timerRef = useRef<number | null>(null);

  const isTactic = puzzle.kind === "tactic";
  const startingRemaining = initialMateBudget(puzzle);
  const tacticLines =
    puzzle.kind === "tactic"
      ? [
          { solution: puzzle.solution, replies: puzzle.replies },
          ...(puzzle.alternates ?? []),
        ]
      : [];
  const activeTacticLine = isTactic ? tacticLines[lineIndex] : undefined;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const inCheck = game.chess.isCheck();
  const checkSquare = useMemo(
    () => (inCheck ? kingSquare(game.chess) : null),
    [game, inCheck],
  );
  const legalMoves = useMemo(
    () => game.chess.moves({ verbose: true }),
    [game],
  );

  function reset() {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setGame(buildGame(puzzle.fen, []));
    setRemaining(startingRemaining);
    setStep(0);
    setLineIndex(0);
    setStatus("playing");
    setThinking(false);
    setNote(null);
    setNoteTone("neutral");
  }

  function fail(next: GameState, message: string) {
    onMiss?.();
    setGame(next);
    setStatus("failed");
    setNote(message);
    setNoteTone("bad");
    timerRef.current = window.setTimeout(() => {
      setGame(buildGame(puzzle.fen, []));
      setRemaining(startingRemaining);
      setStep(0);
      setLineIndex(0);
      setStatus("playing");
      setThinking(false);
      setNote("Another look.");
      setNoteTone("neutral");
      timerRef.current = null;
    }, 1300);
  }

  function solve(next: GameState) {
    setGame(next);
    setStatus("solved");
    setThinking(false);
    setNote(
      isTactic
        ? `Solved. ${puzzle.goal}.`
        : "Solved. That is the pattern.",
    );
    setNoteTone("good");
    onSolved();
  }

  function handleMove(from: string, to: string) {
    if (status !== "playing" || thinking) return;

    const candidates = game.chess
      .moves({ verbose: true })
      .filter((move) => move.from === from && move.to === to);
    if (!candidates.length) return;
    const promotion =
      candidates.find((move) => move.promotion === "q")?.promotion ??
      candidates[0].promotion;

    const next = playMove(game, { from, to, promotion });
    if (!next) return;
    const playedSan = next.moves[next.moves.length - 1].san;

    if (isTactic) {
      let chosenLine = lineIndex;
      if (step === 0) {
        chosenLine = tacticLines.findIndex(
          (line) => line.solution[0] === playedSan,
        );
        if (chosenLine < 0) {
          if (isFreeMaterialWin(game, next, side)) {
            solve(next);
            return;
          }
          fail(next, "That is not the thread. Rewind.");
          return;
        }
        if (chosenLine !== lineIndex) setLineIndex(chosenLine);
      }

      const activeLine = tacticLines[chosenLine];
      const expected = activeLine.solution[step];
      if (playedSan !== expected) {
        if (isFreeMaterialWin(game, next, side)) {
          solve(next);
          return;
        }
        fail(next, "That is not the thread. Rewind.");
        return;
      }

      const nextStep = step + 1;
      if (nextStep >= activeLine.solution.length) {
        solve(next);
        return;
      }

      const replySan = activeLine.replies[step];
      if (!replySan) {
        setGame(next);
        setStep(nextStep);
        setNote("Correct. Keep going.");
        setNoteTone("good");
        return;
      }

      setGame(next);
      setThinking(true);
      setNote("Good move. The defense replies.");
      setNoteTone("good");

      timerRef.current = window.setTimeout(() => {
        const reply = next.chess
          .moves({ verbose: true })
          .find((move) => move.san === replySan);
        if (!reply) {
          setThinking(false);
          setNote("That line slipped away. Restart.");
          setNoteTone("bad");
          timerRef.current = null;
          return;
        }

        const after = playMove(next, {
          from: reply.from,
          to: reply.to,
          promotion: reply.promotion,
        });
        if (after) setGame(after);
        setStep(nextStep);
        setThinking(false);
        setNote("Correct. Keep going.");
        setNoteTone("good");
        timerRef.current = null;
      }, 650);
      return;
    }

    if (next.chess.isCheckmate()) {
      solve(next);
      return;
    }

    if (puzzle.mateIn === 1) {
      fail(next, "Not quite. Let us rewind.");
      return;
    }

    if (remaining === 2) {
      if (!forcesMateInOne(next.fen)) {
        fail(next, "Not quite. Let us rewind.");
        return;
      }

      setGame(next);
      setRemaining(1);
      setThinking(true);
      setNote("Good move. The defense replies.");
      setNoteTone("good");

      const replies = next.chess.moves({ verbose: true });
      const reply = replies[Math.floor(Math.random() * replies.length)];
      timerRef.current = window.setTimeout(() => {
        setGame((previous) => {
          return (
            playMove(previous, {
              from: reply.from,
              to: reply.to,
              promotion: reply.promotion,
            }) ?? previous
          );
        });
        setThinking(false);
        setNote(null);
        setNoteTone("neutral");
        timerRef.current = null;
      }, 700);
      return;
    }

    fail(next, "Not quite. Let us rewind.");
  }

  const sideName = side === "w" ? "White" : "Black";
  const basePrompt = isTactic
    ? `${step === 0 ? "Find the tactic" : "Keep the line going"} — ${puzzle.goal.toLowerCase()}.${
        (activeTacticLine?.solution.length ?? puzzle.solution.length) > 1
          ? ` Move ${step + 1} of ${
              activeTacticLine?.solution.length ?? puzzle.solution.length
            }.`
          : ""
      }`
    : remaining === 1
      ? "Mate in one. Finish it."
      : `Mate in ${puzzle.mateIn === 1 ? "one" : "two"}.`;

  let line = note ?? basePrompt;
  let tone = noteTone;
  if (status === "solved") {
    line = isTactic
      ? `Solved. ${puzzle.goal}.`
      : "Solved. That is the pattern.";
    tone = "good";
  } else if (thinking) {
    line = "Correct. The defense replies.";
    tone = "good";
  } else if (status === "failed") {
    line = note ?? "Not quite.";
    tone = "bad";
  }

  return (
    <div className="trainer">
      <header className="trainer-head">
        <div>
          <p className="eyebrow">
            Puzzle {String(number).padStart(2, "0")} ·{" "}
            {isTactic ? "Tactic" : "Mate"}
            <span className="trainer-theme"> · {puzzle.theme}</span>
          </p>
          <h2>{puzzle.title}</h2>
          {puzzle.source && <p className="trainer-source">{puzzle.source}</p>}
        </div>
        <div className="trainer-tags">
          {daily && <span className="daily-chip">Daily study</span>}
          {(solvedBefore || status === "solved") && (
            <span className="solved-chip">
              <CheckIcon />
              Solved
            </span>
          )}
          <span className="turn-chip">{sideName} to move</span>
        </div>
      </header>

      <div className="board-shell">
        <Board
          pieces={game.pieces}
          orientation={side}
          turn={game.chess.turn()}
          legalMoves={legalMoves}
          lastMove={game.lastMove}
          checkSquare={checkSquare}
          interactive={status === "playing" && !thinking}
          onMove={handleMove}
        />
      </div>

      <div className="trainer-bar">
        <p className={`feedback feedback--${tone}`} aria-live="polite">
          <span className="feedback-dot" aria-hidden="true" />
          {line}
        </p>
        <div className="trainer-actions">
          <button
            type="button"
            className="text-button"
            onClick={() => setHintOpen((open) => !open)}
          >
            {hintOpen ? "Hide hint" : "Hint"}
          </button>
          <button type="button" className="text-button" onClick={reset}>
            Restart
          </button>
          <button
            type="button"
            className="button button--small button--primary"
            onClick={onNext}
          >
            {status === "solved" ? "Next puzzle" : "Skip"}
          </button>
        </div>
      </div>

      {hintOpen && (
        <div className="hint-card">
          <span className="eyebrow">Hint</span>
          <p>{puzzle.hint}</p>
        </div>
      )}
    </div>
  );
}
