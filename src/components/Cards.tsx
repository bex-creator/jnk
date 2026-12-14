import { ReactNode } from "react";
import {
  ARCANA_MAP,
  Card,
  EDITION_INFO,
  ENH_INFO,
  HandType,
  JOKER_MAP,
  SUIT_COLOR,
  SUIT_SYMBOL,
  TOME_EMOJI,
  VOUCHER_MAP,
  isFace,
  rankLabel,
  tomeName,
  HAND_BASE,
} from "../game/data";
import { JokerInst } from "../game/engine";

export function Popup({ text, tone }: { text: string; tone: string }) {
  const color =
    tone === "chips" ? "bg-sky-500" : tone === "mult" ? "bg-rose-500" : tone === "xmult" ? "bg-red-600" : tone === "money" ? "bg-yellow-500 text-black" : "bg-slate-600";
  return (
    <div className={`pop pointer-events-none absolute left-1/2 top-0 z-50 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-bold text-white shadow-lg sm:text-sm ${color}`}>
      {text}
    </div>
  );
}

interface PlayingCardProps {
  card: Card;
  selected?: boolean;
  debuffed?: boolean;
  dim?: boolean;
  active?: boolean;
  popup?: { text: string; tone: string; key: number } | null;
  onClick?: () => void;
  small?: boolean;
  index?: number;
}

export function PlayingCard({ card, selected, debuffed, dim, active, popup, onClick, small, index = 0 }: PlayingCardProps) {
  const color = SUIT_COLOR[card.suit];
  const size = small ? "h-[68px] w-[48px] text-sm" : "h-[96px] w-[66px] text-base sm:h-[132px] sm:w-[92px] sm:text-xl";
  const enh = ENH_INFO[card.enh];
  return (
    <div
      className={`relative shrink-0 transition-transform duration-150 ${selected ? "-translate-y-6 sm:-translate-y-8" : "hover:-translate-y-1"} ${active ? "jiggle z-20" : ""} ${dim ? "opacity-40" : ""}`}
      style={{ transform: active ? "translateY(-18px) scale(1.1)" : undefined }}
    >
      {popup && <Popup key={popup.key} text={popup.text} tone={popup.tone} />}
      <button
        onClick={onClick}
        disabled={!onClick}
        title={card.enh !== "none" ? `${enh.name}: ${enh.desc}` : undefined}
        className={`card-face dealin relative flex select-none flex-col justify-between overflow-hidden rounded-lg p-1 text-left font-bold ${size} ${selected ? "ring-4 ring-yellow-300" : ""} ${onClick ? "cursor-pointer" : "cursor-default"}`}
        style={{ color, animationDelay: `${index * 30}ms` }}
      >
        {card.enh !== "none" && (
          <div className="absolute inset-0 opacity-30" style={{ background: `linear-gradient(135deg, ${enh.color}, transparent 70%)` }} />
        )}
        <div className="relative z-10 flex flex-col items-start leading-none">
          <span>{rankLabel(card.rank)}</span>
          <span className="text-[0.85em]">{SUIT_SYMBOL[card.suit]}</span>
        </div>
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          {isFace(card.rank) ? (
            <div className="flex flex-col items-center leading-none">
              <span className={small ? "text-2xl" : "text-4xl sm:text-5xl"}>{card.rank === 13 ? "♚" : card.rank === 12 ? "♛" : "⚔"}</span>
              <span className="text-[0.7em] opacity-80">{SUIT_SYMBOL[card.suit]}</span>
            </div>
          ) : (
            <span className={small ? "text-2xl" : "text-3xl sm:text-5xl"} style={{ opacity: 0.9 }}>
              {SUIT_SYMBOL[card.suit]}
            </span>
          )}
        </div>
        <div className="relative z-10 flex rotate-180 flex-col items-start leading-none">
          <span>{rankLabel(card.rank)}</span>
        </div>
        {card.enh !== "none" && (
          <span
            className="absolute bottom-1 right-1 z-10 rounded px-1 text-[8px] font-bold uppercase text-black sm:text-[10px]"
            style={{ background: enh.color }}
          >
            {enh.name}
          </span>
        )}
        {card.enh === "glass" && <div className="pointer-events-none absolute inset-0 bg-cyan-200/30" />}
        {debuffed && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 text-[10px] font-bold text-red-300 sm:text-xs">
            <span className="-rotate-12 rounded border-2 border-red-400 px-1">DEBUFF</span>
          </div>
        )}
      </button>
    </div>
  );
}

