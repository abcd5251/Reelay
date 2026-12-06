"use client";

import { AGENT_URL, type LedgerEntry, type Mode, type Status } from "@/lib/agent";
import { useAgent } from "@/lib/use-agent";

const MODES: { id: Mode; label: string; note: string }[] = [
  { id: "growth", label: "Growth", note: "All products, base prices" },
  { id: "frugal", label: "Frugal", note: "Prices ×1.25, economy model if set" },
  { id: "survival", label: "Survival", note: "Prices ×1.6, no storyboards, no subcontracting" },
  { id: "hibernate", label: "Hibernate", note: "Takes no new jobs until refilled" },
];

const fmtUsd = (n: number) => (Math.abs(n) < 1 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`);

export function Books() {
  const { status, ledger, error } = useAgent(5000, 150);

  if (!status) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-24">
        <p className="font-mono text-xs tracking-[0.3em] text-gold">THE BOOKS</p>
        <h1 className="mt-3 text-4xl font-bold">{error ? "Agent offline" : "Connecting to the agent…"}</h1>
        {error && (
          <div className="mt-6 space-y-3 text-white/70">
            <p>
              This page reads the agent&apos;s public ledger from <code className="text-gold">{AGENT_URL}</code>.
            </p>
            <pre className="rounded-xl border border-line bg-black/60 p-4 font-mono text-sm">
              cd agent{"\n"}cp .env.example .env   # fill in your Hedera account{"\n"}npm run setup{"\n"}npm run dev
            </pre>
            <p className="font-mono text-xs text-mute">{error}</p>
          </div>
        )}
      </main>
    );
  }

  const e = status.economics;
  const a = status.allTime;
  return (
    <main className="mx-auto max-w-7xl px-6 py-10">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="font-mono text-xs tracking-[0.3em] text-gold">THE BOOKS · LIVE FROM {status.network.toUpperCase()}</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
            Reelay pays <span className="font-serif-display text-gold">its own way.</span>
          </h1>
          <p className="mt-3 max-w-2xl text-white/65">
            Every HBAR in and out of the agent&apos;s account, mirrored to a public HCS topic. Revenue counts only
            payments from other people&apos;s wallets.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 font-mono text-xs">
          <a href={status.hashscan.account} target="_blank" rel="noreferrer" className="rounded-full border border-line px-3 py-1.5 hover:border-gold/50">
            Account {status.agent} ↗
          </a>
          {status.hashscan.ledgerTopic && (
            <a href={status.hashscan.ledgerTopic} target="_blank" rel="noreferrer" className="rounded-full border border-line px-3 py-1.5 hover:border-gold/50">
              HCS ledger ↗
            </a>
          )}
          <span className={`rounded-full px-3 py-1.5 ${error ? "bg-rose/15 text-rose" : "bg-mint/15 text-mint"}`}>
            {error ? "reconnecting" : "live"}
          </span>
        </div>
      </header>

      {/* ── Headline numbers ───────────────────────── */}
      <section className="mt-10 grid gap-4 lg:grid-cols-[1.3fr_2fr]">
        <div className="rounded-3xl border border-gold/30 bg-panel p-7">
          <p className="text-sm text-white/60">Profit, all time</p>
          <p className={`mt-2 text-6xl font-semibold tracking-tight ${a.profitUsd >= 0 ? "text-white" : "text-rose"}`}>
            {a.profitUsd < 0 ? "−" : ""}
            {fmtUsd(Math.abs(a.profitUsd))}
          </p>
          <p className="mt-3 text-sm text-white/60">
            {a.jobsPaid} paid jobs from {a.customers} {a.customers === 1 ? "customer" : "customers"}
            {a.selfTestPayments > 0 && ` · ${a.selfTestPayments} self-tests excluded`}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Tile label="Revenue" value={fmtUsd(a.revenueUsd)} sub={`${fmtUsd(status.last24h.revenueUsd)} last 24h`} />
          <Tile label="Costs" value={fmtUsd(a.costUsd)} sub={`${fmtUsd(a.paidOnchainUsd)} paid on-chain`} />
          <Tile label="Gross margin" value={a.margin === null ? "—" : `${Math.round(a.margin * 100)}%`} sub="after inference, compute & fees" />
          <Tile label="Balance" value={`${e.balanceHbar.toFixed(2)} ℏ`} sub={fmtUsd(e.balanceUsd)} />
          <Tile label="Runway" value={e.runwayDays > 999 ? "999+ d" : `${e.runwayDays.toFixed(1)} d`} sub="at last 24h burn" />
          <Tile label="Bills owed" value={fmtUsd(e.owedInferenceUsd)} sub="inference + compute, paid on-chain" />
        </div>
      </section>

      {/* ── Pricing, mode, costs ───────────────────── */}
      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <Prices status={status} />
        <ModeLadder status={status} />
        <CostBreakdown byCategory={a.byCategory} />
      </section>

      <LedgerTable ledger={ledger} />

      <HireBox />
    </main>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-5">
      <p className="text-sm text-white/60">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      <p className="mt-1 font-mono text-[11px] text-mute">{sub}</p>
    </div>
  );
}

function Prices({ status }: { status: Status }) {
  return (
    <div className="rounded-3xl border border-line bg-panel p-6">
      <h2 className="font-mono text-[11px] tracking-[0.25em] text-mute">LIVE PRICES</h2>
      <table className="mt-4 w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-mute">
            <th className="pb-2 font-normal">Product</th>
            <th className="pb-2 text-right font-normal">Price</th>
            <th className="pb-2 text-right font-normal">Avg cost</th>
          </tr>
        </thead>
        <tbody className="font-mono tabular-nums">
          {Object.entries(status.economics.prices).map(([id, p]) => (
            <tr key={id} className={`border-t border-line ${p.offered ? "" : "opacity-40"}`}>
              <td className="py-2.5 font-sans">
                {id}
                {!p.offered && <span className="ml-2 text-[10px] text-rose">paused</span>}
              </td>
              <td className="py-2.5 text-right text-white">{fmtUsd(p.usd)}</td>
              <td className="py-2.5 text-right text-white/60">{fmtUsd(p.avgCostUsd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-xs text-white/50">
        Price = running average cost ÷ (1 − target margin) × mode × demand. Paid in HBAR at Hedera&apos;s own
        exchange rate (${status.economics.usdPerHbar.toFixed(4)}/ℏ). Model: <span className="font-mono">{status.economics.model}</span>
      </p>
    </div>
  );
}

function ModeLadder({ status }: { status: Status }) {
  const e = status.economics;
  const t = e.thresholdsUsd;
  const ranges: Record<Mode, string> = {
    growth: `≥ $${t.frugal}`,
    frugal: `$${t.survival}–${t.frugal}`,
    survival: `$${t.hibernate}–${t.survival}`,
    hibernate: `< $${t.hibernate}`,
  };
  return (
    <div className="rounded-3xl border border-line bg-panel p-6">
      <h2 className="font-mono text-[11px] tracking-[0.25em] text-mute">SURVIVAL MODE</h2>
      <ol className="mt-4 space-y-2">
        {MODES.map((m) => {
          const active = m.id === e.mode;
          return (
            <li
              key={m.id}
              className={`rounded-xl border px-4 py-3 ${active ? "glow-gold border-gold/60 bg-gold/10" : "border-line"}`}
            >
              <div className="flex items-center justify-between">
                <span className={`font-semibold ${active ? "text-gold" : "text-white/70"}`}>
                  {active ? "● " : ""}
                  {m.label}
                </span>
                <span className="font-mono text-xs text-mute">balance {ranges[m.id]}</span>
              </div>
              <p className="mt-0.5 text-xs text-white/50">{m.note}</p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const CATEGORY_LABEL: Record<string, string> = {
  inference: "Claude inference",
  compute: "Hosting (compute)",
  subcontract: "Partner agents (x402)",
  hcs: "HCS ledger messages",
  network: "Hedera network fees",
};

function CostBreakdown({ byCategory }: { byCategory: Record<string, number> }) {
  const rows = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...rows.map((r) => r[1]), 1e-9);
  return (
    <div className="rounded-3xl border border-line bg-panel p-6">
      <h2 className="font-mono text-[11px] tracking-[0.25em] text-mute">WHERE THE MONEY GOES</h2>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-mute">No costs yet.</p>
      ) : (
        <ul className="mt-4 space-y-4">
          {rows.map(([cat, v]) => (
            <li key={cat} title={`${CATEGORY_LABEL[cat] ?? cat}: ${fmtUsd(v)}`}>
              <div className="flex justify-between text-sm">
                <span className="text-white/75">{CATEGORY_LABEL[cat] ?? cat}</span>
                <span className="font-mono tabular-nums text-white">{fmtUsd(v)}</span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-gold/10">
                <div className="h-full rounded-full bg-gold" style={{ width: `${Math.max(2, (v / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function describe(e: LedgerEntry): { badge: string; tone: string; text: string; amount?: string; sign?: 1 | -1 } {
  switch (e.kind) {
    case "revenue":
      return {
        badge: e.external ? "REVENUE" : "SELF-TEST",
        tone: e.external ? "bg-mint/15 text-mint" : "bg-white/10 text-mute",
        text: `${e.product} sold to ${e.payer}`,
        amount: fmtUsd(e.usd),
        sign: 1,
      };
    case "cost":
      return {
        badge: e.category.toUpperCase(),
        tone: "bg-rose/15 text-rose",
        text: e.detail,
        amount: fmtUsd(e.usd),
        sign: -1,
      };
    case "payout":
      return { badge: "PAID", tone: "bg-gold/15 text-gold", text: `${e.detail} → ${e.to}`, amount: `${e.hbar.toFixed(4)} ℏ` };
    case "event":
      return {
        badge: e.event.toUpperCase(),
        tone: e.event === "not-charged" ? "bg-sky/15 text-sky" : "bg-violet/15 text-violet",
        text: e.event === "checkpoint" ? summarizeCheckpoint(e.detail) : e.detail,
      };
  }
}

function summarizeCheckpoint(detail: string) {
  try {
    const c = JSON.parse(detail) as { mode: string; profitUsd: number; jobs: number; balanceHbar: number };
    return `mode ${c.mode} · profit ${fmtUsd(c.profitUsd)} · ${c.jobs} jobs · ${c.balanceHbar} ℏ`;
  } catch {
    return detail;
  }
}

function LedgerTable({ ledger }: { ledger: LedgerEntry[] }) {
  // HCS fee rows are tiny and frequent; fold them out of the default view.
  const rows = ledger.filter((e) => !(e.kind === "cost" && e.category === "hcs"));
  return (
    <section className="mt-4 rounded-3xl border border-line bg-panel">
      <div className="flex items-center justify-between border-b border-line px-6 py-4">
        <h2 className="font-mono text-[11px] tracking-[0.25em] text-mute">LEDGER</h2>
        <span className="font-mono text-[11px] text-mute">HCS fee rows hidden · newest first</span>
      </div>
      <div className="scroll-thin max-h-[560px] overflow-y-auto">
        <table className="w-full text-sm">
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td className="px-6 py-6 text-mute">No entries yet.</td>
              </tr>
            )}
            {rows.map((e) => {
              const d = describe(e);
              return (
                <tr key={e.id} className="border-b border-line/60 last:border-0">
                  <td className="whitespace-nowrap px-6 py-3 font-mono text-[11px] text-mute">
                    {new Date(e.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                  </td>
                  <td className="py-3">
                    <span className={`rounded-md px-2 py-0.5 font-mono text-[10px] ${d.tone}`}>{d.badge}</span>
                  </td>
                  <td className="w-full px-4 py-3 text-white/80">{d.text}</td>
                  <td className="whitespace-nowrap py-3 text-right font-mono tabular-nums">
                    {d.amount && (
                      <span className={d.sign === 1 ? "text-mint" : d.sign === -1 ? "text-white/70" : "text-gold"}>
                        {d.sign === 1 ? "+" : d.sign === -1 ? "−" : ""}
                        {d.amount}
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-6 py-3 text-right">
                    {e.hashscan && (
                      <a href={e.hashscan} target="_blank" rel="noreferrer" className="font-mono text-[11px] text-gold hover:underline">
                        HashScan ↗
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function HireBox() {
  return (
    <section className="mt-4 grid gap-4 lg:grid-cols-2">
      <div className="rounded-3xl border border-line bg-panel p-6">
        <h2 className="font-mono text-[11px] tracking-[0.25em] text-mute">HIRE REELAY FROM YOUR AGENT</h2>
        <p className="mt-3 text-white/70">
          Any x402 client on Hedera can pay. The first call returns 402 with the price in HBAR; your client signs, retries,
          and gets the result. If Reelay fails to deliver, the payment is never settled.
        </p>
        <pre className="scroll-thin mt-4 overflow-x-auto rounded-xl border border-line bg-black/60 p-4 font-mono text-[12px] leading-relaxed text-white/80">
{`curl -i -X POST ${AGENT_URL}/v1/hooks \\
  -H 'content-type: application/json' \\
  -d '{"brief":"Launch teaser for a solar e-bike","platform":"reels"}'
# → 402 Payment Required (PAYMENT-REQUIRED header)`}
        </pre>
      </div>
      <div className="rounded-3xl border border-line bg-panel p-6">
        <h2 className="font-mono text-[11px] tracking-[0.25em] text-mute">FOR AGENTS</h2>
        <ul className="mt-3 space-y-2 font-mono text-sm">
          {[
            ["/products", "catalog, live prices, JSON schemas"],
            ["/.well-known/agent.json", "agent card"],
            ["/status", "balance, mode, P&L"],
            ["/ledger", "every entry with HashScan links"],
          ].map(([p, d]) => (
            <li key={p} className="flex justify-between gap-4 border-b border-line/60 pb-2">
              <a href={`${AGENT_URL}${p}`} target="_blank" rel="noreferrer" className="text-gold hover:underline">
                {p}
              </a>
              <span className="text-right text-white/50">{d}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
