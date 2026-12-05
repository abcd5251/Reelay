"use client";

import { useEffect, useRef, useState } from "react";
import { runClipJob } from "@/lib/reelay/mock-client";
import { isFreeEligible, quoteFor, TOKEN } from "@/lib/reelay/pricing";
import { short } from "@/lib/reelay/hex";
import { useAgents } from "@/lib/reelay/store";
import type {
  ClipRequest,
  EscrowInfo,
  JobEvent,
  JobPhase,
  LogEntry,
  Outcome,
  Quote,
  Receipt,
  Resolution,
} from "@/lib/reelay/types";
import { AgentPanel } from "./agent-panel";
import { ClipPlayer } from "./clip-player";
import { EscrowTrack } from "./escrow-track";
import { HttpLog } from "./http-log";
import { Receipts } from "./receipts";

interface Job {
  req: ClipRequest;
  free: boolean;
  startedAt: number;
  phase: JobPhase;
  logs: LogEntry[];
  quote?: Quote;
  escrow?: EscrowInfo;
  progress?: { pct: number; stage: string };
  delivered?: { videoHash: string; settleTx: string };
  refunded?: { reason: string; refundTx: string };
  rejected?: string;
  receipt?: Receipt;
}

/** Only ever called from event handlers. */
const now = () => Date.now();

const PRESETS = [
  "Drone shot over a neon Taipei night market in the rain",
  "Product teaser: a golden coin spinning in zero gravity",
  "Robot barista pouring latte art, macro, slow motion",
];

const OUTCOMES: { key: Outcome; label: string; hint: string }[] = [
  { key: "deliver", label: "Deliver", hint: "video ready → release" },
  { key: "fail", label: "Fail", hint: "provider error → refund" },
  { key: "timeout", label: "Timeout", hint: "deadline passes → claimRefund" },
];

function reduce(job: Job, ev: JobEvent, logId: () => number): Job {
  switch (ev.type) {
    case "log":
      return {
        ...job,
        logs: [...job.logs, { id: logId(), at: now(), kind: ev.kind, title: ev.title, status: ev.status, body: ev.body }],
      };
    case "phase":
      return { ...job, phase: ev.phase };
    case "quote":
      return { ...job, quote: ev.quote };
    case "escrow":
      return { ...job, escrow: ev.escrow };
    case "progress":
      return { ...job, progress: { pct: ev.pct, stage: ev.stage } };
    case "delivered":
      return { ...job, phase: "delivered", delivered: { videoHash: ev.videoHash, settleTx: ev.settleTx } };
    case "refunded":
      return { ...job, phase: "refunded", refunded: { reason: ev.reason, refundTx: ev.refundTx } };
    case "rejected":
      return { ...job, rejected: ev.reason };
    case "receipt":
      return { ...job, receipt: ev.receipt };
  }
}

