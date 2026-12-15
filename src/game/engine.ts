import {
  ARCANA,
  ARCANA_COST,
  ARCANA_MAP,
  BOSSES,
  BOSS_MAP,
  Card,
  Edition,
  EDITION_INFO,
  HAND_BASE,
  HAND_ORDER,
  HandType,
  JOKERS,
  JOKER_MAP,
  BossId,
  ScoreCtx,
  Eff,
  TOME_COST,
  VOUCHERS,
  VOUCHER_MAP,
  evalHand,
  makeDeck,
  nextUid,
  pick,
  rankChips,
  shuffle,
  Suit,
} from "./data";

export interface JokerInst {
  uid: number;
  id: string;
  edition: Edition;
  state: number;
  cost: number;
}

export type TagKind = "cash" | "tome" | "arcana";

export interface ShopItem {
  uid: number;
  kind: "joker" | "tome" | "arcana";
  defId: string; // joker id, hand type, or arcana id
  edition: Edition;
  cost: number;
  sold: boolean;
}
export interface PackItem {
  uid: number;
  kind: "joker" | "tome" | "arcana";
  cost: number;
  sold: boolean;
}
export interface PackOpen {
  kind: "joker" | "tome" | "arcana";
  options: { defId: string; edition: Edition }[];
}

export interface CashLine {
  label: string;
  amount: number;
}

export type Phase = "menu" | "blindSelect" | "playing" | "cashout" | "shop" | "gameover" | "victory";

export interface Game {
  phase: Phase;
  ante: number;
  blind: 0 | 1 | 2;
  bossId: BossId;
  tags: [TagKind, TagKind];
  money: number;
  deck: Card[];
  drawPile: Card[];
  hand: Card[];
  discardPile: Card[];
  handsLeft: number;
  discardsLeft: number;
  score: number;
  target: number;
  jokers: JokerInst[];
  consumables: { uid: number; id: string }[];
  levels: Record<HandType, number>;
  plays: Record<HandType, number>;
  vouchers: string[];
  anteVoucher: string | null;
  shop: { items: ShopItem[]; packs: PackItem[]; reroll: number };
  pack: PackOpen | null;
  cashout: { lines: CashLine[]; total: number };
  endless: boolean;
  stats: { handsPlayed: number; bestScore: number; bestHand: string; round: number };
  lostTo: string;
}

const ANTE_BASE = [250, 650, 1600, 4000, 9000, 18000, 35000, 65000];
export const BLIND_NAMES = ["Small Blind", "Big Blind", "Boss Blind"];
export const BLIND_MULT = [1, 1.5, 2];
export const BLIND_REWARD = [3, 4, 5];

export function anteBase(ante: number): number {
  if (ante <= 8) return ANTE_BASE[ante - 1];
  let v = ANTE_BASE[7];
  for (let a = 9; a <= ante; a++) v = Math.round((v * 2.3) / 1000) * 1000;
  return v;
}

export function blindTarget(ante: number, blind: number, boss: BossId): number {
  let m = BLIND_MULT[blind];
  if (blind === 2 && boss === "wall") m = 3;
  return Math.round(anteBase(ante) * m);
}

export const fmt = (n: number) => (n >= 1e9 ? (n / 1e9).toFixed(1) + "B" : Math.round(n).toLocaleString("en-US"));

// ===== Limits =====
export function activeBoss(g: Game): BossId | null {
  return g.blind === 2 ? g.bossId : null;
}
export function limits(g: Game) {
  const boss = g.phase === "playing" || g.phase === "blindSelect" ? activeBoss(g) : null;
  let hands = 4;
  let discards = 3;
  let handSize = 8;
  let slots = 5;
  if (g.vouchers.includes("v_hand")) hands++;
  if (g.vouchers.includes("v_discard")) discards++;
  if (g.vouchers.includes("v_size")) handSize++;
  if (g.vouchers.includes("v_slot")) slots++;
  for (const j of g.jokers) {
    const d = JOKER_MAP[j.id];
    hands += d.hands ?? 0;
    discards += d.discards ?? 0;
    handSize += d.handSize ?? 0;
  }
  if (boss === "needle") hands = 1;
  if (boss === "well") discards = 0;
  if (boss === "shackles") handSize -= 1;
  return { hands, discards, handSize: Math.max(3, handSize), slots, consumableSlots: 2 };
}

