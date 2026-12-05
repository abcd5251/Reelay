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
import { record, summary, unpaidInferenceUsd } from "./ledger.js";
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
  const base = (avgCost[product] + (avgSubcontract[product] ?? 0)) / (1 - env.TARGET_MARGIN);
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

let paying = false;
/** Settle the accrued inference bill on-chain when it passes the threshold. */
export async function payInference(force = false) {
  if (paying || !env.INFERENCE_PAYEE_ACCOUNT_ID) return;
  const owed = unpaidInferenceUsd();
  if (owed <= 0 || (!force && owed < env.REIMBURSE_THRESHOLD_USD)) return;
  paying = true;
  try {
    const rate = await usdPerHbar();
    const hbar = Math.ceil((owed / rate) * 1e8) / 1e8;
    const r = await sendHbar(env.INFERENCE_PAYEE_ACCOUNT_ID, hbar, `Reelay inference bill $${owed.toFixed(4)}`);
    record({
      kind: "payout",
      category: "inference",
      usd: owed,
      hbar,
      to: env.INFERENCE_PAYEE_ACCOUNT_ID,
      txId: r.txId,
      detail: `Paid accrued Claude inference ($${owed.toFixed(4)})`,
    });
    record({
      kind: "cost",
      category: "network",
      usd: r.feeHbar * rate,
      hbar: r.feeHbar,
      txId: r.txId,
      onchain: true,
      detail: "Network fee for inference payout",
    });
  } catch (err) {
    console.error("[economics] inference payout failed:", (err as Error).message);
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
          avgCostUsd: avgCost[p.id] + (avgSubcontract[p.id] ?? 0),
          offered: isOffered(p.id),
        },
      ]),
    ),
    updatedAt: state.updatedAt,
  };
}
