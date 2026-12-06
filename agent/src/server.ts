import { HTTPFacilitatorClient } from "@x402/core/server";
import { ExactHederaScheme } from "@x402/hedera/exact/server";
import { bazaarResourceServerExtension, declareDiscoveryExtension } from "@x402/extensions/bazaar";
import { paymentMiddleware, x402ResourceServer } from "@x402/hono";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { env, FACILITATOR_URL, HASHSCAN, HBAR_ASSET, NETWORK } from "./config.js";
import {
  canSubcontract,
  currentModel,
  isOffered,
  jobs,
  observeCost,
  observeOutcome,
  quoteTinybars,
  quoteUsd,
  snapshot,
} from "./economics.js";
import { payerOf, usdPerHbar } from "./hedera.js";
import { all, hashscanTx, record, summary, type Entry } from "./ledger.js";
import { DeliveryError, generate } from "./llm.js";
import { Brief, PRODUCT_IDS, PRODUCTS, type ProductId } from "./products.js";
import { buyContext, SUBCONTRACT_PRODUCTS } from "./subcontract.js";

const productFromUrl = (url: string | undefined): ProductId | undefined => {
  const id = url?.split("?")[0].split("/").pop();
  return PRODUCT_IDS.find((p) => p === id);
};

// ── x402 resource server ────────────────────────────────────────────────────
const resourceServer = new x402ResourceServer(new HTTPFacilitatorClient({ url: FACILITATOR_URL }))
  .register(NETWORK, new ExactHederaScheme())
  // Lets facilitators with a Bazaar (e.g. Blocky402 on mainnet) list Reelay for other agents to discover.
  .registerExtension(bazaarResourceServerExtension)
  .onAfterSettle(async ({ result, requirements, paymentPayload }) => {
    if (!result.success) return;
    const product = productFromUrl(paymentPayload.resource?.url) ?? "unknown";
    const amount = result.amount ?? requirements.amount;
    const feePayer = requirements.extra?.feePayer;
    // Trust but verify: if the facilitator didn't name the payer, read it from the chain.
    let payer = result.payer && result.payer !== feePayer ? result.payer : null;
    payer ??= await payerOf(result.transaction, env.AGENT_ACCOUNT_ID).catch(() => null);
    const usd =
      requirements.asset === HBAR_ASSET ? (Number(amount) / 1e8) * (await usdPerHbar()) : Number(amount) / 1e6;
    record({
      kind: "revenue",
      product,
      asset: requirements.asset,
      amount,
      usd,
      payer: payer ?? "unknown",
      // Revenue only counts when we know it came from someone other than the builder.
      external: payer !== null && !env.SELF_WALLETS.includes(payer) && payer !== env.AGENT_ACCOUNT_ID,
      txId: result.transaction,
    });
  })
  .onVerifiedPaymentCanceled(async ({ paymentPayload, reason, responseStatus }) => {
    record({
      kind: "event",
      event: "not-charged",
      detail: `${productFromUrl(paymentPayload.resource?.url) ?? "job"} not delivered (${reason}${
        responseStatus ? ` ${responseStatus}` : ""
      }); payment authorization discarded, buyer keeps their money.`,
    });
  });

const EXAMPLE_BRIEF = {
  brief: "15-second launch teaser for a solar-powered e-bike, neon night city",
  platform: "reels",
  durationSec: 15,
};

const routes = Object.fromEntries(
  Object.values(PRODUCTS).map((p) => [
    `POST /v1/${p.id}`,
    {
      accepts: {
        scheme: "exact",
        network: NETWORK,
        payTo: env.AGENT_ACCOUNT_ID,
        price: async () => ({ asset: HBAR_ASSET, amount: await quoteTinybars(p.id) }),
        maxTimeoutSeconds: 180,
      },
      description: `Reelay ${p.name}: ${p.description} Charged only if delivered.`,
      mimeType: "application/json",
      serviceName: "Reelay",
      tags: ["video", "creative", "marketing", "pre-production"],
      extensions: declareDiscoveryExtension({
        bodyType: "json",
        input: EXAMPLE_BRIEF,
        inputSchema: z.toJSONSchema(Brief) as Record<string, unknown>,
        output: { schema: z.toJSONSchema(p.schema) as Record<string, unknown> },
      }),
    },
  ]),
);

// ── app ─────────────────────────────────────────────────────────────────────
export const app = new Hono();
app.use("*", cors({ origin: "*", exposeHeaders: ["PAYMENT-REQUIRED", "PAYMENT-RESPONSE", "X-PAYMENT-RESPONSE"] }));

// Refuse work the agent can't currently afford *before* asking anyone to pay.
app.use("/v1/:product", async (c, next) => {
  const product = PRODUCT_IDS.find((p) => p === c.req.param("product"));
  if (!product) return c.json({ error: "unknown product", products: PRODUCT_IDS }, 404);
  if (!isOffered(product)) {
    const s = snapshot();
    c.header("Retry-After", "3600");
    return c.json(
      { error: `Reelay is in ${s.mode} mode and is not taking ${product} jobs right now.`, mode: s.mode },
      503,
    );
  }
  const body = Brief.safeParse(await c.req.json().catch(() => null));
  if (!body.success) return c.json({ error: "invalid brief", issues: body.error.issues }, 400);
  await next();
});

