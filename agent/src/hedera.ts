import {
  AccountId,
  Client,
  Hbar,
  HbarUnit,
  PrivateKey,
  TopicCreateTransaction,
  TopicMessageSubmitTransaction,
  TransferTransaction,
} from "@hiero-ledger/sdk";
import { env, MIRROR_URL } from "./config.js";

export function parseKey(raw: string): PrivateKey {
  const k = raw.trim().replace(/^0x/, "");
  // Portal keys are usually ECDSA hex; DER-encoded keys start with 30...
  if (k.startsWith("30")) return PrivateKey.fromStringDer(k);
  try {
    return PrivateKey.fromStringECDSA(k);
  } catch {
    return PrivateKey.fromStringED25519(k);
  }
}

export const agentKey = parseKey(env.AGENT_PRIVATE_KEY);
export const agentId = AccountId.fromString(env.AGENT_ACCOUNT_ID);

export const client = (env.HEDERA_NETWORK === "testnet" ? Client.forTestnet() : Client.forMainnet()).setOperator(
  agentId,
  agentKey,
);

/** HBAR balance from the mirror node (consensus-node balance queries are deprecated). */
export async function hbarBalance(account = env.AGENT_ACCOUNT_ID): Promise<number> {
  const res = await fetch(`${MIRROR_URL}/api/v1/accounts/${account}`);
  if (!res.ok) throw new Error(`balance: HTTP ${res.status} for ${account}`);
  const j = (await res.json()) as { balance: { balance: number } };
  return j.balance.balance / 1e8;
}

export interface TxResult {
  txId: string;
  /** Network fee the agent paid for this transaction, in HBAR. */
  feeHbar: number;
}

async function feeOf(record: { transactionFee: Hbar }) {
  return record.transactionFee.to(HbarUnit.Hbar).toNumber();
}

export async function sendHbar(to: string, hbar: number, memo: string): Promise<TxResult> {
  const tinybars = Math.round(hbar * 1e8);
  const tx = await new TransferTransaction()
    .addHbarTransfer(agentId, Hbar.fromTinybars(-tinybars))
    .addHbarTransfer(AccountId.fromString(to), Hbar.fromTinybars(tinybars))
    .setTransactionMemo(memo.slice(0, 100))
    .execute(client);
  const record = await tx.getRecord(client);
  return { txId: tx.transactionId.toString(), feeHbar: await feeOf(record) };
}

export async function createTopic(memo: string): Promise<string> {
  const tx = await new TopicCreateTransaction()
    .setTopicMemo(memo)
    .setSubmitKey(agentKey.publicKey)
    .execute(client);
  const receipt = await tx.getReceipt(client);
  return receipt.topicId!.toString();
}

export async function submitToTopic(topicId: string, message: string): Promise<TxResult> {
  const tx = await new TopicMessageSubmitTransaction().setTopicId(topicId).setMessage(message).execute(client);
  const record = await tx.getRecord(client);
  return { txId: tx.transactionId.toString(), feeHbar: await feeOf(record) };
}

/** Hedera's own USD/HBAR rate from the mirror node, cached for 5 minutes. */
let rateCache: { usdPerHbar: number; at: number } | null = null;
export async function usdPerHbar(): Promise<number> {
  if (rateCache && Date.now() - rateCache.at < 300_000) return rateCache.usdPerHbar;
  const res = await fetch(`${MIRROR_URL}/api/v1/network/exchangerate`);
  if (!res.ok) throw new Error(`exchange rate: HTTP ${res.status}`);
  const j = (await res.json()) as { current_rate: { cent_equivalent: number; hbar_equivalent: number } };
  const usd = j.current_rate.cent_equivalent / j.current_rate.hbar_equivalent / 100;
  rateCache = { usdPerHbar: usd, at: Date.now() };
  return usd;
}

/** Mirror-node form of a transaction id, as HashScan links expect: 0.0.x-sss-nnn */
export function mirrorTxId(txId: string): string {
  const [acct, ts] = txId.split("@");
  if (!ts) return txId;
  const [s, n] = ts.split(".");
  return `${acct}-${s}-${n}`;
}

/**
 * Who actually paid `recipient` in a transaction, read from the mirror node:
 * the account with the largest HBAR debit other than the fee-paying account.
 */
export async function payerOf(txId: string, recipient: string): Promise<string | null> {
  const feePayer = txId.split("@")[0];
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const res = await fetch(`${MIRROR_URL}/api/v1/transactions/${mirrorTxId(txId)}`);
    if (!res.ok) continue;
    const j = (await res.json()) as { transactions?: { transfers: { account: string; amount: number }[] }[] };
    const transfers = j.transactions?.[0]?.transfers ?? [];
    if (!transfers.some((t) => t.account === recipient && t.amount > 0)) return null;
    const debits = transfers.filter((t) => t.amount < 0 && t.account !== feePayer).sort((a, b) => a.amount - b.amount);
    return debits[0]?.account ?? null;
  }
  return null;
}
