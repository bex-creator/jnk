// ===== Core card types =====
export type Suit = "S" | "H" | "D" | "C";
export type Enh = "none" | "bonus" | "mult" | "glass" | "gold";
export interface Card {
  id: number;
  rank: number; // 2..14 (14 = Ace)
  suit: Suit;
  enh: Enh;
}

export const SUITS: Suit[] = ["S", "H", "D", "C"];
export const SUIT_SYMBOL: Record<Suit, string> = { S: "♠", H: "♥", D: "♦", C: "♣" };
export const SUIT_NAME: Record<Suit, string> = { S: "Spades", H: "Hearts", D: "Diamonds", C: "Clubs" };
export const SUIT_COLOR: Record<Suit, string> = {
  S: "#3b4170",
  H: "#e8453c",
  D: "#f08a24",
  C: "#1f6a5c",
};

export const ENH_INFO: Record<Enh, { name: string; desc: string; color: string }> = {
  none: { name: "", desc: "", color: "" },
  bonus: { name: "Bonus", desc: "+30 chips when scored", color: "#009dff" },
  mult: { name: "Mult", desc: "+4 Mult when scored", color: "#fe5f55" },
  glass: { name: "Glass", desc: "×2 Mult, 1 in 4 chance to shatter (destroyed forever)", color: "#6fd3ee" },
  gold: { name: "Gold", desc: "Earn $3 if held in hand at end of round", color: "#e0a52a" },
};

let _uid = 1000;
export const nextUid = () => _uid++;

export function rankLabel(r: number): string {
  if (r === 14) return "A";
  if (r === 13) return "K";
  if (r === 12) return "Q";
  if (r === 11) return "J";
  return String(r);
}
export const rankChips = (r: number) => (r === 14 ? 11 : r >= 11 ? 10 : r);
export const isFace = (r: number) => r >= 11 && r <= 13;