export function Console() {
  const store = useAgents();
  const [prompt, setPrompt] = useState(PRESETS[0]);
  const [seconds, setSeconds] = useState(5);
  const [resolution, setResolution] = useState<Resolution>("720p");
  const [outcome, setOutcome] = useState<Outcome>("deliver");
  const [queueDepth, setQueueDepth] = useState(5);
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const logSeq = useRef(0);

  // Simulated GPU queue: drifts every few seconds, which moves the surge price.
  useEffect(() => {
    const id = setInterval(() => {
      setQueueDepth((q) => Math.max(1, Math.min(12, q + Math.round(Math.random() * 4 - 2))));
    }, 3500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => () => abort.current?.abort(), []);

  const { agent } = store;
  if (!store.ready || !agent) {
    return <div className="mx-auto max-w-7xl px-6 py-20 font-mono text-sm text-mute">booting agent wallet…</div>;
  }

  const req: ClipRequest = { prompt: prompt.trim(), seconds, resolution };
  const free = isFreeEligible(req, agent.freeClipUsed);
  const preview = quoteFor(req, queueDepth);

  async function run() {
    if (!agent || !req.prompt) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setBusy(true);
    setJob({ req, free, startedAt: now(), phase: "requesting", logs: [] });
    try {
      for await (const ev of runClipJob(req, agent, { outcome, queueDepth, signal: ctrl.signal })) {
        setJob((j) => (j ? reduce(j, ev, () => ++logSeq.current) : j));
        if (ev.type === "receipt") store.applyReceipt(ev.receipt);
      }
    } catch (e) {
      if (!ctrl.signal.aborted) console.error(e);
    } finally {
      if (abort.current === ctrl) setBusy(false);
    }
  }

  function cancel() {
    abort.current?.abort();
    setBusy(false);
    setJob((j) => (j ? { ...j, phase: "idle", rejected: "Cancelled in the demo before settlement." } : j));
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs tracking-[0.3em] text-bnb">REELAY CONSOLE · DEMO MODE</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Buy a clip as an agent</h1>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-line px-4 py-2 font-mono text-xs text-mute">
          <span className="pulse-dot size-1.5 rounded-full bg-violet" />
          GPU queue <b className="text-white">{queueDepth}</b> · surge{" "}
          <b className={preview.surge > 1 ? "text-bnb" : "text-white"}>{preview.surge.toFixed(1)}×</b>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[300px_1fr_330px]">
        {/* ── Left: Agent ─────────────────────────── */}
        <div className="space-y-5">
          <AgentPanel
            agent={agent}
            agents={store.agents}
            busy={busy}
            onSelect={store.select}
            onAdd={() => store.addAgent(`agent-${store.agents.length + 1}`)}
            onLimit={(n) => store.update(agent.agentId, (a) => ({ ...a, dailyLimit: n }))}
            onReset={() => {
              setJob(null);
              store.reset();
            }}
          />
          <Receipts receipts={agent.receipts} />
        </div>

        {/* ── Center: request + trace ─────────────── */}
        <div className="min-w-0 space-y-5">
          <section className="rounded-2xl border border-bnb/30 bg-panel p-5 shadow-[0_0_60px_-30px_rgb(243_186_47/0.6)]">
            <label htmlFor="prompt" className="text-sm font-semibold">
              Tell Reelay what clip your agent needs
            </label>
            <textarea
              id="prompt"
              value={prompt}
              disabled={busy}
              onChange={(e) => setPrompt(e.target.value)}
              rows={2}
              className="mt-3 w-full resize-none rounded-xl border border-line bg-black/40 px-4 py-3 outline-none focus:border-bnb/60"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p}
                  disabled={busy}
                  onClick={() => setPrompt(p)}
                  className="rounded-full border border-line px-3 py-1 text-xs text-white/60 hover:border-bnb/40 hover:text-white disabled:opacity-40"
                >
                  {p.length > 34 ? p.slice(0, 32) + "…" : p}
                </button>
              ))}
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-3">
              <div>
                <p className="text-xs text-mute">Length · {seconds}s</p>
                <input
                  type="range"
                  min={3}
                  max={10}
                  value={seconds}
                  disabled={busy}
                  onChange={(e) => setSeconds(Number(e.target.value))}
                  className="mt-3 w-full accent-[#f3ba2f]"
                />
              </div>
              <div>
                <p className="text-xs text-mute">Resolution</p>
                <Segmented
                  value={resolution}
                  disabled={busy}
                  onChange={setResolution}
                  options={[
                    { key: "720p", label: "720p" },
                    { key: "1080p", label: "1080p" },
                  ]}
                />
              </div>
              <div>
                <p className="text-xs text-mute">Simulate provider</p>
                <Segmented
                  value={outcome}
                  disabled={busy}
                  onChange={setOutcome}
                  options={OUTCOMES.map((o) => ({ key: o.key, label: o.label }))}
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
              <div className="font-mono text-sm">
                {free ? (
                  <span className="text-lime">FREE · first clip for {agent.agentId}</span>
                ) : (
                  <span>
                    <span className="text-2xl font-bold text-white">{preview.total.toFixed(4)}</span>{" "}
                    <span className="text-mute">{TOKEN}</span>
                    <span className="ml-3 text-xs text-mute">
                      {seconds}s × {preview.perSecond} × {preview.surge.toFixed(1)} + 15% fee
                    </span>
                  </span>
                )}
                <p className="mt-1 text-xs text-mute">
                  {OUTCOMES.find((o) => o.key === outcome)?.hint} · price locks when the 402 is issued
                </p>
              </div>
              {busy ? (
                <button onClick={cancel} className="rounded-xl border border-line px-6 py-3 font-semibold hover:bg-white/5">
                  Cancel
                </button>
              ) : (
                <button
                  onClick={run}
                  disabled={!req.prompt}
                  className="glow-bnb rounded-xl bg-bnb px-6 py-3 font-semibold text-ink transition hover:brightness-110 disabled:opacity-40"
                >
                  Request clip →
                </button>
              )}
            </div>
          </section>

          <Result job={job} />

          <HttpLog logs={job?.logs ?? []} startedAt={job?.startedAt ?? 0} />
        </div>

        {/* ── Right: escrow ───────────────────────── */}
        <div className="space-y-5">
          <EscrowTrack
            phase={job?.phase ?? "idle"}
            free={job?.free ?? false}
            escrow={job?.escrow}
            progress={job?.progress}
          />
          <ProviderSplit quote={job?.quote} phase={job?.phase} />
        </div>
      </div>
    </main>
  );
}