export function interestCap(g: Game) {
  return g.vouchers.includes("v_interest") ? 10 : 5;
}

// ===== New game =====
const emptyLevels = (): Record<HandType, number> =>
  Object.fromEntries(HAND_ORDER.map((h) => [h, 1])) as Record<HandType, number>;
const emptyPlays = (): Record<HandType, number> =>
  Object.fromEntries(HAND_ORDER.map((h) => [h, 0])) as Record<HandType, number>;

function rollTags(): [TagKind, TagKind] {
  const kinds: TagKind[] = ["cash", "tome", "arcana"];
  return [pick(kinds), pick(kinds)];
}
function rollBoss(ante: number, prev?: BossId): BossId {
  const pool = BOSSES.filter((b) => b.id !== prev && (ante >= 2 || !["wall", "oracle", "hook", "flint"].includes(b.id)));
  return pick(pool).id;
}
function rollVoucher(owned: string[]): string | null {
  const pool = VOUCHERS.filter((v) => !owned.includes(v.id));
  return pool.length ? pick(pool).id : null;
}

export function newGame(): Game {
  return {
    phase: "blindSelect",
    ante: 1,
    blind: 0,
    bossId: rollBoss(1),
    tags: rollTags(),
    money: 4,
    deck: makeDeck(),
    drawPile: [],
    hand: [],
    discardPile: [],
    handsLeft: 0,
    discardsLeft: 0,
    score: 0,
    target: 0,
    jokers: [],
    consumables: [],
    levels: emptyLevels(),
    plays: emptyPlays(),
    vouchers: [],
    anteVoucher: rollVoucher([]),
    shop: { items: [], packs: [], reroll: 5 },
    pack: null,
    cashout: { lines: [], total: 0 },
    endless: false,
    stats: { handsPlayed: 0, bestScore: 0, bestHand: "-", round: 0 },
    lostTo: "",
  };
}

export const menuGame = (): Game => ({ ...newGame(), phase: "menu" });

// ===== Round setup =====
export function drawUp(g: Game): Game {
  const size = limits(g).handSize;
  const drawPile = [...g.drawPile];
  const hand = [...g.hand];
  while (hand.length < size && drawPile.length) hand.push(drawPile.shift()!);
  return { ...g, drawPile, hand };
}

export function startBlind(g: Game): Game {
  const l = limits({ ...g, phase: "playing" });
  const next: Game = {
    ...g,
    phase: "playing",
    drawPile: shuffle(g.deck),
    hand: [],
    discardPile: [],
    handsLeft: l.hands,
    discardsLeft: l.discards,
    score: 0,
    target: blindTarget(g.ante, g.blind, g.bossId),
    stats: { ...g.stats, round: g.stats.round + 1 },
  };
  return drawUp(next);
}

// ===== Scoring =====
export interface ScoreEvent {
  target: { kind: "card"; idx: number } | { kind: "joker"; idx: number };
  label: string;
  tone: "chips" | "mult" | "xmult" | "money" | "none";
  chips: number;
  mult: number;
}
export interface ScoreResult {
  type: HandType;
  baseChips: number;
  baseMult: number;
  events: ScoreEvent[];
  total: number;
  money: number;
  scoringIdx: number[]; // indexes within played
  broken: number[];
  newStates: number[];
}

export const isDebuffed = (c: Card, boss: BossId | null) => !!boss && BOSS_MAP[boss].debuff === c.suit;

