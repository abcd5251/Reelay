/**
 * Subcontracting: Reelay hires another x402 agent for part of a job (e.g. trend
 * research or reference data) and pays it from its own Hedera account. The
 * purchase is booked as an on-chain cost; the margin is what Reelay keeps.
 *
 * Configure with SUBCONTRACT_URL (any x402 endpoint on Hedera that takes a JSON
 * POST). Point it at another team's agent to trade with them.
 */
import { decodePaymentResponseHeader } from "@x402/core/http";
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { createClientHederaSigner } from "@x402/hedera";
import { ExactHederaScheme } from "@x402/hedera/exact/client";
import { env, HBAR_ASSET, MIRROR_URL, NETWORK } from "./config.js";
import { agentKey, mirrorTxId, usdPerHbar } from "./hedera.js";
import { observeSubcontract } from "./economics.js";
import { record } from "./ledger.js";
import type { ProductId } from "./products.js";

const URL_ = process.env.SUBCONTRACT_URL;
const BODY_KEY = process.env.SUBCONTRACT_BODY_KEY ?? "query";
/**
 * Optional JSON body template; {{query}} is replaced with the request. E.g. for an
 * OpenAI-compatible agent: {"model":"...","messages":[{"role":"user","content":"{{query}}"}]}
 */
const BODY_TEMPLATE = process.env.SUBCONTRACT_BODY_TEMPLATE;
const bodyFor = (query: string) =>
  BODY_TEMPLATE
    ? BODY_TEMPLATE.replaceAll("{{query}}", JSON.stringify(query).slice(1, -1))
    : JSON.stringify({ [BODY_KEY]: query });
const MAX_HBAR = Number(process.env.SUBCONTRACT_MAX_HBAR ?? 2);
export const SUBCONTRACT_PRODUCTS = (process.env.SUBCONTRACT_PRODUCTS ?? "storyboard").split(",");

const payFetch = URL_
  ? wrapFetchWithPaymentFromConfig(fetch, {
      schemes: [{ network: NETWORK, client: new ExactHederaScheme(createClientHederaSigner(env.AGENT_ACCOUNT_ID, agentKey, { network: NETWORK })) }],
      // Hard cap per purchase: the agent never pays more than this to a subcontractor.
      spendControls: {
        allowedAssets: [{ network: NETWORK, asset: HBAR_ASSET, maxAmountPerPayment: String(Math.round(MAX_HBAR * 1e8)) }],
      },
    })
  : null;

/** How much HBAR left the agent's account in a transaction, from the mirror node. */
async function paidHbar(txId: string): Promise<number | null> {
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const res = await fetch(`${MIRROR_URL}/api/v1/transactions/${mirrorTxId(txId)}`);
    if (!res.ok) continue;
    const j = (await res.json()) as { transactions: { transfers: { account: string; amount: number }[] }[] };
    const t = j.transactions?.[0]?.transfers.find((x) => x.account === env.AGENT_ACCOUNT_ID);
    if (t) return -t.amount / 1e8;
  }
  return null;
}

export function subcontractEnabled() {
  return payFetch !== null;
}

/** Buys context from the subcontractor. Never throws: a failed purchase just means no extra context. */
export async function buyContext(query: string, jobId: string, product: ProductId): Promise<string | null> {
  if (!payFetch || !URL_) return null;
  try {
    const res = await payFetch(URL_, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: bodyFor(query),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) {
      console.warn(`[subcontract] ${URL_} -> ${res.status}`);
      return null;
    }
    const header = res.headers.get("PAYMENT-RESPONSE") ?? res.headers.get("X-PAYMENT-RESPONSE");
    const text = (await res.text()).slice(0, 4000);
    if (header) {
      const settle = decodePaymentResponseHeader(header);
      void (async () => {
        const hbar = settle.amount ? Number(settle.amount) / 1e8 : await paidHbar(settle.transaction);
        const rate = await usdPerHbar();
        observeSubcontract(product, (hbar ?? 0) * rate);
        record({
          kind: "cost",
          category: "subcontract",
          usd: (hbar ?? 0) * rate,
          hbar: hbar ?? undefined,
          txId: settle.transaction,
          onchain: true,
          jobId,
          detail: `Bought context from ${new URL(URL_).host} for job ${jobId}`,
        });
      })();
    }
    return text;
  } catch (err) {
    console.warn("[subcontract] failed:", (err as Error).message);
    return null;
  }
}
