import { CSSProperties, ReactNode, useMemo } from "react";
import {
  ARCANA_MAP,
  Card,
  EDITION_INFO,
  ENH_INFO,
  HandType,
  JOKER_MAP,
  SUIT_COLOR,
  SUIT_NAME,
  TOME_EMOJI,
  VOUCHER_MAP,
  isFace,
  rankChips,
  rankLabel,
  tomeName,
  HAND_BASE,
  Suit,
} from "../game/data";
import { JokerInst } from "../game/engine";

// ===================== Pixel art =====================
const SUIT_BITMAPS: Record<Suit, string[]> = {
  H: [".##...##.", "####.####", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."],
  D: ["....#....", "...###...", "..#####..", ".#######.", "#########", ".#######.", "..#####..", "...###...", "....#...."],
  S: ["....#....", "...###...", "..#####..", ".#######.", "#########", "#########", ".##.#.##.", "....#....", "...###..."],
  C: ["...###...", "..#####..", "..#####..", ".##.#.##.", "#########", "#########", ".##.#.##.", "....#....", "...###..."],
};
const suitPath = (s: Suit) => {
  const rows = SUIT_BITMAPS[s];
  let d = "";
  rows.forEach((r, y) => [...r].forEach((ch, x) => ch === "#" && (d += `M${x} ${y}h1v1h-1z`)));
  return { d, w: 9, h: rows.length };
};
const PATHS: Record<Suit, { d: string; w: number; h: number }> = { H: suitPath("H"), D: suitPath("D"), S: suitPath("S"), C: suitPath("C") };

export function SuitIcon({ suit, color, className, style }: { suit: Suit; color?: string; className?: string; style?: CSSProperties }) {
  const p = PATHS[suit];
  return (
    <svg viewBox={`0 0 ${p.w} ${p.h}`} className={className} style={style} fill={color ?? SUIT_COLOR[suit]} preserveAspectRatio="xMidYMid meet">
      <path d={p.d} />
    </svg>
  );
}

const FIGURES: Record<"K" | "Q" | "J", string[]> = {
  K: [
    ".y.y.yy.y.y.",
    ".yyyyyyyyyy.",
    ".yryyyyyyry.",
    ".YYYYYYYYYY.",
    "..hhhhhhhh..",
    "..hssssssh..",
    "..hsdssdsh..",
    "..hssssssh..",
    "..hshhhhsh..",
    "..hhhhhhhh..",
    "...hhhhhh...",
    ".cccyyyyccc.",
    "cccccyyccccc",
    "cccccyyccccc",
    "ccCcccccCccc",
    "cccccccccccc",
  ],
  Q: [
    "...y.yy.y...",
    "..yyyyyyyy..",
    "..yryyyyry..",
    "..YYYYYYYY..",
    ".hhhhhhhhhh.",
    ".hhsssssshh.",
    ".hhsdssdshh.",
    ".hhssrrsshh.",
    ".hhsssssshh.",
    ".hh.ssss.hh.",
    ".hh.yyyy.hh.",
    "..cccyycccc.",
    ".ccccyyccccc",
    "cccccyyccccc",
    "ccCcccccCccc",
    "cccccccccccc",
  ],
  J: [
    ".........cc.",
    ".......ccc..",
    "..cccccccc..",
    ".cccccccccc.",
    "..yyyyyyyy..",
    ".hhsssssshh.",
    ".hhsdssdshh.",
    ".hhsssssshh.",
    ".hhssrrsshh.",
    "..hhsssshh..",
    "...hhhhhh...",
    ".cccyyyyccc.",
    "cccccyyccccc",
    "ccYcccccYccc",
    "cccccccccccc",
    "cccccccccccc",
  ],
};
const darken = (hexColor: string, k: number) => {
  const n = parseInt(hexColor.slice(1), 16);
  const f = (v: number) => Math.round(v * k)
    .toString(16)
    .padStart(2, "0");
  return `#${f((n >> 16) & 255)}${f((n >> 8) & 255)}${f(n & 255)}`;
};
function Figure({ kind, color }: { kind: "K" | "Q" | "J"; color: string }) {
  const pal: Record<string, string> = { s: "#f4cfa4", h: "#5b3a24", y: "#f3b958", Y: "#c0861f", c: color, C: darken(color, 0.65), d: "#222", r: "#e8453c", w: "#fff" };
  const rows = FIGURES[kind];
  const rects: ReactNode[] = [];
  rows.forEach((r, y) =>
    [...r].forEach((ch, x) => {
      if (ch !== "." && pal[ch]) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={pal[ch]} />);
    })
  );
  return (
    <svg viewBox="0 0 12 16" preserveAspectRatio="xMidYMid meet">
      {rects}
    </svg>
  );
}

