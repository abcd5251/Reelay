/**
 * Test buyer: pays Reelay over x402 from a *separate* Hedera account.
 *
 *   npm run buy -- hooks "Launch teaser for a solar-powered e-bike"
 *
 * Payments from accounts listed in SELF_WALLETS are booked as self-tests and
 * never counted as revenue. Real revenue must come from other people's agents.
 */
import "dotenv/config";
import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { createClientHederaSigner } from "@x402/hedera";
import { ExactHederaScheme } from "@x402/hedera/exact/client";
import { parseKey } from "../src/hedera.js";

const [product = "hooks", ...words] = process.argv.slice(2);
const brief = words.join(" ") || "15-second teaser for a cold brew coffee subscription aimed at night-shift nurses";
const base = process.env.REELAY_URL ?? `http://localhost:${process.env.PORT ?? 8787}`;
const network = `hedera:${process.env.HEDERA_NETWORK ?? "testnet"}`;

const id = process.env.BUYER_ACCOUNT_ID;
const key = process.env.BUYER_PRIVATE_KEY;
if (!id || !key) {
  console.error("Set BUYER_ACCOUNT_ID and BUYER_PRIVATE_KEY (a different account from the agent).");
  process.exit(1);
}

const signer = createClientHederaSigner(id, parseKey(key), { network });
const maxHbar = Number(process.env.BUYER_MAX_HBAR ?? 20);
const payFetch = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: network as `${string}:${string}`, client: new ExactHederaScheme(signer) }],
  spendControls: {
    allowedAssets: [
      { network: network as `${string}:${string}`, asset: "0.0.0", maxAmountPerPayment: String(maxHbar * 1e8) },
    ],
  },
});

console.log(`→ POST ${base}/v1/${product}\n  brief: ${brief}`);
const t0 = Date.now();
const res = await payFetch(`${base}/v1/${product}`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ brief, platform: "reels", durationSec: 15 }),
});
const receipt = res.headers.get("PAYMENT-RESPONSE") ?? res.headers.get("X-PAYMENT-RESPONSE");
console.log(`← ${res.status} in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (receipt) console.log("  settlement:", JSON.parse(Buffer.from(receipt, "base64").toString()));
console.log(JSON.stringify(await res.json(), null, 2));
process.exit(res.ok ? 0 : 1);
