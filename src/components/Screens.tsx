import { useState } from "react";
import {
  ARCANA_MAP,
  BOSS_MAP,
  HAND_BASE,
  HAND_ORDER,
  JOKER_MAP,
  SUIT_SYMBOL,
  VOUCHER_MAP,
  HandType,
} from "../game/data";
import {
  BLIND_NAMES,
  BLIND_REWARD,
  Game,
  JokerInst,
  TagKind,
  blindTarget,
  fmt,
  limits,
  sellValue,
} from "../game/engine";
import { ArcanaView, JokerView, PackView, TomeView, VoucherView } from "./Cards";

// ===== Joker / consumable bar =====
export function JokerBar({
  g,
  onSell,
  onMove,
  onUseArcana,
  onSellArcana,
  activeJoker,
  popup,
  canUseArcana,
}: {
  g: Game;
  onSell?: (uid: number) => void;
  onMove?: (idx: number, dir: -1 | 1) => void;
  onUseArcana?: (uid: number) => void;
  onSellArcana?: (uid: number) => void;
  activeJoker?: number | null;
  popup?: { target: number; text: string; tone: string; key: number } | null;
  canUseArcana?: (id: string) => boolean;
}) {
  const [sel, setSel] = useState<number | null>(null);
  const [selC, setSelC] = useState<number | null>(null);
  const lim = limits(g);
  const selJoker: JokerInst | undefined = g.jokers.find((j) => j.uid === sel);
  const selIdx = g.jokers.findIndex((j) => j.uid === sel);
  const selCon = g.consumables.find((c) => c.uid === selC);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="panel min-w-0 flex-1 bg-black/30 p-2">
          <div className="mb-1 flex items-center justify-between text-[10px] uppercase text-white/60 sm:text-xs">
            <span>Jokers</span>
            <span>
              {g.jokers.length}/{lim.slots}
            </span>
          </div>
          <div className="flex min-h-[84px] flex-wrap gap-2 sm:min-h-[104px]">
            {g.jokers.length === 0 && <div className="font-body self-center text-sm text-white/40">No jokers yet — buy some in the shop!</div>}
            {g.jokers.map((j, i) => (
              <JokerView
                key={j.uid}
                defId={j.id}
                edition={j.edition}
                state={j.state}
                size="sm"
                selected={sel === j.uid}
                active={activeJoker === i}
                popup={popup && popup.target === i ? popup : null}
                onClick={() => (setSel(sel === j.uid ? null : j.uid), setSelC(null))}
              />
            ))}
          </div>
          {selJoker && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <button className="btn bg-slate-600 !px-2 !py-1" onClick={() => onMove?.(selIdx, -1)} disabled={!onMove || selIdx === 0}>
                ◀
              </button>
              <button className="btn bg-slate-600 !px-2 !py-1" onClick={() => onMove?.(selIdx, 1)} disabled={!onMove || selIdx === g.jokers.length - 1}>
                ▶
              </button>
              {onSell && (
                <button
                  className="btn bg-amber-600 !px-2 !py-1"
                  onClick={() => {
                    onSell(selJoker.uid);
                    setSel(null);
                  }}
                >
                  Sell ${sellValue(selJoker)}
                </button>
              )}
              <span className="font-body text-white/60">Order matters: jokers trigger left → right</span>
            </div>
          )}
        </div>
        <div className="panel bg-black/30 p-2">
          <div className="mb-1 flex items-center justify-between text-[10px] uppercase text-white/60 sm:text-xs">
            <span>Arcana</span>
            <span>
              {g.consumables.length}/{lim.consumableSlots}
            </span>
          </div>
          <div className="flex min-h-[72px] gap-2 sm:min-h-[96px]">
            {g.consumables.length === 0 && <div className="font-body w-24 self-center text-sm text-white/40">Empty</div>}
            {g.consumables.map((c) => (
              <ArcanaView key={c.uid} id={c.id} mini selected={selC === c.uid} onClick={() => (setSelC(selC === c.uid ? null : c.uid), setSel(null))} />
            ))}
          </div>
          {selCon && (
            <div className="mt-2 flex gap-2 text-xs">
              <button
                className="btn bg-emerald-600 !px-2 !py-1"
                disabled={!onUseArcana || (canUseArcana ? !canUseArcana(selCon.id) : false)}
                onClick={() => {
                  onUseArcana?.(selCon.uid);
                  setSelC(null);
                }}
              >
                Use
              </button>
              <button
                className="btn bg-amber-600 !px-2 !py-1"
                onClick={() => {
                  onSellArcana?.(selCon.uid);
                  setSelC(null);
                }}
              >
                Sell $1
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ===== Menu =====
export function Menu({ onStart }: { onStart: () => void }) {
  const [help, setHelp] = useState(false);
  return (
    <div className="felt flex min-h-full items-center justify-center p-4">
      <div className="flex max-w-3xl flex-col items-center gap-6 text-center">
        <div className="floaty text-6xl sm:text-8xl">
          <span className="text-red-500">♥</span>
          <span className="text-slate-100">♠</span>
          <span className="text-orange-400">♦</span>
          <span className="text-emerald-400">♣</span>
        </div>
        <h1 className="title-glow text-4xl font-bold text-red-500 sm:text-7xl">WILD HANDS</h1>
        <p className="font-body max-w-xl text-lg text-white/80 sm:text-xl">
          A poker roguelike. Play poker hands to beat ever-growing blinds, collect wacky Jokers, level up your hands, and survive 8 antes.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button className="btn bg-red-600 !px-8 !py-4 text-xl" onClick={onStart}>
            ▶ New Run
          </button>
          <button className="btn bg-slate-600 !px-8 !py-4 text-xl" onClick={() => setHelp(!help)}>
            ? How to play
          </button>
        </div>
        {help && (
          <div className="panel font-body max-w-2xl space-y-2 p-4 text-left text-base sm:text-lg">
            <p>
              🃏 <b>Goal:</b> Reach the blind's score target before running out of hands. Beat Small, Big and Boss blinds to clear an Ante. Clear Ante 8 to win!
            </p>
            <p>
              ✋ <b>Play</b> up to 5 cards. Score = <b className="text-sky-300">Chips</b> × <b className="text-rose-300">Mult</b>. Only the cards that form the hand score (a Pair only scores the 2 paired cards).
            </p>
            <p>♻️ <b>Discard</b> up to 5 cards to draw new ones (limited per round).</p>
            <p>🛒 <b>Shop</b> between rounds: buy Jokers (order matters!), Tomes that level up hands, Arcana that modify your deck, Vouchers and Packs.</p>
            <p>💰 You earn interest: $1 per $5 saved (max $5), so don't spend everything.</p>
            <p>👹 <b>Boss blinds</b> have nasty twists. You can skip Small/Big blinds for a bonus, but you'll miss the shop.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ===== Blind select =====
const TAG_INFO: Record<TagKind, string> = {
  cash: "💵 Skip bonus: +$6",
  tome: "📚 Skip bonus: free hand level-up",
  arcana: "🔮 Skip bonus: free Arcana card",
};

export function BlindSelect({ g, onSelect, onSkip }: { g: Game; onSelect: () => void; onSkip: () => void }) {
  const boss = BOSS_MAP[g.bossId];
  return (
    <div className="felt min-h-full p-3 sm:p-6">
      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        <JokerBar g={g} />
        <div className="text-center">
          <div className="text-2xl text-yellow-300 sm:text-4xl">Ante {g.ante}</div>
          <div className="font-body text-white/70">
            Choose your next blind · ${g.money} in pocket {g.endless && "· ENDLESS MODE"}
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => {
            const current = i === g.blind;
            const past = i < g.blind;
            const colors = ["#2563eb", "#d97706", boss.color];
            return (
              <div
                key={i}
                className={`panel flex flex-col items-center gap-2 p-4 transition ${current ? "-translate-y-2 ring-4 ring-yellow-300" : "opacity-60"}`}
                style={{ borderColor: colors[i] }}
              >
                <div className="w-full rounded-lg py-1 text-center text-lg text-white" style={{ background: colors[i] }}>
                  {i === 2 ? boss.name : BLIND_NAMES[i]}
                </div>
                <div className="text-5xl">{i === 0 ? "🔵" : i === 1 ? "🟠" : "👹"}</div>
                <div className="font-body text-center text-base text-white/80">{i === 2 ? boss.desc : i === 0 ? "A warm-up round." : "Tougher, but pays better."}</div>
                <div className="text-center">
                  <div className="text-[10px] uppercase text-white/50">Score at least</div>
                  <div className="text-3xl text-red-400">{fmt(blindTarget(g.ante, i, g.bossId))}</div>
                </div>
                <div className="text-yellow-300">Reward: {"$".repeat(BLIND_REWARD[i])}</div>
                {past ? (
                  <div className="py-2 text-emerald-400">✔ Cleared</div>
                ) : current ? (
                  <div className="flex w-full flex-col gap-2">
                    <button className="btn w-full bg-emerald-600 !py-3 text-lg" onClick={onSelect}>
                      Select
                    </button>
                    {i < 2 && (
                      <>
                        <button className="btn w-full bg-slate-600" onClick={onSkip}>
                          Skip blind
                        </button>
                        <div className="font-body text-center text-sm text-sky-300">{TAG_INFO[g.tags[i as 0 | 1]]}</div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="py-2 text-white/40">Upcoming</div>
                )}
              </div>
            );
          })}
        </div>
        <HandLevels g={g} />
      </div>
    </div>
  );
}

export function HandLevels({ g }: { g: Game }) {
  return (
    <div className="panel p-3">
      <div className="mb-2 text-xs uppercase text-white/60">Run info · Hand levels</div>
      <div className="font-body grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 sm:text-base lg:grid-cols-3">
        {HAND_ORDER.map((h: HandType) => {
          const lvl = g.levels[h];
          const b = HAND_BASE[h];
          return (
            <div key={h} className="flex items-center justify-between gap-2 border-b border-white/10 py-0.5">
              <span>
                <span className="mr-2 rounded bg-slate-700 px-1 text-xs">Lv.{lvl}</span>
                {h}
              </span>
              <span>
                <span className="text-sky-300">{b.chips + b.dc * (lvl - 1)}</span> × <span className="text-rose-300">{b.mult + b.dm * (lvl - 1)}</span>
                <span className="ml-2 text-white/40">#{g.plays[h]}</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ===== Cash out =====
export function CashOut({ g, onCollect }: { g: Game; onCollect: () => void }) {
  return (
    <div className="felt flex min-h-full items-center justify-center p-4">
      <div className="panel w-full max-w-md space-y-3 p-5">
        <div className="text-center text-3xl text-emerald-400">Round won!</div>
        <div className="font-body text-center text-white/70">
          Score: {fmt(g.score)} / {fmt(g.target)}
        </div>
        <div className="font-body space-y-1 text-lg">
          {g.cashout.lines.map((l, i) => (
            <div key={i} className="flex justify-between gap-3 border-b border-white/10 py-1">
              <span>{l.label}</span>
              <span className="text-yellow-300">{"$" + l.amount}</span>
            </div>
          ))}
        </div>
        <button className="btn w-full bg-yellow-600 !py-3 text-xl" onClick={onCollect}>
          Cash out ${g.cashout.total}
        </button>
      </div>
    </div>
  );
}

// ===== Shop =====
export function Shop({
  g,
  onBuyItem,
  onBuyPack,
  onBuyVoucher,
  onReroll,
  onNext,
  onSell,
  onMove,
  onUseArcana,
  onSellArcana,
}: {
  g: Game;
  onBuyItem: (uid: number) => void;
  onBuyPack: (uid: number) => void;
  onBuyVoucher: () => void;
  onReroll: () => void;
  onNext: () => void;
  onSell: (uid: number) => void;
  onMove: (i: number, d: -1 | 1) => void;
  onUseArcana: (uid: number) => void;
  onSellArcana: (uid: number) => void;
}) {
  const lim = limits(g);
  const jokerFull = g.jokers.length >= lim.slots;
  const conFull = g.consumables.length >= lim.consumableSlots;
  const canBuy = (kind: "joker" | "tome" | "arcana", cost: number) =>
    g.money >= cost && !(kind === "joker" && jokerFull) && !(kind === "arcana" && conFull);
  const voucher = g.anteVoucher ? VOUCHER_MAP[g.anteVoucher] : null;
  return (
    <div className="felt min-h-full p-3 sm:p-6">
      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        <div className="flex items-center justify-between">
          <div className="text-2xl text-yellow-300 sm:text-4xl">🛒 Shop</div>
          <div className="panel px-4 py-2 text-xl text-yellow-300 sm:text-3xl">${g.money}</div>
        </div>
        <JokerBar
          g={g}
          onSell={onSell}
          onMove={onMove}
          onSellArcana={onSellArcana}
          onUseArcana={onUseArcana}
          canUseArcana={(id) => ARCANA_MAP[id].max === 0}
        />
        <div className="grid gap-4 lg:grid-cols-[1fr_auto]">
          <div className="panel p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs uppercase text-white/60">For sale</span>
              <button className="btn bg-emerald-600 !py-1 text-sm" disabled={g.money < g.shop.reroll} onClick={onReroll}>
                Reroll ${g.shop.reroll}
              </button>
            </div>
            <div className="flex flex-wrap gap-4">
              {g.shop.items.map((it) =>
                it.sold ? (
                  <div key={it.uid} className="font-body flex h-[96px] w-[70px] items-center justify-center text-white/30 sm:h-[130px] sm:w-[96px]">
                    SOLD
                  </div>
                ) : (
                  <div key={it.uid} className="flex flex-col items-center gap-2">
                    {it.kind === "joker" ? (
                      <JokerView defId={it.defId} edition={it.edition} state={JOKER_MAP[it.defId].initState} />
                    ) : it.kind === "tome" ? (
                      <TomeView hand={it.defId as HandType} />
                    ) : (
                      <ArcanaView id={it.defId} />
                    )}
                    <button className="btn bg-yellow-600 !px-3 !py-1 text-sm" disabled={!canBuy(it.kind, it.cost)} onClick={() => onBuyItem(it.uid)}>
                      Buy ${it.cost}
                    </button>
                  </div>
                )
              )}
            </div>
          </div>
          <div className="panel p-3">
            <div className="mb-2 text-xs uppercase text-white/60">Voucher</div>
            {voucher ? (
              <div className="flex flex-col items-center gap-2">
                <VoucherView id={voucher.id} />
                <button className="btn bg-yellow-600 !px-3 !py-1 text-sm" disabled={g.money < voucher.cost} onClick={onBuyVoucher}>
                  Buy ${voucher.cost}
                </button>
              </div>
            ) : (
              <div className="font-body w-28 py-6 text-center text-white/40">Sold out</div>
            )}
          </div>
        </div>
        <div className="panel p-3">
          <div className="mb-2 text-xs uppercase text-white/60">Booster packs</div>
          <div className="flex flex-wrap gap-4">
            {g.shop.packs.map((p) =>
              p.sold ? (
                <div key={p.uid} className="font-body flex h-[96px] w-[70px] items-center justify-center text-white/30 sm:h-[130px] sm:w-[96px]">
                  OPENED
                </div>
              ) : (
                <div key={p.uid} className="flex flex-col items-center gap-2">
                  <PackView kind={p.kind} />
                  <button className="btn bg-yellow-600 !px-3 !py-1 text-sm" disabled={g.money < p.cost} onClick={() => onBuyPack(p.uid)}>
                    Buy ${p.cost}
                  </button>
                </div>
              )
            )}
          </div>
        </div>
        <button className="btn bg-red-600 !py-3 text-xl" onClick={onNext}>
          Next round ▶
        </button>
        <HandLevels g={g} />
      </div>
    </div>
  );
}

// ===== Pack modal =====
export function PackModal({
  g,
  onPick,
  onSkip,
}: {
  g: Game;
  onPick: (i: number) => void;
  onSkip: () => void;
}) {
  const p = g.pack!;
  const lim = limits(g);
  const title = p.kind === "joker" ? "Joker Pack" : p.kind === "tome" ? "Tome Pack" : "Arcana Pack";
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
      <div className="panel w-full max-w-2xl space-y-4 p-5 text-center">
        <div className="text-2xl text-yellow-300">{title}</div>
        <div className="font-body text-white/70">Choose 1 card</div>
        <div className="flex flex-wrap justify-center gap-4">
          {p.options.map((o, i) => {
            const blocked = (p.kind === "joker" && g.jokers.length >= lim.slots) || (p.kind === "arcana" && g.consumables.length >= lim.consumableSlots);
            return (
              <div key={i} className="flex flex-col items-center gap-2">
                {p.kind === "joker" ? (
                  <JokerView defId={o.defId} edition={o.edition} state={JOKER_MAP[o.defId].initState} />
                ) : p.kind === "tome" ? (
                  <TomeView hand={o.defId as HandType} />
                ) : (
                  <ArcanaView id={o.defId} />
                )}
                <button className="btn bg-emerald-600 !px-3 !py-1 text-sm" disabled={blocked} onClick={() => onPick(i)}>
                  Take
                </button>
              </div>
            );
          })}
        </div>
        {((p.kind === "joker" && g.jokers.length >= lim.slots) || (p.kind === "arcana" && g.consumables.length >= lim.consumableSlots)) && (
          <div className="font-body text-red-300">No room! Skip the pack, or close it and sell something first (this pack is lost if skipped).</div>
        )}
        <button className="btn bg-slate-600" onClick={onSkip}>
          Skip
        </button>
      </div>
    </div>
  );
}

// ===== End screens =====
export function GameOver({ g, onRestart }: { g: Game; onRestart: () => void }) {
  return (
    <div className="felt flex min-h-full items-center justify-center p-4">
      <div className="panel w-full max-w-md space-y-3 p-6 text-center">
        <div className="text-5xl">💀</div>
        <div className="title-glow text-4xl text-red-500">GAME OVER</div>
        <div className="font-body text-lg text-white/80">Defeated by: {g.lostTo}</div>
        <div className="font-body space-y-1 text-left text-lg">
          <div className="flex justify-between border-b border-white/10">
            <span>Rounds played</span>
            <span>{g.stats.round}</span>
          </div>
          <div className="flex justify-between border-b border-white/10">
            <span>Hands played</span>
            <span>{g.stats.handsPlayed}</span>
          </div>
          <div className="flex justify-between border-b border-white/10">
            <span>Best hand</span>
            <span className="text-right">{g.stats.bestHand}</span>
          </div>
          <div className="flex justify-between border-b border-white/10">
            <span>Jokers</span>
            <span className="text-right">{g.jokers.map((j) => JOKER_MAP[j.id].emoji).join(" ") || "—"}</span>
          </div>
        </div>
        <button className="btn w-full bg-red-600 !py-3 text-xl" onClick={onRestart}>
          New Run
        </button>
      </div>
    </div>
  );
}

export function Victory({ g, onContinue, onRestart }: { g: Game; onContinue: () => void; onRestart: () => void }) {
  return (
    <div className="felt flex min-h-full items-center justify-center p-4">
      <div className="panel w-full max-w-md space-y-3 p-6 text-center">
        <div className="floaty text-6xl">🏆</div>
        <div className="title-glow text-4xl text-yellow-300">YOU WIN!</div>
        <div className="font-body text-lg text-white/80">
          You conquered all 8 antes. Best hand: {g.stats.bestHand}. Total hands played: {g.stats.handsPlayed}.
        </div>
        <div className="flex gap-1 text-3xl justify-center">{g.jokers.map((j) => <span key={j.uid}>{JOKER_MAP[j.id].emoji}</span>)}</div>
        <button className="btn w-full bg-emerald-600 !py-3 text-lg" onClick={onContinue}>
          Continue in Endless Mode
        </button>
        <button className="btn w-full bg-red-600" onClick={onRestart}>
          New Run
        </button>
      </div>
    </div>
  );
}

export const _unused = SUIT_SYMBOL;
