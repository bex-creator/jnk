import { useEffect, useMemo, useRef, useState } from "react";
import { ARCANA_MAP, BOSS_MAP, Card, HandType, evalHand } from "./game/data";
import {
  Game,
  ScoreResult,
  activeBoss,
  addArcana,
  addJoker,
  advanceBlind,
  applyArcana,
  BLIND_NAMES,
  BLIND_REWARD,
  buyVoucher,
  discardCards,
  enterShop,
  finishPlay,
  fmt,
  handBase,
  isDebuffed,
  levelUp,
  limits,
  menuGame,
  moveJoker,
  newGame,
  openPack,
  rerollShop,
  scoreHand,
  sellConsumable,
  sellJoker,
  skipBlind,
  startBlind,
} from "./game/engine";
import { sfx } from "./game/sfx";
import { PlayingCard, Shatter } from "./components/Cards";
import { OrderTray } from "./components/OrderTray";
import { Background, PALETTES } from "./components/Background";
import { DeckPile, DeckViewer, Options, RunInfo } from "./components/Modals";
import { BLIND_COLORS, BlindSelect, CashOut, GameOver, JokerBar, Menu, PackModal, Shop, UiActions, Victory } from "./components/Screens";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Anim {
  played: Card[];
  type: string;
  chips: number;
  mult: number;
  activeCard: number | null;
  activeJoker: number | null;
  popup: { kind: "card" | "joker"; idx: number; text: string; tone: string; key: number } | null;
  scoringIdx: number[];
  total: number | null;
  tick: number;
  broken: number[];
  shatter: null | "crack" | "burst";
}

