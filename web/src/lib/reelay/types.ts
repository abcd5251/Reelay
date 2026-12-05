export type Resolution = "720p" | "1080p";

/** What the (simulated) video provider will do with the job. */
export type Outcome = "deliver" | "fail" | "timeout";

export type JobPhase =
  | "idle"
  | "requesting"
  | "payment_required"
  | "signing"
  | "escrowed"
  | "generating"
  | "delivered"
  | "refunded"
  | "rejected";

export interface ClipRequest {
  prompt: string;
  seconds: number;
  resolution: Resolution;
}

export interface Quote {
  perSecond: number;
  surge: number;
  queueDepth: number;
  gpuCost: number;
  fee: number;
  total: number;
}

export type LogKind = "req" | "res" | "chain" | "info" | "error" | "ok";

export interface LogEntry {
  id: number;
  at: number;
  kind: LogKind;
  title: string;
  status?: number;
  body?: string;
}

export type ReceiptStatus = "released" | "refunded" | "free";

export interface Receipt {
  jobId: string;
  agentId: string;
  prompt: string;
  seconds: number;
  resolution: Resolution;
  amount: number;
  status: ReceiptStatus;
  escrowTx?: string;
  settleTx: string;
  videoHash?: string;
  reason?: string;
  createdAt: number;
}

export interface AgentState {
  agentId: string;
  wallet: string;
  label: string;
  balance: number;
  freeClipUsed: boolean;
  dailyLimit: number;
  spentToday: number;
  day: string;
  receipts: Receipt[];
}

export interface EscrowInfo {
  jobId: string;
  amount: number;
  txHash: string;
  deadline: number;
}

export type JobEvent =
  | { type: "log"; kind: LogKind; title: string; status?: number; body?: string }
  | { type: "phase"; phase: JobPhase }
  | { type: "quote"; quote: Quote }
  | { type: "escrow"; escrow: EscrowInfo }
  | { type: "progress"; pct: number; stage: string }
  | { type: "delivered"; videoHash: string; settleTx: string }
  | { type: "refunded"; reason: string; refundTx: string }
  | { type: "rejected"; reason: string }
  | { type: "receipt"; receipt: Receipt };
