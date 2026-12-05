/** Client for the Reelay agent's public, free endpoints (agent/src/server.ts). */

export const AGENT_URL = process.env.NEXT_PUBLIC_AGENT_URL ?? "http://localhost:8787";

export type Mode = "growth" | "frugal" | "survival" | "hibernate";

export interface Summary {
  revenueUsd: number;
  costUsd: number;
  profitUsd: number;
  margin: number | null;
  jobsPaid: number;
  selfTestPayments: number;
  customers: number;
  paidOnchainUsd: number;
  byCategory: Record<string, number>;
  byProduct: Record<string, { count: number; usd: number }>;
}

export interface Status {
  agent: string;
  network: string;
  hashscan: { account: string; ledgerTopic: string | null };
  economics: {
    mode: Mode;
    model: string;
    balanceHbar: number;
    balanceUsd: number;
    usdPerHbar: number;
    inFlight: number;
    runwayDays: number;
    owedInferenceUsd: number;
    thresholdsUsd: { frugal: number; survival: number; hibernate: number };
    prices: Record<string, { usd: number; avgCostUsd: number; offered: boolean }>;
    updatedAt: number;
  };
  allTime: Summary;
  last24h: Summary;
}

export type LedgerEntry = { id: string; at: string; hashscan?: string } & (
  | {
      kind: "revenue";
      product: string;
      asset: string;
      amount: string;
      usd: number;
      payer: string;
      external: boolean;
      txId: string;
    }
  | {
      kind: "cost";
      category: string;
      usd: number;
      hbar?: number;
      txId?: string;
      onchain: boolean;
      detail: string;
    }
  | { kind: "payout"; category: string; usd: number; hbar: number; to: string; txId: string; detail: string }
  | { kind: "event"; event: string; detail: string }
);

export interface ProductInfo {
  id: string;
  name: string;
  description: string;
  endpoint: string;
  priceUsd: number;
  offered: boolean;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${AGENT_URL}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

export const agentApi = {
  status: () => get<Status>("/status"),
  ledger: (limit = 100) => get<LedgerEntry[]>(`/ledger?limit=${limit}`),
  products: () => get<ProductInfo[]>("/products"),
};

export const usd = (n: number, d = 4) => `$${n.toFixed(d)}`;