export default function App() {
  const [g, setG] = useState<Game>(() => menuGame());
  // ids of selected cards, IN THE ORDER THEY WILL SCORE
  const [selected, setSelected] = useState<number[]>([]);
  const [anim, setAnim] = useState<Anim | null>(null);
  const [busy, setBusy] = useState(false);
  const [sortMode, setSortMode] = useState<"rank" | "suit">("rank");
  const [modal, setModal] = useState<null | "deck" | "info" | "options">(null);
  const [muted, setMuted] = useState(sfx.isMuted());
  const gRef = useRef(g);
  gRef.current = g;

  const boss = g.phase === "playing" ? activeBoss(g) : null;
  const lim = limits(g);

  const shown = useMemo(() => {
    const h = [...g.hand];
    if (sortMode === "rank") h.sort((a, b) => b.rank - a.rank || a.suit.localeCompare(b.suit));
    else h.sort((a, b) => a.suit.localeCompare(b.suit) || b.rank - a.rank);
    return h;
  }, [g.hand, sortMode]);

  const selCards = useMemo(() => {
    const m = new Map(g.hand.map((c) => [c.id, c]));
    return selected.map((id) => m.get(id)).filter((c): c is Card => !!c);
  }, [selected, g.hand]);
  const preview = useMemo(() => evalHand(selCards), [selCards.map((c) => c.id).join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const scoringIds = useMemo(() => new Set(preview.scoring.map((c) => c.id)), [preview]);

  // Drop selection of cards that left the hand
  useEffect(() => {
    setSelected((s) => (s.every((id) => g.hand.some((c) => c.id === id)) ? s : s.filter((id) => g.hand.some((c) => c.id === id))));
  }, [g.hand]);

  // Dead-end detection: no cards left to play
  useEffect(() => {
    if (g.phase === "playing" && !busy && g.hand.length === 0 && g.drawPile.length === 0) {
      setG((p) => ({ ...p, phase: "gameover", lostTo: `Ran out of cards — ${BLIND_NAMES[p.blind]}, Ante ${p.ante}` }));
    }
  }, [g.phase, g.hand.length, g.drawPile.length, busy]);

  // phase jingles
  const lastPhase = useRef(g.phase);
  useEffect(() => {
    if (lastPhase.current !== g.phase) {
      if (g.phase === "gameover") sfx.lose();
      if (g.phase === "victory" || g.phase === "cashout") sfx.win();
      lastPhase.current = g.phase;
    }
  }, [g.phase]);

  const toggle = (id: number) => {
    if (busy) return;
    setSelected((s) => {
      if (s.includes(id)) {
        sfx.deselect();
        return s.filter((x) => x !== id);
      }
      if (s.length >= 5) return s;
      sfx.select();
      return [...s, id];
    });
  };

  const reorder = (from: number, to: number) =>
    setSelected((s) => {
      if (to < 0 || to >= s.length) return s;
      const a = [...s];
      const [x] = a.splice(from, 1);
      a.splice(to, 0, x);
      sfx.click();
      return a;
    });
  const resetOrder = () =>
    setSelected((s) => {
      const pos = new Map(shown.map((c, i) => [c.id, i]));
      return [...s].sort((a, b) => (pos.get(a) ?? 0) - (pos.get(b) ?? 0));
    });

  const mustFive = boss === "oracle" && g.hand.length >= 5;
  const canPlay = !busy && g.phase === "playing" && selCards.length >= 1 && selCards.length <= 5 && g.handsLeft > 0 && (!mustFive || selCards.length === 5);
  const canDiscard = !busy && g.phase === "playing" && selCards.length >= 1 && g.discardsLeft > 0;

  async function playHand() {
    if (!canPlay) return;
    const played = selCards; // already in the player's chosen scoring order
    const ids = new Set(played.map((c) => c.id));
    const cur = gRef.current;
    const res: ScoreResult = scoreHand(played, cur, boss, cur.handsLeft - 1);
    setBusy(true);
    setSelected([]);
    sfx.play();
    setG((p) => ({ ...p, hand: p.hand.filter((c) => !ids.has(c.id)), handsLeft: p.handsLeft - 1 }));
    let a: Anim = {
      played,
      type: res.type,
      chips: res.baseChips,
      mult: res.baseMult,
      activeCard: null,
      activeJoker: null,
      popup: null,
      scoringIdx: res.scoringIdx,
      total: null,
      tick: 0,
      broken: res.broken,
      shatter: null,
    };
    setAnim(a);
    await sleep(650);
    const delay = res.events.length > 24 ? 200 : res.events.length > 14 ? 300 : 400;
    let key = 1;
    let ci = 0;
    let mi = 0;
    for (const ev of res.events) {
      a = {
        ...a,
        chips: ev.chips,
        mult: ev.mult,
        activeCard: ev.target.kind === "card" ? ev.target.idx : null,
        activeJoker: ev.target.kind === "joker" ? ev.target.idx : null,
        popup: { kind: ev.target.kind, idx: ev.target.idx, text: ev.label, tone: ev.tone, key: key++ },
        tick: a.tick + 1,
      };
      setAnim(a);
      if (ev.tone === "chips") sfx.chip(ci++);
      else if (ev.tone === "mult") sfx.mult(mi++);
      else if (ev.tone === "xmult") sfx.xmult();
      else if (ev.tone === "money") sfx.money();
      await sleep(delay);
    }
    a = { ...a, activeCard: null, activeJoker: null, popup: null, total: res.total };
    setAnim(a);
    sfx.total();
    await sleep(750);
    // Glass cards that rolled "shatter" crack, then explode into shards (like the real game)
    if (res.broken.length) {
      a = { ...a, shatter: "crack" };
      setAnim(a);
      sfx.shatterCrack();
      await sleep(340);
      a = { ...a, shatter: "burst" };
      setAnim(a);
      sfx.shatter();
      await sleep(1150);
    } else {
      await sleep(150);
    }
    setAnim(null);
    setG((p) => finishPlay(p, played, res, boss));
    setBusy(false);
  }

  function discard() {
    if (!canDiscard) return;
    const ids = selCards.map((c) => c.id);
    setSelected([]);
    sfx.discard();
    setG((p) => discardCards(p, ids));
  }

  function useArcana(uid: number) {
    sfx.buy();
    setG((p) => applyArcana(p, uid, selected));
    setSelected([]);
  }
  const canUseArcana = (id: string) => {
    if (g.phase !== "playing") return ARCANA_MAP[id].max === 0;
    if (busy) return false;
    const d = ARCANA_MAP[id];
    return selected.length >= d.min && selected.length <= d.max;
  };

  // ===== Shared actions =====
  const sell = (uid: number) => (sfx.money(), setG((p) => sellJoker(p, uid)));
  const move = (i: number, d: -1 | 1) => (sfx.click(), setG((p) => moveJoker(p, i, d)));
  const sellCon = (uid: number) => (sfx.money(), setG((p) => sellConsumable(p, uid)));

  const ui: UiActions = { onDeck: () => setModal("deck"), onInfo: () => setModal("info"), onOptions: () => setModal("options") };

  // ===== Screens =====
  const bossDef = g.blind === 2 ? BOSS_MAP[g.bossId] : null;
  const blindColor = g.blind === 2 ? bossDef?.color ?? "#b44430" : BLIND_COLORS[g.blind];

  let palette = PALETTES.menu;
  if (g.phase === "blindSelect") palette = PALETTES.select;
  else if (g.phase === "playing") palette = bossDef ? PALETTES.boss(bossDef.color) : PALETTES.round;
  else if (g.phase === "shop") palette = PALETTES.shop;
  else if (g.phase === "cashout") palette = PALETTES.cash;
  else if (g.phase === "gameover") palette = PALETTES.over;
  else if (g.phase === "victory") palette = PALETTES.win;

  function screen() {
    if (g.phase === "menu")
      return (
        <Menu
          onStart={() => {
            sfx.click();
            setG(newGame());
          }}
        />
      );
    if (g.phase === "gameover") return <GameOver g={g} onRestart={() => (setSelected([]), setG(newGame()))} />;
    if (g.phase === "victory") return <Victory g={g} onContinue={() => setG((p) => ({ ...p, endless: true, phase: "cashout" }))} onRestart={() => setG(newGame())} />;
    if (g.phase === "cashout") return <CashOut g={g} onCollect={() => (sfx.money(), setG((p) => enterShop(p)))} />;
    if (g.phase === "blindSelect")
      return <BlindSelect g={g} ui={ui} onSelect={() => (sfx.click(), setSelected([]), setG((p) => startBlind(p)))} onSkip={() => setG((p) => skipBlind(p))} />;

    if (g.phase === "shop") {
      return (
        <>
          <Shop
            g={g}
            ui={ui}
            onSell={sell}
            onMove={move}
            onSellArcana={sellCon}
            onUseArcana={useArcana}
            onBuyItem={(uid) => {
              sfx.buy();
              setG((p) => {
                const it = p.shop.items.find((i) => i.uid === uid);
                if (!it || it.sold || p.money < it.cost) return p;
                let n: Game = { ...p, money: p.money - it.cost, shop: { ...p.shop, items: p.shop.items.map((i) => (i.uid === uid ? { ...i, sold: true } : i)) } };
                if (it.kind === "joker") n = addJoker(n, it.defId, it.edition);
                else if (it.kind === "tome") n = levelUp(n, it.defId as HandType);
                else n = addArcana(n, it.defId);
                return n;
              });
            }}
            onBuyPack={(uid) => {
              sfx.buy();
              setG((p) => {
                const pk = p.shop.packs.find((x) => x.uid === uid);
                if (!pk || pk.sold || p.money < pk.cost) return p;
                return {
                  ...p,
                  money: p.money - pk.cost,
                  shop: { ...p.shop, packs: p.shop.packs.map((x) => (x.uid === uid ? { ...x, sold: true } : x)) },
                  pack: openPack(pk.kind, p),
                };
              });
            }}
            onBuyVoucher={() => (sfx.buy(), setG((p) => buyVoucher(p)))}
            onReroll={() => (sfx.click(), setG((p) => rerollShop(p)))}
            onNext={() => (sfx.click(), setG((p) => advanceBlind(p)))}
          />
          {g.pack && (
            <PackModal
              g={g}
              onSkip={() => setG((p) => ({ ...p, pack: null }))}
              onPick={(i) => {
                sfx.buy();
                setG((p) => {
                  if (!p.pack) return p;
                  const o = p.pack.options[i];
                  let n: Game = { ...p, pack: null };
                  if (p.pack.kind === "joker") n = addJoker(n, o.defId, o.edition);
                  else if (p.pack.kind === "tome") n = levelUp(n, o.defId as HandType);
                  else n = addArcana(n, o.defId);
                  return n;
                });
              }}
            />
          )}
        </>
      );
    }
    return playing();
  }

  // ===== Playing =====
  function playing() {
    const bPrev = preview.type ? handBase(g, preview.type, boss) : null;
    const dispChips = anim ? anim.chips : bPrev?.chips;
    const dispMult = anim ? anim.mult : bPrev?.mult;
    const dispType = anim ? anim.type : preview.type;
    const fmtMult = (m: number) => (Number.isInteger(m) ? String(m) : m.toFixed(1));
    const handN = Math.max(shown.length, 6);
    const mid = (shown.length - 1) / 2;

    return (
      <div className={`flex min-h-full flex-col gap-3 p-2 sm:p-3 lg:flex-row ${anim?.shatter === "burst" ? "screenshake" : ""}`}>
        {/* ===== Left panel ===== */}
        <aside className="flex shrink-0 flex-col lg:w-[17.5rem]">
          <div className="panel flex flex-col gap-2 p-2">
            {/* Blind */}
            <div className="inset p-2">
              <div className="rounded-lg px-2 py-0.5 text-center text-[1.35rem] leading-tight" style={{ background: blindColor, boxShadow: "0 3px 0 rgba(0,0,0,.4)", textShadow: "0 2px 0 rgba(0,0,0,.3)" }}>
                {bossDef ? bossDef.name : BLIND_NAMES[g.blind]}
              </div>
              {bossDef && <div className="mt-1 text-center text-[0.95rem] leading-tight text-[#f3d98a]">{bossDef.desc}</div>}
              <div className="mt-2 flex items-center gap-3 rounded-lg bg-black/25 p-1.5">
                <span className="chipicon !h-10 !w-10 shrink-0" style={{ ["--chip" as string]: blindColor }} />
                <div className="min-w-0 leading-tight">
                  <div className="text-[0.85rem] text-white/70">Score at least</div>
                  <div className="truncate text-[1.7rem] text-[#fe5f55]">{fmt(g.target)}</div>
                </div>
              </div>
              <div className="mt-1 text-center text-[0.95rem] text-white/80">
                Reward: <span className="text-[#f3b958]">{"$".repeat(BLIND_REWARD[g.blind])}</span>
              </div>
            </div>

            {/* Round score */}
            <div className="inset p-2">
              <div className="flex items-center gap-2">
                <div className="w-12 shrink-0 text-[0.85rem] leading-tight text-white/70">
                  Round
                  <br />
                  score
                </div>
                <div className="flex min-w-0 flex-1 items-center justify-end gap-2 rounded-lg bg-black/35 px-2 py-0.5">
                  <span className="chipicon shrink-0" />
                  <span className="truncate text-[1.7rem] leading-tight">{fmt(g.score)}</span>
                </div>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded bg-black/50">
                <div className="h-full bg-[#4bc292] transition-all duration-500" style={{ width: `${Math.min(100, (g.score / g.target) * 100)}%` }} />
              </div>
            </div>

            {/* Current hand */}
            <div className="inset p-2">
              <div className="flex min-h-[1.7rem] items-center justify-center gap-2 text-[1.3rem] leading-tight">
                <span>{dispType ?? ""}</span>
                {preview.type && !anim && <span className="rounded-md bg-[#fda200] px-1 text-[0.8rem]">lvl.{g.levels[preview.type as HandType]}</span>}
                {anim && <span className="rounded-md bg-[#fda200] px-1 text-[0.8rem]">lvl.{g.levels[anim.type as HandType]}</span>}
              </div>
              <div className="flex items-center justify-center gap-1 text-[1.8rem] leading-none">
                <span key={"c" + (anim?.tick ?? 0) + dispChips} className="bump flex min-h-[2.3rem] flex-1 items-center justify-end rounded-lg bg-[#009dff] px-2" style={{ boxShadow: "0 3px 0 rgba(0,0,0,.35)", textShadow: "0 2px 0 rgba(0,0,0,.25)" }}>
                  {dispChips !== undefined ? fmt(dispChips) : "0"}
                </span>
                <span className="px-0.5 text-[#fe5f55]">X</span>
                <span key={"m" + (anim?.tick ?? 0) + dispMult} className="bump flex min-h-[2.3rem] flex-1 items-center justify-start rounded-lg bg-[#fe5f55] px-2" style={{ boxShadow: "0 3px 0 rgba(0,0,0,.35)", textShadow: "0 2px 0 rgba(0,0,0,.25)" }}>
                  {dispMult !== undefined ? fmtMult(dispMult) : "0"}
                </span>
              </div>
            </div>

            {/* Hands / discards */}
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="inset p-1">
                <div className="text-[0.85rem] leading-none text-white/70">Hands</div>
                <div className="text-[2rem] leading-none text-[#009dff]">{g.handsLeft}</div>
              </div>
              <div className="inset p-1">
                <div className="text-[0.85rem] leading-none text-white/70">Discards</div>
                <div className="text-[2rem] leading-none text-[#fe5f55]">{g.discardsLeft}</div>
              </div>
            </div>
            <div className="inset p-1 text-center">
              <div className="text-[2.2rem] leading-none text-[#f3b958]">${g.money}</div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="inset p-1">
                <div className="text-[0.85rem] leading-none text-white/70">Ante</div>
                <div className="text-[1.6rem] leading-none text-[#fda200]">
                  {g.ante}
                  <span className="text-[0.9rem] text-white/50"> / 8</span>
                </div>
              </div>
              <div className="inset p-1">
                <div className="text-[0.85rem] leading-none text-white/70">Round</div>
                <div className="text-[1.6rem] leading-none text-[#fda200]">{g.stats.round}</div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn btn-red !px-1" onClick={ui.onInfo}>
                Run Info
              </button>
              <button className="btn btn-orange !px-1" onClick={ui.onOptions}>
                Options
              </button>
            </div>
          </div>
        </aside>

        {/* ===== Main table ===== */}
        <main className="flex min-w-0 flex-1 flex-col gap-3">
          <JokerBar
            g={g}
            onSell={busy ? undefined : sell}
            onMove={busy ? undefined : move}
            onUseArcana={useArcana}
            onSellArcana={sellCon}
            canUseArcana={canUseArcana}
            activeJoker={anim?.activeJoker ?? null}
            popup={anim?.popup && anim.popup.kind === "joker" ? { target: anim.popup.idx, text: anim.popup.text, tone: anim.popup.tone, key: anim.popup.key } : null}
          />

          {/* Play area */}
          <div className="relative z-30 flex min-h-[120px] flex-1 items-center justify-center" style={{ containerType: "inline-size" }}>
            {anim ? (
              <div className="flex flex-col items-center gap-2" style={{ ["--cw" as string]: "min(100px, calc((100cqw - 24px) / 5 - 10px))" }}>
                <div className="flex justify-center gap-2.5 pt-6">
                  {anim.played.map((c, i) =>
                    anim.shatter === "burst" && anim.broken.includes(c.id) ? (
                      <Shatter key={c.id} card={c} />
                    ) : (
                      <PlayingCard
                        key={c.id}
                        card={c}
                        index={i}
                        noDeal
                        noTip
                        flat
                        lift={anim.scoringIdx.includes(i)}
                        dim={!anim.scoringIdx.includes(i)}
                        active={anim.activeCard === i}
                        cracking={anim.shatter === "crack" && anim.broken.includes(c.id)}
                        debuffed={isDebuffed(c, boss)}
                        popup={anim.popup && anim.popup.kind === "card" && anim.popup.idx === i ? anim.popup : null}
                      />
                    )
                  )}
                </div>
                {anim.total !== null && (
                  <div className="bump rounded-xl bg-[#fe5f55] px-5 py-0.5 text-[2.2rem] leading-tight sm:text-[3rem]" style={{ boxShadow: "0 5px 0 rgba(0,0,0,.45), inset 0 0 0 3px rgba(255,255,255,.35)", textShadow: "0 3px 0 rgba(0,0,0,.3)" }}>
                    +{fmt(anim.total)}
                  </div>
                )}
              </div>
            ) : selCards.length > 0 ? (
              <OrderTray cards={selCards} scoringIds={scoringIds} debuffed={(c) => isDebuffed(c, boss)} onReorder={reorder} onReset={resetOrder} />
            ) : (
              <div className="text-center text-white/45">
                <div className="text-[1.1rem] sm:text-[1.3rem]">
                  Deck: {g.drawPile.length} / {g.deck.length} · Discarded: {g.discardPile.length}
                </div>
                <div className="text-[0.95rem]">Select up to 5 cards, then choose the order they score in</div>
                {mustFive && <div className="mt-1 text-[#fda200]">The Oracle demands exactly 5 cards!</div>}
              </div>
            )}
          </div>

          {/* Buttons */}
          <div className="flex flex-wrap items-end justify-center gap-3 sm:gap-6">
            <button className="btn btn-blue !px-7 !py-2 text-[1.45rem]" disabled={!canPlay} onClick={playHand}>
              Play Hand
            </button>
            <div className="flex flex-col items-center gap-0.5 rounded-xl bg-black/20 px-2 py-1">
              <div className="text-[0.85rem] leading-none text-white/70">Sort Hand</div>
              <div className="flex gap-1">
                <button className={`btn btn-sm ${sortMode === "rank" ? "btn-orange" : "btn-grey"}`} onClick={() => setSortMode("rank")}>
                  Rank
                </button>
                <button className={`btn btn-sm ${sortMode === "suit" ? "btn-orange" : "btn-grey"}`} onClick={() => setSortMode("suit")}>
                  Suit
                </button>
              </div>
            </div>
            <button className="btn btn-red !px-7 !py-2 text-[1.45rem]" disabled={!canDiscard} onClick={discard}>
              Discard
            </button>
          </div>

          {/* Hand + deck */}
          <div className="flex items-end gap-3">
            <div className="tray min-w-0 flex-1 px-2 pb-1 pt-7" style={{ containerType: "inline-size" }}>
              <div className="flex items-end justify-center gap-1.5" style={{ ["--cw" as string]: `min(92px, calc((100cqw - 8px) / ${handN} - 8px))`, minHeight: "calc(var(--cw) * 95 / 71)" }}>
                {shown.map((c, i) => (
                  <PlayingCard
                    key={c.id}
                    card={c}
                    index={i}
                    selected={selected.includes(c.id)}
                    debuffed={isDebuffed(c, boss)}
                    onClick={() => toggle(c.id)}
                    style={{ transform: `rotate(${((i - mid) * 1.5).toFixed(2)}deg) translateY(${((i - mid) * (i - mid) * 0.9).toFixed(1)}px)` }}
                  />
                ))}
              </div>
              <div className="mt-1 flex items-center justify-between px-1 text-[0.95rem] text-white/60">
                <span>Hand size {lim.handSize}</span>
                <span>
                  {selected.length}/5 selected · {g.hand.length}/{lim.handSize}
                </span>
              </div>
            </div>
            <div className="shrink-0 pb-2" style={{ ["--cw" as string]: "clamp(50px, 6vw, 84px)" }}>
              <DeckPile count={g.drawPile.length} total={g.deck.length} onClick={ui.onDeck} />
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <>
      <Background palette={palette} />
      <div className="crt" />
      <div className="relative z-0 min-h-full">{screen()}</div>
      {modal === "deck" && <DeckViewer g={g} onClose={() => setModal(null)} />}
      {modal === "info" && <RunInfo g={g} onClose={() => setModal(null)} />}
      {modal === "options" && (
        <Options
          muted={muted}
          onClose={() => setModal(null)}
          onToggleMute={() => {
            sfx.setMuted(!muted);
            setMuted(!muted);
          }}
          onQuit={() => {
            if (busy) return;
            setModal(null);
            setSelected([]);
            setG(menuGame());
          }}
        />
      )}
    </>
  );
}
