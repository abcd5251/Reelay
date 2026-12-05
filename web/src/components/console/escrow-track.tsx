"use client";

import { useEffect, useState } from "react";
import { short } from "@/lib/reelay/hex";
import { TOKEN } from "@/lib/reelay/pricing";
import type { EscrowInfo, JobPhase } from "@/lib/reelay/types";

const ORDER: JobPhase[] = ["requesting", "payment_required", "signing", "escrowed", "generating", "delivered"];

const STEPS = [
  { key: "requesting", label: "Request", sub: "POST /v1/clips" },
  { key: "payment_required", label: "HTTP 402", sub: "price + escrow address" },
  { key: "signing", label: "Sign x402", sub: "agentic wallet" },
  { key: "escrowed", label: "Locked", sub: "Escrow.lock()" },
  { key: "generating", label: "Rendering", sub: "GPU provider" },
] as const;

export function EscrowTrack({
  phase,
  free,
  escrow,
  progress,
}: {
  phase: JobPhase;
  free: boolean;
  escrow?: EscrowInfo;
  progress?: { pct: number; stage: string };
}) {
  const end = phase === "delivered" || phase === "refunded";
  const rejected = phase === "rejected";
  const idx = end ? ORDER.length : rejected ? 2 : ORDER.indexOf(phase);

  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <h2 className="font-mono text-[11px] tracking-[0.25em] text-mute">ESCROW STATE MACHINE</h2>
      <ol className="relative mt-4 space-y-1">
        {STEPS.map((s, i) => {
          const skipped = free && (s.key === "payment_required" || s.key === "signing" || s.key === "escrowed");
          const done = idx > i || (end && !skipped);
          const active = idx === i && !end && !rejected;
          const failed = (phase === "refunded" && s.key === "generating") || (rejected && s.key === "signing");
          return (
            <li key={s.key} className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <span
                  className={`mt-1 grid size-5 place-items-center rounded-full border text-[10px] font-bold ${
                    skipped
                      ? "border-white/15 text-white/30"
                      : failed
                        ? "border-rose bg-rose/20 text-rose"
                        : active
                        ? "glow-bnb border-bnb bg-bnb text-ink"
                        : done
                          ? "border-mint bg-mint/20 text-mint"
                          : "border-white/15 text-white/30"
                  }`}
                >
                  {skipped ? "–" : failed ? "✕" : done ? "✓" : i + 1}
                </span>
                <span className="h-6 w-px bg-white/10" />
              </div>
              <div className={skipped ? "opacity-40" : ""}>
                <p className={`text-sm font-semibold ${active ? "text-bnb" : ""}`}>
                  {s.label}
                  {skipped && <span className="ml-2 font-mono text-[10px] text-lime">FREE CLIP · SKIPPED</span>}
                </p>
                <p className="font-mono text-[11px] text-mute">
                  {s.key === "generating" && progress && (active || phase === "refunded")
                    ? `${progress.stage} · ${progress.pct}%`
                    : s.sub}
                </p>
              </div>
            </li>
          );
        })}
        <li className="flex items-start gap-3">
          <span
            className={`mt-1 grid size-5 place-items-center rounded-full border text-[10px] font-bold ${
              phase === "delivered"
                ? "border-mint bg-mint text-ink"
                : phase === "refunded"
                  ? "border-sky bg-sky text-ink"
                  : "border-white/15 text-white/30"
            }`}
          >
            {phase === "delivered" ? "✓" : phase === "refunded" ? "↺" : 6}
          </span>
          <div>
            <p
              className={`text-sm font-semibold ${phase === "delivered" ? "text-mint" : phase === "refunded" ? "text-sky" : ""}`}
            >
              {phase === "refunded" ? "Refunded" : "Released"}
            </p>
            <p className="font-mono text-[11px] text-mute">
              {phase === "refunded" ? "money back to agent" : "videoHash on-chain → provider paid"}
            </p>
          </div>
        </li>
      </ol>

      {phase === "generating" && progress && (
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="shimmer h-full rounded-full transition-all" style={{ width: `${progress.pct}%` }} />
        </div>
      )}

      {escrow && <Vault escrow={escrow} phase={phase} />}
    </section>
  );
}

function Vault({ escrow, phase }: { escrow: EscrowInfo; phase: JobPhase }) {
  const [now, setNow] = useState<number | null>(null);
  const live = phase !== "delivered" && phase !== "refunded";

  useEffect(() => {
    if (!live) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [live]);

  const left = now === null ? null : Math.max(0, Math.ceil((escrow.deadline - now) / 1000));
  const state = phase === "delivered" ? "RELEASED" : phase === "refunded" ? "REFUNDED" : "LOCKED";
  const tone = state === "RELEASED" ? "text-mint" : state === "REFUNDED" ? "text-sky" : "text-bnb";

  return (
    <div className="mt-5 rounded-xl border border-line bg-black/40 p-4">
      <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.2em]">
        <span className="text-mute">VAULT · {escrow.jobId}</span>
        <span className={tone}>{state}</span>
      </div>
      <p className="mt-2 font-mono text-2xl font-bold">
        {escrow.amount.toFixed(4)} <span className="text-sm text-mute">{TOKEN}</span>
      </p>
      <div className="mt-2 flex justify-between font-mono text-[11px] text-mute">
        <span>lock tx {short(escrow.txHash)}</span>
        {live && left !== null && (
          <span className={left <= 5 ? "text-rose" : ""}>deadline in {left}s</span>
        )}
      </div>
    </div>
  );
}