export function handBase(g: Game, type: HandType, boss: BossId | null) {
  const b = HAND_BASE[type];
  const lvl = g.levels[type];
  let chips = b.chips + b.dc * (lvl - 1);
  let mult = b.mult + b.dm * (lvl - 1);
  if (boss === "flint") {
    chips = Math.max(1, Math.floor(chips / 2));
    mult = Math.max(1, Math.floor(mult / 2));
  }
  return { chips, mult };
}

export function scoreHand(played: Card[], g: Game, boss: BossId | null, handsLeftAfter: number): ScoreResult {
  const ev = evalHand(played);
  const type = ev.type!;
  const base = handBase(g, type, boss);
  let chips = base.chips;
  let mult = base.mult;
  let money = 0;
  const events: ScoreEvent[] = [];
  const ctx: ScoreCtx = {
    hand: ev,
    played,
    handsLeft: handsLeftAfter,
    discardsLeft: g.discardsLeft,
    money: g.money,
    deckLeft: g.drawPile.length,
  };
  const push = (target: ScoreEvent["target"], label: string, tone: ScoreEvent["tone"]) =>
    events.push({ target, label, tone, chips, mult });
  const applyEff = (eff: Eff | undefined, target: ScoreEvent["target"]) => {
    if (!eff) return;
    if (eff.chips) (chips += eff.chips), push(target, `+${eff.chips}`, "chips");
    if (eff.mult) (mult += eff.mult), push(target, `+${eff.mult} Mult`, "mult");
    if (eff.xmult) (mult *= eff.xmult), push(target, `×${eff.xmult}`, "xmult");
    if (eff.money) (money += eff.money), push(target, `$${eff.money}`, "money");
  };

  const scoringIdx: number[] = [];
  played.forEach((c, i) => {
    if (ev.scoring.includes(c)) scoringIdx.push(i);
  });
  const broken: number[] = [];

  scoringIdx.forEach((pi, si) => {
    const c = played[pi];
    const cardT = { kind: "card" as const, idx: pi };
    if (isDebuffed(c, boss)) {
      push(cardT, "Debuffed", "none");
      return;
    }
    let reps = 1;
    for (const j of g.jokers) reps += JOKER_MAP[j.id].retrigger?.(c, si, ctx) ?? 0;
    for (let r = 0; r < reps; r++) {
      const v = rankChips(c.rank);
      chips += v;
      push(cardT, `+${v}`, "chips");
      if (c.enh === "bonus") (chips += 30), push(cardT, "+30", "chips");
      if (c.enh === "mult") (mult += 4), push(cardT, "+4 Mult", "mult");
      if (c.enh === "glass") (mult *= 2), push(cardT, "×2", "xmult");
      g.jokers.forEach((j, ji) => {
        applyEff(JOKER_MAP[j.id].onCard?.(c, si, ctx, j.state), { kind: "joker", idx: ji });
      });
    }
    if (c.enh === "glass" && Math.random() < 0.25) broken.push(c.id);
  });

  g.jokers.forEach((j, ji) => {
    const t = { kind: "joker" as const, idx: ji };
    if (j.edition === "foil") (chips += 50), push(t, "+50", "chips");
    if (j.edition === "holo") (mult += 10), push(t, "+10 Mult", "mult");
    applyEff(JOKER_MAP[j.id].onHand?.(ctx, j.state), t);
    if (j.edition === "poly") (mult *= 1.5), push(t, "×1.5", "xmult");
  });

  const newStates = g.jokers.map((j) => {
    const d = JOKER_MAP[j.id];
    return d.grow ? d.grow(ctx, j.state) : j.state;
  });

  return {
    type,
    baseChips: base.chips,
    baseMult: base.mult,
    events,
    total: Math.floor(chips * mult),
    money,
    scoringIdx,
    broken,
    newStates,
  };
}

// ===== Round actions =====
export function discardCards(g: Game, ids: number[]): Game {
  const set = new Set(ids);
  const gone = g.hand.filter((c) => set.has(c.id));
  const next: Game = {
    ...g,
    hand: g.hand.filter((c) => !set.has(c.id)),
    discardPile: [...g.discardPile, ...gone],
    discardsLeft: g.discardsLeft - 1,
  };
  return drawUp(next);
}

