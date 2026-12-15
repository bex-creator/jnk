import { ReactNode, useState } from "react";
import { ARCANA_MAP, BOSS_MAP, Card, HandType, JOKER_MAP, VOUCHER_MAP } from "../game/data";
import { BLIND_NAMES, BLIND_REWARD, Game, JokerInst, TagKind, blindTarget, fmt, limits, sellValue } from "../game/engine";
import { ArcanaView, JokerView, PackView, PlayingCard, TomeView, VoucherView } from "./Cards";
import { DeckPile } from "./Modals";

export interface UiActions {
  onDeck: () => void;
  onInfo: () => void;
  onOptions: () => void;
}

export const BLIND_COLORS = ["#4aa3df", "#e8892b"];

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
    <div className="flex flex-wrap items-start gap-3">
      <div className="min-w-0 flex-1">
        <div className="tray flex min-h-[calc(clamp(50px,5vw,74px)*95/71+22px)] flex-wrap items-center gap-2 p-2 pt-4">
          {g.jokers.length === 0 && <div className="w-full text-center text-white/35">Jokers appear here</div>}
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
        <div className="mt-1 flex items-center justify-between gap-2 px-1 text-[0.95rem]">
          <div className="flex flex-wrap items-center gap-2">
            {selJoker ? (
              <>
                <button className="btn btn-grey btn-sm" onClick={() => onMove?.(selIdx, -1)} disabled={!onMove || selIdx === 0}>
                  ◀
                </button>
                <button className="btn btn-grey btn-sm" onClick={() => onMove?.(selIdx, 1)} disabled={!onMove || selIdx === g.jokers.length - 1}>
                  ▶
                </button>
                {onSell && (
                  <button
                    className="btn btn-orange btn-sm"
                    onClick={() => {
                      onSell(selJoker.uid);
                      setSel(null);
                    }}
                  >
                    Sell ${sellValue(selJoker)}
                  </button>
                )}
                <span className="text-white/60">Jokers trigger left → right</span>
              </>
            ) : (
              <span className="text-white/40">Click a joker to move or sell it</span>
            )}
          </div>
          <span className="shrink-0 text-white/80">
            {g.jokers.length}/{lim.slots}
          </span>
        </div>
      </div>

      <div className="shrink-0">
        <div className="tray flex min-h-[calc(clamp(52px,5.6vw,78px)*95/71+22px)] min-w-[7.5rem] items-center gap-2 p-2 pt-4">
          {g.consumables.length === 0 && <div className="w-full text-center text-white/35">Arcana</div>}
          {g.consumables.map((c) => (
            <ArcanaView key={c.uid} id={c.id} mini selected={selC === c.uid} onClick={() => (setSelC(selC === c.uid ? null : c.uid), setSel(null))} />
          ))}
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 px-1 text-[0.95rem]">
          <div className="flex gap-2">
            {selCon && (
              <>
                <button
                  className="btn btn-green btn-sm"
                  disabled={!onUseArcana || (canUseArcana ? !canUseArcana(selCon.id) : false)}
                  onClick={() => {
                    onUseArcana?.(selCon.uid);
                    setSelC(null);
                  }}
                >
                  Use
                </button>
                <button
                  className="btn btn-orange btn-sm"
                  onClick={() => {
                    onSellArcana?.(selCon.uid);
                    setSelC(null);
                  }}
                >
                  Sell $1
                </button>
              </>
            )}
          </div>
          <span className="text-white/80">
            {g.consumables.length}/{lim.consumableSlots}
          </span>
        </div>
        {selCon && <div className="max-w-[12rem] text-[0.85rem] leading-tight text-white/60">{ARCANA_MAP[selCon.id].desc}</div>}
      </div>
    </div>
  );
}

// ===== small helper bar of utility buttons =====
export function RunBar({ ui, g, className = "" }: { ui: UiActions; g: Game; className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <button className="btn btn-red" onClick={ui.onInfo}>
        Run Info
      </button>
      <button className="btn btn-blue" onClick={ui.onDeck}>
        View Deck ({g.deck.length})
      </button>
      <button className="btn btn-orange" onClick={ui.onOptions}>
        Options
      </button>
    </div>
  );
}

