"use client";

import { short } from "@/lib/reelay/hex";
import { FREE_CLIP_MAX_SECONDS, TOKEN } from "@/lib/reelay/pricing";
import type { AgentState } from "@/lib/reelay/types";

export function AgentPanel({
  agent,
  agents,
  busy,
  onSelect,
  onAdd,
  onLimit,
  onReset,
}: {
  agent: AgentState;
  agents: AgentState[];
  busy: boolean;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onLimit: (n: number) => void;
  onReset: () => void;
}) {
  const used = Math.min(1, agent.spentToday / Math.max(agent.dailyLimit, 0.0001));
  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-mono text-[11px] tracking-[0.25em] text-mute">AGENT ID</h2>
        <button
          onClick={onAdd}
          disabled={busy}
          className="rounded-lg border border-line px-2.5 py-1 text-xs text-white/80 hover:bg-white/5 disabled:opacity-40"
        >
          + New Agent ID
        </button>
      </div>

      <select
        value={agent.agentId}
        disabled={busy}
        onChange={(e) => onSelect(e.target.value)}
        className="mt-3 w-full rounded-xl border border-line bg-black/40 px-3 py-2.5 font-mono text-sm outline-none focus:border-bnb/60"
      >
        {agents.map((a) => (
          <option key={a.agentId} value={a.agentId}>
            {a.label} · {a.agentId}
          </option>
        ))}
      </select>

      <dl className="mt-4 space-y-2.5 text-sm">
        <Row k="Agentic wallet" v={<span className="font-mono">{short(agent.wallet)}</span>} />
        <Row k="Balance" v={<span className="font-mono text-white">{agent.balance.toFixed(2)} {TOKEN}</span>} />
        <Row
          k="Free first clip"
          v={
            agent.freeClipUsed ? (
              <span className="text-mute">used</span>
            ) : (
              <span className="whitespace-nowrap rounded-md bg-lime/15 px-2 py-0.5 font-mono text-xs text-lime">
                READY · ≤{FREE_CLIP_MAX_SECONDS}s 720p
              </span>
            )
          }
        />
      </dl>

      <div className="mt-5">
        <div className="flex items-center justify-between text-sm">
          <span className="text-white/60">Daily spend limit</span>
          <label className="flex items-center gap-1.5 font-mono text-xs text-mute">
            <input
              type="number"
              min={0}
              step={0.5}
              value={agent.dailyLimit}
              disabled={busy}
              onChange={(e) => onLimit(Math.max(0, Number(e.target.value) || 0))}
              className="w-16 rounded-md border border-line bg-black/40 px-1.5 py-0.5 text-right text-sm text-white outline-none focus:border-bnb/60"
              aria-label="Daily spend limit"
            />
            {TOKEN}
          </label>
        </div>
        <p className="mt-2 font-mono text-xs text-mute">
          spent today <span className="text-white">{agent.spentToday.toFixed(2)}</span> ·{" "}
          {Math.max(0, agent.dailyLimit - agent.spentToday).toFixed(2)} left
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-all ${used > 0.85 ? "bg-rose" : "bg-bnb"}`}
            style={{ width: `${used * 100}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-mute">Enforced before the agent signs. Resets at 00:00 UTC.</p>
      </div>

      <button
        onClick={onReset}
        disabled={busy}
        className="mt-5 w-full rounded-lg py-1.5 text-xs text-mute hover:text-white disabled:opacity-40"
      >
        Reset demo data
      </button>
    </section>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-white/60">{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}
