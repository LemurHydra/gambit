import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { pieceName, type Color } from "../lib/chess";

const OPTIONS = ["q", "r", "b", "n"] as const;

interface PromotionDialogProps {
  color: Color;
  onSelect: (piece: "q" | "r" | "b" | "n") => void;
  onCancel: () => void;
}

export default function PromotionDialog({
  color,
  onSelect,
  onCancel,
}: PromotionDialogProps) {
  const firstOption = useRef<HTMLButtonElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const cancelRef = useRef(onCancel);

  useEffect(() => {
    cancelRef.current = onCancel;
  }, [onCancel]);

  useEffect(() => {
    firstOption.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        cancelRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const card = cardRef.current;
      if (!card) return;
      const focusable = Array.from(
        card.querySelectorAll<HTMLElement>("button:not([disabled])"),
      );
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (!card.contains(active)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const app = document.querySelector<HTMLElement>(".app");
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    app?.setAttribute("inert", "");

    return () => {
      document.body.style.overflow = previousOverflow;
      app?.removeAttribute("inert");
    };
  }, []);

  return createPortal(
    <div className="promotion-backdrop" onClick={onCancel}>
      <div
        ref={cardRef}
        className="promotion-card"
        role="dialog"
        aria-modal="true"
        aria-label="Choose a promotion piece"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="eyebrow">Promote to</p>
        <div className="promotion-options">
          {OPTIONS.map((piece) => (
            <button
              key={piece}
              ref={piece === "q" ? firstOption : undefined}
              type="button"
              className="promotion-option"
              onClick={() => onSelect(piece)}
              aria-label={`Promote to ${pieceName(piece)}`}
            >
              <img src={`/pieces/${color}${piece.toUpperCase()}.svg`} alt="" />
              <span>{pieceName(piece)}</span>
            </button>
          ))}
        </div>
        <button type="button" className="promotion-cancel" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>,
    document.body,
  );
}
