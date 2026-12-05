"use client";

import { short } from "@/lib/reelay/hex";
import { TOKEN } from "@/lib/reelay/pricing";
import type { Receipt } from "@/lib/reelay/types";

const BADGE = {
  released: "bg-mint/15 text-mint",
  refunded: "bg-sky/15 text-sky",
  free: "bg-lime/15 text-lime",
} as const;

export function Receipts({ receipts }: { receipts: Receipt[] }) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-mono text-[11px] tracking-[0.25em] text-mute">ON-CHAIN RECEIPTS</h2>
        <span className="font-mono text-[11px] text-mute">{receipts.length}</span>
      </div>
      {receipts.length === 0 ? (
        <p className="mt-4 text-sm text-mute">Every clip this Agent ID buys gets a receipt here.</p>
      ) : (
        <ul className="scroll-thin mt-3 max-h-[340px] space-y-2 overflow-y-auto pr-1">
          {receipts.map((r) => (
            <li key={r.jobId} className="rise rounded-xl border border-line bg-black/30 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm">{r.prompt}</span>
                <span className={`shrink-0 rounded-md px-2 py-0.5 font-mono text-[10px] uppercase ${BADGE[r.status]}`}>
                  {r.status}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap justify-between gap-x-3 font-mono text-[11px] text-mute">
                <span>
                  {r.jobId} · {r.seconds}s {r.resolution}
                </span>
                <span className={r.status === "released" ? "text-white/80" : ""}>
                  {r.status === "released" ? `−${r.amount.toFixed(4)}` : "0.0000"} {TOKEN}
                </span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-white/35">
                {r.videoHash ? `video ${short(r.videoHash, 8, 6)}` : r.reason} · tx {short(r.settleTx)}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
