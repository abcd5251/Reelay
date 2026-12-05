"use client";

import { useEffect, useRef } from "react";
import type { LogEntry, LogKind } from "@/lib/reelay/types";

const TAG: Record<LogKind, { label: string; cls: string }> = {
  req: { label: "→ REQ", cls: "text-sky" },
  res: { label: "← RES", cls: "text-bnb" },
  chain: { label: "⛓ BSC", cls: "text-lime" },
  info: { label: "✎ SIGN", cls: "text-violet" },
  error: { label: "✕ ERR", cls: "text-rose" },
  ok: { label: "✓ OK", cls: "text-mint" },
};

export function HttpLog({ logs, startedAt }: { logs: LogEntry[]; startedAt: number }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [logs.length]);

  return (
    <section className="flex min-h-0 flex-col rounded-2xl border border-line bg-black/70">
      <header className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <span className="size-2.5 rounded-full bg-rose/70" />
        <span className="size-2.5 rounded-full bg-bnb/70" />
        <span className="size-2.5 rounded-full bg-mint/70" />
        <span className="ml-3 font-mono text-[11px] tracking-[0.2em] text-mute">X402 · HTTP + CHAIN TRACE</span>
      </header>
      <div ref={box} className="scroll-thin h-[420px] overflow-y-auto p-4 font-mono text-[12.5px] leading-relaxed">
        {logs.length === 0 && (
          <p className="text-mute">
            <span className="text-bnb">$</span> waiting for a request…<span className="pulse-dot">▍</span>
          </p>
        )}
        {logs.map((l) => (
          <div key={l.id} className="rise mb-3">
            <div className="flex gap-3">
              <span className="w-14 shrink-0 text-white/30">+{((l.at - startedAt) / 1000).toFixed(1)}s</span>
              <span className={`w-14 shrink-0 font-semibold ${TAG[l.kind].cls}`}>{TAG[l.kind].label}</span>
              <span className="text-white/90">{l.title}</span>
            </div>
            {l.body && (
              <pre className="ml-[8.5rem] mt-1 whitespace-pre-wrap break-all rounded-lg border border-line bg-white/[0.02] p-2.5 text-[11.5px] text-white/55">
                {l.body}
              </pre>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