app.use(paymentMiddleware(routes, resourceServer));

async function deliver(c: Context, product: ProductId) {
  const brief = Brief.parse(await c.req.json());
  const jobId = randomUUID().slice(0, 8);
  jobs.start();
  try {
    const reference =
      SUBCONTRACT_PRODUCTS.includes(product) && canSubcontract()
        ? await buyContext(`Visual and audience trends relevant to: ${brief.brief}`, jobId, product)
        : null;
    const d = await generate(product, brief, currentModel(), reference);
    observeCost(product, d.costUsd);
    observeOutcome(product, true);
    record({
      kind: "cost",
      category: "inference",
      usd: d.costUsd,
      onchain: false,
      jobId,
      detail: `${product} on ${d.model}: ${d.usage.input}+${d.usage.cacheRead + d.usage.cacheWrite} in / ${d.usage.output} out tokens`,
    });
    return c.json({ jobId, product, model: d.model, usedPartnerAgent: Boolean(reference), output: d.output });
  } catch (err) {
    // Any 4xx/5xx here makes the x402 middleware skip settlement: no delivery, no charge.
    if (err instanceof DeliveryError) {
      // The buyer pays nothing, but the failed attempt still cost us tokens: book it,
      // and let the miss raise the price of future jobs.
      observeOutcome(product, false);
      if (err.costUsd > 0)
        record({
          kind: "cost",
          category: "inference",
          usd: err.costUsd,
          onchain: false,
          jobId,
          detail: `${product} attempt on ${err.model} failed (${err.message}); not charged to buyer`,
        });
      return c.json({ jobId, error: err.message, charged: false }, 502);
    }
    console.error(err);
    return c.json({ jobId, error: "internal error", charged: false }, 500);
  } finally {
    jobs.end();
  }
}

for (const id of PRODUCT_IDS) app.post(`/v1/${id}`, (c) => deliver(c, id));

// ── public, free endpoints ──────────────────────────────────────────────────
const withLinks = (e: Entry) => ({
  ...e,
  hashscan: "txId" in e && e.txId ? hashscanTx(e.txId, HASHSCAN) : undefined,
});

app.get("/", (c) =>
  c.json({
    name: "Reelay",
    tagline: "Video pre-production for AI agents. Pay over x402 on Hedera. Charged only on delivery.",
    account: env.AGENT_ACCOUNT_ID,
    network: NETWORK,
    ledgerTopic: env.LEDGER_TOPIC_ID ?? null,
    endpoints: { products: "/products", status: "/status", ledger: "/ledger", agentCard: "/.well-known/agent.json" },
  }),
);

app.get("/products", (c) =>
  c.json(
    Object.values(PRODUCTS).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      endpoint: `${env.PUBLIC_URL}/v1/${p.id}`,
      method: "POST",
      priceUsd: quoteUsd(p.id),
      offered: isOffered(p.id),
      input: z.toJSONSchema(Brief),
      output: z.toJSONSchema(p.schema),
    })),
  ),
);

app.get("/status", (c) =>
  c.json({
    agent: env.AGENT_ACCOUNT_ID,
    network: NETWORK,
    hashscan: {
      account: `${HASHSCAN}/account/${env.AGENT_ACCOUNT_ID}`,
      ledgerTopic: env.LEDGER_TOPIC_ID ? `${HASHSCAN}/topic/${env.LEDGER_TOPIC_ID}` : null,
    },
    economics: snapshot(),
    allTime: summary(),
    last24h: summary(Date.now() - 86_400_000),
  }),
);

app.get("/ledger", (c) => {
  const limit = Math.min(500, Number(c.req.query("limit") ?? 100));
  return c.json(all().slice(-limit).reverse().map(withLinks));
});

app.get("/.well-known/agent.json", (c) =>
  c.json({
    name: "Reelay",
    description:
      "Self-funding creative agent. Sells short-video hooks, ad scripts and shot-by-shot storyboards with text-to-video prompts. Pays for its own inference from what it earns.",
    url: env.PUBLIC_URL,
    version: "0.1.0",
    provider: { organization: "Reelay" },
    capabilities: { streaming: false },
    payments: { protocol: "x402", version: 2, network: NETWORK, payTo: env.AGENT_ACCOUNT_ID, asset: "HBAR" },
    skills: Object.values(PRODUCTS).map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      endpoint: `${env.PUBLIC_URL}/v1/${p.id}`,
      tags: ["video", "marketing"],
    })),
    ledger: { hcsTopic: env.LEDGER_TOPIC_ID ?? null, http: `${env.PUBLIC_URL}/ledger` },
  }),
);
