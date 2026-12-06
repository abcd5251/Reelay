/**
 * Pre-flight check for a real run. Verifies .env against the live network
 * without spending anything:
 *
 *   npm run doctor
 */
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { env, FACILITATOR_URL, HASHSCAN, MIRROR_URL, NETWORK } from "../src/config.js";
import { agentKey, client, parseKey, usdPerHbar } from "../src/hedera.js";

let bad = 0;
let warn = 0;
const ok = (m: string) => console.log(`  ✓ ${m}`);
const fail = (m: string) => (bad++, console.log(`  ✗ ${m}`));
const note = (m: string) => (warn++, console.log(`  ! ${m}`));

type MirrorAccount = { account: string; key: { key: string } | null; balance: { balance: number } };
async function account(id: string): Promise<MirrorAccount | null> {
  const r = await fetch(`${MIRROR_URL}/api/v1/accounts/${id}`);
  return r.ok ? ((await r.json()) as MirrorAccount) : null;
}
const sameKey = (mirrorKey: string | undefined, pub: { toStringRaw(): string }) =>
  !!mirrorKey && mirrorKey.toLowerCase().endsWith(pub.toStringRaw().toLowerCase());

console.log(`\nReelay doctor · ${NETWORK}\n`);
const rate = await usdPerHbar();

console.log("Agent account");
const a = await account(env.AGENT_ACCOUNT_ID);
if (!a) fail(`${env.AGENT_ACCOUNT_ID} not found on ${env.HEDERA_NETWORK}`);
else {
  ok(`${env.AGENT_ACCOUNT_ID} exists · ${HASHSCAN}/account/${env.AGENT_ACCOUNT_ID}`);
  if (sameKey(a.key?.key, agentKey.publicKey)) ok("AGENT_PRIVATE_KEY matches the account key");
  else fail("AGENT_PRIVATE_KEY does not match this account's key (wrong key, or ECDSA/ED25519 mix-up)");
  const hbar = a.balance.balance / 1e8;
  const usd = hbar * rate;
  if (usd >= 5) ok(`balance ${hbar.toFixed(2)} HBAR ($${usd.toFixed(2)}): growth mode`);
  else if (usd > 0.25) note(`balance ${hbar.toFixed(2)} HBAR ($${usd.toFixed(2)}): starts in a cost-cutting mode`);
  else fail(`balance ${hbar.toFixed(4)} HBAR: will hibernate. Fund it with a few HBAR for HCS fees`);
}

console.log("\nLedger topic (HCS)");
if (!env.LEDGER_TOPIC_ID) fail("LEDGER_TOPIC_ID unset: run `npm run setup`");
else {
  const r = await fetch(`${MIRROR_URL}/api/v1/topics/${env.LEDGER_TOPIC_ID}`);
  if (!r.ok) fail(`${env.LEDGER_TOPIC_ID} not found`);
  else {
    const t = (await r.json()) as { submit_key: { key: string } | null };
    if (sameKey(t.submit_key?.key, agentKey.publicKey)) ok(`${env.LEDGER_TOPIC_ID}: only the agent can write to it`);
    else note(`${env.LEDGER_TOPIC_ID}: submit key is not the agent's key; anyone could write to the books`);
    ok(`${HASHSCAN}/topic/${env.LEDGER_TOPIC_ID}`);
  }
}

