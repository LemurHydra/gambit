import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Arena from "../components/Arena";
import Board from "../components/Board";
import BotPicker from "../components/BotPicker";
import MaterialTray from "../components/MaterialTray";
import PostGameReview from "../components/PostGameReview";
import PromotionDialog from "../components/PromotionDialog";
import ResultDialog from "../components/ResultDialog";
import { UndoIcon } from "../components/icons";
import type { BotId } from "../engine/search";
import { botProfile } from "../lib/bots";
import {
  buildGame,
  kingSquare,
  newGame,
  playMove,
  resultOf,
  undoToPlayer,
  type Color,
  type GameState,
} from "../lib/chess";
import {
  adjustRecord,
  readRecord,
  writeRecord,
  type GameRecord,
  type RecordOutcome,
} from "../lib/record";
import { buildGameReview } from "../lib/review";
import { useBot } from "../lib/useBot";

interface MoveRow {
  number: number;
  white?: { san: string; index: number };
  black?: { san: string; index: number };
}

export default function PlayView() {
  const [botId, setBotId] = useState<BotId>("mara");
  const [playerColor, setPlayerColor] = useState<Color>("w");
  const [game, setGame] = useState<GameState>(() => newGame());
  const [record, setRecord] = useState<GameRecord>(() => readRecord());
  const [thinking, setThinking] = useState(false);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const [resultDismissed, setResultDismissed] = useState(false);
  const [reviewRetry, setReviewRetry] = useState<{
    moveNumber: number;
  } | null>(null);

  const logRef = useRef<HTMLDivElement | null>(null);
  const boardShellRef = useRef<HTMLDivElement | null>(null);
  const botGridRef = useRef<HTMLDivElement>(null);
  const postgameRef = useRef<HTMLDivElement | null>(null);
  const hadPromotion = useRef(false);
  const countedOutcome = useRef<RecordOutcome | null>(null);
  const reviewPractice = useRef(false);
  const requestBotMove = useBot();

  const botInfo = botProfile(botId);
  const turn = game.chess.turn();
  const gameOver = game.chess.isGameOver();
  const inCheck = game.chess.isCheck();
  const result = resultOf(game, playerColor, botInfo.name);
  const resultKey = result
    ? `${result.reason}:${result.title}:${result.detail}`
    : null;
  const review = useMemo(
    () => (gameOver ? buildGameReview(game, playerColor) : null),
    [game, gameOver, playerColor],
  );
  const legalMoves = useMemo(
    () => game.chess.moves({ verbose: true }),
    [game],
  );
  const checkSquare = useMemo(
    () => (inCheck ? kingSquare(game.chess) : null),
    [game, inCheck],
  );

  const rows = useMemo(() => {
    const list: MoveRow[] = [];
    for (let index = 0; index < game.moves.length; index += 2) {
      const white = game.moves[index];
      const black = game.moves[index + 1];
      list.push({
        number: index / 2 + 1,
        white: white ? { san: white.san, index } : undefined,
        black: black ? { san: black.san, index: index + 1 } : undefined,
      });
    }
    return list;
  }, [game.moves]);

  useEffect(() => {
    const element = logRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [game.moves.length]);

  useEffect(() => {
    if (hadPromotion.current && !pendingPromotion) {
      boardShellRef.current?.querySelector<HTMLElement>(".board")?.focus();
    }
    hadPromotion.current = pendingPromotion !== null;
  }, [pendingPromotion]);

  useEffect(() => {
    if (resultKey) setResultDismissed(false);
  }, [resultKey]);

  useEffect(() => {
    if (!result || countedOutcome.current || reviewPractice.current) return;
    countedOutcome.current = result.outcome;
    setRecord((previous) => adjustRecord(previous, result.outcome, 1));
  }, [result]);

  useEffect(() => {
    writeRecord(record);
  }, [record]);

  useEffect(() => {
    if (gameOver || turn === playerColor) {
      setThinking(false);
      return;
    }

    let cancelled = false;
    let timer: number | undefined;
    setThinking(true);
    const startedAt = performance.now();

    requestBotMove(game.fen, botId)
      .then((move) => {
        if (cancelled) return;

        if (!move) {
          const fallback = game.chess.moves({ verbose: true });
          setThinking(false);
          if (!fallback.length) return;
          const pick = fallback[Math.floor(Math.random() * fallback.length)];
          setGame((previous) => {
            if (previous.fen !== game.fen) return previous;
            return (
              playMove(previous, {
                from: pick.from,
                to: pick.to,
                promotion: pick.promotion,
              }) ?? previous
            );
          });
          return;
        }

        const wait = Math.max(0, 460 - (performance.now() - startedAt));
        timer = window.setTimeout(() => {
          if (cancelled) return;
          setThinking(false);
          setGame((previous) => {
            if (previous.fen !== game.fen) return previous;
            return (
              playMove(previous, {
                from: move.from,
                to: move.to,
                promotion: move.promotion,
              }) ?? previous
            );
          });
        }, wait);
      })
      .catch(() => {
        if (!cancelled) setThinking(false);
      });

    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [botId, game, gameOver, playerColor, requestBotMove, turn]);

  function commitMove(input: {
    from: string;
    to: string;
    promotion?: string;
  }) {
    setGame((previous) => {
      if (previous.chess.turn() !== playerColor) return previous;
      return playMove(previous, input) ?? previous;
    });
  }

  function applyPlayerMove(from: string, to: string, promotion?: string) {
    if (thinking || gameOver) return;
    commitMove({ from, to, promotion });
  }

  function handleBoardMove(from: string, to: string) {
    if (thinking || gameOver || pendingPromotion) return;
    const moves = game.chess.moves({ verbose: true });
    const candidates = moves.filter(
      (move) => move.from === from && move.to === to,
    );
    if (!candidates.length) return;
    if (candidates.some((move) => move.promotion)) {
      setPendingPromotion({ from, to });
      return;
    }
    applyPlayerMove(from, to);
  }

  function handlePromotionChoice(piece: "q" | "r" | "b" | "n") {
    const pending = pendingPromotion;
    if (!pending) return;
    setPendingPromotion(null);
    commitMove({ from: pending.from, to: pending.to, promotion: piece });
  }

  function startNewGame(nextColor: Color = playerColor) {
    countedOutcome.current = null;
    reviewPractice.current = false;
    setResultDismissed(false);
    setReviewRetry(null);
    setPlayerColor(nextColor);
    setGame(newGame());
    setPendingPromotion(null);
    setThinking(false);
  }

  function retryFromReview(moveIndex: number) {
    const next = buildGame(game.startFen, game.inputs.slice(0, moveIndex));
    if (next.chess.turn() !== playerColor) return;

    reviewPractice.current = true;
    countedOutcome.current = null;
    setReviewRetry({ moveNumber: Math.floor(moveIndex / 2) + 1 });
    setPendingPromotion(null);
    setThinking(false);
    setGame(next);

    window.setTimeout(() => {
      boardShellRef.current
        ?.querySelector<HTMLElement>(".board")
        ?.focus({ preventScroll: true });
      boardShellRef.current?.scrollIntoView({
        behavior: "auto",
        block: "center",
      });
    }, 0);
  }

  function changeSide(nextColor: Color) {
    if (nextColor === playerColor) return;
    startNewGame(nextColor);
  }

  function chooseOpponent() {
    const grid = botGridRef.current;
    if (!grid) return;
    grid.scrollIntoView({ block: "center" });
    grid.querySelector<HTMLButtonElement>(".bot-card")?.focus({
      preventScroll: true,
    });
  }

  function showReview() {
    const section = postgameRef.current;
    if (!section) return;
    section
      .querySelector<HTMLElement>("h2")
      ?.focus({ preventScroll: true });
    const target = section.querySelector<HTMLElement>(".postgame") ?? section;
    target.scrollIntoView({ behavior: "auto", block: "start" });
  }

  function takeback() {
    if (thinking) return;
    const previous = undoToPlayer(game, playerColor);
    if (previous === game) return;
    const recorded = countedOutcome.current;
    if (recorded) {
      countedOutcome.current = null;
      setRecord((current) => adjustRecord(current, recorded, -1));
    }
    setPendingPromotion(null);
    setGame(previous);
  }

  const canInteract =
    !thinking && !gameOver && turn === playerColor && !pendingPromotion;
  const canTakeback =
    !thinking &&
    !pendingPromotion &&
    game.inputs.length > 1 &&
    (turn === playerColor || gameOver);

  let statusTitle: string;
  let statusDetail: string;

  if (result) {
    statusTitle = result.title;
    statusDetail = result.detail;
  } else if (thinking) {
    statusTitle = inCheck
      ? `${botInfo.name} is in check`
      : `${botInfo.name} is thinking`;
    statusDetail = `House ${botInfo.rating} · searching for a move.`;
  } else if (turn === playerColor) {
    statusTitle = inCheck ? "Check — your move" : "Your move";
    statusDetail = `You play ${playerColor === "w" ? "White" : "Black"}.`;
  } else {
    statusTitle = `${botInfo.name} to move`;
    statusDetail = "The board is in the bot's hands.";
  }

  return (
    <section className="page">
      <img
        className="page-watermark"
        src="/pieces/bN.svg"
        alt=""
        aria-hidden="true"
        draggable={false}
      />
      <div className="page-head">
        <div>
          <p className="eyebrow">Play</p>
          <h1>The quiet game.</h1>
        </div>
        <p className="page-note">
          Six personalities. No clocks. Takebacks always welcome.
        </p>
      </div>

      {reviewRetry ? (
        <div className="review-session" role="status">
          <p>
            <strong>Practice from move {reviewRetry.moveNumber}.</strong>{" "}
            Record paused for this line.
          </p>
          <button
            type="button"
            className="text-button"
            onClick={() => startNewGame()}
          >
            Full game
          </button>
        </div>
      ) : null}

      <div className="play-grid">
        <div className="board-column">
          <Arena bot={botInfo} onChangeOpponent={chooseOpponent} />

          <div className="board-shell" ref={boardShellRef}>
            <Board
              pieces={game.pieces}
              orientation={playerColor}
              turn={turn}
              legalMoves={legalMoves}
              lastMove={game.lastMove}
              checkSquare={checkSquare}
              interactive={canInteract}
              onMove={handleBoardMove}
              overlay={
                pendingPromotion ? (
                  <PromotionDialog
                    color={playerColor}
                    onSelect={handlePromotionChoice}
                    onCancel={() => setPendingPromotion(null)}
                  />
                ) : undefined
              }
            />
          </div>

          <MaterialTray game={game} />

          <div className="board-status" aria-live="polite">
            <div className="status-copy">
              <span
                className={`turn-dot turn-dot--${
                  result ? "over" : turn
                }${thinking ? " turn-dot--thinking" : ""}`}
                aria-hidden="true"
              />
              <div>
                <p
                  className={`status-title${
                    result ? " status-title--result" : ""
                  }`}
                >
                  {statusTitle}
                </p>
                <p className="status-detail">{statusDetail}</p>
              </div>
            </div>
            <div className="status-actions">
              {review ? (
                <button
                  type="button"
                  className="text-button status-review"
                  onClick={showReview}
                  aria-controls="postgame-title"
                >
                  Review game
                </button>
              ) : null}
              <button
                type="button"
                className="text-button"
                onClick={takeback}
                disabled={!canTakeback}
              >
                <UndoIcon />
                Takeback
              </button>
            </div>
          </div>
        </div>

        <aside className="card play-panel">
          <BotPicker
            selected={botId}
            onSelect={setBotId}
            gridRef={botGridRef}
          />

          <section className="panel-block">
            <div className="panel-heading">
              <span className="eyebrow">Play as</span>
            </div>
            <div className="segmented" role="group" aria-label="Play as">
              <button
                type="button"
                aria-pressed={playerColor === "w"}
                className={playerColor === "w" ? "is-active" : ""}
                onClick={() => changeSide("w")}
              >
                White
              </button>
              <button
                type="button"
                aria-pressed={playerColor === "b"}
                className={playerColor === "b" ? "is-active" : ""}
                onClick={() => changeSide("b")}
              >
                Black
              </button>
            </div>
            <p className="field-note">Switching sides starts a new game.</p>
          </section>

          <section className="panel-block moves-block">
            <div className="panel-heading">
              <span className="eyebrow">Moves</span>
              <span className="panel-hint">
                {game.moves.length
                  ? `${Math.ceil(game.moves.length / 2)} ${
                      Math.ceil(game.moves.length / 2) === 1
                        ? "move"
                        : "moves"
                    }`
                  : "None yet"}
              </span>
            </div>
            <div className="move-log" ref={logRef} aria-live="polite">
              {rows.length ? (
                rows.map((row) => {
                  const lastIndex = game.moves.length - 1;
                  return (
                    <div className="move-row" key={row.number}>
                      <span className="move-number">{row.number}</span>
                      <span
                        className={`move-san${
                          row.white?.index === lastIndex ? " is-last" : ""
                        }`}
                      >
                        {row.white?.san ?? ""}
                      </span>
                      <span
                        className={`move-san${
                          row.black?.index === lastIndex ? " is-last" : ""
                        }`}
                      >
                        {row.black?.san ?? ""}
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="move-empty">No moves yet. The board is yours.</p>
              )}
            </div>
          </section>

          <div className="panel-footer">
            <div className="record-line">
              <span className="eyebrow">Record</span>
              <span className="record-values">
                <strong>{record.wins}</strong>W · <strong>{record.draws}</strong>
                D · <strong>{record.losses}</strong>L
              </span>
            </div>
            <button
              type="button"
              className="button button--primary"
              onClick={() => startNewGame()}
            >
              New game
            </button>
          </div>
        </aside>
      </div>

      {review ? (
        <div ref={postgameRef}>
          <PostGameReview
            review={review}
            playerColor={playerColor}
            botName={botInfo.name}
            onRetry={retryFromReview}
          />
        </div>
      ) : null}

      {result && !resultDismissed ? (
        <ResultDialog
          result={result}
          review={review}
          botName={botInfo.name}
          onClose={() => setResultDismissed(true)}
          onReview={() => {
            setResultDismissed(true);
            window.setTimeout(showReview, 60);
          }}
          onNewGame={() => startNewGame()}
        />
      ) : null}
    </section>
  );
}