export function computeCashout(g: Game): { lines: CashLine[]; total: number } {
  const lines: CashLine[] = [];
  lines.push({ label: `${BLIND_NAMES[g.blind]} defeated`, amount: BLIND_REWARD[g.blind] });
  if (g.handsLeft > 0) lines.push({ label: `${g.handsLeft} unused hand${g.handsLeft > 1 ? "s" : ""} ($1 each)`, amount: g.handsLeft });
  const interest = Math.min(interestCap(g), Math.floor(Math.max(0, g.money) / 5));
  if (interest > 0) lines.push({ label: `Interest ($1 per $5, max $${interestCap(g)})`, amount: interest });
  for (const j of g.jokers) {
    const d = JOKER_MAP[j.id];
    const m = d.roundEnd?.() ?? 0;
    if (m) lines.push({ label: d.name, amount: m });
  }
  const golds = g.hand.filter((c) => c.enh === "gold").length;
  if (golds) lines.push({ label: `${golds} Gold card${golds > 1 ? "s" : ""} held`, amount: golds * 3 });
  return { lines, total: lines.reduce((a, l) => a + l.amount, 0) };
}

export function finishPlay(g: Game, played: Card[], res: ScoreResult, boss: BossId | null): Game {
  const brokenSet = new Set(res.broken);
  const survivors = played.filter((c) => !brokenSet.has(c.id));
  let next: Game = {
    ...g,
    deck: g.deck.filter((c) => !brokenSet.has(c.id)),
    discardPile: [...g.discardPile, ...survivors],
    score: g.score + res.total,
    money: g.money + res.money,
    jokers: g.jokers.map((j, i) => ({ ...j, state: res.newStates[i] })),
    plays: { ...g.plays, [res.type]: g.plays[res.type] + 1 },
    stats: {
      ...g.stats,
      handsPlayed: g.stats.handsPlayed + 1,
      bestScore: Math.max(g.stats.bestScore, res.total),
      bestHand: res.total > g.stats.bestScore ? `${res.type} (${fmt(res.total)})` : g.stats.bestHand,
    },
  };
  if (next.score >= next.target) return winRound(next);
  if (next.handsLeft <= 0) {
    return { ...next, phase: "gameover", lostTo: `${BLIND_NAMES[g.blind]}${boss ? ` — ${BOSS_MAP[boss].name}` : ""}, Ante ${g.ante}` };
  }
  if (boss === "hook" && next.hand.length) {
    const kill = new Set(shuffle(next.hand).slice(0, 2).map((c) => c.id));
    next = {
      ...next,
      hand: next.hand.filter((c) => !kill.has(c.id)),
      discardPile: [...next.discardPile, ...next.hand.filter((c) => kill.has(c.id))],
    };
  }
  return drawUp(next);
}

export function winRound(g: Game): Game {
  const cashout = computeCashout(g);
  const finalBoss = g.blind === 2 && g.ante >= 8 && !g.endless;
  return { ...g, cashout, phase: finalBoss ? "victory" : "cashout" };
}

// ===== Shop =====
function rollEdition(): Edition {
  const r = Math.random();
  if (r < 0.03) return "poly";
  if (r < 0.09) return "holo";
  if (r < 0.19) return "foil";
  return "none";
}

export function jokerCost(id: string, ed: Edition) {
  return JOKER_MAP[id].cost + EDITION_INFO[ed].cost;
}
export const sellValue = (j: JokerInst) => Math.max(1, Math.floor(j.cost / 2));

export function rollJoker(exclude: string[]): { defId: string; edition: Edition } {
  const weight = (r: string) => (r === "common" ? 6 : r === "uncommon" ? 3 : 1);
  const pool = JOKERS.filter((j) => !exclude.includes(j.id));
  const list = pool.length ? pool : JOKERS;
  const total = list.reduce((a, j) => a + weight(j.rarity), 0);
  let r = Math.random() * total;
  let chosen = list[0];
  for (const j of list) {
    r -= weight(j.rarity);
    if (r <= 0) {
      chosen = j;
      break;
    }
  }
  return { defId: chosen.id, edition: rollEdition() };
}

