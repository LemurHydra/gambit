import type { CSSProperties, RefObject } from "react";
import BotAvatar from "./BotAvatar";
import { BOTS } from "../lib/bots";
import type { BotId } from "../engine/search";

interface BotPickerProps {
  selected: BotId;
  onSelect: (id: BotId) => void;
  gridRef: RefObject<HTMLDivElement>;
}

export default function BotPicker({
  selected,
  onSelect,
  gridRef,
}: BotPickerProps) {
  return (
    <section className="panel-block">
      <div className="panel-heading">
        <span className="eyebrow">Opponent</span>
        <span className="panel-hint">{BOTS.length} personalities</span>
      </div>
      <div
        className="bot-grid"
        ref={gridRef}
        role="group"
        aria-label="Choose opponent"
      >
        {BOTS.map((bot) => (
          <button
            key={bot.id}
            type="button"
            className={`bot-card${
              selected === bot.id ? " bot-card--active" : ""
            }`}
            style={{ "--bot-accent": bot.accent } as CSSProperties}
            aria-pressed={selected === bot.id}
            onClick={() => onSelect(bot.id)}
          >
            <BotAvatar bot={bot} />
            <span className="bot-card-copy">
              <span className="bot-card-name">{bot.name}</span>
              <span className="bot-card-rating">House {bot.rating}</span>
              <span className="bot-card-tag">
                {bot.tag} · {bot.opening}
              </span>
            </span>
          </button>
        ))}
      </div>
      <p className="field-note">
        House ratings are an internal scale. Switching opponents keeps the
        position.
      </p>
    </section>
  );
}
