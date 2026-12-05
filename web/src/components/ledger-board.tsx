"use client";

import { useEffect, useState } from "react";

function SplitFlap({ text, width, tone = "text-white" }: { text: string; width: number; tone?: string }) {
  const chars = text.toUpperCase().padEnd(width, " ").slice(0, width).split("");
  return (
    <span className="inline-flex gap-[3px] [perspective:400px]">
      {chars.map((c, i) => (
        <span key={`${i}-${c}`} className={`flap flap-anim ${tone}`} style={{ animationDelay: `${i * 35}ms` }}>
          {c === " " ? " " : c}
        </span>
      ))}
    </span>
  );
}

type Status = "PAY 402" | "ESCROWED" | "RENDERING" | "DELIVERED" | "REFUNDED";

const TONE: Record<Status, string> = {
  "PAY 402": "text-bnb",
  ESCROWED: "text-lime",
  RENDERING: "text-violet",
  DELIVERED: "text-mint",
  REFUNDED: "text-sky",
};

interface Row {
  clip: string;
  agent: string;
  sec: number;
  price: string;
  status: Status;
}

const INITIAL: Row[] = [
  { clip: "C7A1", agent: "A-0X9F", sec: 8, price: "0.42", status: "DELIVERED" },
  { clip: "C7A2", agent: "A-0X13", sec: 5, price: "FREE", status: "RENDERING" },
  { clip: "C7A3", agent: "A-0XB2", sec: 10, price: "0.81", status: "REFUNDED" },
  { clip: "C7A4", agent: "A-0X5E", sec: 6, price: "0.33", status: "ESCROWED" },
];

const AGENTS = ["A-0X9F", "A-0X13", "A-0XB2", "A-0X5E", "A-0XC4", "A-0X71"];

function advance(r: Row, n: number): Row {
  switch (r.status) {
    case "PAY 402":
      return { ...r, status: "ESCROWED" };
    case "ESCROWED":
      return { ...r, status: "RENDERING" };
    case "RENDERING":
      return { ...r, status: Math.random() < 0.8 ? "DELIVERED" : "REFUNDED" };
    default: {
      const sec = 4 + Math.floor(Math.random() * 7);
      return {
        clip: "C" + (0x7a0 + n).toString(16).toUpperCase().slice(-3),
        agent: AGENTS[Math.floor(Math.random() * AGENTS.length)],
        sec,
        price: (sec * 0.07 * 1.15 * (1 + Math.random() * 0.4)).toFixed(2),
        status: "PAY 402",
      };
    }
  }
}

export function LedgerBoard() {
  const [rows, setRows] = useState(INITIAL);

  useEffect(() => {
    let n = 5;
    const id = setInterval(() => {
      setRows((rs) => {
        const i = Math.floor(Math.random() * rs.length);
        return rs.map((r, j) => (j === i ? advance(r, n++) : r));
      });
    }, 1700);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-black/60 p-5 shadow-2xl backdrop-blur scroll-thin">
      <div className="mb-3 flex min-w-[640px] justify-between font-mono text-[10px] tracking-[0.25em] text-mute">
        <span>CLIP · AGENT ID · LEN · PRICE (USDT)</span>
        <span className="flex items-center gap-2">
          <span className="pulse-dot size-1.5 rounded-full bg-mint" /> ESCROW STATUS
        </span>
      </div>
      <div className="flex min-w-[640px] flex-col gap-2 font-mono text-sm font-semibold">
        {rows.map((r, i) => (
          <div key={i} className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <SplitFlap text={r.clip} width={4} />
              <SplitFlap text={r.agent} width={6} tone="text-white/80" />
              <SplitFlap text={`${r.sec}S`} width={3} tone="text-white/70" />
              <SplitFlap text={r.price} width={4} tone="text-bnb" />
            </div>
            <SplitFlap text={r.status} width={9} tone={TONE[r.status]} />
          </div>
        ))}
      </div>
    </div>
  );
}
