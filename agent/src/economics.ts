/**
 * The agent's survival instinct.
 *
 * - Prices every job from the running average of what that product really costs
 *   to make, plus a target margin, a demand surcharge and a mode multiplier.
 * - Watches its own balance and switches modes: growth → frugal → survival →
 *   hibernate, raising prices and dropping expensive work as money runs low.
 * - Pays its own inference bill on-chain once enough has accrued.
 */
import { env } from "./config.js";
import { hbarBalance, sendHbar, usdPerHbar } from "./hedera.js";
import { ACCRUED, record, summary, unpaidInferenceUsd, unpaidUsd } from "./ledger.js";
import { tokenCostUsd } from "./llm.js";
import { PRODUCTS, type ProductId } from "./products.js";

export type Mode = "growth" | "frugal" | "survival" | "hibernate";

const MODE_RULES: Record<Mode, { multiplier: number; products: ProductId[]; useEconomyModel: boolean }> = {
  growth: { multiplier: 1, products: ["hooks", "script", "storyboard"], useEconomyModel: false },
  frugal: { multiplier: 1.25, products: ["hooks", "script", "storyboard"], useEconomyModel: true },
  survival: { multiplier: 1.6, products: ["hooks", "script"], useEconomyModel: true },
  hibernate: { multiplier: 1, products: [], useEconomyModel: true },
};

/** Balance thresholds in USD for frugal / survival / hibernate. */
const [FRUGAL_BELOW, SURVIVAL_BELOW, HIBERNATE_BELOW] = (process.env.MODE_THRESHOLDS_USD ?? "5,1,0.25")
  .split(",")
  .map(Number);

/** Smallest price we will quote: covers the HCS receipt and a share of payout fees. */
const MIN_PRICE_USD = 0.005;

const state = {
  mode: "growth" as Mode,
  balanceHbar: 0,
  usdPerHbar: 0,
  inFlight: 0,
  updatedAt: 0,
};

/** Exponential moving average of real cost per product, seeded from the product prior. */
const avgCost: Record<ProductId, number> = Object.fromEntries(
  Object.values(PRODUCTS).map((p) => [p.id, tokenCostUsd(env.MODEL, p.prior.input, p.prior.output)]),
) as Record<ProductId, number>;

export function observeCost(product: ProductId, usd: number) {
  avgCost[product] = avgCost[product] * 0.7 + usd * 0.3;
}

/**
 * Share of attempts that end in a delivery. Failed attempts are never charged
 * but still burn tokens, so each paid job has to carry the cost of the misses.
 */
const successRate: Record<ProductId, number> = Object.fromEntries(
  Object.values(PRODUCTS).map((p) => [p.id, 1]),
) as Record<ProductId, number>;
export function observeOutcome(product: ProductId, delivered: boolean) {
  successRate[product] = Math.max(0.5, successRate[product] * 0.9 + (delivered ? 0.1 : 0));
}

/** Expected cost of one delivered job: attempt cost spread over successes, plus partner spend. */
function expectedCost(product: ProductId) {
  return avgCost[product] / successRate[product] + (avgSubcontract[product] ?? 0);
}

/** Average spend on subcontractors per job, folded into the price of products that use them. */
const avgSubcontract: Partial<Record<ProductId, number>> = {};
export function observeSubcontract(product: ProductId, usd: number) {
  avgSubcontract[product] = (avgSubcontract[product] ?? usd) * 0.7 + usd * 0.3;
}

/** Subcontracting is the first spend cut when money gets tight. */
export function canSubcontract(): boolean {
  return state.mode === "growth" || state.mode === "frugal";
}

export function currentModel(): string {
  return MODE_RULES[state.mode].useEconomyModel && env.ECONOMY_MODEL ? env.ECONOMY_MODEL : env.MODEL;
}

export function isOffered(product: ProductId): boolean {
  return MODE_RULES[state.mode].products.includes(product);
}

function demandMultiplier() {
  return Math.min(2, 1 + Math.max(0, state.inFlight - 2) * 0.15);
}

export function quoteUsd(product: ProductId): number {
  const base = expectedCost(product) / (1 - env.TARGET_MARGIN);
  const usd = base * MODE_RULES[state.mode].multiplier * demandMultiplier();
  return Math.max(MIN_PRICE_USD, Math.round(usd * 10000) / 10000);
}

export async function quoteTinybars(product: ProductId): Promise<string> {
  const rate = state.usdPerHbar || (await usdPerHbar());
  return String(Math.ceil((quoteUsd(product) / rate) * 1e8));
}

export const jobs = {
  start() {
    state.inFlight++;
  },
  end() {
    state.inFlight = Math.max(0, state.inFlight - 1);
  },
};

function modeFor(balanceUsd: number): Mode {
  if (balanceUsd < HIBERNATE_BELOW) return "hibernate";
  if (balanceUsd < SURVIVAL_BELOW) return "survival";
  if (balanceUsd < FRUGAL_BELOW) return "frugal";
  return "growth";
}