console.log("\nPaying its own costs");
if (!env.OPERATOR_PAYEE_ACCOUNT_ID) fail("OPERATOR_PAYEE_ACCOUNT_ID unset: inference is accrued but never paid on-chain");
else if (env.OPERATOR_PAYEE_ACCOUNT_ID === env.AGENT_ACCOUNT_ID) fail("OPERATOR_PAYEE_ACCOUNT_ID must differ from the agent");
else if (!(await account(env.OPERATOR_PAYEE_ACCOUNT_ID))) fail(`${env.OPERATOR_PAYEE_ACCOUNT_ID} not found`);
else ok(`inference${env.COMPUTE_USD_PER_DAY ? " + compute" : ""} bills paid in HBAR to ${env.OPERATOR_PAYEE_ACCOUNT_ID}`);
if (!env.COMPUTE_USD_PER_DAY) note("COMPUTE_USD_PER_DAY = 0: hosting is not booked as a cost. Set it to your host's real daily price");
else ok(`compute booked at $${env.COMPUTE_USD_PER_DAY}/day`);
if (process.env.SUBCONTRACT_URL) {
  const r = await fetch(process.env.SUBCONTRACT_URL, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }).catch(() => null);
  if (r?.status === 402) ok(`partner agent ${process.env.SUBCONTRACT_URL} answers 402`);
  else note(`partner agent ${process.env.SUBCONTRACT_URL} returned ${r?.status ?? "no response"} instead of 402`);
} else note("SUBCONTRACT_URL unset: no agent-to-agent spending (optional)");

console.log("\nRevenue honesty");
const buyer = process.env.BUYER_ACCOUNT_ID;
if (!env.SELF_WALLETS.length) fail("SELF_WALLETS empty: your own test payments would be counted as revenue");
else ok(`self-tests excluded from revenue: ${env.SELF_WALLETS.join(", ")}`);
if (buyer) {
  if (buyer === env.AGENT_ACCOUNT_ID) fail("BUYER_ACCOUNT_ID must differ from the agent");
  if (!env.SELF_WALLETS.includes(buyer)) fail(`BUYER_ACCOUNT_ID ${buyer} is not in SELF_WALLETS`);
  const b = await account(buyer);
  if (!b) fail(`buyer ${buyer} not found`);
  else if (process.env.BUYER_PRIVATE_KEY && !sameKey(b.key?.key, parseKey(process.env.BUYER_PRIVATE_KEY).publicKey))
    fail("BUYER_PRIVATE_KEY does not match BUYER_ACCOUNT_ID");
  else ok(`test buyer ${buyer} · ${(b.balance.balance / 1e8).toFixed(2)} HBAR`);
} else note("BUYER_ACCOUNT_ID unset: `npm run buy` will not work (optional)");

console.log("\nx402 facilitator");
const sup = await fetch(`${FACILITATOR_URL}/supported`).then((r) => r.json() as Promise<{ kinds: { network: string; extra?: { feePayer?: string } }[]; extensions?: string[] }>).catch(() => null);
const kind = sup?.kinds.find((k) => k.network === NETWORK);
if (!kind) fail(`${FACILITATOR_URL} does not support ${NETWORK}`);
else ok(`${FACILITATOR_URL} supports ${NETWORK} · fee payer ${kind.extra?.feePayer}`);
if (sup?.extensions?.includes("bazaar")) ok("facilitator runs a Bazaar: Reelay gets listed after its first settled sale");
else note("facilitator has no Bazaar directory (Blocky402 on mainnet has one)");

console.log("\nClaude");
try {
  const m = await new Anthropic().models.retrieve(env.MODEL);
  ok(`authenticated · ${m.id}${env.ECONOMY_MODEL ? ` · economy ${env.ECONOMY_MODEL}` : ""}`);
} catch (err) {
  fail(`cannot reach ${env.MODEL}: ${(err as Error).message.slice(0, 120)}. Run \`ant auth login\` or set ANTHROPIC_API_KEY`);
}

console.log("\nPublic reachability");
if (/localhost|127\.0\.0\.1/.test(env.PUBLIC_URL))
  note("PUBLIC_URL is localhost: other teams' agents cannot reach you. Deploy, or use a tunnel (see README)");
else {
  const r = await fetch(`${env.PUBLIC_URL}/status`).catch(() => null);
  if (r?.ok) ok(`${env.PUBLIC_URL} is reachable`);
  else note(`${env.PUBLIC_URL}/status not reachable right now (is the agent running?)`);
}
if (env.HEDERA_NETWORK === "testnet") note("testnet: switch to mainnet for the 'real revenue' bonus");

console.log(`\n${bad ? `${bad} problem(s)` : "Ready"}${warn ? `, ${warn} note(s)` : ""}\n`);
client.close();
process.exit(bad ? 1 : 0);
