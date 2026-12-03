import { useCallback, useEffect, useRef } from "react";
import type { BotResponse } from "../engine/protocol";
import type { BotId, BotMove } from "../engine/search";

type Resolve = (move: BotMove | null) => void;

// The deepest bot searches for up to 4.2s; leave room for slower devices so a
// valid deep search is not replaced by the random fallback.
const BOT_TIMEOUT_MS = 15_000;

export function useBot(): (fen: string, bot: BotId) => Promise<BotMove | null> {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef(new Map<number, Resolve>());
  const sequenceRef = useRef(0);

  useEffect(() => {
    const worker = new Worker(
      new URL("../engine/bot.worker.ts", import.meta.url),
      { type: "module" },
    );

    worker.onmessage = (event: MessageEvent<BotResponse>) => {
      const resolve = pendingRef.current.get(event.data.id);
      if (!resolve) return;
      pendingRef.current.delete(event.data.id);
      resolve(event.data.move);
    };

    worker.onerror = () => {
      for (const resolve of pendingRef.current.values()) resolve(null);
      pendingRef.current.clear();
    };

    workerRef.current = worker;

    return () => {
      worker.terminate();
      workerRef.current = null;
      for (const resolve of pendingRef.current.values()) resolve(null);
      pendingRef.current.clear();
    };
  }, []);

  return useCallback((fen: string, bot: BotId) => {
    return new Promise<BotMove | null>((resolve) => {
      const worker = workerRef.current;
      if (!worker) {
        resolve(null);
        return;
      }

      const id = sequenceRef.current + 1;
      sequenceRef.current = id;
      pendingRef.current.set(id, resolve);
      worker.postMessage({ id, fen, bot });

      window.setTimeout(() => {
        const waiting = pendingRef.current.get(id);
        if (!waiting) return;
        pendingRef.current.delete(id);
        waiting(null);
      }, BOT_TIMEOUT_MS);
    });
  }, []);
}