function rollShopItem(g: Game, taken: string[]): ShopItem {
  const r = Math.random();
  if (r < 0.65) {
    const j = rollJoker([...g.jokers.map((x) => x.id), ...taken]);
    return { uid: nextUid(), kind: "joker", defId: j.defId, edition: j.edition, cost: jokerCost(j.defId, j.edition), sold: false };
  }
  if (r < 0.82) {
    return { uid: nextUid(), kind: "tome", defId: pick(HAND_ORDER), edition: "none", cost: TOME_COST, sold: false };
  }
  return { uid: nextUid(), kind: "arcana", defId: pick(ARCANA).id, edition: "none", cost: ARCANA_COST, sold: false };
}

export function genShopItems(g: Game): ShopItem[] {
  const slots = 2 + (g.vouchers.includes("v_shop") ? 1 : 0);
  const items: ShopItem[] = [];
  for (let i = 0; i < slots; i++) items.push(rollShopItem(g, items.filter((x) => x.kind === "joker").map((x) => x.defId)));
  // ensure at least one joker in the shop if player has room
  if (!items.some((i) => i.kind === "joker")) {
    const j = rollJoker(g.jokers.map((x) => x.id));
    items[0] = { uid: nextUid(), kind: "joker", defId: j.defId, edition: j.edition, cost: jokerCost(j.defId, j.edition), sold: false };
  }
  return items;
}

export function enterShop(g: Game): Game {
  const kinds: PackItem["kind"][] = ["joker", "tome", "arcana"];
  const packs: PackItem[] = [pick(kinds), pick(["tome", "arcana"] as const)].map((k) => ({
    uid: nextUid(),
    kind: k,
    cost: k === "joker" ? 6 : 4,
    sold: false,
  }));
  return {
    ...g,
    phase: "shop",
    money: g.money + g.cashout.total,
    cashout: { lines: [], total: 0 },
    hand: [],
    drawPile: [],
    discardPile: [],
    shop: { items: genShopItems(g), packs, reroll: 5 },
  };
}

export function rerollShop(g: Game): Game {
  if (g.money < g.shop.reroll) return g;
  const kept = g.shop.items; // keep sold marks irrelevant, regenerate all
  void kept;
  return { ...g, money: g.money - g.shop.reroll, shop: { ...g.shop, items: genShopItems(g), reroll: g.shop.reroll + 1 } };
}

export function openPack(kind: PackItem["kind"], g: Game): PackOpen {
  if (kind === "joker") {
    const options: PackOpen["options"] = [];
    const ex = g.jokers.map((j) => j.id);
    for (let i = 0; i < 3; i++) {
      const j = rollJoker([...ex, ...options.map((o) => o.defId)]);
      options.push(j);
    }
    return { kind, options };
  }
  if (kind === "tome") {
    const hs = shuffle(HAND_ORDER).slice(0, 3);
    return { kind, options: hs.map((h) => ({ defId: h, edition: "none" as Edition })) };
  }
  const as = shuffle(ARCANA).slice(0, 3);
  return { kind, options: as.map((a) => ({ defId: a.id, edition: "none" as Edition })) };
}

export function addJoker(g: Game, defId: string, edition: Edition): Game {
  const d = JOKER_MAP[defId];
  const inst: JokerInst = { uid: nextUid(), id: defId, edition, state: d.initState ?? 0, cost: jokerCost(defId, edition) };
  return { ...g, jokers: [...g.jokers, inst] };
}
export function levelUp(g: Game, h: HandType, by = 1): Game {
  return { ...g, levels: { ...g.levels, [h]: g.levels[h] + by } };
}
export function addArcana(g: Game, id: string): Game {
  return { ...g, consumables: [...g.consumables, { uid: nextUid(), id }] };
}

