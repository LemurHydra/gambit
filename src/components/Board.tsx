import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import type { Move } from "chess.js";
import {
  pieceName,
  type BoardPiece,
  type Color,
} from "../lib/chess";

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];
const RANKS = [8, 7, 6, 5, 4, 3, 2, 1];

interface BoardProps {
  pieces: BoardPiece[];
  orientation: Color;
  turn: Color;
  legalMoves: Move[];
  lastMove: { from: string; to: string } | null;
  checkSquare: string | null;
  interactive: boolean;
  onMove: (from: string, to: string) => void;
  overlay?: ReactNode;
  /** An arrow drawn over the pieces, used by the game review. */
  arrow?: { from: string; to: string } | null;
}

interface DragCandidate {
  from: string;
  piece: BoardPiece;
  startX: number;
  startY: number;
  pointerId: number;
  moved: boolean;
}

interface DragGhost {
  piece: BoardPiece;
  x: number;
  y: number;
  size: number;
}

function pieceSource(piece: BoardPiece): string {
  return `/pieces/${piece.color}${piece.type.toUpperCase()}.svg`;
}

function squareShade(file: string, rank: number): boolean {
  return (FILES.indexOf(file) + rank) % 2 === 0;
}

export default function Board({
  pieces,
  orientation,
  turn,
  legalMoves,
  lastMove,
  checkSquare,
  interactive,
  onMove,
  overlay,
  arrow,
}: BoardProps) {
  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragCandidate = useRef<DragCandidate | null>(null);
  const skipClickUntil = useRef(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragGhost | null>(null);

  const displayFiles = useMemo(
    () => (orientation === "w" ? [...FILES] : [...FILES].reverse()),
    [orientation],
  );
  const displayRanks = useMemo(
    () => (orientation === "w" ? [...RANKS] : [...RANKS].reverse()),
    [orientation],
  );

  const squares = useMemo(
    () =>
      displayRanks.flatMap((rank) =>
        displayFiles.map((file) => ({
          square: `${file}${rank}`,
          file,
          rank,
        })),
      ),
    [displayFiles, displayRanks],
  );

  const arrowShape = useMemo(() => {
    if (!arrow) return null;

    const center = (square: string) => {
      const col = displayFiles.indexOf(square[0]);
      const row = displayRanks.indexOf(Number(square[1]));
      if (col < 0 || row < 0) return null;
      return { x: col + 0.5, y: row + 0.5 };
    };

    const start = center(arrow.from);
    const end = center(arrow.to);
    if (!start || !end) return null;

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy) || 1;
    const ux = dx / length;
    const uy = dy / length;
    const head = 0.42;
    const half = 0.21;
    const baseX = end.x - ux * head;
    const baseY = end.y - uy * head;

    return {
      x1: start.x + ux * 0.3,
      y1: start.y + uy * 0.3,
      x2: baseX,
      y2: baseY,
      head: `${end.x},${end.y} ${baseX - uy * half},${baseY + ux * half} ${
        baseX + uy * half
      },${baseY - ux * half}`,
    };
  }, [arrow, displayFiles, displayRanks]);

  const targets = useMemo(() => {
    const map = new Map<string, boolean>();
    if (!selected) return map;
    for (const move of legalMoves) {
      if (move.from === selected) map.set(move.to, Boolean(move.captured));
    }
    return map;
  }, [legalMoves, selected]);

  useEffect(() => {
    setSelected(null);
  }, [pieces]);

  useEffect(() => {
    if (!interactive) setSelected(null);
  }, [interactive]);

  function squareAt(clientX: number, clientY: number): string | null {
    const board = boardRef.current;
    if (!board) return null;
    const rect = board.getBoundingClientRect();
    const cell = rect.width / 8;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return null;
    const col = Math.floor(x / cell);
    const row = Math.floor(y / cell);
    const file = displayFiles[col];
    const rank = displayRanks[row];
    if (!file || !rank) return null;
    return `${file}${rank}`;
  }

  function activateSquare(square: string) {
    if (!interactive) return;
    if (selected) {
      if (selected === square) {
        setSelected(null);
        return;
      }
      if (targets.has(square)) {
        setSelected(null);
        onMove(selected, square);
        return;
      }
    }

    const piece = pieces.find((candidate) => candidate.square === square);
    if (piece && piece.color === turn) {
      setSelected(square);
      return;
    }
    setSelected(null);
  }

  function handleClick(square: string) {
    if (performance.now() < skipClickUntil.current) return;
    setCursor(null);
    activateSquare(square);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!interactive) return;

    const current =
      cursor ??
      selected ??
      pieces.find((piece) => piece.type === "k" && piece.color === turn)
        ?.square ??
      (orientation === "w" ? "e2" : "e7");

    if (event.key === "Escape") {
      event.preventDefault();
      setSelected(null);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      activateSquare(current);
      return;
    }

    const deltas: Record<string, [number, number]> = {
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
    };
    const delta = deltas[event.key];
    if (!delta) return;

    event.preventDefault();
    const fileIndex = displayFiles.indexOf(current[0]);
    const rankIndex = displayRanks.indexOf(Number(current[1]));
    const nextFile = Math.min(7, Math.max(0, fileIndex + delta[0]));
    const nextRank = Math.min(7, Math.max(0, rankIndex + delta[1]));
    setCursor(`${displayFiles[nextFile]}${displayRanks[nextRank]}`);
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!interactive) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    setCursor(null);

    const square = squareAt(event.clientX, event.clientY);
    if (!square) return;
    const piece = pieces.find((candidate) => candidate.square === square);
    if (!piece || piece.color !== turn) return;

    dragCandidate.current = {
      from: square,
      piece,
      startX: event.clientX,
      startY: event.clientY,
      pointerId: event.pointerId,
      moved: false,
    };
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const candidate = dragCandidate.current;
    if (!candidate || candidate.pointerId !== event.pointerId) return;

    const distance = Math.hypot(
      event.clientX - candidate.startX,
      event.clientY - candidate.startY,
    );
    if (!candidate.moved && distance < 5) return;

    if (!candidate.moved) {
      candidate.moved = true;
      setSelected(candidate.from);
      try {
        boardRef.current?.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is a nice-to-have; dragging still works without it.
      }
    }

    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    setDrag({
      piece: candidate.piece,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      size: rect.width / 8,
    });
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const candidate = dragCandidate.current;
    dragCandidate.current = null;
    setDrag(null);
    if (!candidate || !candidate.moved) return;

    skipClickUntil.current = performance.now() + 160;
    try {
      boardRef.current?.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore browsers that already released the pointer.
    }

    const target = squareAt(event.clientX, event.clientY);
    if (!target || target === candidate.from) return;

    const legal = legalMoves.some(
      (move) => move.from === candidate.from && move.to === target,
    );
    if (!legal) return;

    setSelected(null);
    onMove(candidate.from, target);
  }

  function handlePointerCancel() {
    dragCandidate.current = null;
    setDrag(null);
  }

  function handlePointerLeave() {
    if (dragCandidate.current && !dragCandidate.current.moved) {
      dragCandidate.current = null;
    }
  }

  const cursorPiece = cursor
    ? pieces.find((piece) => piece.square === cursor)
    : undefined;
  const cursorLabel = cursor
    ? `${cursor}, ${
        cursorPiece
          ? `${cursorPiece.color === "w" ? "White" : "Black"} ${pieceName(
              cursorPiece.type,
            )}`
          : "empty"
      }${selected === cursor ? ", selected" : ""}`
    : "";

  return (
    <div
      ref={boardRef}
      className={`board${interactive ? " board--interactive" : ""}`}
      role="application"
      aria-roledescription="chess board"
      aria-label={`Chess board, ${turn === "w" ? "White" : "Black"} to move. Use arrow keys to move the cursor and Enter to select.`}
      tabIndex={interactive ? 0 : -1}
      onFocus={() => {
        if (cursor) return;
        setCursor(selected ?? (orientation === "w" ? "e2" : "e7"));
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setCursor(null);
        }
      }}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onPointerLeave={handlePointerLeave}
    >
      {squares.map(({ square, file, rank }, index) => {
        const piece = pieces.find((candidate) => candidate.square === square);
        const light = squareShade(file, rank);
        const classes = ["sq", light ? "sq--light" : "sq--dark"];
        if (lastMove && (lastMove.from === square || lastMove.to === square)) {
          classes.push("sq--last");
        }
        if (selected === square) classes.push("sq--selected");
        if (targets.has(square)) {
          classes.push(targets.get(square) ? "sq--capture" : "sq--target");
        }
        if (checkSquare === square) classes.push("sq--check");

        const description = piece
          ? `${piece.color === "w" ? "White" : "Black"} ${pieceName(piece.type)}`
          : "empty";
        const showRank = index % 8 === 0;
        const showFile = index >= 56;

        return (
          <button
            key={square}
            type="button"
            tabIndex={-1}
            className={classes.join(" ")}
            aria-label={`${square}, ${description}`}
            onClick={() => handleClick(square)}
          >
            {showRank && <span className="coord coord--rank">{rank}</span>}
            {showFile && <span className="coord coord--file">{file}</span>}
            {cursor === square && (
              <span className="cursor-ring" aria-hidden="true" />
            )}
          </button>
        );
      })}

      {pieces.map((piece) => {
        const col = displayFiles.indexOf(piece.square[0]);
        const row = displayRanks.indexOf(Number(piece.square[1]));
        if (col < 0 || row < 0) return null;
        const hidden = drag?.piece.id === piece.id;
        return (
          <div
            key={piece.id}
            className={`piece${hidden ? " piece--dragging" : ""}`}
            style={{ transform: `translate(${col * 100}%, ${row * 100}%)` }}
          >
            <img src={pieceSource(piece)} alt="" draggable={false} />
          </div>
        );
      })}

      {arrowShape ? (
        <svg
          className="board-arrows"
          viewBox="0 0 8 8"
          aria-hidden="true"
          focusable="false"
        >
          <line
            x1={arrowShape.x1}
            y1={arrowShape.y1}
            x2={arrowShape.x2}
            y2={arrowShape.y2}
          />
          <polygon points={arrowShape.head} />
        </svg>
      ) : null}

      {drag && (
        <div
          className="drag-ghost"
          style={{
            width: drag.size,
            height: drag.size,
            left: drag.x - drag.size / 2,
            top: drag.y - drag.size / 2,
          }}
        >
          <img src={pieceSource(drag.piece)} alt="" draggable={false} />
        </div>
      )}

      <span className="sr-only" aria-live="polite">
        {cursorLabel}
      </span>

      {overlay}
    </div>
  );
}
