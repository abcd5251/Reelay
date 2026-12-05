"use client";

import type { LedgerEntry } from "@/lib/agent";
import { useAgent } from "@/lib/use-agent";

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

interface Row {
  key: string;
  what: string;
  amount: string;
  status: string;
  tone: string;
}

function toRow(e: LedgerEntry): Row | null {
  const amt = (usd: number) => usd.toFixed(4).replace(/^0/, "");
  switch (e.kind) {
    case "revenue":
      return e.external
        ? { key: e.id, what: e.product, amount: `+${amt(e.usd)}`, status: "SETTLED", tone: "text-mint" }
        : null;
    case "cost":
      if (e.category === "hcs") return null;
      return {
        key: e.id,
        what: e.category,
        amount: `-${amt(e.usd)}`,
        status: e.onchain ? "PAID" : "ACCRUED",
        tone: "text-rose",
      };
    case "payout":
      return { key: e.id, what: "inference", amount: `-${amt(e.usd)}`, status: "PAID", tone: "text-gold" };
    case "event":
      if (e.event === "not-charged")
        return { key: e.id, what: "no delivery", amount: "0", status: "NO CHARGE", tone: "text-sky" };
      return null;
  }
}

/** Split-flap board showing the agent's latest real ledger entries. */
export function LedgerBoard() {
  const { ledger, error, status } = useAgent(4000, 60);
  const rows = ledger
    .map(toRow)
    .filter((r): r is Row => r !== null)
    .slice(0, 5);

  return (
    <div className="scroll-thin overflow-x-auto rounded-2xl border border-line bg-black/60 p-5 shadow-2xl backdrop-blur">
      <div className="mb-3 flex min-w-[560px] justify-between font-mono text-[10px] tracking-[0.25em] text-mute">
        <span>LINE · USD · STATUS</span>
        <span className="flex items-center gap-2">
          <span className={`size-1.5 rounded-full ${error ? "bg-rose" : "pulse-dot bg-mint"}`} />
          {error ? "AGENT OFFLINE" : status ? `LIVE · ${status.agent}` : "CONNECTING"}
        </span>
      </div>
      <div className="flex min-w-[560px] flex-col gap-2 font-mono text-sm font-semibold">
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm font-normal text-mute">
            {error
              ? "Start the agent to see its live books here."
              : "No ledger entries yet. The first paid job will appear here."}
          </p>
        ) : (
          rows.map((r) => (
            <div key={r.key} className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <SplitFlap text={r.what} width={11} />
                <SplitFlap text={r.amount} width={7} tone={r.tone} />
              </div>
              <SplitFlap text={r.status} width={9} tone={r.tone} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}
