/**
 * Testnet only. Creates the demo accounts (agent, test buyer, operator payee)
 * funded from an existing testnet account, and writes agent/.env.
 *
 *   FUNDER_ACCOUNT_ID=0.0.x FUNDER_PRIVATE_KEY=... npm run provision
 *
 * Keys are written to agent/.env (git-ignored) and never printed.
 */
import { AccountCreateTransaction, AccountId, Client, Hbar, PrivateKey } from "@hiero-ledger/sdk";
import fs from "node:fs";

const funderId = process.env.FUNDER_ACCOUNT_ID;
const funderKey = process.env.FUNDER_PRIVATE_KEY;
if (!funderId || !funderKey) throw new Error("Set FUNDER_ACCOUNT_ID and FUNDER_PRIVATE_KEY (a testnet account)");
if (fs.existsSync(".env")) throw new Error("agent/.env already exists; move it away first");

const k = funderKey.trim().replace(/^0x/, "");
const key = k.startsWith("30") ? PrivateKey.fromStringDer(k) : PrivateKey.fromStringECDSA(k);
const client = Client.forTestnet().setOperator(AccountId.fromString(funderId), key);

async function create(label: string, hbar: number) {
  const pk = PrivateKey.generateED25519();
  const tx = await new AccountCreateTransaction()
    .setKeyWithoutAlias(pk.publicKey)
    .setInitialBalance(new Hbar(hbar))
    .setAccountMemo(`Reelay demo ${label}`)
    .execute(client);
  const id = (await tx.getReceipt(client)).accountId!.toString();
  console.log(`  ${label.padEnd(15)} ${id}  (${hbar} HBAR)  https://hashscan.io/testnet/account/${id}`);
  return { id, key: pk.toStringDer() };
}

console.log(`Funding from ${funderId} on testnet`);
const agent = await create("agent", 20);
const buyer = await create("test buyer", 20);
const payee = await create("operator payee", 1);

const example = fs.readFileSync(".env.example", "utf8");
const set = (src: string, name: string, value: string) =>
  src.replace(new RegExp(`^#? ?${name}=.*$`, "m"), `${name}=${value}`);
let env = example;
env = set(env, "AGENT_ACCOUNT_ID", agent.id);
env = set(env, "AGENT_PRIVATE_KEY", agent.key);
env = set(env, "OPERATOR_PAYEE_ACCOUNT_ID", payee.id);
env = set(env, "SELF_WALLETS", [buyer.id, funderId].join(","));
env = set(env, "BUYER_ACCOUNT_ID", buyer.id);
env = set(env, "BUYER_PRIVATE_KEY", buyer.key);
fs.writeFileSync(".env", env, { mode: 0o600 });
console.log("\nWrote agent/.env (keys not printed). Next: npm run setup");
client.close();
