/**
 * Offline end-to-end test: no HBAR, no Anthropic key needed.
 *
 *   npm run test:e2e
 *
 * Runs the real agent against a fake x402 facilitator and a fake Claude API,
 * and pays it with the real x402 Hedera client (real signed transactions that
 * are never submitted). Checks the whole money path:
 *
 *   402 quote → signed payment → delivery → settlement → revenue in the ledger
 *   failed delivery → settlement cancelled → buyer not charged
 *   self-payment → booked, never counted as revenue
 *
 * Reads the agent account's balance and the HBAR rate from the public testnet
 * mirror node, so it needs internet.
 */
import { serve } from "@hono/node-server";
import { PrivateKey } from "@hiero-ledger/sdk";
import { decodePaymentRequiredHeader } from "@x402/core/http";
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { createClientHederaSigner } from "@x402/hedera";
import { ExactHederaScheme } from "@x402/hedera/exact/client";
import { Hono } from "hono";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const AGENT = "0.0.1234"; // any existing testnet account: only its balance is read
const FEE_PAYER = "0.0.9185802";
const EXTERNAL_BUYER = "0.0.7001";
const SELF_BUYER = "0.0.7002";
const [FAC_PORT, LLM_PORT, AGENT_PORT] = [18401, 18402, 18403];
const BASE = `http://localhost:${AGENT_PORT}`;

let failures = 0;
const check = (ok: boolean, what: string, extra?: unknown) => {
  console.log(`${ok ? "  ✓" : "  ✗"} ${what}${!ok && extra !== undefined ? `\n      ${JSON.stringify(extra)}` : ""}`);
  if (!ok) failures++;
};

// ── fake facilitator ───────────────────────────────────────────────────────
const settled: string[] = [];
const fac = new Hono();
fac.get("/supported", (c) =>
  c.json({
    kinds: [{ x402Version: 2, scheme: "exact", network: "hedera:testnet", extra: { feePayer: FEE_PAYER } }],
    extensions: ["bazaar"],
    signers: { "hedera:*": [FEE_PAYER] },
  }),
);
const payerOf = (body: { paymentPayload?: { payload?: { payer?: string } } }) => body.paymentPayload?.payload?.payer;
let lastPayer = EXTERNAL_BUYER;
fac.post("/verify", async (c) => {
  const body = await c.req.json();
  return c.json({ isValid: true, payer: payerOf(body) ?? lastPayer });
});
fac.post("/settle", async (c) => {
  const body = await c.req.json();
  const tx = `${FEE_PAYER}@${1_700_000_000 + settled.length}.000000001`;
  settled.push(tx);
  return c.json({ success: true, transaction: tx, network: "hedera:testnet", payer: payerOf(body) ?? lastPayer });
});
const facServer = serve({ fetch: fac.fetch, port: FAC_PORT });

// ── fake Claude ────────────────────────────────────────────────────────────
const HOOKS = {
  hooks: Array.from({ length: 5 }, (_, i) => ({
    line: `Hook ${i + 1}`,
    visual: "Neon street, bike lights streak past",
    angle: "curiosity",
  })),
};
const llm = new Hono();
llm.post("/v1/messages", async (c) => {
  const raw = await c.req.text();
  const fail = raw.includes("FORCE_FAIL");
  return c.json({
    id: "msg_test",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-5",
    content: [{ type: "text", text: fail ? '{"not":"the schema"}' : JSON.stringify(HOOKS) }],
    stop_reason: "end_turn",
    stop_sequence: null,
    usage: { input_tokens: 420, output_tokens: 680, cache_read_input_tokens: 0, cache_creation_input_tokens: 300 },
  });
});
const llmServer = serve({ fetch: llm.fetch, port: LLM_PORT });

