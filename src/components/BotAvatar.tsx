import { botAvatarSource, type BotProfile } from "../lib/bots";

interface BotAvatarProps {
  bot: BotProfile;
  large?: boolean;
}

export default function BotAvatar({ bot, large = false }: BotAvatarProps) {
  return (
    <span className={`bot-avatar${large ? " bot-avatar--large" : ""}`}>
      <img src={botAvatarSource(bot)} alt="" draggable={false} />
    </span>
  );
}
