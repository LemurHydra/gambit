/// <reference lib="webworker" />

import type { BotRequest, BotResponse } from "./protocol";
import { chooseMove } from "./search";

const scope = self as DedicatedWorkerGlobalScope;

scope.onmessage = (event: MessageEvent<BotRequest>) => {
  const { id, fen, bot } = event.data;
  let move = null;
  try {
    move = chooseMove(fen, bot);
  } catch {
    move = null;
  }
  const response: BotResponse = { id, move };
  scope.postMessage(response);
};

export {};
