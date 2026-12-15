import { useState } from "react";
import { Card } from "../game/data";
import { PlayingCard } from "./Cards";

/**
 * Lets the player choose the exact order their selected cards score in.
 * Drag a card onto another slot, or use the ◀ ▶ buttons.
 */
export function OrderTray({
  cards,
  scoringIds,
  debuffed,
  onReorder,
  onReset,
}: {
  cards: Card[];
  scoringIds: Set<number>;
  debuffed: (c: Card) => boolean;
  onReorder: (from: number, to: number) => void;
  onReset: () => void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  let ord = 0;
  return (
    <div className="flex flex-col items-center gap-1" style={{ containerType: "inline-size", width: "100%" }}>
      <div className="flex items-center gap-3 text-[0.95rem] text-white/80">
        <span>
          Scoring order <span className="text-white/50">· drag cards or use ◀ ▶</span>
        </span>
        <button className="btn btn-grey btn-sm" onClick={onReset} title="Reset to left-to-right hand order">
          Reset
        </button>
      </div>
      <div className="flex items-start justify-center gap-2" style={{ ["--cw" as string]: "min(64px, calc((100cqw - 16px) / 5 - 14px))" }}>
        {cards.map((c, i) => {
          const scores = scoringIds.has(c.id);
          const n = scores ? ++ord : 0;
          return (
            <div
              key={c.id}
              draggable
              onDragStart={(e) => {
                setDrag(i);
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", String(i));
              }}
              onDragOver={(e) => {
                e.preventDefault();
                if (over !== i) setOver(i);
              }}
              onDragLeave={() => setOver((o) => (o === i ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                if (drag !== null && drag !== i) onReorder(drag, i);
                setDrag(null);
                setOver(null);
              }}
              onDragEnd={() => {
                setDrag(null);
                setOver(null);
              }}
              className="flex cursor-grab flex-col items-center gap-1 active:cursor-grabbing"
              style={{ opacity: drag === i ? 0.4 : 1, transform: over === i && drag !== null && drag !== i ? "translateY(-6px) scale(1.06)" : undefined, transition: "transform .1s" }}
            >
              <div className="relative">
                <div
                  className="absolute -top-2 left-1/2 z-30 -translate-x-1/2 rounded-full px-1.5 text-[0.95rem] leading-snug"
                  style={{ background: scores ? "#fda200" : "#5e6e72", boxShadow: "0 2px 0 rgba(0,0,0,.4)", textShadow: "0 1px 0 rgba(0,0,0,.3)" }}
                >
                  {scores ? n : "–"}
                </div>
                <div style={{ pointerEvents: "none" }}>
                  <PlayingCard card={c} flat noDeal noTip dim={!scores} debuffed={debuffed(c)} />
                </div>
              </div>
              <div className="flex gap-1">
                <button className="btn btn-grey btn-sm !px-1.5 !py-0" disabled={i === 0} onClick={() => onReorder(i, i - 1)} aria-label="Score earlier">
                  ◀
                </button>
                <button className="btn btn-grey btn-sm !px-1.5 !py-0" disabled={i === cards.length - 1} onClick={() => onReorder(i, i + 1)} aria-label="Score later">
                  ▶
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
