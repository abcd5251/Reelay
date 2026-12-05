/**
 * Simulated Reelay backend + chain.
 *
 * `runClipJob` is the only seam the UI talks to. It yields the same JobEvents
 * a real client would derive from: the HTTP 402 handshake, the x402 payment,
 * the escrow contract's events and the job's status stream. Swap this module
 * for one that calls the real API and the console keeps working.
 */
import { randomHex, sha256Hex } from "./hex";
import { ESCROW_TTL_SECONDS, TOKEN, isFreeEligible, quoteFor } from "./pricing";
import type { AgentState, ClipRequest, JobEvent, Outcome, Receipt } from "./types";

export const NETWORK = "bsc-testnet";
export const CHAIN_ID = 97;
/** USDT on BNB Smart Chain testnet. */
export const USDT_ADDRESS = "0x337610d27c682E347C9cD60BD4b3b107C9d34dDd";
/** Placeholder until the escrow contract is deployed. */
export const ESCROW_ADDRESS = "0x2ee1a7c0ffee000000000000000000000000e5c4";

const API = "https://api.reelay.xyz";

export interface RunOptions {
  outcome: Outcome;
  queueDepth: number;
  signal: AbortSignal;
}

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const t = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(t);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}

const json = (v: unknown) => JSON.stringify(v, null, 2);
const units = (amount: number) => Math.round(amount * 1e6).toString(); // 6-decimals view

export async function* runClipJob(
  req: ClipRequest,
  agent: AgentState,
  { outcome, queueDepth, signal }: RunOptions,
): AsyncGenerator<JobEvent> {
  const jobId = "clip_" + randomHex(6).slice(2);
  const startedAt = Date.now();
  const free = isFreeEligible(req, agent.freeClipUsed);

  yield { type: "phase", phase: "requesting" };
  yield {
    type: "log",
    kind: "req",
    title: `POST ${API}/v1/clips`,
    body: json({
      headers: { "X-Agent-Id": agent.agentId },
      body: req,
    }),
  };
  await sleep(700, signal);

  // ── Free first clip: sponsored by Reelay, no payment round-trip ──────────
  if (free) {
    yield {
      type: "log",
      kind: "res",
      status: 202,
      title: "202 Accepted · free first clip for this Agent ID",
      body: json({ jobId, sponsored: true, status: "queued" }),
    };
    yield* generate(req, jobId, outcome, null, signal);
    const finishedOk = outcome === "deliver";
    const videoHash = finishedOk ? await sha256Hex(jobId + req.prompt) : undefined;
    const receipt: Receipt = {
      jobId,
      agentId: agent.agentId,
      prompt: req.prompt,
      seconds: req.seconds,
      resolution: req.resolution,
      amount: 0,
      status: finishedOk ? "free" : "refunded",
      settleTx: randomHex(32),
      videoHash,
      reason: finishedOk ? undefined : "free clip failed, credit kept",
      createdAt: startedAt,
    };
    if (finishedOk) {
      yield { type: "delivered", videoHash: videoHash!, settleTx: receipt.settleTx };
    } else {
      yield { type: "refunded", reason: "Free clip failed. The free credit is kept.", refundTx: receipt.settleTx };
    }
    yield { type: "receipt", receipt };
    return;
  }

  // ── 402: quote the price ────────────────────────────────────────────────
  const quote = quoteFor(req, queueDepth);
  yield { type: "quote", quote };
  yield { type: "phase", phase: "payment_required" };
  yield {
    type: "log",
    kind: "res",
    status: 402,
    title: `402 Payment Required · ${quote.total.toFixed(4)} ${TOKEN}`,
    body: json({
      x402Version: 1,
      error: "X-PAYMENT header is required",
      accepts: [
        {
          scheme: "exact",
          network: NETWORK,
          maxAmountRequired: units(quote.total),
          asset: USDT_ADDRESS,
          payTo: ESCROW_ADDRESS,
          resource: `${API}/v1/clips`,
          description: `${req.seconds}s ${req.resolution} clip, held in escrow until delivery`,
          mimeType: "video/mp4",
          maxTimeoutSeconds: ESCROW_TTL_SECONDS,
          extra: {
            jobId,
            escrow: true,
            surge: quote.surge,
            refundIf: ["failed", "deadline_passed"],
          },
        },
      ],
    }),
  };
  await sleep(600, signal);

  // ── Agent-side policy: daily spend limit per Agent ID ───────────────────
  const remaining = agent.dailyLimit - agent.spentToday;
  if (quote.total > remaining) {
    const reason = `Daily limit reached: ${remaining.toFixed(2)} ${TOKEN} left today, clip costs ${quote.total.toFixed(2)}.`;
    yield { type: "log", kind: "error", title: "Payment not signed · daily spend limit", body: reason };
    yield { type: "rejected", reason };
    yield { type: "phase", phase: "rejected" };
    return;
  }
  if (quote.total > agent.balance) {
    const reason = `Wallet has ${agent.balance.toFixed(2)} ${TOKEN}, clip costs ${quote.total.toFixed(2)}.`;
    yield { type: "log", kind: "error", title: "Payment not signed · insufficient balance", body: reason };
    yield { type: "rejected", reason };
    yield { type: "phase", phase: "rejected" };
    return;
  }

  // ── Sign x402 payment (EIP-3009 style authorization) ─────────────────────
  yield { type: "phase", phase: "signing" };
  yield {
    type: "log",
    kind: "info",
    title: "Agentic wallet signs payment authorization",
    body: json({
      from: agent.wallet,
      to: ESCROW_ADDRESS,
      value: units(quote.total),
      validBefore: Math.floor(startedAt / 1000) + ESCROW_TTL_SECONDS,
      nonce: randomHex(32),
    }),
  };
  await sleep(900, signal);
  const paymentHeader = btoa(
    JSON.stringify({ x402Version: 1, scheme: "exact", network: NETWORK, jobId, sig: randomHex(65) }),
  );
  yield {
    type: "log",
    kind: "req",
    title: `POST ${API}/v1/clips  (retry with payment)`,
    body: json({
      headers: {
        "X-Agent-Id": agent.agentId,
        "X-PAYMENT": paymentHeader.slice(0, 64) + "…",
      },
    }),
  };
  await sleep(800, signal);

  // ── Facilitator settles into escrow ─────────────────────────────────────
  const escrowTx = randomHex(32);
  const deadline = Date.now() + ESCROW_TTL_SECONDS * 1000;
  yield {
    type: "log",
    kind: "chain",
    title: `Escrow.lock(${jobId}) · ${quote.total.toFixed(4)} ${TOKEN}`,
    body: json({ tx: escrowTx, event: "Locked", agentId: agent.agentId, deadline: new Date(deadline).toISOString() }),
  };
  yield { type: "escrow", escrow: { jobId, amount: quote.total, txHash: escrowTx, deadline } };
  yield { type: "phase", phase: "escrowed" };
  yield {
    type: "log",
    kind: "res",
    status: 202,
    title: "202 Accepted · funds locked, job queued",
    body: json({ jobId, status: "queued", poll: `${API}/v1/clips/${jobId}` }),
  };
  await sleep(500, signal);

  const finished = yield* generate(req, jobId, outcome, deadline, signal);

  if (finished) {
    const videoHash = await sha256Hex(jobId + req.prompt);
    const settleTx = randomHex(32);
    yield {
      type: "log",
      kind: "chain",
      title: `Escrow.release(${jobId}, videoHash)`,
      body: json({
        tx: settleTx,
        event: "Released",
        videoHash,
        toProvider: (quote.gpuCost).toFixed(4),
        toProtocol: quote.fee.toFixed(4),
      }),
    };
    yield { type: "delivered", videoHash, settleTx };
    yield {
      type: "receipt",
      receipt: {
        jobId,
        agentId: agent.agentId,
        prompt: req.prompt,
        seconds: req.seconds,
        resolution: req.resolution,
        amount: quote.total,
        status: "released",
        escrowTx,
        settleTx,
        videoHash,
        createdAt: startedAt,
      },
    };
    return;
  }

  const reason =
    outcome === "timeout"
      ? "Deadline passed with no video. Anyone can call claimRefund()."
      : "Video model returned an error. Provider called refund().";
  const refundTx = randomHex(32);
  yield {
    type: "log",
    kind: "chain",
    title: outcome === "timeout" ? `Escrow.claimRefund(${jobId})` : `Escrow.refund(${jobId})`,
    body: json({ tx: refundTx, event: "Refunded", to: agent.wallet, amount: quote.total.toFixed(4) }),
  };
  yield { type: "refunded", reason, refundTx };
  yield {
    type: "receipt",
    receipt: {
      jobId,
      agentId: agent.agentId,
      prompt: req.prompt,
      seconds: req.seconds,
      resolution: req.resolution,
      amount: quote.total,
      status: "refunded",
      escrowTx,
      settleTx: refundTx,
      reason,
      createdAt: startedAt,
    },
  };
}

