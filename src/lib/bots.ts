import type { BotId } from "../engine/search";

export interface BotProfile {
  id: BotId;
  name: string;
  rating: number;
  tag: string;
  opening: string;
  blurb: string;
  quote: string;
  avatar: {
    color: "w" | "b";
    piece: "p" | "n" | "b" | "r" | "q" | "k";
  };
  accent: string;
}

export const BOTS: BotProfile[] = [
  {
    id: "pip",
    name: "Pip",
    rating: 600,
    tag: "Optimist",
    opening: "1.h4",
    blurb: "Moves first, thinks later. Pushes pawns and chases checks.",
    quote: "Every pawn wants to be a queen.",
    avatar: { color: "w", piece: "p" },
    accent: "#dfba7d",
  },
  {
    id: "mara",
    name: "Mara",
    rating: 1000,
    tag: "Bricklayer",
    opening: "1.e4",
    blurb: "Solid squares, sensible moves, no free gifts.",
    quote: "Small moves. Solid ground.",
    avatar: { color: "b", piece: "r" },
    accent: "#a8ba99",
  },
  {
    id: "nomad",
    name: "Nomad",
    rating: 1250,
    tag: "Wanderer",
    opening: "1.g3",
    blurb: "Ignores the book and finds strange, sharp plans.",
    quote: "The book ends where the fun begins.",
    avatar: { color: "b", piece: "b" },
    accent: "#bca7d2",
  },
  {
    id: "vesper",
    name: "Vesper",
    rating: 1450,
    tag: "Hunter",
    opening: "1.d4",
    blurb: "Hunts loose pieces and never minds a little danger.",
    quote: "Loose pieces make lovely sounds.",
    avatar: { color: "b", piece: "n" },
    accent: "#d79c89",
  },
  {
    id: "kestrel",
    name: "Kestrel",
    rating: 1700,
    tag: "Analyst",
    opening: "1.Nf3",
    blurb: "Patient, precise, quietly ruthless.",
    quote: "Patience is a tactic.",
    avatar: { color: "b", piece: "q" },
    accent: "#d9c38e",
  },
  {
    id: "oracle",
    name: "The Oracle",
    rating: 2000,
    tag: "Deep",
    opening: "1.c4",
    blurb: "Sees further than you would like.",
    quote: "I have seen this position before.",
    avatar: { color: "b", piece: "k" },
    accent: "#a9bccb",
  },
];

export function botProfile(id: BotId): BotProfile {
  return BOTS.find((bot) => bot.id === id) ?? BOTS[1];
}

export function botAvatarSource(bot: BotProfile): string {
  return `/pieces/${bot.avatar.color}${bot.avatar.piece.toUpperCase()}.svg`;
}