export function makeDeck(): Card[] {
  const cards: Card[] = [];
  for (const suit of SUITS) for (let rank = 2; rank <= 14; rank++) cards.push({ id: nextUid(), rank, suit, enh: "none" });
  return cards;
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

// ===== Poker hands =====
export type HandType =
  | "High Card"
  | "Pair"
  | "Two Pair"
  | "Three of a Kind"
  | "Straight"
  | "Flush"
  | "Full House"
  | "Four of a Kind"
  | "Straight Flush";

export const HAND_ORDER: HandType[] = [
  "Straight Flush",
  "Four of a Kind",
  "Full House",
  "Flush",
  "Straight",
  "Three of a Kind",
  "Two Pair",
  "Pair",
  "High Card",
];

export const HAND_BASE: Record<HandType, { chips: number; mult: number; dc: number; dm: number }> = {
  "High Card": { chips: 5, mult: 1, dc: 10, dm: 1 },
  Pair: { chips: 10, mult: 2, dc: 15, dm: 1 },
  "Two Pair": { chips: 20, mult: 2, dc: 20, dm: 1 },
  "Three of a Kind": { chips: 30, mult: 3, dc: 20, dm: 2 },
  Straight: { chips: 30, mult: 4, dc: 30, dm: 3 },
  Flush: { chips: 35, mult: 4, dc: 15, dm: 2 },
  "Full House": { chips: 40, mult: 4, dc: 25, dm: 2 },
  "Four of a Kind": { chips: 60, mult: 7, dc: 30, dm: 3 },
  "Straight Flush": { chips: 100, mult: 8, dc: 40, dm: 4 },
};

export interface HandEval {
  type: HandType | null;
  scoring: Card[];
  contains: Set<HandType>;
}

export function evalHand(cards: Card[]): HandEval {
  const contains = new Set<HandType>();
  if (cards.length === 0) return { type: null, scoring: [], contains };
  const byRank = new Map<number, Card[]>();
  for (const c of cards) {
    if (!byRank.has(c.rank)) byRank.set(c.rank, []);
    byRank.get(c.rank)!.push(c);
  }
  const groups = [...byRank.values()].sort((a, b) => b.length - a.length || b[0].rank - a[0].rank);
  const n = cards.length;
  const flush = n === 5 && cards.every((c) => c.suit === cards[0].suit);
  const ranks = [...byRank.keys()].sort((a, b) => a - b);
  let straight = false;
  if (n === 5 && ranks.length === 5) {
    if (ranks[4] - ranks[0] === 4) straight = true;
    else if (ranks.join(",") === "2,3,4,5,14") straight = true;
  }
  const g0 = groups[0].length;
  const g1 = groups[1]?.length ?? 0;
  const pairs = groups.filter((g) => g.length >= 2).length;
  if (g0 >= 2) contains.add("Pair");
  if (pairs >= 2) contains.add("Two Pair");
  if (g0 >= 3) contains.add("Three of a Kind");
  if (g0 >= 4) contains.add("Four of a Kind");
  if (straight) contains.add("Straight");
  if (flush) contains.add("Flush");
  const full = g0 === 3 && g1 === 2;
  if (full) contains.add("Full House");
  if (straight && flush) contains.add("Straight Flush");

  let type: HandType;
  let scoring: Card[];
  if (straight && flush) (type = "Straight Flush"), (scoring = cards);
  else if (g0 >= 4) (type = "Four of a Kind"), (scoring = groups[0]);
  else if (full) (type = "Full House"), (scoring = cards);
  else if (flush) (type = "Flush"), (scoring = cards);
  else if (straight) (type = "Straight"), (scoring = cards);
  else if (g0 === 3) (type = "Three of a Kind"), (scoring = groups[0]);
  else if (g0 === 2 && g1 === 2) (type = "Two Pair"), (scoring = [...groups[0], ...groups[1]]);
  else if (g0 === 2) (type = "Pair"), (scoring = groups[0]);
  else {
    type = "High Card";
    scoring = [cards.reduce((a, b) => (b.rank > a.rank ? b : a))];
  }
  contains.add(type);
  return { type, scoring, contains };
}

// ===== Jokers =====
export type Edition = "none" | "foil" | "holo" | "poly";
export const EDITION_INFO: Record<Edition, { name: string; desc: string; cost: number }> = {
  none: { name: "", desc: "", cost: 0 },
  foil: { name: "Foil", desc: "+50 chips", cost: 2 },
  holo: { name: "Holographic", desc: "+10 Mult", cost: 3 },
  poly: { name: "Prismatic", desc: "×1.5 Mult", cost: 5 },
};

export interface Eff {
  chips?: number;
  mult?: number;
  xmult?: number;
  money?: number;
}

export interface ScoreCtx {
  hand: HandEval;
  played: Card[];
  handsLeft: number;
  discardsLeft: number;
  money: number;
  deckLeft: number;
}

export interface JokerDef {
  id: string;
  name: string;
  desc: string;
  cost: number;
  emoji: string;
  color: string;
  rarity: "common" | "uncommon" | "rare";
  initState?: number;
  onCard?: (c: Card, idx: number, ctx: ScoreCtx, state: number) => Eff | undefined;
  onHand?: (ctx: ScoreCtx, state: number) => Eff | undefined;
  retrigger?: (c: Card, idx: number, ctx: ScoreCtx) => number;
  grow?: (ctx: ScoreCtx, state: number) => number;
  hands?: number;
  discards?: number;
  handSize?: number;
  roundEnd?: () => number;
  dynDesc?: (state: number) => string;
}

const suitJoker = (id: string, name: string, emoji: string, suit: Suit, color: string): JokerDef => ({
  id,
  name,
  emoji,
  color,
  cost: 4,
  rarity: "common",
  desc: `Scored ${SUIT_NAME[suit]} give +3 Mult`,
  onCard: (c) => (c.suit === suit ? { mult: 3 } : undefined),
});

export const JOKERS: JokerDef[] = [
  { id: "imp", name: "Jolly Imp", emoji: "😈", color: "#a855f7", cost: 2, rarity: "common", desc: "+4 Mult", onHand: () => ({ mult: 4 }) },
  { id: "chip", name: "Chip Champ", emoji: "🪙", color: "#3b82f6", cost: 3, rarity: "common", desc: "+60 Chips", onHand: () => ({ chips: 60 }) },
  {
    id: "panda",
    name: "Pair Panda",
    emoji: "🐼",
    color: "#64748b",
    cost: 4,
    rarity: "common",
    desc: "+8 Mult if hand contains a Pair",
    onHand: (x) => (x.hand.contains.has("Pair") ? { mult: 8 } : undefined),
  },
  {
    id: "troll",
    name: "Triple Troll",
    emoji: "👹",
    color: "#16a34a",
    cost: 5,
    rarity: "common",
    desc: "+12 Mult if hand contains Three of a Kind",
    onHand: (x) => (x.hand.contains.has("Three of a Kind") ? { mult: 12 } : undefined),
  },
  {
    id: "dealer",
    name: "Double Dealer",
    emoji: "🎩",
    color: "#dc2626",
    cost: 6,
    rarity: "uncommon",
    desc: "×2 Mult if hand contains Two Pair",
    onHand: (x) => (x.hand.contains.has("Two Pair") ? { xmult: 2 } : undefined),
  },
  {
    id: "runner",
    name: "Road Runner",
    emoji: "🏃",
    color: "#0ea5e9",
    cost: 5,
    rarity: "common",
    desc: "+100 Chips if hand contains a Straight",
    onHand: (x) => (x.hand.contains.has("Straight") ? { chips: 100 } : undefined),
  },
  {
    id: "fish",
    name: "Splash Fish",
    emoji: "🐟",
    color: "#06b6d4",
    cost: 5,
    rarity: "common",
    desc: "+80 Chips if hand contains a Flush",
    onHand: (x) => (x.hand.contains.has("Flush") ? { chips: 80 } : undefined),
  },
  suitJoker("owl", "Night Owl", "🦉", "S", "#334155"),
  suitJoker("lovebird", "Lovebird", "🐦", "H", "#e11d48"),
  suitJoker("magpie", "Gem Magpie", "🪶", "D", "#ea580c"),
  suitJoker("cat", "Clover Cat", "🐱", "C", "#15803d"),
  {
    id: "painter",
    name: "Court Painter",
    emoji: "🎨",
    color: "#d946ef",
    cost: 5,
    rarity: "common",
    desc: "Scored face cards give +5 Mult",
    onCard: (c) => (isFace(c.rank) ? { mult: 5 } : undefined),
  },
  {
    id: "lamb",
    name: "Little Lamb",
    emoji: "🐑",
    color: "#84cc16",
    cost: 4,
    rarity: "common",
    desc: "Scored 2s, 3s, 4s and 5s give +25 Chips",
    onCard: (c) => (c.rank <= 5 ? { chips: 25 } : undefined),
  },
  {
    id: "hawk",
    name: "Ace Hawk",
    emoji: "🦅",
    color: "#b45309",
    cost: 5,
    rarity: "common",
    desc: "Scored Aces give +7 Mult",
    onCard: (c) => (c.rank === 14 ? { mult: 7 } : undefined),
  },
  {
    id: "twin",
    name: "Twin Peaks",
    emoji: "⛰️",
    color: "#0d9488",
    cost: 4,
    rarity: "common",
    desc: "Scored even ranks (2,4,6,8,10) give +4 Mult",
    onCard: (c) => (c.rank <= 10 && c.rank % 2 === 0 ? { mult: 4 } : undefined),
  },
  {
    id: "odd",
    name: "Odd Fellow",
    emoji: "🧦",
    color: "#f59e0b",
    cost: 4,
    rarity: "common",
    desc: "Scored odd ranks (A,3,5,7,9) give +30 Chips",
    onCard: (c) => (c.rank === 14 || (c.rank <= 9 && c.rank % 2 === 1) ? { chips: 30 } : undefined),
  },
  {
    id: "midas",
    name: "Midas Touch",
    emoji: "✨",
    color: "#eab308",
    cost: 5,
    rarity: "common",
    desc: "Scored Aces earn $2",
    onCard: (c) => (c.rank === 14 ? { money: 2 } : undefined),
  },
  {
    id: "dice",
    name: "Dice Devil",
    emoji: "🎲",
    color: "#f43f5e",
    cost: 5,
    rarity: "common",
    desc: "Adds a random 0 to 20 Mult",
    onHand: () => ({ mult: Math.floor(Math.random() * 21) }),
  },
  {
    id: "curtain",
    name: "Final Curtain",
    emoji: "🎭",
    color: "#7c3aed",
    cost: 7,
    rarity: "uncommon",
    desc: "×3 Mult on your final hand of the round",
    onHand: (x) => (x.handsLeft === 0 ? { xmult: 3 } : undefined),
  },
  {
    id: "crab",
    name: "Hermit Crab",
    emoji: "🦀",
    color: "#f97316",
    cost: 6,
    rarity: "uncommon",
    desc: "×2 Mult if 3 or fewer cards were played",
    onHand: (x) => (x.played.length <= 3 ? { xmult: 2 } : undefined),
  },
  {
    id: "piggy",
    name: "Piggy Bank",
    emoji: "🐷",
    color: "#ec4899",
    cost: 6,
    rarity: "uncommon",
    desc: "+1 Mult for every $2 you have",
    onHand: (x) => ({ mult: Math.floor(x.money / 2) }),
  },
  {
    id: "snowball",
    name: "Snowball",
    emoji: "⛄",
    color: "#38bdf8",
    cost: 6,
    rarity: "uncommon",
    desc: "Gains +2 Mult every hand played",
    initState: 2,
    onHand: (_x, s) => ({ mult: s }),
    grow: (_x, s) => s + 2,
    dynDesc: (s) => `Gains +2 Mult every hand played (currently +${s})`,
  },
  {
    id: "echo",
    name: "Echo Chamber",
    emoji: "🔔",
    color: "#14b8a6",
    cost: 6,
    rarity: "uncommon",
    desc: "Retrigger the first scored card",
    retrigger: (_c, i) => (i === 0 ? 1 : 0),
  },
  { id: "parts", name: "Spare Parts", emoji: "🔧", color: "#78716c", cost: 5, rarity: "common", desc: "+2 discards each round", discards: 2 },
  { id: "watch", name: "Stopwatch", emoji: "⏱️", color: "#2563eb", cost: 7, rarity: "uncommon", desc: "+1 hand each round", hands: 1 },
  { id: "gloves", name: "Big Gloves", emoji: "🧤", color: "#c026d3", cost: 6, rarity: "uncommon", desc: "+1 hand size", handSize: 1 },
  { id: "tax", name: "Tax Collector", emoji: "💼", color: "#059669", cost: 5, rarity: "common", desc: "Earn $3 at end of round", roundEnd: () => 3 },
  {
    id: "crown",
    name: "Gilded Crown",
    emoji: "👑",
    color: "#ca8a04",
    cost: 9,
    rarity: "rare",
    desc: "×1.5 Mult",
    onHand: () => ({ xmult: 1.5 }),
  },
  {
    id: "hydra",
    name: "Hydra",
    emoji: "🐉",
    color: "#be123c",
    cost: 10,
    rarity: "rare",
    desc: "×3 Mult if hand contains Four of a Kind, otherwise +6 Mult",
    onHand: (x) => (x.hand.contains.has("Four of a Kind") ? { xmult: 3 } : { mult: 6 }),
  },
];

export const JOKER_MAP: Record<string, JokerDef> = Object.fromEntries(JOKERS.map((j) => [j.id, j]));

// ===== Tomes (hand level-ups) =====
export const TOME_COST = 3;
export const tomeName = (h: HandType) => `Tome of ${h}`;
export const TOME_EMOJI: Record<HandType, string> = {
  "High Card": "📕",
  Pair: "📗",
  "Two Pair": "📘",
  "Three of a Kind": "📙",
  Straight: "📓",
  Flush: "📔",
  "Full House": "📒",
  "Four of a Kind": "📚",
  "Straight Flush": "🔮",
};

// ===== Arcana (consumables) =====
export interface ArcanaDef {
  id: string;
  name: string;
  desc: string;
  emoji: string;
  min: number;
  max: number; // number of selected cards required (0 = none)
}
export const ARCANA: ArcanaDef[] = [
  { id: "paint_S", name: "Midnight Ink", emoji: "♠️", desc: "Turn up to 3 selected cards into Spades", min: 1, max: 3 },
  { id: "paint_H", name: "Crimson Ink", emoji: "♥️", desc: "Turn up to 3 selected cards into Hearts", min: 1, max: 3 },
  { id: "paint_D", name: "Amber Ink", emoji: "♦️", desc: "Turn up to 3 selected cards into Diamonds", min: 1, max: 3 },
  { id: "paint_C", name: "Moss Ink", emoji: "♣️", desc: "Turn up to 3 selected cards into Clubs", min: 1, max: 3 },
  { id: "surge", name: "Surge", emoji: "⚡", desc: "Raise the rank of up to 2 selected cards by 1", min: 1, max: 2 },
  { id: "reaper", name: "The Reaper", emoji: "💀", desc: "Destroy up to 2 selected cards forever", min: 1, max: 2 },
  { id: "rune_bonus", name: "Rune of Might", emoji: "🔷", desc: "Make up to 2 selected cards Bonus (+30 chips)", min: 1, max: 2 },
  { id: "rune_mult", name: "Rune of Fury", emoji: "🔶", desc: "Make up to 2 selected cards Mult (+4 Mult)", min: 1, max: 2 },
  { id: "rune_glass", name: "Rune of Glass", emoji: "🧊", desc: "Make 1 selected card Glass (×2 Mult)", min: 1, max: 1 },
  { id: "rune_gold", name: "Rune of Wealth", emoji: "🟡", desc: "Make 1 selected card Gold ($3 if held at round end)", min: 1, max: 1 },
  { id: "mirror", name: "Mirror", emoji: "🪞", desc: "Add a copy of 1 selected card to your deck and hand", min: 1, max: 1 },
  { id: "alchemist", name: "Alchemist", emoji: "⚗️", desc: "Double your money (max +$20)", min: 0, max: 0 },
];
export const ARCANA_MAP: Record<string, ArcanaDef> = Object.fromEntries(ARCANA.map((a) => [a.id, a]));
export const ARCANA_COST = 3;

// ===== Vouchers =====
export interface VoucherDef {
  id: string;
  name: string;
  desc: string;
  emoji: string;
  cost: number;
}
export const VOUCHERS: VoucherDef[] = [
  { id: "v_hand", name: "Extra Hand", emoji: "🖐️", desc: "+1 hand each round", cost: 10 },
  { id: "v_discard", name: "Extra Discard", emoji: "♻️", desc: "+1 discard each round", cost: 10 },
  { id: "v_size", name: "Bigger Grip", emoji: "🤲", desc: "+1 hand size", cost: 10 },
  { id: "v_slot", name: "Joker Lounge", emoji: "🛋️", desc: "+1 joker slot", cost: 10 },
  { id: "v_shop", name: "Overstock", emoji: "📦", desc: "+1 card slot in the shop", cost: 10 },
  { id: "v_interest", name: "Compound Interest", emoji: "🏦", desc: "Interest cap raised from $5 to $10", cost: 10 },
];
export const VOUCHER_MAP: Record<string, VoucherDef> = Object.fromEntries(VOUCHERS.map((v) => [v.id, v]));

// ===== Boss blinds =====
export type BossId =
  | "wall"
  | "needle"
  | "well"
  | "thorn"
  | "pike"
  | "heartbreaker"
  | "thief"
  | "hook"
  | "shackles"
  | "oracle"
  | "flint";
export interface BossDef {
  id: BossId;
  name: string;
  desc: string;
  color: string;
  debuff?: Suit;
}
export const BOSSES: BossDef[] = [
  { id: "wall", name: "The Bulwark", desc: "Enormous target score (×3 base)", color: "#78716c" },
  { id: "needle", name: "The Needle", desc: "You only get 1 hand", color: "#0ea5e9" },
  { id: "well", name: "The Dry Well", desc: "No discards this round", color: "#d97706" },
  { id: "thorn", name: "Thorn Lord", desc: "All Clubs are debuffed", color: "#15803d", debuff: "C" },
  { id: "pike", name: "Pike Baron", desc: "All Spades are debuffed", color: "#475569", debuff: "S" },
  { id: "heartbreaker", name: "Heartbreaker", desc: "All Hearts are debuffed", color: "#e11d48", debuff: "H" },
  { id: "thief", name: "Gem Thief", desc: "All Diamonds are debuffed", color: "#ea580c", debuff: "D" },
  { id: "hook", name: "The Grasping Hook", desc: "Discards 2 random cards from your hand after every play", color: "#9333ea" },
  { id: "shackles", name: "The Shackles", desc: "-1 hand size", color: "#a16207" },
  { id: "oracle", name: "The Oracle", desc: "Must play exactly 5 cards", color: "#6366f1" },
  { id: "flint", name: "The Flint", desc: "Base Chips and Mult of every hand are halved", color: "#f43f5e" },
];
export const BOSS_MAP: Record<BossId, BossDef> = Object.fromEntries(BOSSES.map((b) => [b.id, b])) as Record<BossId, BossDef>;
