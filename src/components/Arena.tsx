import type { CSSProperties } from "react";
import BotAvatar from "./BotAvatar";
import type { BotProfile } from "../lib/bots";

interface ArenaProps {
  bot: BotProfile;
  onChangeOpponent: () => void;
}

export default function Arena({ bot, onChangeOpponent }: ArenaProps) {
  return (
    <div
      className="arena-opponent"
      style={{ "--bot-accent": bot.accent } as CSSProperties}
    >
      <BotAvatar bot={bot} large />
      <div className="arena-copy">
        <p className="eyebrow">Across the board</p>
        <div className="arena-name">
          <strong>{bot.name}</strong>
          <span>
            House {bot.rating} · {bot.tag}
          </span>
        </div>
        <p className="arena-blurb">{bot.blurb}</p>
      </div>
      <p className="arena-quote">“{bot.quote}”</p>
      <button
        type="button"
        className="arena-switch"
        onClick={onChangeOpponent}
        aria-label="Choose a different opponent"
      >
        Change <span aria-hidden="true">↓</span>
      </button>
    </div>
  );
}
