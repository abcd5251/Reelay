/**
 * Revenue and cost ledger.
 *
 * Every entry is appended to data/ledger.jsonl and mirrored to the agent's HCS
 * topic, so anyone can audit the books on HashScan. Network fees for the HCS
 * messages themselves are booked locally and rolled into periodic checkpoints
 * (publishing each fee as its own message would never terminate).
 */
import fs from "node:fs";
import path from "node:path";
import { env } from "./config.js";
import { mirrorTxId, submitToTopic, usdPerHbar } from "./hedera.js";

export type CostCategory = "inference" | "network" | "hcs" | "subcontract";

export type Entry =
  | {
      kind: "revenue";
      id: string;
      at: string;
      product: string;
      asset: string;
      amount: string; // smallest units (tinybars or token units)
      usd: number;
      payer: string;
      /** Payments from the builder's own wallets are booked but excluded from revenue. */
      external: boolean;
      txId: string;
    }
  | {
      kind: "cost";
      id: string;
      at: string;
      category: CostCategory;
      usd: number;
      hbar?: number;
      txId?: string;
      onchain: boolean;
      detail: string;
      jobId?: string;
    }
  | {
      /**
       * On-chain settlement of a cost already booked (e.g. paying the accrued
       * inference bill). Moves money, does not change profit.
       */
      kind: "payout";
      id: string;
      at: string;
      category: CostCategory;
      usd: number;
      hbar: number;
      to: string;
      txId: string;
      detail: string;
    }
  | {
      kind: "event";
      id: string;
      at: string;
      event: string;
      detail: string;
    };

type NewEntry = Entry extends infer E ? (E extends Entry ? Omit<E, "id" | "at"> : never) : never;

const FILE = path.resolve("data/ledger.jsonl");
fs.mkdirSync(path.dirname(FILE), { recursive: true });

const entries: Entry[] = fs.existsSync(FILE)
  ? fs
      .readFileSync(FILE, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((l) => JSON.parse(l) as Entry)
  : [];

let seq = entries.length;
const nextId = () => `L${String(++seq).padStart(6, "0")}`;

/** Messages waiting to be written to HCS, sent one at a time in order. */
const outbox: Entry[] = [];
let draining = false;

export function record(e: NewEntry, opts: { publish?: boolean } = {}): Entry {
  const entry = { ...e, id: nextId(), at: new Date().toISOString() } as Entry;
  entries.push(entry);
  fs.appendFileSync(FILE, JSON.stringify(entry) + "\n");
  if (opts.publish !== false) {
    outbox.push(entry);
    void drain();
  }
  return entry;
}

function compact(e: Entry): string {
  // HCS messages are capped at 1024 bytes per chunk; keep entries terse.
  const trimmed: Entry =
    e.kind === "event"
      ? { ...e, detail: e.detail.slice(0, 300) }
      : e.kind === "revenue"
        ? e
        : { ...e, detail: e.detail.slice(0, 160) };
  return JSON.stringify({ v: 1, agent: env.AGENT_ACCOUNT_ID, ...trimmed });
}

async function drain() {
  if (draining || !env.LEDGER_TOPIC_ID) return;
  draining = true;
  try {
    while (outbox.length) {
      const e = outbox[0];
      try {
        const r = await submitToTopic(env.LEDGER_TOPIC_ID, compact(e));
        const rate = await usdPerHbar();
        record(
          {
            kind: "cost",
            category: "hcs",
            usd: r.feeHbar * rate,
            hbar: r.feeHbar,
            txId: r.txId,
            onchain: true,
            detail: `HCS ledger message for ${e.id}`,
          },
          { publish: false },
        );
        outbox.shift();
      } catch (err) {
        console.error("[ledger] HCS publish failed, will retry:", (err as Error).message);
        await new Promise((r) => setTimeout(r, 5000));
      }
    }
  } finally {
    draining = false;
  }
}

export function all(): readonly Entry[] {
  return entries;
}

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const round = (n: number) => Math.round(n * 1e6) / 1e6;

export function summary(sinceMs = 0) {
  const inWindow = entries.filter((e) => Date.parse(e.at) >= sinceMs);
  const rev = inWindow.filter((e): e is Extract<Entry, { kind: "revenue" }> => e.kind === "revenue");
  const cost = inWindow.filter((e): e is Extract<Entry, { kind: "cost" }> => e.kind === "cost");
  const external = rev.filter((r) => r.external);

  const byCategory: Record<string, number> = {};
  for (const c of cost) byCategory[c.category] = round((byCategory[c.category] ?? 0) + c.usd);
  const byProduct: Record<string, { count: number; usd: number }> = {};
  for (const r of external) {
    const p = (byProduct[r.product] ??= { count: 0, usd: 0 });
    p.count++;
    p.usd = round(p.usd + r.usd);
  }

  const revenueUsd = round(sum(external.map((r) => r.usd)));
  const costUsd = round(sum(cost.map((c) => c.usd)));
  return {
    revenueUsd,
    costUsd,
    profitUsd: round(revenueUsd - costUsd),
    margin: revenueUsd > 0 ? round((revenueUsd - costUsd) / revenueUsd) : null,
    jobsPaid: external.length,
    selfTestPayments: rev.length - external.length,
    customers: new Set(external.map((r) => r.payer)).size,
    /** Money that actually left the agent's Hedera account: fees, subcontracts and payouts. */
    paidOnchainUsd: round(
      sum(cost.filter((c) => c.onchain).map((c) => c.usd)) +
        sum(inWindow.filter((e) => e.kind === "payout").map((e) => (e as { usd: number }).usd)),
    ),
    byCategory,
    byProduct,
  };
}

/** Cost booked but not yet paid on-chain (inference the agent still owes). */
export function unpaidInferenceUsd(): number {
  let owed = 0;
  for (const e of entries) {
    if (e.kind === "cost" && e.category === "inference") owed += e.usd;
    if (e.kind === "payout" && e.category === "inference") owed -= e.usd;
  }
  return Math.max(0, round(owed));
}

export function hashscanTx(txId: string, base: string) {
  return `${base}/transaction/${mirrorTxId(txId)}`;
}
