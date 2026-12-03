import type { Color } from "../lib/chess";
import {
  formatEval,
  formatSwing,
  moveLabel,
  type GameReview,
  type ReviewFinding,
} from "../lib/review";

interface PostGameReviewProps {
  review: GameReview;
  playerColor: Color;
  botName: string;
  onRetry: (finding: ReviewFinding) => void;
}

function EvalRow({ finding }: { finding: ReviewFinding }) {
  return (
    <div className="postgame-eval">
      <span>
        <small>Before</small>
        {formatEval(finding.before)}
      </span>
      <span className="postgame-arrow" aria-hidden="true">
        →
      </span>
      <span>
        <small>After</small>
        {formatEval(finding.after)}
      </span>
      <em>from your side</em>
    </div>
  );
}

function MoveTitle({ finding }: { finding: ReviewFinding }) {
  const label = moveLabel(finding);
  const split = label.indexOf(" ");
  if (split === -1) return <h3>{label}</h3>;
  return (
    <h3 className="postgame-move">
      <span className="postgame-ply">{label.slice(0, split)}</span>
      <span>{label.slice(split + 1)}</span>
    </h3>
  );
}

export default function PostGameReview({
  review,
  playerColor,
  botName,
  onRetry,
}: PostGameReviewProps) {
  const { mistake, turningPoint, retryPoint } = review;
  const sameFinding =
    mistake &&
    turningPoint &&
    mistake.moveIndex === turningPoint.moveIndex &&
    mistake.color === turningPoint.color;

  return (
    <section className="postgame" aria-labelledby="postgame-title">
      <div className="postgame-head">
        <div>
          <p className="eyebrow">After the game</p>
          <h2 id="postgame-title" tabIndex={-1}>
            Where it turned.
          </h2>
        </div>
        <p className="page-note">
          A quick read of the moves that decided it.
        </p>
      </div>

      <div className="postgame-grid">
        {mistake ? (
          <article className="postgame-card postgame-card--mistake">
            <p className="eyebrow">Biggest mistake</p>
            <MoveTitle finding={mistake} />
            <p className="postgame-copy">
              You played {moveLabel(mistake)}.
              {mistake.replySan
                ? ` ${botName} answered ${mistake.replySan}.`
                : " The position closed there."}{" "}
              {formatSwing(mistake.change) === "mate"
                ? "The line ended in checkmate."
                : `The evaluation fell ${formatSwing(mistake.change)}.`}
              {sameFinding ? " This was also the game's turning point." : ""}
            </p>
            <EvalRow finding={mistake} />
            <button
              type="button"
              className="button button--primary button--small postgame-retry"
              onClick={() => onRetry(mistake)}
            >
              Retry from here
            </button>
          </article>
        ) : (
          <article className="postgame-card postgame-card--quiet">
            <p className="eyebrow">Biggest mistake</p>
            <h3>No clear slip.</h3>
            <p className="postgame-copy">
              You kept the position together. No single move cost you the game.
              {retryPoint
                ? " Replay the position and look for a better path."
                : ""}
            </p>
            {retryPoint ? (
              <button
                type="button"
                className="button button--primary button--small postgame-retry"
                onClick={() => onRetry(retryPoint)}
              >
                Retry from here
              </button>
            ) : null}
          </article>
        )}

        {turningPoint ? (
          <article className="postgame-card postgame-card--turning">
            <p className="eyebrow">Turning point</p>
            <MoveTitle finding={turningPoint} />
            <p className="postgame-copy">
              {turningPoint.change > 0
                ? "The biggest swing went your way."
                : `The biggest swing went toward ${botName}.`}{" "}
              {formatSwing(turningPoint.change) === "mate"
                ? "It ended the game."
                : `It moved the evaluation ${formatSwing(
                    turningPoint.change,
                  )}.`}
            </p>
            <EvalRow finding={turningPoint} />
          </article>
        ) : (
          <article className="postgame-card postgame-card--quiet">
            <p className="eyebrow">Turning point</p>
            <h3>A quiet game.</h3>
            <p className="postgame-copy">
              The evaluation never swung far enough to name a turning point.
            </p>
          </article>
        )}
      </div>

      <p className="postgame-footnote">
        Quick review uses material and position, not a deep engine.{" "}
        {playerColor === "w" ? "You played White." : "You played Black."}
      </p>
    </section>
  );
}
