import "dotenv/config";
import { z } from "zod";

const csv = z
  .string()
  .default("")
  .transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean));

const Env = z.object({
  HEDERA_NETWORK: z.enum(["testnet", "mainnet"]).default("testnet"),
  /** The agent's own Hedera account: it receives revenue and pays its costs. */
  AGENT_ACCOUNT_ID: z.string().regex(/^0\.0\.\d+$/),
  AGENT_PRIVATE_KEY: z.string().min(32),
  /** HCS topic the agent publishes its revenue/cost ledger to (created by `npm run setup`). */
  LEDGER_TOPIC_ID: z.string().regex(/^0\.0\.\d+$/).optional(),
  /**
   * Account that fronts the Anthropic bill. The agent reimburses it in HBAR for
   * the exact metered inference cost of every job, so the agent pays its own way.
   */
  INFERENCE_PAYEE_ACCOUNT_ID: z.string().regex(/^0\.0\.\d+$/).optional(),
  /** Wallets the builder controls. Payments from these are logged but never counted as revenue. */
  SELF_WALLETS: csv,
  FACILITATOR_URL: z.string().url().optional(),
  PORT: z.coerce.number().default(8787),
  PUBLIC_URL: z.string().url().default("http://localhost:8787"),
  MODEL: z.string().default("claude-opus-5-5"),
  /** Optional cheaper model the agent switches to in frugal/survival mode. Unset = never switch. */
  ECONOMY_MODEL: z.string().optional(),
  /** Target gross margin over metered cost (0.6 = price is cost / (1 - 0.6)). */
  TARGET_MARGIN: z.coerce.number().min(0).max(0.95).default(0.6),
  /** Reimburse inference once this much USD has accrued (keeps network fees small). */
  REIMBURSE_THRESHOLD_USD: z.coerce.number().default(0.05),
});

const parsed = Env.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid environment. Copy .env.example to .env and fill it in.\n");
  for (const i of parsed.error.issues) console.error(`  ${i.path.join(".")}: ${i.message}`);
  process.exit(1);
}

export const env = parsed.data;

export const NETWORK = `hedera:${env.HEDERA_NETWORK}` as const;

export const FACILITATOR_URL =
  env.FACILITATOR_URL ??
  (env.HEDERA_NETWORK === "testnet" ? "https://x402.org/facilitator" : "https://api.blocky402.com");

export const MIRROR_URL =
  env.HEDERA_NETWORK === "testnet"
    ? "https://testnet.mirrornode.hedera.com"
    : "https://mainnet-public.mirrornode.hedera.com";

export const HASHSCAN = `https://hashscan.io/${env.HEDERA_NETWORK}`;

export const HBAR_ASSET = "0.0.0";
