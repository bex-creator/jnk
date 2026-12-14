import { useEffect, useMemo, useRef, useState } from "react";
import { ARCANA_MAP, BOSS_MAP, Card, HandType, evalHand, JOKER_MAP } from "./game/data";
import {
  Game,
  ScoreResult,
  activeBoss,
  addArcana,
  addJoker,
  advanceBlind,
  applyArcana,
  BLIND_NAMES,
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
import { PlayingCard } from "./components/Cards";
import { BlindSelect, CashOut, GameOver, HandLevels, JokerBar, Menu, PackModal, Shop, Victory } from "./components/Screens";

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
}

export default function App() {
  const [g, setG] = useState<Game>(() => menuGame());
  const [selected, setSelected] = useState<number[]>([]);
  const [anim, setAnim] = useState<Anim | null>(null);
  const [busy, setBusy] = useState(false);
  const [sortMode, setSortMode] = useState<"rank" | "suit">("rank");
  const [showInfo, setShowInfo] = useState(false);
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

  const selCards = shown.filter((c) => selected.includes(c.id));
  const preview = useMemo(() => evalHand(selCards), [selCards.map((c) => c.id).join(",")]);

  // Drop selection of cards that left the hand
  useEffect(() => {
    setSelected((s) => s.filter((id) => g.hand.some((c) => c.id === id)));
  }, [g.hand]);

  // Dead-end detection: no cards left to play
  useEffect(() => {
    if (g.phase === "playing" && !busy && g.hand.length === 0 && g.drawPile.length === 0) {
      setG((p) => ({ ...p, phase: "gameover", lostTo: `Ran out of cards — ${BLIND_NAMES[p.blind]}, Ante ${p.ante}` }));
    }
  }, [g.phase, g.hand.length, g.drawPile.length, busy]);

  const toggle = (id: number) => {
    if (busy) return;
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : s.length >= 5 ? s : [...s, id]));
  };

  const mustFive = boss === "oracle" && g.hand.length >= 5;
  const canPlay = !busy && g.phase === "playing" && selCards.length >= 1 && selCards.length <= 5 && g.handsLeft > 0 && (!mustFive || selCards.length === 5);
  const canDiscard = !busy && g.phase === "playing" && selCards.length >= 1 && g.discardsLeft > 0;

  async function playHand() {
    if (!canPlay) return;
    const played = selCards;
    const ids = new Set(played.map((c) => c.id));
    const cur = gRef.current;
    const res: ScoreResult = scoreHand(played, cur, boss, cur.handsLeft - 1);
    setBusy(true);
    setSelected([]);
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
    };
    setAnim(a);
    await sleep(650);
    const delay = res.events.length > 24 ? 200 : res.events.length > 14 ? 300 : 400;
    let key = 1;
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
      await sleep(delay);
    }
    a = { ...a, activeCard: null, activeJoker: null, popup: null, total: res.total };
    setAnim(a);
    await sleep(900);
    setAnim(null);
    setG((p) => finishPlay(p, played, res, boss));
    setBusy(false);
  }

  function discard() {
    if (!canDiscard) return;
    const ids = selCards.map((c) => c.id);
    setSelected([]);
    setG((p) => discardCards(p, ids));
  }

  function useArcana(uid: number) {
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
  const sell = (uid: number) => setG((p) => sellJoker(p, uid));
  const move = (i: number, d: -1 | 1) => setG((p) => moveJoker(p, i, d));
  const sellCon = (uid: number) => setG((p) => sellConsumable(p, uid));

  // ===== Screens =====
  if (g.phase === "menu") return <Menu onStart={() => setG(newGame())} />;
  if (g.phase === "gameover") return <GameOver g={g} onRestart={() => (setSelected([]), setG(newGame()))} />;
  if (g.phase === "victory")
    return <Victory g={g} onContinue={() => setG((p) => ({ ...p, endless: true, phase: "cashout" }))} onRestart={() => setG(newGame())} />;
  if (g.phase === "cashout") return <CashOut g={g} onCollect={() => setG((p) => enterShop(p))} />;
  if (g.phase === "blindSelect")
    return <BlindSelect g={g} onSelect={() => (setSelected([]), setG((p) => startBlind(p)))} onSkip={() => setG((p) => skipBlind(p))} />;

  if (g.phase === "shop") {
    return (
      <>
        <Shop
          g={g}
          onSell={sell}
          onMove={move}
          onSellArcana={sellCon}
          onUseArcana={useArcana}
          onBuyItem={(uid) =>
            setG((p) => {
              const it = p.shop.items.find((i) => i.uid === uid);
              if (!it || it.sold || p.money < it.cost) return p;
              let n: Game = { ...p, money: p.money - it.cost, shop: { ...p.shop, items: p.shop.items.map((i) => (i.uid === uid ? { ...i, sold: true } : i)) } };
              if (it.kind === "joker") n = addJoker(n, it.defId, it.edition);
              else if (it.kind === "tome") n = levelUp(n, it.defId as HandType);
              else n = addArcana(n, it.defId);
              return n;
            })
          }
          onBuyPack={(uid) =>
            setG((p) => {
              const pk = p.shop.packs.find((x) => x.uid === uid);
              if (!pk || pk.sold || p.money < pk.cost) return p;
              return {
                ...p,
                money: p.money - pk.cost,
                shop: { ...p.shop, packs: p.shop.packs.map((x) => (x.uid === uid ? { ...x, sold: true } : x)) },
                pack: openPack(pk.kind, p),
              };
            })
          }
          onBuyVoucher={() => setG((p) => buyVoucher(p))}
          onReroll={() => setG((p) => rerollShop(p))}
          onNext={() => setG((p) => advanceBlind(p))}
        />
        {g.pack && (
          <PackModal
            g={g}
            onSkip={() => setG((p) => ({ ...p, pack: null }))}
            onPick={(i) =>
              setG((p) => {
                if (!p.pack) return p;
                const o = p.pack.options[i];
                let n: Game = { ...p, pack: null };
                if (p.pack.kind === "joker") n = addJoker(n, o.defId, o.edition);
                else if (p.pack.kind === "tome") n = levelUp(n, o.defId as HandType);
                else n = addArcana(n, o.defId);
                return n;
              })
            }
          />
        )}
      </>
    );
  }

  // ===== Playing =====
  const bossDef = g.blind === 2 ? BOSS_MAP[g.bossId] : null;
  const blindColor = ["#2563eb", "#d97706", bossDef?.color ?? "#7f1d1d"][g.blind];
  const bPrev = preview.type ? handBase(g, preview.type, boss) : null;
  const dispChips = anim ? anim.chips : bPrev?.chips;
  const dispMult = anim ? anim.mult : bPrev?.mult;
  const dispType = anim ? anim.type : preview.type;
  const fmtMult = (m: number) => (Number.isInteger(m) ? String(m) : m.toFixed(1));

  return (
    <div className="felt flex min-h-full flex-col gap-3 p-2 sm:p-4 lg:flex-row">
      {/* Sidebar */}
      <aside className="flex shrink-0 flex-col gap-2 lg:w-72">
        <div className="panel p-2">
          <div className="rounded-lg px-2 py-1 text-center text-lg text-white" style={{ background: blindColor }}>
            {bossDef ? bossDef.name : BLIND_NAMES[g.blind]}
          </div>
          {bossDef && <div className="font-body mt-1 text-center text-sm text-amber-200">{bossDef.desc}</div>}
          <div className="mt-2 flex items-center justify-between text-xs uppercase text-white/60">
            <span>Target</span>
            <span className="text-2xl normal-case text-red-400">{fmt(g.target)}</span>
          </div>
        </div>
        <div className="panel p-2">
          <div className="text-xs uppercase text-white/60">Round score</div>
          <div className="text-center text-3xl text-white sm:text-4xl">{fmt(g.score)}</div>
          <div className="mt-1 h-2 overflow-hidden rounded bg-black/50">
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${Math.min(100, (g.score / g.target) * 100)}%` }} />
          </div>
        </div>
        <div className="panel p-2">
          <div className="font-body min-h-[1.5rem] text-center text-lg text-white">{dispType ?? "Select cards"}</div>
          <div className="flex items-center justify-center gap-2 text-2xl sm:text-3xl">
            <span key={"c" + (anim?.tick ?? 0) + dispChips} className="bump min-w-[5.5rem] rounded-lg bg-sky-600 px-2 py-1 text-right">
              {dispChips !== undefined ? fmt(dispChips) : "0"}
            </span>
            <span className="text-red-400">×</span>
            <span key={"m" + (anim?.tick ?? 0) + dispMult} className="bump min-w-[5.5rem] rounded-lg bg-rose-600 px-2 py-1 text-left">
              {dispMult !== undefined ? fmtMult(dispMult) : "0"}
            </span>
          </div>
          <div className="mt-1 text-center text-sm text-white/60">Lvl {preview.type ? g.levels[preview.type as HandType] : "-"}</div>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center lg:grid-cols-2">
          <div className="panel p-1">
            <div className="text-[10px] uppercase text-white/60">Hands</div>
            <div className="text-2xl text-sky-300">{g.handsLeft}</div>
          </div>
          <div className="panel p-1">
            <div className="text-[10px] uppercase text-white/60">Discards</div>
            <div className="text-2xl text-rose-300">{g.discardsLeft}</div>
          </div>
          <div className="panel p-1">
            <div className="text-[10px] uppercase text-white/60">Money</div>
            <div className="text-2xl text-yellow-300">${g.money}</div>
          </div>
          <div className="panel p-1">
            <div className="text-[10px] uppercase text-white/60">Ante</div>
            <div className="text-2xl text-orange-300">
              {g.ante}
              <span className="text-xs text-white/40">/8</span>
            </div>
          </div>
        </div>
        <button className="btn bg-slate-700 !py-1 text-sm" onClick={() => setShowInfo(!showInfo)}>
          {showInfo ? "Hide" : "Show"} hand levels
        </button>
      </aside>

      {/* Main */}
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

        {showInfo && <HandLevels g={g} />}

        {/* Play area */}
        <div className="relative flex min-h-[130px] flex-1 items-center justify-center sm:min-h-[190px]">
          {anim ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex justify-center gap-1 sm:gap-2">
                {anim.played.map((c, i) => (
                  <PlayingCard
                    key={c.id}
                    card={c}
                    index={i}
                    dim={!anim.scoringIdx.includes(i)}
                    active={anim.activeCard === i}
                    debuffed={isDebuffed(c, boss)}
                    popup={anim.popup && anim.popup.kind === "card" && anim.popup.idx === i ? anim.popup : null}
                  />
                ))}
              </div>
              {anim.total !== null && (
                <div className="bump rounded-xl border-4 border-black bg-yellow-400 px-5 py-1 text-3xl text-black shadow-xl sm:text-5xl">+{fmt(anim.total)}</div>
              )}
            </div>
          ) : (
            <div className="font-body text-center text-white/30">
              <div className="text-sm sm:text-lg">
                Deck: {g.drawPile.length} / {g.deck.length} · Discarded: {g.discardPile.length}
              </div>
              {mustFive && <div className="mt-1 text-amber-300">The Oracle demands exactly 5 cards!</div>}
            </div>
          )}
        </div>

        {/* Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4">
          <button className="btn bg-sky-600 !px-6 !py-3 text-lg sm:text-xl" disabled={!canPlay} onClick={playHand}>
            Play Hand
          </button>
          <button className="btn bg-slate-600 !px-3 !py-2 text-xs" onClick={() => setSortMode(sortMode === "rank" ? "suit" : "rank")}>
            Sort: {sortMode}
          </button>
          <button className="btn bg-rose-600 !px-6 !py-3 text-lg sm:text-xl" disabled={!canDiscard} onClick={discard}>
            Discard
          </button>
        </div>

        {/* Hand */}
        <div className="panel flex min-h-[130px] items-end justify-center overflow-x-auto bg-black/25 px-2 pb-2 pt-8 sm:min-h-[190px] sm:pt-10">
          <div className="flex gap-1 sm:gap-2">
            {shown.map((c, i) => (
              <PlayingCard
                key={c.id}
                card={c}
                index={i}
                selected={selected.includes(c.id)}
                debuffed={isDebuffed(c, boss)}
                onClick={() => toggle(c.id)}
              />
            ))}
          </div>
        </div>
        <div className="font-body text-center text-xs text-white/40">
          Hand size {lim.handSize} · Select up to 5 cards · Jokers: {g.jokers.map((j) => JOKER_MAP[j.id].name).join(", ") || "none"}
        </div>
      </main>
    </div>
  );
}
