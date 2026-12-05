import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { GameResult } from "../lib/chess";
import {
  MOVE_CLASS_META,
  MOVE_CLASS_ORDER,
  formatAccuracy,
  type GameReview,
  type MoveClass,
} from "../lib/review";
import MoveBadge from "./MoveBadge";
import "../review.css";

interface ResultDialogProps {
  result: GameResult;
  review: GameReview | null;
  botName: string;
  onReview: () => void;
  onNewGame: () => void;
  onClose: () => void;
}

function pluralLabel(moveClass: MoveClass, count: number): string {
  const label = MOVE_CLASS_META[moveClass].label;
  if (count === 1) return label;
  if (label.endsWith("y")) return `${label.slice(0, -1)}ies`;
  if (label.endsWith("ss")) return `${label}es`;
  return `${label}s`;
}

function GradeChips({ counts }: { counts: Record<MoveClass, number> }) {
  const earned = MOVE_CLASS_ORDER.filter((moveClass) => counts[moveClass] > 0);

  return (
    <ul className="grev-result-chips">
      {earned.map((moveClass) => (
        <li
          className={`grev-result-chip grev-result-chip--${moveClass}`}
          key={moveClass}
        >
          <MoveBadge moveClass={moveClass} small />
          <strong>{counts[moveClass]}</strong>
          {pluralLabel(moveClass, counts[moveClass])}
        </li>
      ))}
    </ul>
  );
}

export default function ResultDialog({
  result,
  review,
  botName,
  onReview,
  onNewGame,
  onClose,
}: ResultDialogProps) {
  const primaryRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    primaryRef.current?.focus();

    const app = document.querySelector<HTMLElement>(".app");
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    app?.setAttribute("inert", "");

    return () => {
      document.body.style.overflow = previousOverflow;
      app?.removeAttribute("inert");
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div className="grev-result-backdrop" onClick={onClose}>
      <div
        className={`grev-result-card grev-result-card--${result.outcome}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="grev-result-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="grev-result-close"
          onClick={onClose}
          aria-label="Close game summary"
        >
          ×
        </button>

        <p className="eyebrow">
          {result.reason === "checkmate" ? "Checkmate" : "Game over"}
        </p>
        <h2 id="grev-result-title">{result.title}</h2>
        <p className="grev-result-detail">{result.detail}</p>

        {review ? (
          <div className="grev-result-summary">
            <p className="grev-result-accuracy">
              Your accuracy
              <strong>{formatAccuracy(review.player.accuracy)}</strong>
              <span>
                vs {botName} {formatAccuracy(review.opponent.accuracy)}
              </span>
            </p>
            <GradeChips counts={review.player.counts} />
          </div>
        ) : null}

        <div className="grev-result-actions">
          <button
            type="button"
            ref={primaryRef}
            className="button button--primary"
            onClick={onReview}
          >
            Review game
          </button>
          <button type="button" className="text-button" onClick={onNewGame}>
            New game
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