// Standard pip layouts: [x(0..2 col), y(0..1)]
const PIPS: Record<number, [number, number][]> = {
  2: [[1, 0], [1, 1]],
  3: [[1, 0], [1, 0.5], [1, 1]],
  4: [[0, 0], [2, 0], [0, 1], [2, 1]],
  5: [[0, 0], [2, 0], [1, 0.5], [0, 1], [2, 1]],
  6: [[0, 0], [2, 0], [0, 0.5], [2, 0.5], [0, 1], [2, 1]],
  7: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [0, 1], [2, 1]],
  8: [[0, 0], [2, 0], [1, 0.25], [0, 0.5], [2, 0.5], [1, 0.75], [0, 1], [2, 1]],
  9: [[0, 0], [2, 0], [0, 1 / 3], [2, 1 / 3], [1, 0.5], [0, 2 / 3], [2, 2 / 3], [0, 1], [2, 1]],
  10: [[0, 0], [2, 0], [1, 1 / 6], [0, 1 / 3], [2, 1 / 3], [0, 2 / 3], [2, 2 / 3], [1, 5 / 6], [0, 1], [2, 1]],
};

// ===================== Rich text / tooltips =====================
export function RichText({ text }: { text: string }) {
  const parts = text.split(/(\+\d+(?:\.\d+)? (?:Chips|chips|Mult)|×\d+(?:\.\d+)?(?: Mult)?|\$\d+)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (!p) return null;
        if (i % 2 === 0) return <span key={i}>{p}</span>;
        if (/hips$/.test(p)) return <span key={i} className="kw-chips">{p}</span>;
        if (p.startsWith("$")) return <span key={i} className="kw-money" style={{ color: "#b8860b", textShadow: "none" }}>{p}</span>;
        return <span key={i} className="kw-mult">{p}</span>;
      })}
    </>
  );
}

export function Tip({ children, tip, side = "below", className = "" }: { children: ReactNode; tip: ReactNode; side?: "below" | "above"; className?: string }) {
  return (
    <div className={`tipwrap ${className}`}>
      {children}
      <div className={`tipbox ${side}`}>
        <div className="tip-in">{tip}</div>
      </div>
    </div>
  );
}

const RARITY_COLOR = { common: "#009dff", uncommon: "#4bc292", rare: "#fe5f55" } as const;

function InfoTip({ name, desc, badge, badgeColor, extra }: { name: string; desc: string; badge?: string; badgeColor?: string; extra?: ReactNode }) {
  return (
    <div>
      <div className="text-[1.1rem] leading-tight">{name}</div>
      <div className="tip-desc">
        <RichText text={desc} />
        {extra}
      </div>
      {badge && (
        <div className="tip-badge" style={{ background: badgeColor }}>
          {badge}
        </div>
      )}
    </div>
  );
}

export function Popup({ text, tone }: { text: string; tone: string }) {
  const bg = tone === "chips" ? "#009dff" : tone === "mult" || tone === "xmult" ? "#fe5f55" : tone === "money" ? "#f3b958" : "#5e6e72";
  return (
    <div
      className="pop pointer-events-none absolute left-1/2 top-0 z-50 whitespace-nowrap rounded-lg px-2 text-[1.05rem] leading-snug text-white sm:text-[1.25rem]"
      style={{ background: bg, boxShadow: "0 3px 0 rgba(0,0,0,.4)", color: tone === "money" ? "#3a2a00" : "#fff", textShadow: tone === "money" ? "none" : "0 2px 0 rgba(0,0,0,.3)" }}
    >
      {text}
    </div>
  );
}

// ===================== Playing cards =====================
export function CardArt({ card }: { card: Card }) {
  const color = SUIT_COLOR[card.suit];
  const face = isFace(card.rank);
  const pips = PIPS[card.rank];
  return (
    <>
      <div className="idx" style={{ color }}>
        <span>{rankLabel(card.rank)}</span>
        <SuitIcon suit={card.suit} color={color} />
      </div>
      <div className="art">
        {face ? (
          <div className="face" style={{ borderColor: color }}>
            <Figure kind={card.rank === 13 ? "K" : card.rank === 12 ? "Q" : "J"} color={color} />
          </div>
        ) : card.rank === 14 ? (
          <SuitIcon suit={card.suit} color={color} className="pip big" style={{ left: "55%", top: "52%" }} />
        ) : (
          pips?.map(([cx, cy], i) => (
            <SuitIcon key={i} suit={card.suit} color={color} className="pip" style={{ left: `${35 + cx * 21}%`, top: `${18 + cy * 64}%` }} />
          ))
        )}
      </div>
    </>
  );
}