export function buyVoucher(g: Game): Game {
  if (!g.anteVoucher) return g;
  const v = VOUCHER_MAP[g.anteVoucher];
  if (g.money < v.cost) return g;
  return { ...g, money: g.money - v.cost, vouchers: [...g.vouchers, v.id], anteVoucher: null };
}

// ===== Advance =====
export function advanceBlind(g: Game): Game {
  if (g.blind < 2) return { ...g, phase: "blindSelect", blind: (g.blind + 1) as 0 | 1 | 2 };
  const ante = g.ante + 1;
  return {
    ...g,
    phase: "blindSelect",
    ante,
    blind: 0,
    bossId: rollBoss(ante, g.bossId),
    tags: rollTags(),
    anteVoucher: g.anteVoucher ?? rollVoucher(g.vouchers),
  };
}

export function skipBlind(g: Game): Game {
  const tag = g.tags[Math.min(g.blind, 1) as 0 | 1];
  let n: Game = { ...g };
  if (tag === "cash") n.money += 6;
  else if (tag === "tome") n = levelUp(n, pick(HAND_ORDER));
  else if (tag === "arcana") {
    if (n.consumables.length < limits(n).consumableSlots) n = addArcana(n, pick(ARCANA).id);
    else n.money += 3;
  }
  return advanceBlind(n);
}

// ===== Arcana effects =====
export function applyArcana(g: Game, uid: number, ids: number[]): Game {
  const slot = g.consumables.find((c) => c.uid === uid);
  if (!slot) return g;
  const def = ARCANA_MAP[slot.id];
  const set = new Set(ids);
  const mapAll = (fn: (c: Card) => Card): Game => ({
    ...g,
    deck: g.deck.map(fn),
    drawPile: g.drawPile.map(fn),
    hand: g.hand.map(fn),
    discardPile: g.discardPile.map(fn),
  });
  let next: Game = g;
  if (def.id.startsWith("paint_")) {
    const suit = def.id.split("_")[1] as Suit;
    next = mapAll((c) => (set.has(c.id) ? { ...c, suit } : c));
  } else if (def.id === "surge") {
    next = mapAll((c) => (set.has(c.id) ? { ...c, rank: Math.min(14, c.rank + 1) } : c));
  } else if (def.id === "reaper") {
    const f = (c: Card) => !set.has(c.id);
    next = { ...g, deck: g.deck.filter(f), drawPile: g.drawPile.filter(f), hand: g.hand.filter(f), discardPile: g.discardPile.filter(f) };
    next = drawUp(next);
  } else if (def.id.startsWith("rune_")) {
    const enh = def.id.split("_")[1] as Card["enh"];
    next = mapAll((c) => (set.has(c.id) ? { ...c, enh } : c));
  } else if (def.id === "mirror") {
    const src = g.hand.find((c) => set.has(c.id));
    if (src) {
      const copy = { ...src, id: nextUid() };
      next = { ...g, deck: [...g.deck, copy], hand: [...g.hand, copy] };
    }
  } else if (def.id === "alchemist") {
    next = { ...g, money: g.money + Math.min(20, Math.max(0, g.money)) };
  }
  return { ...next, consumables: next.consumables.filter((c) => c.uid !== uid) };
}

export function sellJoker(g: Game, uid: number): Game {
  const j = g.jokers.find((x) => x.uid === uid);
  if (!j) return g;
  return { ...g, money: g.money + sellValue(j), jokers: g.jokers.filter((x) => x.uid !== uid) };
}
export function sellConsumable(g: Game, uid: number): Game {
  return { ...g, money: g.money + 1, consumables: g.consumables.filter((c) => c.uid !== uid) };
}
export function moveJoker(g: Game, idx: number, dir: -1 | 1): Game {
  const j = [...g.jokers];
  const t = idx + dir;
  if (t < 0 || t >= j.length) return g;
  [j[idx], j[t]] = [j[t], j[idx]];
  return { ...g, jokers: j };
}
