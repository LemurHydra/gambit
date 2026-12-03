import { PIECE_VALUES } from "../engine/evaluate";
import type { Color, GameState, PieceType } from "../lib/chess";

interface MaterialTrayProps {
  game: GameState;
}

interface Capture {
  type: PieceType;
  color: Color;
}

function pieceSource(type: PieceType, color: Color): string {
  return `/pieces/${color}${type.toUpperCase()}.svg`;
}

export default function MaterialTray({ game }: MaterialTrayProps) {
  const captures: Capture[] = [];
  for (const move of game.moves) {
    if (!move.captured) continue;
    captures.push({
      type: move.captured as PieceType,
      color: move.color === "w" ? "b" : "w",
    });
  }

  const whiteSpoils = captures
    .filter((piece) => piece.color === "b")
    .sort((a, b) => PIECE_VALUES[b.type] - PIECE_VALUES[a.type]);
  const blackSpoils = captures
    .filter((piece) => piece.color === "w")
    .sort((a, b) => PIECE_VALUES[b.type] - PIECE_VALUES[a.type]);

  let whiteMaterial = 0;
  let blackMaterial = 0;
  for (const piece of game.pieces) {
    if (piece.color === "w") whiteMaterial += PIECE_VALUES[piece.type];
    else blackMaterial += PIECE_VALUES[piece.type];
  }
  const difference = whiteMaterial - blackMaterial;
  const edge =
    difference === 0
      ? "Material level"
      : `${difference > 0 ? "White" : "Black"} +${
          Math.abs(difference) % 100 === 0
            ? Math.abs(difference) / 100
            : (Math.abs(difference) / 100).toFixed(1)
        }`;

  return (
    <div className="material-tray">
      <div
        className="spoils spoils--white"
        aria-label={
          whiteSpoils.length
            ? `White has captured ${whiteSpoils.length} ${
                whiteSpoils.length === 1 ? "piece" : "pieces"
              }`
            : "White has captured nothing"
        }
      >
        {whiteSpoils.length ? (
          whiteSpoils.map((piece, index) => (
            <img
              key={`${piece.type}-${index}`}
              src={pieceSource(piece.type, piece.color)}
              alt=""
              draggable={false}
            />
          ))
        ) : (
          <span className="spoils-empty">—</span>
        )}
      </div>

      <span className="material-tag">{edge}</span>

      <div
        className="spoils spoils--black"
        aria-label={
          blackSpoils.length
            ? `Black has captured ${blackSpoils.length} ${
                blackSpoils.length === 1 ? "piece" : "pieces"
              }`
            : "Black has captured nothing"
        }
      >
        {blackSpoils.length ? (
          blackSpoils.map((piece, index) => (
            <img
              key={`${piece.type}-${index}`}
              src={pieceSource(piece.type, piece.color)}
              alt=""
              draggable={false}
            />
          ))
        ) : (
          <span className="spoils-empty">—</span>
        )}
      </div>
    </div>
  );
}