function CrackOverlay() {
  return (
    <svg className="crackov" viewBox="0 0 71 95" preserveAspectRatio="none">
      <g stroke="#ffffff" strokeWidth="1.2" fill="none" strokeLinecap="square">
        <path d="M35 47 L28 36 L31 24 L24 12 L26 0" />
        <path d="M35 47 L46 40 L52 28 L64 24 L71 14" />
        <path d="M35 47 L47 56 L50 70 L62 78 L66 95" />
        <path d="M35 47 L24 55 L20 68 L8 74 L2 95" />
        <path d="M35 47 L22 44 L10 48 L0 42" />
      </g>
      <g stroke="#9fe3ff" strokeWidth="0.6" fill="none">
        <path d="M28 36 L18 32 M46 40 L48 50 M47 56 L58 56 M24 55 L30 66" />
      </g>
    </svg>
  );
}

interface PlayingCardProps {
  card: Card;
  selected?: boolean;
  debuffed?: boolean;
  dim?: boolean;
  active?: boolean;
  lift?: boolean;
  cracking?: boolean;
  popup?: { text: string; tone: string; key: number } | null;
  onClick?: () => void;
  index?: number;
  fill?: boolean;
  flat?: boolean;
  noTip?: boolean;
  tipSide?: "above" | "below";
  width?: string;
  style?: CSSProperties;
  noDeal?: boolean;
}

export function PlayingCard({ card, selected, debuffed, dim, active, lift, cracking, popup, onClick, index = 0, fill, flat, noTip, tipSide = "above", width, style, noDeal }: PlayingCardProps) {
  const enh = ENH_INFO[card.enh];
  const wrapStyle: CSSProperties = { ...(fill ? { width: "100%" } : width ? { width } : {}), ...style };
  const lifted = selected ? "calc(var(--cw, 90px) * -0.3)" : active ? "calc(var(--cw, 90px) * -0.22)" : lift ? "calc(var(--cw, 90px) * -0.1)" : "0px";
  const body = (
    <div
      className={`cardwrap ${active ? "jiggle z-20" : ""} ${dim ? "opacity-60" : ""} ${onClick && !selected ? "hover:z-10" : ""}`}
      style={{ ...wrapStyle, transform: `${wrapStyle.transform ?? ""} translateY(${lifted}) ${active ? "scale(1.08)" : ""}`.trim(), zIndex: selected || active ? 15 : undefined }}
    >
      {popup && <Popup key={popup.key} text={popup.text} tone={popup.tone} />}
      <button
        onClick={onClick}
        disabled={!onClick}
        className={`pcard ${noDeal ? "" : "dealin"} ${card.enh !== "none" ? `enh-${card.enh}` : ""} ${flat ? "flat" : ""} ${cracking ? "cracking" : ""} ${onClick ? "hover:-translate-y-[6%]" : ""}`}
        style={{ animationDelay: noDeal ? undefined : `${index * 35}ms`, transition: "transform .12s" }}
      >
        <CardArt card={card} />
        {card.enh === "glass" && <div className="sheen sheen-glass" />}
        {card.enh === "gold" && <div className="sheen sheen-gold" />}
        {card.enh === "bonus" && <div className="sheen sheen-bonus" />}
        {card.enh === "mult" && <div className="sheen sheen-mult" />}
        {cracking && <CrackOverlay />}
        {debuffed && <div className="debuff-ov" />}
      </button>
    </div>
  );
  if (noTip || (card.enh === "none" && !debuffed)) return body;
  return (
    <Tip
      side={tipSide}
      className=""
      tip={
        <InfoTip
          name={`${rankLabel(card.rank)} of ${SUIT_NAME[card.suit]}`}
          desc={card.enh !== "none" ? enh.desc : "Debuffed"}
          badge={card.enh !== "none" ? `${enh.name} Card` : "Debuffed"}
          badgeColor={card.enh !== "none" ? enh.color : "#fe5f55"}
          extra={card.enh !== "none" && debuffed ? <div style={{ color: "#c0392b" }}>Debuffed: does not score</div> : undefined}
        />
      }
    >
      {body}
    </Tip>
  );
}