// ===== Menu =====
export function Menu({ onStart }: { onStart: () => void }) {
  const [help, setHelp] = useState(false);
  const demo: Card[] = [
    { id: 1, rank: 14, suit: "S", enh: "none" },
    { id: 2, rank: 13, suit: "H", enh: "none" },
    { id: 3, rank: 12, suit: "C", enh: "glass" },
    { id: 4, rank: 11, suit: "D", enh: "gold" },
    { id: 5, rank: 10, suit: "H", enh: "none" },
  ];
  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <div className="flex max-w-3xl flex-col items-center gap-5 text-center">
        <div className="floaty flex" style={{ ["--cw" as string]: "clamp(56px, 11vw, 96px)" }}>
          {demo.map((c, i) => (
            <div key={c.id} style={{ marginLeft: i ? "calc(var(--cw) * -0.28)" : 0, transform: `rotate(${(i - 2) * 7}deg) translateY(${Math.abs(i - 2) * 8}px)` }}>
              <PlayingCard card={c} noTip noDeal />
            </div>
          ))}
        </div>
        <h1 className="logo wobble">
          WILD
          <br />
          <span className="blue">HANDS</span>
        </h1>
        <p className="max-w-xl text-[1.2rem] text-white/85 sm:text-[1.4rem]">
          A poker roguelike. Play poker hands to beat ever-growing blinds, collect wacky Jokers, level up your hands, and survive 8 antes.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button className="btn btn-blue !px-10 !py-3 text-[1.6rem]" onClick={onStart}>
            Play
          </button>
          <button className="btn btn-orange !px-8 !py-3 text-[1.6rem]" onClick={() => setHelp(!help)}>
            How to play
          </button>
        </div>
        {help && (
          <div className="panel modalin max-w-2xl space-y-2 p-4 text-left text-[1.05rem] sm:text-[1.15rem]">
            <p>
              🃏 <b>Goal:</b> Reach the blind's score target before running out of hands. Beat Small, Big and Boss blinds to clear an Ante. Clear Ante 8 to win!
            </p>
            <p>
              ✋ <b>Play</b> up to 5 cards. Score = <span className="kw-chips">Chips</span> × <span className="kw-mult">Mult</span>. Only the cards that form the hand score (a Pair only scores the 2 paired cards).
            </p>
            <p>
              🔢 <b>Scoring order:</b> cards score in the order you set in the tray above your hand — drag them or use ◀ ▶. Put +Mult cards before ×Mult cards!
            </p>
            <p>♻️ <b>Discard</b> up to 5 cards to draw new ones (limited per round).</p>
            <p>🛒 <b>Shop</b> between rounds: buy Jokers (order matters!), Tomes that level up hands, Arcana that modify your deck, Vouchers and Packs.</p>
            <p>🧊 <b>Glass cards</b> give ×2 Mult but have a 1 in 4 chance to shatter forever after scoring.</p>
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
  cash: "💵 +$6",
  tome: "📚 Free hand level-up",
  arcana: "🔮 Free Arcana card",
};

export function BlindSelect({ g, ui, onSelect, onSkip }: { g: Game; ui: UiActions; onSelect: () => void; onSkip: () => void }) {
  const boss = BOSS_MAP[g.bossId];
  return (
    <div className="min-h-full p-3 sm:p-5">
      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        <JokerBar g={g} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <RunBar ui={ui} g={g} />
          <div className="panel flex items-center gap-4 px-4 py-1 text-xl">
            <span>
              Ante <span className="text-[#fda200]">{g.ante}</span>
              <span className="text-white/50">/8</span>
            </span>
            <span className="text-[#f3b958]">${g.money}</span>
            {g.endless && <span className="text-[#fe5f55]">ENDLESS</span>}
          </div>
        </div>
        <div className="grid gap-4 pt-2 md:grid-cols-3">
          {[0, 1, 2].map((i) => {
            const current = i === g.blind;
            const past = i < g.blind;
            const color = i === 2 ? boss.color : BLIND_COLORS[i];
            return (
              <div
                key={i}
                className={`panel flex flex-col items-center gap-2 p-3 transition-all duration-300 ${current ? "-translate-y-3" : "translate-y-1 brightness-75 saturate-50"}`}
                style={{ borderColor: current ? color : undefined }}
              >
                <div className="w-full rounded-lg py-0.5 text-center text-[1.05rem]" style={{ background: past ? "#5e6e72" : current ? "#e8892b" : "#4d5b5e", boxShadow: "0 3px 0 rgba(0,0,0,.35)" }}>
                  {past ? "Defeated" : current ? "Select" : "Upcoming"}
                </div>
                <div className="inset w-full space-y-1 p-2 text-center">
                  <div className="rounded-lg py-0.5 text-[1.3rem]" style={{ background: color, boxShadow: "0 3px 0 rgba(0,0,0,.35)", textShadow: "0 2px 0 rgba(0,0,0,.3)" }}>
                    {i === 2 ? boss.name : BLIND_NAMES[i]}
                  </div>
                  <div className="flex items-center justify-center gap-3 py-1">
                    <span className="chipicon !h-12 !w-12" style={{ ["--chip" as string]: color }} />
                    <div className="text-left leading-tight">
                      <div className="text-[0.9rem] text-white/70">Score at least</div>
                      <div className="text-[1.6rem] text-[#fe5f55]">{fmt(blindTarget(g.ante, i, g.bossId))}</div>
                    </div>
                  </div>
                  <div className="text-[1rem] text-white/85">
                    Reward: <span className="text-[#f3b958]">{"$".repeat(BLIND_REWARD[i])}</span>
                  </div>
                  <div className="min-h-[2.4rem] text-[0.95rem] leading-tight text-white/70">{i === 2 ? boss.desc : i === 0 ? "A warm-up round." : "Tougher, but pays better."}</div>
                </div>
                {current ? (
                  <div className="flex w-full flex-col items-center gap-2">
                    <button className="btn btn-orange w-full !py-2 text-[1.3rem]" onClick={onSelect}>
                      Select
                    </button>
                    {i < 2 && (
                      <>
                        <div className="text-white/50">or</div>
                        <button className="btn btn-red w-full" onClick={onSkip}>
                          Skip Blind
                        </button>
                        <div className="rounded-lg bg-black/25 px-2 py-0.5 text-center text-[0.95rem] text-[#7fd0ff]">{TAG_INFO[g.tags[i as 0 | 1]]}</div>
                      </>
                    )}
                  </div>
                ) : past ? (
                  <div className="py-2 text-[#4bc292]">✔ Cleared</div>
                ) : (
                  <div className="py-2 text-white/40">Locked</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ===== Cash out =====
export function CashOut({ g, onCollect }: { g: Game; onCollect: () => void }) {
  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <div className="panel modalin w-full max-w-md space-y-3 p-4">
        <div className="tshadow text-center text-[2rem] text-[#4bc292]">Round won!</div>
        <div className="text-center text-white/70">
          Score: {fmt(g.score)} / {fmt(g.target)}
        </div>
        <div className="inset space-y-1 p-3 text-[1.1rem]">
          {g.cashout.lines.map((l, i) => (
            <div key={i} className="flex justify-between gap-3 border-b border-white/10 py-1 last:border-0">
              <span>{l.label}</span>
              <span className="text-[#f3b958]">{"$" + l.amount}</span>
            </div>
          ))}
        </div>
        <button className="btn btn-orange w-full !py-3 text-[1.5rem]" onClick={onCollect}>
          Cash Out: ${g.cashout.total}
        </button>
      </div>
    </div>
  );
}

// ===== Shop =====
function PriceTag({ cost }: { cost: number }) {
  return (
    <div className="rounded-lg bg-[#1f2a2c] px-2 text-[1.1rem] leading-snug text-[#f3b958]" style={{ boxShadow: "0 3px 0 rgba(0,0,0,.4), inset 0 0 0 2px #f3b958" }}>
      ${cost}
    </div>
  );
}

export function Shop({
  g,
  ui,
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
  ui: UiActions;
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
  const canBuy = (kind: "joker" | "tome" | "arcana", cost: number) => g.money >= cost && !(kind === "joker" && jokerFull) && !(kind === "arcana" && conFull);
  const voucher = g.anteVoucher ? VOUCHER_MAP[g.anteVoucher] : null;
  const Empty = ({ children }: { children: ReactNode }) => (
    <div className="flex items-center justify-center text-white/30" style={{ width: "clamp(68px, 7.4vw, 100px)", aspectRatio: "71/95" }}>
      {children}
    </div>
  );
  return (
    <div className="min-h-full p-3 sm:p-5">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 lg:flex-row">
        <aside className="flex shrink-0 flex-row gap-2 lg:w-44 lg:flex-col">
          <div className="panel flex flex-1 flex-col gap-2 p-2">
            <button className="btn btn-red !py-3 text-[1.4rem] leading-none" onClick={onNext}>
              Next
              <br />
              Round
            </button>
            <button className="btn btn-green !py-2 text-[1.1rem]" disabled={g.money < g.shop.reroll} onClick={onReroll}>
              Reroll
              <div className="text-[1.2rem] text-[#f3d98a]">${g.shop.reroll}</div>
            </button>
          </div>
          <div className="panel flex flex-1 flex-col items-center justify-center gap-1 p-2 text-center">
            <div className="text-[0.9rem] text-white/60">Money</div>
            <div className="tshadow text-[2.2rem] leading-none text-[#f3b958]">${g.money}</div>
            <div className="text-[0.85rem] text-white/50">Ante {g.ante}</div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <JokerBar g={g} onSell={onSell} onMove={onMove} onSellArcana={onSellArcana} onUseArcana={onUseArcana} canUseArcana={(id) => ARCANA_MAP[id].max === 0} />
          <div className="panel p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[1.2rem]">Shop</span>
              <span className="text-[0.9rem] text-white/50">Jokers {g.jokers.length}/{lim.slots}</span>
            </div>
            <div className="tray flex flex-wrap items-end gap-4 p-3">
              {g.shop.items.map((it) =>
                it.sold ? (
                  <Empty key={it.uid}>SOLD</Empty>
                ) : (
                  <div key={it.uid} className="flex flex-col items-center gap-2">
                    <PriceTag cost={it.cost} />
                    {it.kind === "joker" ? (
                      <JokerView defId={it.defId} edition={it.edition} state={JOKER_MAP[it.defId].initState} />
                    ) : it.kind === "tome" ? (
                      <TomeView hand={it.defId as HandType} />
                    ) : (
                      <ArcanaView id={it.defId} />
                    )}
                    <button className="btn btn-orange btn-sm" disabled={!canBuy(it.kind, it.cost)} onClick={() => onBuyItem(it.uid)}>
                      Buy
                    </button>
                  </div>
                )
              )}
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-[auto_1fr]">
            <div className="panel p-3">
              <div className="mb-2 text-[1.05rem]">Voucher</div>
              <div className="tray flex items-end justify-center gap-3 p-3">
                {voucher ? (
                  <div className="flex flex-col items-center gap-2">
                    <PriceTag cost={voucher.cost} />
                    <VoucherView id={voucher.id} />
                    <button className="btn btn-orange btn-sm" disabled={g.money < voucher.cost} onClick={onBuyVoucher}>
                      Buy
                    </button>
                  </div>
                ) : (
                  <Empty>SOLD</Empty>
                )}
              </div>
            </div>
            <div className="panel p-3">
              <div className="mb-2 text-[1.05rem]">Booster Packs</div>
              <div className="tray flex flex-wrap items-end gap-4 p-3">
                {g.shop.packs.map((p) =>
                  p.sold ? (
                    <Empty key={p.uid}>OPENED</Empty>
                  ) : (
                    <div key={p.uid} className="flex flex-col items-center gap-2">
                      <PriceTag cost={p.cost} />
                      <PackView kind={p.kind} />
                      <button className="btn btn-orange btn-sm" disabled={g.money < p.cost} onClick={() => onBuyPack(p.uid)}>
                        Buy
                      </button>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3">
            <RunBar ui={ui} g={g} />
          </div>
        </div>
      </div>
    </div>
  );
}

// ===== Pack modal =====
export function PackModal({ g, onPick, onSkip }: { g: Game; onPick: (i: number) => void; onSkip: () => void }) {
  const p = g.pack!;
  const lim = limits(g);
  const title = p.kind === "joker" ? "Joker Pack" : p.kind === "tome" ? "Tome Pack" : "Arcana Pack";
  const blocked = (p.kind === "joker" && g.jokers.length >= lim.slots) || (p.kind === "arcana" && g.consumables.length >= lim.consumableSlots);
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4">
      <div className="panel modalin w-full max-w-2xl space-y-4 p-5 text-center">
        <div className="tshadow text-[2rem]">{title}</div>
        <div className="text-white/70">Choose 1 card</div>
        <div className="tray flex flex-wrap justify-center gap-5 p-4">
          {p.options.map((o, i) => (
            <div key={i} className="flex flex-col items-center gap-2">
              {p.kind === "joker" ? (
                <JokerView defId={o.defId} edition={o.edition} state={JOKER_MAP[o.defId].initState} />
              ) : p.kind === "tome" ? (
                <TomeView hand={o.defId as HandType} />
              ) : (
                <ArcanaView id={o.defId} />
              )}
              <button className="btn btn-orange btn-sm" disabled={blocked} onClick={() => onPick(i)}>
                Take
              </button>
            </div>
          ))}
        </div>
        {blocked && <div className="text-[#fe5f55]">No room! Skip the pack (it is lost if skipped) — or sell something first.</div>}
        <button className="btn btn-red" onClick={onSkip}>
          Skip
        </button>
      </div>
    </div>
  );
}

// ===== End screens =====
export function GameOver({ g, onRestart }: { g: Game; onRestart: () => void }) {
  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <div className="panel modalin w-full max-w-md space-y-3 p-5 text-center">
        <div className="logo wobble !text-[3.2rem]">GAME OVER</div>
        <div className="text-[1.15rem] text-white/80">Defeated by: {g.lostTo}</div>
        <div className="inset space-y-1 p-3 text-left text-[1.1rem]">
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
            <span className="text-right text-[#f3b958]">{g.stats.bestHand}</span>
          </div>
          <div className="flex justify-between">
            <span>Jokers</span>
            <span className="text-right">{g.jokers.map((j) => JOKER_MAP[j.id].emoji).join(" ") || "—"}</span>
          </div>
        </div>
        <button className="btn btn-red w-full !py-3 text-[1.5rem]" onClick={onRestart}>
          New Run
        </button>
      </div>
    </div>
  );
}

export function Victory({ g, onContinue, onRestart }: { g: Game; onContinue: () => void; onRestart: () => void }) {
  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <div className="panel modalin w-full max-w-md space-y-3 p-5 text-center">
        <div className="floaty text-6xl">🏆</div>
        <div className="logo blue !text-[3.2rem]">YOU WIN!</div>
        <div className="text-[1.15rem] text-white/80">
          You conquered all 8 antes. Best hand: {g.stats.bestHand}. Total hands played: {g.stats.handsPlayed}.
        </div>
        <div className="flex justify-center gap-1 text-3xl">
          {g.jokers.map((j) => (
            <span key={j.uid}>{JOKER_MAP[j.id].emoji}</span>
          ))}
        </div>
        <button className="btn btn-orange w-full !py-2 text-[1.3rem]" onClick={onContinue}>
          Continue in Endless Mode
        </button>
        <button className="btn btn-red w-full" onClick={onRestart}>
          New Run
        </button>
      </div>
    </div>
  );
}

export { DeckPile };
