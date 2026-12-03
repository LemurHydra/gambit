import { useEffect, useRef, useState } from "react";
import Trainer from "../components/Trainer";
import { PUZZLES, type Puzzle } from "../lib/puzzles";
import { readBestRush, writeBestRush } from "../lib/rush";

const RUSH_SIZE = 5;
const RUSH_SECONDS = 90;

function makeQueue(): Puzzle[] {
  return [...PUZZLES]
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(RUSH_SIZE, PUZZLES.length));
}

type RushStatus = "idle" | "running" | "finished";

interface RushViewProps {
  active: boolean;
}

export default function RushView({ active }: RushViewProps) {
  const [status, setStatus] = useState<RushStatus>("idle");
  const [queue, setQueue] = useState<Puzzle[]>(() => makeQueue());
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(RUSH_SECONDS);
  const [best, setBest] = useState(() => readBestRush());
  const [runId, setRunId] = useState(0);
  const awardedRef = useRef(false);

  const puzzle = queue[index];
  const finished = status === "finished";
  const running = status === "running";

  useEffect(() => {
    writeBestRush(best);
  }, [best]);

  useEffect(() => {
    if (finished) {
      setBest((previous) => Math.max(previous, score));
    }
  }, [finished, score]);

  useEffect(() => {
    if (!running || !active) return;
    if (seconds <= 0) {
      setStatus("finished");
      return;
    }
    const timer = window.setTimeout(() => {
      setSeconds((current) => current - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [active, running, seconds]);

  function startRush() {
    setQueue(makeQueue());
    setIndex(0);
    setScore(0);
    setSeconds(RUSH_SECONDS);
    setStatus("running");
    setRunId((current) => current + 1);
    awardedRef.current = false;
  }

  function finishRush() {
    setStatus("finished");
  }

  function advance() {
    if (index + 1 >= queue.length) {
      finishRush();
      return;
    }
    setIndex((current) => current + 1);
    awardedRef.current = false;
  }

  function handleSolved() {
    if (awardedRef.current) return;
    awardedRef.current = true;
    setScore((current) => current + 1);
  }

  if (status === "idle") {
    return (
      <section className="page">
        <div className="page-head">
          <div>
            <p className="eyebrow">Rush</p>
            <h1>Five positions. One breath.</h1>
          </div>
          <p className="page-note">
            Ninety seconds. Five studies. Solve or skip — keep the clock
            moving.
          </p>
        </div>

        <div className="card rush-intro">
          <span className="eyebrow">The format</span>
          <h2>Find the thread before the clock finds you.</h2>
          <p>
            Mates and tactics, drawn from the full study set. No takebacks, no
            hints. A solved position stays solved; a skip moves on.
          </p>
          <div className="rush-intro-stats">
            <span>
              <strong>{RUSH_SIZE}</strong> positions
            </span>
            <span>
              <strong>{RUSH_SECONDS}</strong> seconds
            </span>
            <span>
              <strong>{best}</strong> best score
            </span>
          </div>
          <button
            type="button"
            className="button button--primary rush-start"
            onClick={startRush}
          >
            Start rush
          </button>
        </div>
      </section>
    );
  }

  if (status === "finished") {
    return (
      <section className="page">
        <div className="page-head">
          <div>
            <p className="eyebrow">Rush</p>
            <h1>Time.</h1>
          </div>
          <p className="page-note">
            {score} of {queue.length} solved. Clock stopped.
          </p>
        </div>

        <div className="card rush-result">
          <span className="eyebrow">Rush complete</span>
          <h2>
            {score}
            <span> / {queue.length}</span>
          </h2>
          <p>
            {score === queue.length
              ? "Clean sweep. The clock never had a chance."
              : score >= 3
                ? "Good run. The last few are waiting."
                : "The clock wins this one. Go again."}
          </p>
          <div className="rush-intro-stats">
            <span>
              <strong>{score}</strong> solved
            </span>
            <span>
              <strong>{Math.max(best, score)}</strong> best
            </span>
            <span>
              <strong>{RUSH_SECONDS - seconds}</strong> sec used
            </span>
          </div>
          <button
            type="button"
            className="button button--primary rush-start"
            onClick={startRush}
          >
            Run it again
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">Rush</p>
          <h1>Keep the thread.</h1>
        </div>
        <p className="page-note">
          Position {index + 1} of {queue.length}. Clock is running.
        </p>
      </div>

      <div className="train-grid">
        {puzzle && (
          <Trainer
            key={`${runId}-${puzzle.id}`}
            puzzle={puzzle}
            number={index + 1}
            solvedBefore={false}
            daily={false}
            onSolved={handleSolved}
            onNext={advance}
          />
        )}

        <aside className="card rush-panel">
          <div className="panel-block">
            <div className="panel-heading">
              <span className="eyebrow">Clock</span>
              <span className="panel-hint">
                {running ? "Live" : "Paused"}
              </span>
            </div>
            <div className={`rush-clock${seconds <= 15 ? " is-low" : ""}`}>
              {String(Math.max(seconds, 0)).padStart(2, "0")}
              <span>s</span>
            </div>
            <div className="rush-pips" aria-label="Rush progress">
              {queue.map((item, itemIndex) => (
                <span
                  key={`${item.id}-${itemIndex}`}
                  className={`rush-pip${
                    itemIndex < index
                      ? " rush-pip--done"
                      : itemIndex === index
                        ? " rush-pip--current"
                        : ""
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="panel-block">
            <div className="panel-heading">
              <span className="eyebrow">Score</span>
              <span className="progress-count">
                {score} <span>/ {queue.length}</span>
              </span>
            </div>
            <p className="progress-caption">Best rush: {best}</p>
          </div>

          <div className="panel-block rush-actions">
            <button type="button" className="text-button" onClick={startRush}>
              Restart rush
            </button>
            <button type="button" className="text-button" onClick={finishRush}>
              End run
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