// ===================== Glass shatter =====================
interface Shard {
  poly: string;
  ox: string;
  oy: string;
  dx: string;
  up: string;
  fall: string;
  rot: string;
  delay: string;
  dur: string;
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a);
function makeShards(cols = 4, rows = 5): Shard[] {
  const pts: [number, number][][] = [];
  for (let r = 0; r <= rows; r++) {
    pts[r] = [];
    for (let c = 0; c <= cols; c++) {
      const edgeX = c === 0 || c === cols;
      const edgeY = r === 0 || r === rows;
      const jx = edgeX ? 0 : rnd(-0.35, 0.35) / cols;
      const jy = edgeY ? 0 : rnd(-0.35, 0.35) / rows;
      pts[r][c] = [(c / cols + jx) * 100, (r / rows + jy) * 100];
    }
  }
  const out: Shard[] = [];
  const push = (tri: [number, number][]) => {
    const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
    const cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
    const fromCenterX = cx - 50;
    const fromCenterY = cy - 50;
    out.push({
      poly: `polygon(${tri.map((p) => `${p[0].toFixed(1)}% ${p[1].toFixed(1)}%`).join(",")})`,
      ox: `${cx.toFixed(1)}%`,
      oy: `${cy.toFixed(1)}%`,
      dx: `${(fromCenterX * rnd(1.6, 3) + rnd(-25, 25)).toFixed(0)}%`,
      up: `${(-rnd(10, 45) + fromCenterY * -0.4).toFixed(0)}%`,
      fall: `${rnd(140, 260).toFixed(0)}%`,
      rot: `${(rnd(120, 520) * (Math.random() < 0.5 ? -1 : 1)).toFixed(0)}deg`,
      delay: `${rnd(0, 0.07).toFixed(2)}s`,
      dur: `${rnd(0.85, 1.3).toFixed(2)}s`,
    });
  };
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = pts[r][c];
      const b = pts[r][c + 1];
      const d = pts[r + 1][c];
      const e = pts[r + 1][c + 1];
      if (Math.random() < 0.5) {
        push([a, b, e]);
        push([a, e, d]);
      } else {
        push([a, b, d]);
        push([b, e, d]);
      }
    }
  return out;
}

export function Shatter({ card }: { card: Card }) {
  const shards = useMemo(() => makeShards(), []);
  const glints = useMemo(() => Array.from({ length: 9 }, () => ({ x: rnd(10, 90), y: rnd(10, 90), gx: rnd(-90, 90), gy: rnd(-90, 60), d: rnd(0, 0.15) })), []);
  return (
    <div className="cardwrap" style={{ pointerEvents: "none", aspectRatio: "71 / 95" }}>
      {shards.map((s, i) => (
        <div key={i} className="shard-y" style={{ ["--up" as string]: s.up, ["--fall" as string]: s.fall, ["--delay" as string]: s.delay, ["--dur" as string]: s.dur }}>
          <div
            className="shard-x"
            style={{
              clipPath: s.poly,
              ["--ox" as string]: s.ox,
              ["--oy" as string]: s.oy,
              ["--dx" as string]: s.dx,
              ["--rot" as string]: s.rot,
              ["--delay" as string]: s.delay,
              ["--dur" as string]: s.dur,
            }}
          >
            <PlayingCard card={card} fill flat noTip noDeal />
          </div>
        </div>
      ))}
      {glints.map((g, i) => (
        <div key={i} className="glint" style={{ left: `${g.x}%`, top: `${g.y}%`, animationDelay: `${g.d}s`, ["--gx" as string]: `${g.gx}px`, ["--gy" as string]: `${g.gy}px` }} />
      ))}
    </div>
  );
}

// ===================== Card back / deck pile =====================
export function CardBack({ width = "60px", style }: { width?: string; style?: CSSProperties }) {
  return <div className="cardback" style={{ width, ...style }} />;
}

// ===================== Jokers & consumables =====================
export function jokerDesc(j: JokerInst) {
  const d = JOKER_MAP[j.id];
  return d.dynDesc ? d.dynDesc(j.state) : d.desc;
}

