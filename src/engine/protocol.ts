import type { BotId, BotMove } from "./search";

export interface BotRequest {
  id: number;
  fen: string;
  bot: BotId;
}

export interface BotResponse {
  id: number;
  move: BotMove | null;
}