export async function tick() {
  try {
    const [bal, rate] = await Promise.all([hbarBalance(), usdPerHbar()]);
    state.balanceHbar = bal;
    state.usdPerHbar = rate;
    state.updatedAt = Date.now();
    const next = modeFor(bal * rate);
    if (next !== state.mode) {
      const prev = state.mode;
      state.mode = next;
      record({
        kind: "event",
        event: "mode",
        detail: `${prev} -> ${next} at balance ${bal.toFixed(4)} HBAR ($${(bal * rate).toFixed(4)}). ${
          next === "hibernate"
            ? "Not accepting new jobs until the balance recovers."
            : `Prices x${MODE_RULES[next].multiplier}, offering ${MODE_RULES[next].products.join(", ")}.`
        }`,
      });
    }
  } catch (err) {
    console.error("[economics] tick failed:", (err as Error).message);
  }
}

/**
 * Compute: the agent's hosting bill, accrued by the hour from COMPUTE_USD_PER_DAY
 * (your host's real price) and paid on-chain with the inference bill.
 */
let lastComputeAt = Date.now();
export function accrueCompute() {
  const perDay = env.COMPUTE_USD_PER_DAY;
  const now = Date.now();
  const hours = (now - lastComputeAt) / 3_600_000;
  lastComputeAt = now;
  if (!perDay || hours <= 0) return;
  record({
    kind: "cost",
    category: "compute",
    usd: Math.round(((perDay * hours) / 24) * 1e6) / 1e6,
    onchain: false,
    detail: `Hosting, ${hours.toFixed(2)}h at $${perDay}/day`,
  });
}

let paying = false;
/**
 * Pay the accrued inference and compute bills on-chain, in HBAR, to the account
 * that fronts them (OPERATOR_PAYEE_ACCOUNT_ID), once they pass the threshold.
 */
export async function payInference(force = false) {
  const payee = env.OPERATOR_PAYEE_ACCOUNT_ID;
  if (paying || !payee) return;
  const owed = unpaidInferenceUsd();
  if (owed <= 0 || (!force && owed < env.REIMBURSE_THRESHOLD_USD)) return;
  paying = true;
  try {
    const rate = await usdPerHbar();
    const parts = ACCRUED.map((c) => ({ c, usd: unpaidUsd(c) })).filter((p) => p.usd > 0);
    const hbar = Math.ceil((owed / rate) * 1e8) / 1e8;
    const memo = `Reelay bill: ${parts.map((p) => `${p.c} $${p.usd.toFixed(4)}`).join(", ")}`;
    const r = await sendHbar(payee, hbar, memo);
    for (const p of parts) {
      record({
        kind: "payout",
        category: p.c,
        usd: p.usd,
        hbar: Math.round((p.usd / rate) * 1e8) / 1e8,
        to: payee,
        txId: r.txId,
        detail: `Paid accrued ${p.c === "inference" ? "Claude inference" : "hosting"} ($${p.usd.toFixed(4)})`,
      });
    }
    record({
      kind: "cost",
      category: "network",
      usd: r.feeHbar * rate,
      hbar: r.feeHbar,
      txId: r.txId,
      onchain: true,
      detail: "Network fee for bill payment",
    });
  } catch (err) {
    console.error("[economics] bill payment failed:", (err as Error).message);
  } finally {
    paying = false;
  }
}

export function checkpoint() {
  const s = summary();
  record({
    kind: "event",
    event: "checkpoint",
    detail: JSON.stringify({
      mode: state.mode,
      balanceHbar: Number(state.balanceHbar.toFixed(4)),
      revenueUsd: s.revenueUsd,
      costUsd: s.costUsd,
      profitUsd: s.profitUsd,
      jobs: s.jobsPaid,
      customers: s.customers,
    }),
  });
}

export function snapshot() {
  const balanceUsd = state.balanceHbar * state.usdPerHbar;
  const day = summary(Date.now() - 86_400_000);
  const dailyBurn = Math.max(day.costUsd, 0.01);
  return {
    mode: state.mode,
    model: currentModel(),
    balanceHbar: state.balanceHbar,
    balanceUsd,
    usdPerHbar: state.usdPerHbar,
    inFlight: state.inFlight,
    runwayDays: balanceUsd / dailyBurn,
    owedInferenceUsd: unpaidInferenceUsd(),
    thresholdsUsd: { frugal: FRUGAL_BELOW, survival: SURVIVAL_BELOW, hibernate: HIBERNATE_BELOW },
    prices: Object.fromEntries(
      Object.values(PRODUCTS).map((p) => [
        p.id,
        {
          usd: quoteUsd(p.id),
          avgCostUsd: Math.round(expectedCost(p.id) * 1e6) / 1e6,
          successRate: Math.round(successRate[p.id] * 1000) / 1000,
          offered: isOffered(p.id),
        },
      ]),
    ),
    updatedAt: state.updatedAt,
  };
}