export function CardBack({ small }: { small?: boolean }) {
  return (
    <div
      className={`rounded-lg border-2 border-black ${small ? "h-[68px] w-[48px]" : "h-[96px] w-[66px]"}`}
      style={{
        background: "repeating-linear-gradient(45deg,#7f1d1d,#7f1d1d 6px,#b91c1c 6px,#b91c1c 12px)",
        boxShadow: "inset 0 0 0 3px #fde68a, 0 3px 0 rgba(0,0,0,.4)",
      }}
    />
  );
}

export function Tip({ children, tip, align = "center" }: { children: ReactNode; tip: ReactNode; align?: "center" | "left" | "right" }) {
  const pos = align === "left" ? "left-0" : align === "right" ? "right-0" : "left-1/2 -translate-x-1/2";
  return (
    <div className="group relative">
      {children}
      <div
        className={`font-body pointer-events-none absolute top-full z-[60] mt-2 hidden w-52 rounded-lg border-2 border-white/60 bg-slate-900 p-2 text-center text-sm leading-tight text-white shadow-2xl group-hover:block ${pos}`}
      >
        {tip}
      </div>
    </div>
  );
}

export function jokerDesc(j: JokerInst) {
  const d = JOKER_MAP[j.id];
  return d.dynDesc ? d.dynDesc(j.state) : d.desc;
}

interface JokerViewProps {
  defId: string;
  edition?: "none" | "foil" | "holo" | "poly";
  state?: number;
  active?: boolean;
  popup?: { text: string; tone: string; key: number } | null;
  onClick?: () => void;
  size?: "sm" | "md";
  selected?: boolean;
  showTip?: boolean;
}

export function JokerView({ defId, edition = "none", state, active, popup, onClick, size = "md", selected, showTip = true }: JokerViewProps) {
  const d = JOKER_MAP[defId];
  const desc = d.dynDesc && state !== undefined ? d.dynDesc(state) : d.desc;
  const ed = EDITION_INFO[edition];
  const dim = size === "sm" ? "h-[84px] w-[64px] sm:h-[104px] sm:w-[78px]" : "h-[96px] w-[70px] sm:h-[130px] sm:w-[96px]";
  const body = (
    <div className={`relative shrink-0 ${active ? "jiggle z-20" : ""}`} style={{ transform: active ? "scale(1.12)" : undefined }}>
      {popup && <Popup key={popup.key} text={popup.text} tone={popup.tone} />}
      <button
        onClick={onClick}
        className={`relative flex select-none flex-col items-center justify-between overflow-hidden rounded-xl border-[3px] border-black p-1 text-center ${dim} ${edition !== "none" ? `ed-${edition} shimmer` : ""} ${selected ? "ring-4 ring-yellow-300" : ""} ${onClick ? "cursor-pointer" : "cursor-default"}`}
        style={{ background: `linear-gradient(160deg, ${d.color}, #111827 140%)` }}
      >
        <span className="w-full truncate text-[8px] leading-tight text-white sm:text-[10px]">{d.name}</span>
        <span className="text-3xl drop-shadow sm:text-5xl">{d.emoji}</span>
        <span className="text-[8px] uppercase text-white/70 sm:text-[9px]">{edition !== "none" ? ed.name : d.rarity}</span>
      </button>
    </div>
  );
  if (!showTip) return body;
  return (
    <Tip
      tip={
        <div>
          <div className="font-bold text-yellow-300">{d.name}</div>
          <div>{desc}</div>
          {edition !== "none" && (
            <div className="mt-1 text-pink-300">
              {ed.name}: {ed.desc}
            </div>
          )}
        </div>
      }
    >
      {body}
    </Tip>
  );
}

