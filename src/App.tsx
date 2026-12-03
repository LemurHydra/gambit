import { useEffect, useState, type CSSProperties } from "react";
import { PawnMark } from "./components/icons";
import ThemePicker from "./components/ThemePicker";
import {
  boardThemeOption,
  readBoardTheme,
  writeBoardTheme,
  type BoardTheme,
} from "./lib/boardTheme";
import PlayView from "./views/PlayView";
import RushView from "./views/RushView";
import TrainView from "./views/TrainView";

type View = "play" | "train" | "rush";

export default function App() {
  const [view, setView] = useState<View>("play");
  const [boardTheme, setBoardTheme] = useState<BoardTheme>(() =>
    readBoardTheme(),
  );
  const activeTheme = boardThemeOption(boardTheme);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view]);

  useEffect(() => {
    writeBoardTheme(boardTheme);
  }, [boardTheme]);

  return (
    <div
      className="app"
      data-board-theme={boardTheme}
      style={
        {
          "--board-light": activeTheme.light,
          "--board-dark": activeTheme.dark,
          "--board-edge": activeTheme.edge,
        } as CSSProperties
      }
    >
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand"
            onClick={() => setView("play")}
            aria-label="Gambit home"
          >
            <span className="brand-mark">
              <PawnMark size={24} />
            </span>
            <span className="brand-name">Gambit</span>
          </button>

          <nav className="tabs" aria-label="Modes">
            <button
              type="button"
              className={`tab${view === "play" ? " tab--active" : ""}`}
              aria-pressed={view === "play"}
              onClick={() => setView("play")}
            >
              Play
            </button>
            <button
              type="button"
              className={`tab${view === "train" ? " tab--active" : ""}`}
              aria-pressed={view === "train"}
              onClick={() => setView("train")}
            >
              Train
            </button>
            <button
              type="button"
              className={`tab${view === "rush" ? " tab--active" : ""}`}
              aria-pressed={view === "rush"}
              onClick={() => setView("rush")}
            >
              Rush
            </button>
          </nav>

          <ThemePicker
            value={boardTheme}
            onChange={setBoardTheme}
            variant="swatches"
          />

          <p className="topbar-note">Quiet chess, sharp play.</p>
        </div>
      </header>

      <ThemePicker
        value={boardTheme}
        onChange={setBoardTheme}
        variant="strip"
      />

      <main className="main">
        <div hidden={view !== "play"}>
          <PlayView />
        </div>
        <div hidden={view !== "train"}>
          <TrainView />
        </div>
        <div hidden={view !== "rush"}>
          <RushView active={view === "rush"} />
        </div>
      </main>

      <footer className="footer">
        <p>
          Piece art by{" "}
          <a
            href="https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces"
            target="_blank"
            rel="noreferrer"
          >
            Cburnett
          </a>{" "}
          (CC BY-SA 3.0). Built with chess.js.
        </p>
      </footer>
    </div>
  );
}
