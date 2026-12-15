import { ReactNode, useState } from "react";
import { Card, ENH_INFO, HAND_BASE, HAND_ORDER, HandType, JOKER_MAP, SUIT_COLOR, SUIT_NAME, VOUCHER_MAP, isFace, rankLabel } from "../game/data";
import { Game } from "../game/engine";
import { PlayingCard, SuitIcon } from "./Cards";

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-2 sm:p-6" onClick={onClose}>
      <div className={`panel modalin flex max-h-full w-full flex-col gap-2 p-3 ${wide ? "max-w-5xl" : "max-w-xl"}`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="tshadow text-2xl">{title}</div>
          <button className="btn btn-red btn-sm" onClick={onClose}>
            Back
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

// ===================== Deck pile =====================
export function DeckPile({ count, total, onClick, label = "Deck" }: { count: number; total: number; onClick: () => void; label?: string }) {
  return (
    <button onClick={onClick} className="group relative shrink-0 cursor-pointer" style={{ width: "var(--cw, 80px)" }} title="View deck">
      <div className="relative" style={{ aspectRatio: "71 / 95" }}>
        {[3, 2, 1, 0].map((i) => (
          <div key={i} className="cardback transition-transform group-hover:-translate-y-1" style={{ position: "absolute", width: "100%", left: i * -1.5, top: i * -2.5 }} />
        ))}
      </div>
      <div className="tshadow mt-1 text-center text-[1.05rem] leading-none">
        {count}/{total}
      </div>
      <div className="text-center text-[0.8rem] leading-none text-white/70">{label}</div>
    </button>
  );
}

// ===================== Deck viewer =====================
const SUIT_ROWS: Card["suit"][] = ["S", "H", "C", "D"];

export function DeckViewer({ g, onClose }: { g: Game; onClose: () => void }) {
  const inRound = g.phase === "playing";
  const [tab, setTab] = useState<"remaining" | "full">(inRound ? "remaining" : "full");
  const remainingIds = new Set(g.drawPile.map((c) => c.id));
  const cards = tab === "remaining" && inRound ? g.deck.filter((c) => remainingIds.has(c.id)) : g.deck;

  const bySuit = (s: Card["suit"]) => cards.filter((c) => c.suit === s).sort((a, b) => b.rank - a.rank);
  const maxRow = Math.max(13, ...SUIT_ROWS.map((s) => bySuit(s).length));
  const rankCount = (r: number) => cards.filter((c) => c.rank === r).length;
  const aces = cards.filter((c) => c.rank === 14).length;
  const face = cards.filter((c) => isFace(c.rank)).length;
  const num = cards.length - aces - face;
  const enhanced = cards.filter((c) => c.enh !== "none");
  const enhCounts = (["bonus", "mult", "glass", "gold"] as const).map((e) => ({ e, n: enhanced.filter((c) => c.enh === e).length })).filter((x) => x.n > 0);

  return (
    <Modal title={tab === "remaining" && inRound ? "Cards left in draw pile" : "Full Deck"} onClose={onClose} wide>
      <div className="flex flex-col gap-3 pt-6 sm:flex-row">
        {/* stats */}
        <div className="inset flex shrink-0 flex-col gap-1 p-2 text-[1.05rem] sm:w-44">
          <div className="flex items-center justify-between">
            <span className="text-white/70">Cards</span>
            <span>
              {cards.length}
              {tab === "full" || !inRound ? "" : `/${g.deck.length}`}
            </span>
          </div>
          {SUIT_ROWS.map((s) => (
            <div key={s} className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <SuitIcon suit={s} className="h-4 w-4" style={{ filter: "drop-shadow(0 0 0 #fff)" }} color={s === "S" || s === "C" ? "#9fb4ff" : SUIT_COLOR[s]} />
                <span className="text-white/70">{SUIT_NAME[s]}</span>
              </span>
              <span>{cards.filter((c) => c.suit === s).length}</span>
            </div>
          ))}
          <div className="my-1 border-t border-white/15" />
          <div className="flex justify-between">
            <span className="text-white/70">Aces</span>
            <span>{aces}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-white/70">Face</span>
            <span>{face}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-white/70">Numbered</span>
            <span>{num}</span>
          </div>
          {enhCounts.length > 0 && <div className="my-1 border-t border-white/15" />}
          {enhCounts.map(({ e, n }) => (
            <div key={e} className="flex justify-between">
              <span style={{ color: ENH_INFO[e].color }}>{ENH_INFO[e].name}</span>
              <span>{n}</span>
            </div>
          ))}
          {inRound && (
            <div className="mt-2 flex flex-col gap-1">
              <button className={`btn btn-sm ${tab === "remaining" ? "btn-blue" : "btn-grey"}`} onClick={() => setTab("remaining")}>
                Draw pile
              </button>
              <button className={`btn btn-sm ${tab === "full" ? "btn-blue" : "btn-grey"}`} onClick={() => setTab("full")}>
                Full deck
              </button>
            </div>
          )}
        </div>

        {/* cards */}
        <div className="min-w-0 flex-1">
          <div className="inset flex flex-col gap-2 p-2" style={{ containerType: "inline-size" }}>
            {SUIT_ROWS.map((s) => {
              const row = bySuit(s);
              return (
                <div
                  key={s}
                  className="flex items-center"
                  style={{ ["--cw" as string]: `min(78px, calc((100cqw - 12px) / (0.35 + 0.65 * ${maxRow})))`, minHeight: "calc(var(--cw) * 95 / 71)" }}
                >
                  {row.length === 0 && <span className="text-white/30">— none —</span>}
                  {row.map((c, i) => {
                    const out = tab === "full" && inRound && !remainingIds.has(c.id);
                    return (
                      <div key={c.id} style={{ marginLeft: i === 0 ? 0 : "calc(var(--cw) * -0.35)", filter: out ? "grayscale(0.85) brightness(0.5)" : undefined }}>
                        <PlayingCard card={c} flat noDeal tipSide={s === "S" ? "below" : "above"} />
                      </div>
                    );
                  })}
                </div>
              );
            })}
            {/* rank counts */}
            <div className="mt-1 flex flex-wrap justify-center gap-x-2 gap-y-1 border-t border-white/15 pt-2 text-center text-[0.95rem]">
              {[14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2].map((r) => (
                <div key={r} className="w-7">
                  <div className="text-white/60">{rankLabel(r)}</div>
                  <div>{rankCount(r)}</div>
                </div>
              ))}
            </div>
          </div>
          {inRound && tab === "full" && <div className="mt-1 text-center text-sm text-white/50">Greyed out cards are in your hand, played, or in the discard pile.</div>}
        </div>
      </div>
    </Modal>
  );
}

// ===================== Hand levels =====================
export function HandLevels({ g }: { g: Game }) {
  return (
    <div className="inset p-2">
      <div className="grid gap-x-4 gap-y-1 text-[1.02rem] sm:grid-cols-1">
        {HAND_ORDER.map((h: HandType) => {
          const lvl = g.levels[h];
          const b = HAND_BASE[h];
          return (
            <div key={h} className="flex items-center gap-2 rounded-lg bg-black/20 px-2 py-0.5">
              <span className="w-14 rounded-md bg-[#fda200] px-1 text-center text-sm" style={{ textShadow: "0 1px 0 rgba(0,0,0,.3)" }}>
                lvl.{lvl}
              </span>
              <span className="flex-1">{h}</span>
              <span className="kw-chips min-w-[2.2rem] text-right">{b.chips + b.dc * (lvl - 1)}</span>
              <span className="text-[#fe5f55]">X</span>
              <span className="kw-mult min-w-[2rem] text-left">{b.mult + b.dm * (lvl - 1)}</span>
              <span className="w-10 text-right text-white/50">#{g.plays[h]}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function RunInfo({ g, onClose }: { g: Game; onClose: () => void }) {
  const [tab, setTab] = useState<"hands" | "run">("hands");
  return (
    <Modal title="Run Info" onClose={onClose}>
      <div className="mb-2 flex gap-2">
        <button className={`btn btn-sm ${tab === "hands" ? "btn-red" : "btn-grey"}`} onClick={() => setTab("hands")}>
          Poker Hands
        </button>
        <button className={`btn btn-sm ${tab === "run" ? "btn-red" : "btn-grey"}`} onClick={() => setTab("run")}>
          Vouchers &amp; Jokers
        </button>
      </div>
      {tab === "hands" ? (
        <HandLevels g={g} />
      ) : (
        <div className="inset space-y-2 p-3 text-[1.05rem]">
          <div>
            <div className="text-white/60">Vouchers owned</div>
            {g.vouchers.length === 0 ? <div className="text-white/40">None yet</div> : g.vouchers.map((v) => <div key={v}>{VOUCHER_MAP[v].emoji} {VOUCHER_MAP[v].name} — <span className="text-white/60">{VOUCHER_MAP[v].desc}</span></div>)}
          </div>
          <div>
            <div className="text-white/60">Jokers</div>
            {g.jokers.length === 0 ? <div className="text-white/40">None yet</div> : g.jokers.map((j) => <div key={j.uid}>{JOKER_MAP[j.id].emoji} {JOKER_MAP[j.id].name}</div>)}
          </div>
          <div className="text-white/60">
            Best hand: {g.stats.bestHand} · Hands played: {g.stats.handsPlayed}
          </div>
        </div>
      )}
    </Modal>
  );
}

export function Options({ onClose, muted, onToggleMute, onQuit }: { onClose: () => void; muted: boolean; onToggleMute: () => void; onQuit: () => void }) {
  return (
    <Modal title="Options" onClose={onClose}>
      <div className="flex flex-col gap-3 p-2">
        <button className={`btn ${muted ? "btn-grey" : "btn-green"} !py-2 text-xl`} onClick={onToggleMute}>
          Sound: {muted ? "OFF" : "ON"}
        </button>
        <button className="btn btn-red !py-2 text-xl" onClick={onQuit}>
          Abandon run
        </button>
        <button className="btn btn-orange !py-2 text-xl" onClick={onClose}>
          Continue
        </button>
      </div>
    </Modal>
  );
}