// ── the real agent ─────────────────────────────────────────────────────────
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "reelay-e2e-"));
const agent = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], {
  cwd: path.resolve(import.meta.dirname, ".."),
  env: {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    HEDERA_NETWORK: "testnet",
    AGENT_ACCOUNT_ID: AGENT,
    AGENT_PRIVATE_KEY: PrivateKey.generateED25519().toStringDer(),
    FACILITATOR_URL: `http://localhost:${FAC_PORT}`,
    ANTHROPIC_BASE_URL: `http://localhost:${LLM_PORT}`,
    ANTHROPIC_API_KEY: "test",
    SELF_WALLETS: SELF_BUYER,
    DATA_DIR: dataDir,
    PORT: String(AGENT_PORT),
    PUBLIC_URL: BASE,
    DOTENV_CONFIG_PATH: "/nonexistent", // ignore any real .env
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let agentLog = "";
agent.stdout.on("data", (d) => (agentLog += d));
agent.stderr.on("data", (d) => (agentLog += d));

const stop = (code: number) => {
  agent.kill("SIGKILL");
  facServer.close();
  llmServer.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
  process.exit(code);
};

for (let i = 0; i < 60; i++) {
  if (await fetch(`${BASE}/status`).then((r) => r.ok).catch(() => false)) break;
  await new Promise((r) => setTimeout(r, 500));
  if (i === 59) {
    console.error("agent did not start:\n" + agentLog);
    stop(1);
  }
}

function buyer(account: string) {
  const signer = createClientHederaSigner(account, PrivateKey.generateED25519(), { network: "hedera:testnet" });
  return wrapFetchWithPaymentFromConfig(fetch, {
    schemes: [{ network: "hedera:testnet", client: new ExactHederaScheme(signer) }],
    spendControls: { allowedAssets: [{ network: "hedera:testnet", asset: "0.0.0", maxAmountPerPayment: "2000000000" }] },
  });
}
const post = (f: typeof fetch, product: string, body: unknown) =>
  f(`${BASE}/v1/${product}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const brief = { brief: "15-second teaser for a solar e-bike, neon night city", platform: "reels" };

try {
  console.log("\nGuards (before any payment)");
  check((await post(fetch, "nope", brief)).status === 404, "unknown product → 404");
  check((await post(fetch, "hooks", { brief: "short" })).status === 400, "invalid brief → 400");

  console.log("\nQuote");
  const q = await post(fetch, "hooks", brief);
  const header = q.headers.get("PAYMENT-REQUIRED");
  check(q.status === 402 && !!header, "no payment → 402 with PAYMENT-REQUIRED");
  const req = decodePaymentRequiredHeader(header!);
  const a = req.accepts[0];
  check(a.network === "hedera:testnet" && a.asset === "0.0.0" && a.payTo === AGENT, "HBAR to the agent's own account", a);
  check(Number(a.amount) > 0, `live price: ${(Number(a.amount) / 1e8).toFixed(4)} HBAR`);
  check(!!req.extensions?.bazaar, "declares Bazaar discovery metadata");

  console.log("\nPaid job from another team's agent");
  lastPayer = EXTERNAL_BUYER;
  const ok = await post(buyer(EXTERNAL_BUYER), "hooks", brief);
  const okBody = (await ok.json()) as { output?: { hooks?: unknown[] } };
  check(ok.status === 200 && okBody.output?.hooks?.length === 5, "delivered 5 hooks", okBody);
  check(!!ok.headers.get("PAYMENT-RESPONSE"), "PAYMENT-RESPONSE header returned");
  check(settled.length === 1, "payment settled once");

  console.log("\nFailed delivery");
  const before = settled.length;
  const bad = await post(buyer(EXTERNAL_BUYER), "hooks", { ...brief, brief: "FORCE_FAIL this job please" });
  const badBody = (await bad.json()) as { charged?: boolean };
  check(bad.status === 502 && badBody.charged === false, "502 with charged:false", badBody);
  check(settled.length === before, "settlement NOT called: buyer keeps their money");

  console.log("\nSelf-test payment");
  lastPayer = SELF_BUYER;
  const self = await post(buyer(SELF_BUYER), "hooks", brief);
  check(self.status === 200, "delivered");

  await new Promise((r) => setTimeout(r, 1500)); // let settle hooks finish

  console.log("\nBooks");
  const ledger = (await (await fetch(`${BASE}/ledger`)).json()) as Array<Record<string, unknown>>;
  const revenue = ledger.filter((e) => e.kind === "revenue");
  check(revenue.length === 2, "two settled payments booked", revenue);
  check(
    revenue.some((e) => e.payer === EXTERNAL_BUYER && e.external === true),
    "external buyer counted as revenue",
  );
  check(revenue.some((e) => e.payer === SELF_BUYER && e.external === false), "self-payment NOT counted as revenue");
  check(ledger.some((e) => e.kind === "event" && e.event === "not-charged"), "failed job logged as not-charged");
  const inference = ledger.filter((e) => e.kind === "cost" && e.category === "inference");
  check(inference.length === 3, "inference cost booked for every Claude call, failed one included", inference);
  check(
    revenue.every((e) => typeof e.hashscan === "string" && (e.hashscan as string).includes("/transaction/")),
    "every payment links to HashScan",
  );

  const status = (await (await fetch(`${BASE}/status`)).json()) as {
    allTime: { revenueUsd: number; costUsd: number; profitUsd: number; customers: number; selfTestPayments: number };
    economics: { owedInferenceUsd: number };
  };
  const s = status.allTime;
  const ext = revenue.find((e) => e.external) as { usd: number };
  check(Math.abs(s.revenueUsd - ext.usd) < 1e-6, `revenue = external only ($${s.revenueUsd})`);
  check(s.customers === 1 && s.selfTestPayments === 1, "1 customer, 1 self-test");
  check(
    Math.abs(s.profitUsd - (s.revenueUsd - s.costUsd)) < 1e-6,
    `books add up: $${s.revenueUsd} revenue − $${s.costUsd} cost = $${s.profitUsd}`,
  );
  const after = decodePaymentRequiredHeader((await post(fetch, "hooks", brief)).headers.get("PAYMENT-REQUIRED")!);
  check(
    Number(after.accepts[0].amount) > Number(a.amount),
    `price adapted to real cost and the failed attempt: ${(Number(a.amount) / 1e8).toFixed(4)} -> ${(
      Number(after.accepts[0].amount) / 1e8
    ).toFixed(4)} HBAR`,
  );
  check(status.economics.owedInferenceUsd > 0, "inference owed, waiting for on-chain payout");
} catch (err) {
  console.error(err);
  console.error("\nagent log:\n" + agentLog);
  failures++;
}

console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
if (failures) console.log("\nagent log:\n" + agentLog);
stop(failures ? 1 : 0);