function Result({ job }: { job: Job | null }) {
  if (!job) return null;
  if (job.delivered) {
    return (
      <section className="rise rounded-2xl border border-mint/40 bg-panel p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-mint">✓ Delivered · payment released</h3>
          <span className="font-mono text-[11px] text-mute">videoHash {short(job.delivered.videoHash, 10, 8)}</span>
        </div>
        <ClipPlayer prompt={job.req.prompt} seconds={job.req.seconds} jobId={job.receipt?.jobId ?? "clip"} />
        <p className="mt-2 font-mono text-[11px] text-mute">
          Demo renderer · a real deployment streams the provider&apos;s mp4 here.
        </p>
      </section>
    );
  }
  if (job.refunded) {
    return (
      <section className="rise rounded-2xl border border-sky/40 bg-panel p-5">
        <h3 className="font-semibold text-sky">↺ No clip, no pay · refunded</h3>
        <p className="mt-1 text-sm text-white/70">{job.refunded.reason}</p>
        <p className="mt-2 font-mono text-[11px] text-mute">refund tx {short(job.refunded.refundTx)}</p>
      </section>
    );
  }
  if (job.rejected) {
    return (
      <section className="rise rounded-2xl border border-rose/40 bg-panel p-5">
        <h3 className="font-semibold text-rose">✕ Not paid</h3>
        <p className="mt-1 text-sm text-white/70">{job.rejected}</p>
      </section>
    );
  }
  return null;
}

function ProviderSplit({ quote, phase }: { quote?: Quote; phase?: JobPhase }) {
  return (
    <section className="rounded-2xl border border-line bg-panel p-5">
      <h2 className="font-mono text-[11px] tracking-[0.25em] text-mute">WHERE THE MONEY GOES</h2>
      {quote ? (
        <dl className="mt-4 space-y-2 font-mono text-sm">
          <div className="flex justify-between">
            <dt className="text-white/60">GPU provider</dt>
            <dd>{quote.gpuCost.toFixed(4)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-white/60">Reelay fee 15%</dt>
            <dd className="text-bnb">{quote.fee.toFixed(4)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-2">
            <dt className="text-white/60">Agent pays</dt>
            <dd className="font-bold">
              {phase === "refunded" ? (
                <span className="text-sky">0.0000 (refunded)</span>
              ) : (
                `${quote.total.toFixed(4)} ${TOKEN}`
              )}
            </dd>
          </div>
        </dl>
      ) : (
        <p className="mt-4 text-sm text-mute">The split appears once the 402 quote is issued.</p>
      )}
    </section>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: { key: T; label: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="mt-2 flex rounded-xl border border-line bg-black/40 p-1">
      {options.map((o) => (
        <button
          key={o.key}
          disabled={disabled}
          onClick={() => onChange(o.key)}
          className={`flex-1 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
            value === o.key ? "bg-bnb text-ink" : "text-white/60 hover:text-white"
          } disabled:cursor-not-allowed`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
