import type { Color } from "../lib/chess";
import {
  MOVE_CLASS_META,
  MOVE_CLASS_ORDER,
  formatEval,
  moveLabel,
  type GameReview,
  type MoveClass,
  type MoveReport,
  type ReviewFinding,
  type SideReport,
} from "../lib/review";
import "../review.css";

interface PostGameReviewProps {
  review: GameReview;
  playerColor: Color;
  botName: string;
  onRetry: (finding: ReviewFinding) => void;
}

const GRADED: MoveClass[] = [
  "brilliant",
  "great",
  "inaccuracy",
  "mistake",
  "miss",
  "blunder",
];

const RETRYABLE: MoveClass[] = ["inaccuracy", "mistake", "miss", "blunder"];

const ANNOTATION: Record<MoveClass, string> = {
  brilliant: "A sacrifice that pays off.",
  great: "The only move that holds the position together.",
  book: "A known opening move.",
  best: "The engine's first choice.",
  excellent: "Nearly the best move on the board.",
  good: "A sound, ordinary move.",
  inaccuracy: "A little loose — the position loosens its grip.",
  mistake: "This lets the position slip away.",
  miss: "A winning continuation was on the board.",
  blunder: "This one changes the game.",
};

function MoveBadge({
  moveClass,
  small,
}: {
  moveClass: MoveClass;
  small?: boolean;
}) {
  return (
    <span
      className={`grev-badge grev-badge--${moveClass}${
        small ? " grev-badge--sm" : ""
      }`}
      aria-hidden="true"
    >
      {MOVE_CLASS_META[moveClass].mark}
    </span>
  );
}

function accuracyText(side: SideReport): string {
  return side.moves.length ? side.accuracy.toFixed(1) : "—";
}

function MoveGrid({ moves }: { moves: MoveReport[] }) {
  const rows: {
    number: number;
    white: MoveReport | undefined;
    black: MoveReport | undefined;
  }[] = [];

  for (let index = 0; index < moves.length; index += 2) {
    rows.push({
      number: moves[index].moveNumber,
      white: moves[index],
      black: moves[index + 1],
    });
  }

  return (
    <div className="grev-movelist">
      {rows.map((row) => (
        <div className="grev-move-row" key={row.number}>
          <span className="grev-move-number">{row.number}</span>
          {[row.white, row.black].map((move, slot) =>
            move ? (
              <span className="grev-move-cell" key={`${row.number}-${slot}`}>
                <MoveBadge moveClass={move.moveClass} small />
                <span className="grev-move-san">{move.san}</span>
                <span className="sr-only">
                  {MOVE_CLASS_META[move.moveClass].label}
                </span>
              </span>
            ) : (
              <span className="grev-move-cell" key={`${row.number}-${slot}`} />
            ),
          )}
        </div>
      ))}
    </div>
  );
}

function toFinding(move: MoveReport): ReviewFinding {
  return { ...move, replySan: null };
}

export default function PostGameReview({
  review,
  playerColor,
  botName,
  onRetry,
}: PostGameReviewProps) {
  const { player, opponent, turningPoint } = review;
  const moments = review.moves.filter(
    (move) => move.color === playerColor && GRADED.includes(move.moveClass),
  );
  const moveCount = Math.ceil(review.moves.length / 2);

  return (
    <section className="postgame" aria-labelledby="postgame-title">
      <div className="postgame-head">
        <div>
          <p className="eyebrow">After the game</p>
          <h2 id="postgame-title" tabIndex={-1}>
            Game review.
          </h2>
        </div>
        <p className="page-note">
          Every move graded — brilliancies, mistakes and all.
        </p>
      </div>

      <div className="grev-sheet">
        <div className="grev-sheet-top">
          <div className="grev-side">
            <span className="grev-name">You</span>
            <strong className="grev-accuracy">{accuracyText(player)}</strong>
            <span className="grev-caption">accuracy</span>
          </div>
          <span className="grev-vs">vs</span>
          <div className="grev-side grev-side--right">
            <span className="grev-name">{botName}</span>
            <strong className="grev-accuracy">{accuracyText(opponent)}</strong>
            <span className="grev-caption">accuracy</span>
          </div>
        </div>

        <div className="grev-rows">
          {MOVE_CLASS_ORDER.map((moveClass) => (
            <div
              className={`grev-row grev-row--${moveClass}`}
              key={moveClass}
            >
              <span className="grev-count">{player.counts[moveClass]}</span>
              <span className="grev-row-label">
                <MoveBadge moveClass={moveClass} />
                {MOVE_CLASS_META[moveClass].label}
              </span>
              <span className="grev-count">{opponent.counts[moveClass]}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grev-block">
        <div className="grev-block-head">
          <p className="eyebrow">Move by move</p>
          <span className="grev-hint">
            {moveCount} {moveCount === 1 ? "move" : "moves"}
          </span>
        </div>
        <MoveGrid moves={review.moves} />
      </div>

      <div className="grev-block">
        <div className="grev-block-head">
          <p className="eyebrow">Your moments</p>
          <span className="grev-hint">
            {moments.length ? `${moments.length} graded` : "Nothing graded"}
          </span>
        </div>

        {moments.length ? (
          <ol className="grev-moments">
            {moments.map((move) => (
              <li className="grev-moment" key={move.moveIndex}>
                <div className="grev-moment-head">
                  <MoveBadge moveClass={move.moveClass} />
                  <span className="grev-moment-title">
                    <strong>{MOVE_CLASS_META[move.moveClass].label}</strong>
                    <span>{moveLabel(move)}</span>
                  </span>
                  <span className="grev-moment-eval">
                    {formatEval(move.after)}
                  </span>
                </div>

                <p className="grev-moment-copy">{ANNOTATION[move.moveClass]}</p>

                {move.bestSan ? (
                  <p className="grev-moment-best">
                    Better was <strong>{move.bestSan}</strong>.
                  </p>
                ) : null}

                <div className="grev-moment-line">
                  <span>{formatEval(move.before)}</span>
                  <span className="grev-arrow" aria-hidden="true">
                    →
                  </span>
                  <span>{formatEval(move.after)}</span>
                  <em>from your side</em>
                </div>

                {RETRYABLE.includes(move.moveClass) ? (
                  <button
                    type="button"
                    className="text-button grev-retry"
                    onClick={() => onRetry(toFinding(move))}
                  >
                    Retry from here
                  </button>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="grev-empty">
            No move stood out as a mistake or a brilliancy.
          </p>
        )}
      </div>

      {turningPoint ? (
        <div className="postgame-grid postgame-grid--single">
          <article className="postgame-card postgame-card--turning">
            <p className="eyebrow">Turning point</p>
            <h3 className="postgame-move">
              <span className="postgame-ply">
                {turningPoint.moveNumber}
                {turningPoint.color === "w" ? "." : "..."}
              </span>
              <span>{turningPoint.san}</span>
            </h3>
            <p className="postgame-copy">
              {turningPoint.color === playerColor
                ? "Your move"
                : `${botName}'s move`}{" "}
              was the biggest swing of the game.
            </p>
            <p className="postgame-copy">
              Evaluation {formatEval(turningPoint.before)} →{" "}
              {formatEval(turningPoint.after)} from your side.
            </p>
          </article>
        </div>
      ) : null}

      <p className="postgame-footnote">
        Grades come from a quick per-move engine pass, not a full analysis
        session — good enough to find the brilliancies and the blunders.{" "}
        {playerColor === "w" ? "You played White." : "You played Black."}
      </p>
    </section>
  );
}