const SZ = { sm: "clamp(50px, 5vw, 74px)", md: "clamp(68px, 7.4vw, 100px)" };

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
  const body = (
    <div
      className={`relative shrink-0 transition-transform ${active ? "jiggle z-20" : ""}`}
      style={{ width: SZ[size], transform: `${selected ? "translateY(-14px)" : ""} ${active ? "scale(1.12)" : ""}` }}
    >
      {popup && <Popup key={popup.key} text={popup.text} tone={popup.tone} />}
      <button
        onClick={onClick}
        disabled={!onClick}
        className={`jcard ${edition !== "none" ? `ed-${edition}` : ""}`}
        style={{ background: `linear-gradient(160deg, ${d.color}, ${darken(d.color, 0.45)})` }}
      >
        <span className="jemoji">{d.emoji}</span>
        {edition !== "none" && <span className="jedition">{ed.name}</span>}
        <span className="jname">{d.name}</span>
      </button>
    </div>
  );
  if (!showTip) return body;
  return (
    <Tip
      tip={
        <InfoTip
          name={d.name}
          desc={desc}
          badge={d.rarity[0].toUpperCase() + d.rarity.slice(1)}
          badgeColor={RARITY_COLOR[d.rarity]}
          extra={edition !== "none" ? <div className="mt-1 border-t border-black/15 pt-1" style={{ color: "#b0306a" }}>{ed.name}: <RichText text={ed.desc} /></div> : undefined}
        />
      }
    >
      {body}
    </Tip>
  );
}

function GenericCard({ bg, emoji, name, sub, onClick, selected, mini, tip, noHover }: { bg: string; emoji: string; name: string; sub: string; onClick?: () => void; selected?: boolean; mini?: boolean; tip: ReactNode; noHover?: boolean }) {
  void noHover;
  return (
    <Tip tip={tip}>
      <div className="relative shrink-0 transition-transform" style={{ width: mini ? "clamp(52px, 5.6vw, 78px)" : SZ.md, transform: selected ? "translateY(-12px)" : undefined }}>
        <button onClick={onClick} disabled={!onClick} className="jcard" style={{ background: bg }}>
          <span className="jemoji">{emoji}</span>
          <span className="jname">{name}</span>
          <span className="jedition" style={{ left: "auto", right: "6cqw" }}>
            {sub}
          </span>
        </button>
      </div>
    </Tip>
  );
}

export function TomeView({ hand, onClick, selected }: { hand: HandType; onClick?: () => void; selected?: boolean }) {
  const b = HAND_BASE[hand];
  return (
    <GenericCard
      bg="linear-gradient(160deg,#3d86c6,#1b3f68)"
      emoji={TOME_EMOJI[hand]}
      name={hand}
      sub="Tome"
      onClick={onClick}
      selected={selected}
      tip={<InfoTip name={tomeName(hand)} desc={`Level up ${hand}: +${b.dc} chips, +${b.dm} Mult`} badge="Tome" badgeColor="#33b1d6" />}
    />
  );
}

export function ArcanaView({ id, onClick, selected, mini }: { id: string; onClick?: () => void; selected?: boolean; mini?: boolean }) {
  const a = ARCANA_MAP[id];
  return (
    <GenericCard
      bg="linear-gradient(160deg,#9b5bd0,#3d1a63)"
      emoji={a.emoji}
      name={a.name}
      sub="Arcana"
      onClick={onClick}
      selected={selected}
      mini={mini}
      tip={<InfoTip name={a.name} desc={a.desc} badge="Arcana" badgeColor="#8a54c4" />}
    />
  );
}

export function VoucherView({ id }: { id: string }) {
  const v = VOUCHER_MAP[id];
  return (
    <GenericCard
      bg="linear-gradient(160deg,#f0c36a,#a2661d)"
      emoji={v.emoji}
      name={v.name}
      sub="Voucher"
      tip={<InfoTip name={v.name} desc={v.desc} badge="Voucher" badgeColor="#e2891d" />}
    />
  );
}

export function PackView({ kind }: { kind: "joker" | "tome" | "arcana" }) {
  const info = {
    joker: { name: "Joker Pack", emoji: "🃏", bg: "linear-gradient(160deg,#ff7a6e,#7a1c16)", desc: "Choose 1 of 3 Jokers" },
    tome: { name: "Tome Pack", emoji: "📚", bg: "linear-gradient(160deg,#52a7e0,#17406a)", desc: "Choose 1 of 3 Tomes" },
    arcana: { name: "Arcana Pack", emoji: "🔮", bg: "linear-gradient(160deg,#b16ae0,#401a66)", desc: "Choose 1 of 3 Arcana cards" },
  }[kind];
  return <GenericCard bg={info.bg} emoji={info.emoji} name={info.name} sub="Pack" tip={<InfoTip name={info.name} desc={info.desc} badge="Booster" badgeColor="#e2891d" />} />;
}

export const _chips = rankChips;