export function TomeView({ hand, onClick, selected }: { hand: HandType; onClick?: () => void; selected?: boolean }) {
  const b = HAND_BASE[hand];
  return (
    <Tip
      tip={
        <div>
          <div className="font-bold text-yellow-300">{tomeName(hand)}</div>
          <div>
            Level up {hand}: +{b.dc} chips, +{b.dm} mult
          </div>
        </div>
      }
    >
      <button
        onClick={onClick}
        className={`flex h-[96px] w-[70px] flex-col items-center justify-between rounded-xl border-[3px] border-black bg-gradient-to-b from-indigo-500 to-indigo-950 p-1 text-center sm:h-[130px] sm:w-[96px] ${selected ? "ring-4 ring-yellow-300" : ""}`}
      >
        <span className="text-[8px] leading-tight sm:text-[10px]">Tome</span>
        <span className="text-3xl sm:text-5xl">{TOME_EMOJI[hand]}</span>
        <span className="text-[8px] leading-tight sm:text-[10px]">{hand}</span>
      </button>
    </Tip>
  );
}

export function ArcanaView({ id, onClick, selected, mini }: { id: string; onClick?: () => void; selected?: boolean; mini?: boolean }) {
  const a = ARCANA_MAP[id];
  const dim = mini ? "h-[72px] w-[54px] sm:h-[96px] sm:w-[70px]" : "h-[96px] w-[70px] sm:h-[130px] sm:w-[96px]";
  return (
    <Tip
      tip={
        <div>
          <div className="font-bold text-yellow-300">{a.name}</div>
          <div>{a.desc}</div>
        </div>
      }
    >
      <button
        onClick={onClick}
        className={`flex flex-col items-center justify-between rounded-xl border-[3px] border-black bg-gradient-to-b from-fuchsia-600 to-purple-950 p-1 text-center ${dim} ${selected ? "ring-4 ring-yellow-300" : ""}`}
      >
        <span className="w-full truncate text-[8px] leading-tight sm:text-[10px]">{a.name}</span>
        <span className={mini ? "text-2xl sm:text-3xl" : "text-3xl sm:text-5xl"}>{a.emoji}</span>
        <span className="text-[8px] uppercase text-white/70 sm:text-[9px]">Arcana</span>
      </button>
    </Tip>
  );
}

export function VoucherView({ id }: { id: string }) {
  const v = VOUCHER_MAP[id];
  return (
    <Tip
      tip={
        <div>
          <div className="font-bold text-yellow-300">{v.name}</div>
          <div>{v.desc}</div>
        </div>
      }
    >
      <div className="flex h-[96px] w-[70px] flex-col items-center justify-between rounded-xl border-[3px] border-black bg-gradient-to-b from-amber-400 to-amber-800 p-1 text-center sm:h-[130px] sm:w-[96px]">
        <span className="w-full truncate text-[8px] leading-tight text-black sm:text-[10px]">{v.name}</span>
        <span className="text-3xl sm:text-5xl">{v.emoji}</span>
        <span className="text-[8px] uppercase text-black/70 sm:text-[9px]">Voucher</span>
      </div>
    </Tip>
  );
}

export function PackView({ kind }: { kind: "joker" | "tome" | "arcana" }) {
  const info = {
    joker: { name: "Joker Pack", emoji: "🃏", grad: "from-red-500 to-red-900", sub: "Choose 1 of 3" },
    tome: { name: "Tome Pack", emoji: "📚", grad: "from-indigo-500 to-indigo-950", sub: "Choose 1 of 3" },
    arcana: { name: "Arcana Pack", emoji: "🔮", grad: "from-fuchsia-500 to-purple-950", sub: "Choose 1 of 3" },
  }[kind];
  return (
    <div className={`flex h-[96px] w-[70px] flex-col items-center justify-between rounded-xl border-[3px] border-black bg-gradient-to-b p-1 text-center sm:h-[130px] sm:w-[96px] ${info.grad}`}>
      <span className="text-[8px] leading-tight sm:text-[10px]">{info.name}</span>
      <span className="text-3xl sm:text-5xl">{info.emoji}</span>
      <span className="text-[7px] uppercase text-white/70 sm:text-[9px]">{info.sub}</span>
    </div>
  );
}
