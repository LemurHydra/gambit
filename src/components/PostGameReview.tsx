import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Chess } from "chess.js";
import Board from "./Board";
import { kingSquare, piecesFromFen, type Color } from "../lib/chess";
import {
  MOVE_CLASS_META,
  MOVE_CLASS_ORDER,
  RETRYABLE,
  formatAccuracy,
  formatEval,
  moveLabel,
  type GameReview,
  type MoveClass,
  type MoveReport,
} from "../lib/review";
import MoveBadge from "./MoveBadge";
import "../review.css";

interface PostGameReviewProps {
  review: GameReview;
  playerColor: Color;
  botName: string;
  onRetry: (moveIndex: number) => void;
}

/** The grades worth calling out in "Your moments", with the line shown for each. */
const MOMENT_COPY: Partial<Record<MoveClass, string>> = {
  brilliant: "A sacrifice that pays off.",
  great: "The only move that holds the position together.",
  inaccuracy: "A little loose — the position loosens its grip.",
  mistake: "This lets the position slip away.",
  miss: "A winning continuation was on the board.",
  blunder: "This one changes the game.",
};

function MoveCell({
  move,
  active,
  onSelect,
}: {
  move: MoveReport | undefined;
  active: boolean;
  onSelect: (index: number) => void;
}) {
  if (!move) return <span className="grev-move-cell" />;

  return (
    <button
      type="button"
      className={`grev-move-cell${active ? " is-active" : ""}`}
      onClick={() => onSelect(move.moveIndex)}
      aria-current={active ? "true" : undefined}
      aria-label={`${moveLabel(move)}, ${MOVE_CLASS_META[move.moveClass].label}`}
    >
      <MoveBadge moveClass={move.moveClass} small />
      <span className="grev-move-san">{move.san}</span>
    </button>
  );
}

function MoveGrid({
  moves,
  activeIndex,
  onSelect,
}: {
  moves: MoveReport[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // Scroll only the move list, never the page, so stepping through a game
    // cannot yank the view away from the board.
    const list = listRef.current;
    const active = list?.querySelector<HTMLElement>(".grev-move-cell.is-active");
    if (!list || !active) return;

    const top = active.offsetTop - list.offsetTop;
    const bottom = top + active.offsetHeight;
    if (top < list.scrollTop) {
      list.scrollTop = top;
    } else if (bottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = bottom - list.clientHeight;
    }
  }, [activeIndex]);

  const rows: { number: number; cells: (MoveReport | undefined)[] }[] = [];
  for (let index = 0; index < moves.length; index += 2) {
    rows.push({
      number: moves[index].moveNumber,
      cells: [moves[index], moves[index + 1]],
    });
  }

  return (
    <div className="grev-movelist" ref={listRef}>
      {rows.map((row) => (
        <div className="grev-move-row" key={row.number}>
          <span className="grev-move-number">{row.number}</span>
          {row.cells.map((move, slot) => (
            <MoveCell
              key={slot}
              move={move}
              active={move?.moveIndex === activeIndex}
              onSelect={onSelect}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function PostGameReview({
  review,
  playerColor,
  botName,
  onRetry,
}: PostGameReviewProps) {
  const { player, opponent, moves, mistake, turningPoint } = review;
  const moments = moves.filter(
    (move) => move.color === playerColor && MOMENT_COPY[move.moveClass],
  );
  const moveCount = Math.ceil(moves.length / 2);

  const [activeIndex, setActiveIndex] = useState(
    mistake ? mistake.moveIndex : Math.max(0, moves.length - 1),
  );
  const activeMove = moves[activeIndex];
  const activeChess = useMemo(
    () => (activeMove ? new Chess(activeMove.fenAfter) : null),
    [activeMove],
  );
  const activePieces = useMemo(
    () => (activeMove ? piecesFromFen(activeMove.fenAfter) : []),
    [activeMove],
  );

  const checkSquare =
    activeChess && activeChess.isCheck() ? kingSquare(activeChess) : null;

  const bestArrow =
    activeMove?.bestFrom &&
    activeMove.bestTo &&
    (activeMove.bestFrom !== activeMove.playedFrom ||
      activeMove.bestTo !== activeMove.playedTo)
      ? { from: activeMove.bestFrom, to: activeMove.bestTo }
      : null;

  function step(delta: number) {
    setActiveIndex((current) =>
      Math.min(moves.length - 1, Math.max(0, current + delta)),
    );
  }

  function handleBoardKeys(event: ReactKeyboardEvent<HTMLDivElement>) {
    const delta =
      event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!delta) return;
    event.preventDefault();
    step(delta);
  }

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
            <strong className="grev-accuracy">
              {formatAccuracy(player.accuracy)}
            </strong>
            <span className="grev-caption">accuracy</span>
          </div>
          <span className="grev-vs">vs</span>
          <div className="grev-side grev-side--right">
            <span className="grev-name">{botName}</span>
            <strong className="grev-accuracy">
              {formatAccuracy(opponent.accuracy)}
            </strong>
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

        {activeMove && activeChess ? (
          <div
            className="grev-player"
            tabIndex={0}
            role="group"
            aria-label="Review board — use the arrow keys to step through moves"
            onKeyDown={handleBoardKeys}
          >
            <div className="grev-player-board">
              <Board
                pieces={activePieces}
                orientation={playerColor}
                turn={activeChess.turn()}
                legalMoves={[]}
                lastMove={{
                  from: activeMove.playedFrom,
                  to: activeMove.playedTo,
                }}
                checkSquare={checkSquare}
                interactive={false}
                onMove={() => {}}
                arrow={bestArrow}
              />
            </div>

            <div className="grev-player-side">
              <p className="eyebrow">
                {activeMove.color === playerColor
                  ? "Your move"
                  : `${botName}'s move`}
              </p>
              <p className="grev-player-move">
                <MoveBadge moveClass={activeMove.moveClass} />
                <strong>{moveLabel(activeMove)}</strong>
                <span className="grev-player-class">
                  {MOVE_CLASS_META[activeMove.moveClass].label}
                </span>
              </p>
              <p className="grev-player-best">
                {activeMove.bestSan ? (
                  <>
                    Best was <strong>{activeMove.bestSan}</strong>
                    {bestArrow ? " — the arrow on the board." : "."}
                  </>
                ) : (
                  "You found the best move."
                )}
              </p>
              <p className="grev-player-eval">
                {formatEval(activeMove.before)}
                <span className="grev-arrow" aria-hidden="true">
                  →
                </span>
                {formatEval(activeMove.after)}
                <em>from your side</em>
              </p>
              <div className="grev-nav">
                <button
                  type="button"
                  onClick={() => step(-1)}
                  disabled={activeIndex === 0}
                  aria-label="Previous move"
                >
                  ←
                </button>
                <span className="grev-nav-count">
                  {activeIndex + 1} / {moves.length}
                </span>
                <button
                  type="button"
                  onClick={() => step(1)}
                  disabled={activeIndex === moves.length - 1}
                  aria-label="Next move"
                >
                  →
                </button>
              </div>
              <p className="grev-player-hint">
                Click any move, or use the arrow keys, to step through the game.
              </p>
            </div>
          </div>
        ) : null}

        <MoveGrid
          moves={moves}
          activeIndex={activeIndex}
          onSelect={setActiveIndex}
        />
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

                <p className="grev-moment-copy">{MOMENT_COPY[move.moveClass]}</p>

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
                    onClick={() => onRetry(move.moveIndex)}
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