const STAGES = ["queued on GPU", "encoding prompt", "diffusing frames", "upscaling", "muxing mp4"];

/** Returns true when the clip was produced. */
async function* generate(
  req: ClipRequest,
  jobId: string,
  outcome: Outcome,
  deadline: number | null,
  signal: AbortSignal,
): AsyncGenerator<JobEvent, boolean> {
  yield { type: "phase", phase: "generating" };
  const stopAt = outcome === "fail" ? 55 : outcome === "timeout" ? 72 : 100;
  const tick = 220 + req.seconds * 25;

  for (let pct = 0; pct <= stopAt; pct += 4) {
    const stage = STAGES[Math.min(STAGES.length - 1, Math.floor((pct / 100) * STAGES.length))];
    yield { type: "progress", pct, stage };
    await sleep(tick, signal);
  }

  if (outcome === "deliver") {
    yield { type: "progress", pct: 100, stage: "done" };
    yield {
      type: "log",
      kind: "ok",
      title: `GET /v1/clips/${jobId} → 200 · video ready`,
      body: json({ jobId, status: "delivered", mime: "video/mp4", seconds: req.seconds }),
    };
    return true;
  }

  if (outcome === "fail") {
    yield {
      type: "log",
      kind: "error",
      title: `GET /v1/clips/${jobId} → status: failed`,
      body: json({ jobId, status: "failed", error: "model_error: NSFW filter tripped at frame 41" }),
    };
    return false;
  }

  // timeout: the job hangs; wait out the escrow deadline
  yield { type: "progress", pct: stopAt, stage: "stalled · provider not responding" };
  yield {
    type: "log",
    kind: "error",
    title: `GET /v1/clips/${jobId} → status: rendering (stalled)`,
    body: "No progress from provider. Waiting for escrow deadline…",
  };
  if (deadline) await sleep(Math.max(0, deadline - Date.now()) + 300, signal);
  else await sleep(3000, signal);
  return false;
}
