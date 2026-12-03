import { useEffect, useMemo, useState } from "react";
import { CheckIcon } from "../components/icons";
import Trainer from "../components/Trainer";
import { readMissed, writeMissed } from "../lib/mistakes";
import { PUZZLES, type Puzzle } from "../lib/puzzles";
import { readSolved, writeSolved } from "../lib/solved";

type PuzzleFilter = "all" | "mate" | "tactic";

function dailyPuzzle(): Puzzle {
  const now = new Date();
  const seed =
    now.getFullYear() * 1000 + (now.getMonth() + 1) * 40 + now.getDate();
  return PUZZLES[seed % PUZZLES.length];
}

export default function TrainView() {
  const [selectedId, setSelectedId] = useState(PUZZLES[0].id);
  const [solved, setSolved] = useState<string[]>(() => readSolved());
  const [missed, setMissed] = useState<string[]>(() => readMissed());
  const [filter, setFilter] = useState<PuzzleFilter>("all");
  const solvedSet = useMemo(() => new Set(solved), [solved]);
  const daily = dailyPuzzle();

  useEffect(() => {
    writeSolved(solved);
  }, [solved]);

  useEffect(() => {
    writeMissed(missed);
  }, [missed]);

  const index = Math.max(
    0,
    PUZZLES.findIndex((puzzle) => puzzle.id === selectedId),
  );
  const puzzle = PUZZLES[index];
  const solvedCount = PUZZLES.filter((item) =>
    solvedSet.has(item.id),
  ).length;
  const mateTotal = PUZZLES.filter((item) => item.kind === "mate").length;
  const tacticTotal = PUZZLES.length - mateTotal;
  const solvedMates = PUZZLES.filter(
    (item) => item.kind === "mate" && solvedSet.has(item.id),
  ).length;
  const solvedTactics = PUZZLES.filter(
    (item) => item.kind === "tactic" && solvedSet.has(item.id),
  ).length;
  const missedPuzzles = PUZZLES.filter((item) => missed.includes(item.id));

  function markSolved(id: string) {
    setSolved((previous) => {
      if (previous.includes(id)) return previous;
      return [...previous, id];
    });
    setMissed((previous) => previous.filter((item) => item !== id));
  }

  function markMissed(id: string) {
    setMissed((previous) => {
      if (previous.includes(id)) return previous;
      return [...previous, id];
    });
  }

  function filteredPool(nextFilter: PuzzleFilter): Puzzle[] {
    if (nextFilter === "all") return PUZZLES;
    return PUZZLES.filter((item) => item.kind === nextFilter);
  }

  function changeFilter(nextFilter: PuzzleFilter) {
    setFilter(nextFilter);
    const pool = filteredPool(nextFilter);
    if (!pool.some((item) => item.id === selectedId)) {
      setSelectedId(pool[0].id);
    }
  }

  function nextPuzzle() {
    const pool = filteredPool(filter);
    const current = Math.max(
      0,
      pool.findIndex((item) => item.id === puzzle.id),
    );
    const next = pool[(current + 1) % pool.length];
    setSelectedId(next.id);
  }

  const sections: { key: string; label: string; items: Puzzle[] }[] = [];
  if (filter !== "tactic") {
    sections.push({
      key: "mate1",
      label: "Mate in one",
      items: PUZZLES.filter(
        (item) => item.kind === "mate" && item.mateIn === 1,
      ),
    });
    sections.push({
      key: "mate2",
      label: "Mate in two",
      items: PUZZLES.filter(
        (item) => item.kind === "mate" && item.mateIn === 2,
      ),
    });
  }
  if (filter !== "mate") {
    sections.push({
      key: "tactic",
      label: "Tactic drills",
      items: PUZZLES.filter((item) => item.kind === "tactic"),
    });
  }

  const dailyNumber = PUZZLES.indexOf(daily) + 1;

  return (
    <section className="page">
      <img
        className="page-watermark"
        src="/pieces/bB.svg"
        alt=""
        aria-hidden="true"
        draggable={false}
      />
      <div className="page-head">
        <div>
          <p className="eyebrow">Train</p>
          <h1>Patterns, not guesses.</h1>
        </div>
        <p className="page-note">
          {PUZZLES.length} studies: forced mates and sharp tactics, from
          back-rank basics to the Immortal Game.
        </p>
      </div>

      <div className="train-grid">
        <Trainer
          key={puzzle.id}
          puzzle={puzzle}
          number={index + 1}
          solvedBefore={solvedSet.has(puzzle.id)}
          daily={puzzle.id === daily.id}
          onSolved={() => markSolved(puzzle.id)}
          onMiss={() => markMissed(puzzle.id)}
          onNext={nextPuzzle}
        />

        <aside className="card puzzle-panel">
          <div className="panel-block progress-block">
            <div className="panel-heading">
              <span className="eyebrow">Progress</span>
              <span className="progress-count">
                {solvedCount} <span>/ {PUZZLES.length}</span>
              </span>
            </div>
            <div
              className="progress-track"
              role="progressbar"
              aria-label="Exercises solved"
              aria-valuemin={0}
              aria-valuemax={PUZZLES.length}
              aria-valuenow={solvedCount}
            >
              <div
                style={{
                  width: `${(solvedCount / PUZZLES.length) * 100}%`,
                }}
              />
            </div>
            <p className="progress-caption">
              {solvedMates}/{mateTotal} mates · {solvedTactics}/{tacticTotal}{" "}
              tactics
            </p>
          </div>

          {missedPuzzles.length > 0 && (
            <div className="review-block">
              <div className="panel-heading">
                <span className="eyebrow">Review queue</span>
                <span className="panel-hint">
                  {missedPuzzles.length}{" "}
                  {missedPuzzles.length === 1 ? "position" : "positions"}
                </span>
              </div>
              <p className="review-caption">
                These slipped. Take another look.
              </p>
              <button
                type="button"
                className="review-button"
                onClick={() => {
                  setFilter("all");
                  setSelectedId(missedPuzzles[0].id);
                }}
              >
                <span>
                  <strong>{missedPuzzles[0].title}</strong>
                  <small>{missedPuzzles[0].theme}</small>
                </span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          )}

          <button
            type="button"
            className="daily-card"
            onClick={() => {
              setFilter("all");
              setSelectedId(daily.id);
            }}
          >
            <span className="daily-top">
              <span className="eyebrow">Today's study</span>
              <span className="daily-badge">
                {solvedSet.has(daily.id)
                  ? "Solved"
                  : `No. ${String(dailyNumber).padStart(2, "0")}`}
              </span>
            </span>
            <span className="daily-title">{daily.title}</span>
            <span className="daily-meta">
              {daily.kind === "mate"
                ? `Mate in ${daily.mateIn === 1 ? "one" : "two"}`
                : daily.theme}{" "}
              · {daily.kind === "tactic" ? daily.goal : daily.theme}
            </span>
            <span className="daily-cta">
              Take the board <span aria-hidden="true">→</span>
            </span>
          </button>

          <div className="puzzle-list">
            <div
              className="segmented segmented--three puzzle-filter"
              role="group"
              aria-label="Exercise type"
            >
              {(
                [
                  ["all", "All"],
                  ["mate", "Mates"],
                  ["tactic", "Tactics"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  className={filter === value ? "is-active" : ""}
                  onClick={() => changeFilter(value)}
                >
                  {label}
                </button>
              ))}
            </div>

            {sections.map((section) => {
              if (!section.items.length) return null;
              return (
                <section className="puzzle-group" key={section.key}>
                  <div className="puzzle-group-head">
                    <span className="eyebrow">{section.label}</span>
                    <span className="panel-hint">{section.items.length}</span>
                  </div>
                  {section.items.map((item) => {
                    const itemNumber = PUZZLES.indexOf(item) + 1;
                    const current = item.id === puzzle.id;
                    const done = solvedSet.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`puzzle-row${
                          current ? " puzzle-row--current" : ""
                        }${done ? " puzzle-row--done" : ""}`}
                        onClick={() => setSelectedId(item.id)}
                        aria-current={current ? "true" : undefined}
                      >
                        <span className="puzzle-index">
                          {String(itemNumber).padStart(2, "0")}
                        </span>
                        <span className="puzzle-copy">
                          <span className="puzzle-title">{item.title}</span>
                          <span className="puzzle-theme">{item.theme}</span>
                        </span>
                        {done && (
                          <span className="puzzle-check" aria-label="Solved">
                            <CheckIcon />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </section>
              );
            })}
          </div>
        </aside>
      </div>
    </section>
  );
}
