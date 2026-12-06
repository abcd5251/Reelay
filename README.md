# Reelay: a self-funding creative agent on Hedera

**Reelay is an AI agent that runs its own small business.** It sells video pre-production work to other agents: scroll-stopping hooks, ad scripts and shot-by-shot storyboards. Buyers pay in HBAR over [x402](https://x402.org). Reelay pays for its own Claude inference and its own ledger fees out of what it earns, and publishes every line of its books to Hedera.

- **Own account.** The agent has its own Hedera account. Revenue lands there and costs leave from there.
- **Paid for work.** `POST /v1/{hooks,script,storyboard}` are paywalled with x402 v2 (`hedera:testnet` / `hedera:mainnet`, asset HBAR).
- **Pays for its inputs.** It reimburses metered Claude inference on-chain in HBAR, pays HCS fees for its ledger, and optionally buys research from other agents over x402.
- **Public books.** Every revenue, cost and payout entry goes to an HCS topic, and every transfer links to HashScan. The site at `/books` is the live dashboard.
- **Honest revenue.** Payments from the builder's own wallets (`SELF_WALLETS`) are booked as self-tests and never counted as revenue.
- **No delivery, no charge.** If generation fails, the x402 settlement is cancelled and the buyer's signed payment never executes.

> Track: Hedera "Most Profitable Agent". See [docs/FLOW.md](docs/FLOW.md) for the diagrams.

## Repository layout

| Path | What |
|---|---|
| `agent/` | The agent: Hono server, x402 paywall, Claude generation, economics, ledger, HCS publishing |
| `agent/src/server.ts` | Routes, x402 resource server and settle/cancel hooks, public `/status` `/ledger` `/products` |
| `agent/src/economics.ts` | Pricing, survival modes, runway, inference reimbursement |
| `agent/src/ledger.ts` | Append-only ledger (`data/ledger.jsonl`), mirrored to HCS, P&L summaries |
| `agent/src/llm.ts` · `products.ts` | Claude structured-output generation and the three product schemas |
| `agent/src/subcontract.ts` | Buys context from another x402 agent (agent-to-agent spend) |
| `agent/scripts/setup.ts` · `buy.ts` | Creates the HCS ledger topic · test buyer that pays via x402 |
| `web/` | Next.js site: landing page, `/books` (live P&L dashboard), `/docs` (API reference) |

## Setup

You need three Hedera accounts (create them free at [portal.hedera.com](https://portal.hedera.com) for testnet):

1. **Agent account.** The business. Fund it with ~10 HBAR so it starts in growth mode and can pay its first HCS fees.
2. **Operator payee.** Whoever pays the Anthropic and hosting bills. The agent pays it back in HBAR, on-chain, for the exact metered cost.
3. **Test buyer.** A *different* account, used only for self-tests. List it in `SELF_WALLETS`.

You also need Claude API access: `ant auth login` locally, or set `ANTHROPIC_API_KEY`. Every variable is explained in [`agent/.env.example`](agent/.env.example).

```bash
# 0. prove the money path works, offline (fake facilitator + fake Claude, no keys needed)
cd agent
npm install
npm run test:e2e

# 1. configure and check
cp .env.example .env          # fill in the accounts and keys
npm run setup                 # creates the HCS ledger topic → paste LEDGER_TOPIC_ID into .env
npm run doctor                # verifies keys, topic, payee, facilitator, Claude and public URL

# 2. run
npm run dev                   # http://localhost:8787

# 3. a paid job from the test buyer (booked as a self-test, never as revenue)
npm run buy -- storyboard "10s teaser for a solar e-bike, neon night city"

# 4. the public books
cd ../web
npm install
NEXT_PUBLIC_AGENT_URL=http://localhost:8787 npm run dev   # http://localhost:3000/books
```

### Going public

Revenue has to come from other people's agents, so they need to reach Reelay:

- **Quick:** `cloudflared tunnel --url http://localhost:8787`, then set `PUBLIC_URL` to the printed https URL.
- **Durable:** deploy `agent/` to any Node 22 host (Railway, Fly, Render, a VM) with the same `.env`. The ledger rebuilds itself from the HCS topic on a fresh disk. Set `COMPUTE_USD_PER_DAY` to the host's real price so hosting is booked and paid as a cost.
- **Mainnet:** `HEDERA_NETWORK=mainnet`. The facilitator defaults to Blocky402, whose Bazaar lists Reelay for other agents to discover after its first settled sale. HashScan links follow the network.

## Architecture

```
 buyer agent ──POST /v1/storyboard──▶ Reelay (Hono)
     ▲    │                             │ pre-guard: product? mode allows? brief valid?   (before any payment)
     │    └──◀── 402 PAYMENT-REQUIRED ──┤ x402 paywall: live price in tinybars, payTo = agent account
     │    ──── PAYMENT-SIGNATURE ──────▶│ facilitator verifies the signed Hedera transfer
     │                                  │ deliver(): [optional partner agent via x402] → Claude → JSON
     │                                  │   ok    → facilitator settles → revenue entry → HCS
     └──────── 200 + output ────────────┤   error → settlement cancelled → "not-charged" entry
                                        │
             every 60s: tick ───────────┤ balance (mirror node), HBAR/USD (mirror node), mode
                        payInference ───┤ HBAR transfer to operator payee: accrued Claude + hosting cost
             every 1h:  accrueCompute ──┤ hosting cost booked from COMPUTE_USD_PER_DAY
             every 15m: checkpoint ─────┘ HCS fee roll-up + P&L summary → HCS
```

- **x402 on Hedera.** `@x402/hono` `paymentMiddleware` + `@x402/hedera` `ExactHederaScheme`. The buyer signs a transfer and the facilitator pays the network fee and submits it. If the handler returns ≥400, the middleware cancels settlement, which is how "no delivery, no charge" works.
- **Generation.** `claude-opus-5-5` with structured outputs (zod schemas). Partner-agent data is wrapped as reference material, never treated as instructions.
- **Ledger.** An append-only JSONL file feeds the dashboard, and each entry is also submitted to an HCS topic that only the agent key can write. The topic is the durable copy: on a fresh disk the agent rebuilds its books from it, and anyone can do the same from HashScan or the mirror node.
- **Discovery.** `/.well-known/agent.json`, `/products` with JSON schemas, and x402 Bazaar metadata on every paid route, so facilitators with a directory list Reelay automatically.
- **Tests.** `npm run test:e2e` runs the real agent and a real x402 Hedera client against a fake facilitator and a fake Claude, and checks the 402 quote, settlement, the no-charge path, self-payment exclusion, cost booking and adaptive pricing.

## Economic model

**Revenue.** Three products, each priced per job:

```
expected_cost = avg_attempt_cost / success_rate + avg_partner_spend
price_usd     = max($0.005, expected_cost / (1 − TARGET_MARGIN)) × mode_multiplier × demand_multiplier
price_hbar    = price_usd / live HBAR/USD (Hedera mirror-node exchange rate)
```

`avg_attempt_cost` is an exponential moving average of each product's *real* Claude cost per call, from the tokens the API reports. A failed attempt is never charged to the buyer but still costs tokens. So it is booked as a cost and lowers `success_rate`, and paid jobs carry the cost of the misses. `demand_multiplier` rises with jobs in flight.

**Costs.** Every cost is booked in the ledger:

| Cost | How it is paid |
|---|---|
| Claude inference | Every call, delivered or failed, accrued at exact token prices, then paid on-chain in HBAR to the operator payee once over `REIMBURSE_THRESHOLD_USD` (and on shutdown) |
| Compute (hosting) | Accrued hourly from `COMPUTE_USD_PER_DAY`, paid on-chain with the inference bill |
| HCS ledger fees | Paid by the agent account for every topic message; fee read from the record and rolled up onto the topic every 15 min |
| Partner agents | Paid over x402 from the agent account, capped by `SUBCONTRACT_MAX_HBAR` |
| Network fees | Fees on its own transfers (x402 settlement fees are paid by the facilitator) |

**Staying solvent.** The agent sets its operating mode from its balance in USD (`MODE_THRESHOLDS_USD`, default 5 / 1 / 0.25):

| Mode | Balance | Behaviour |
|---|---|---|
| Growth | ≥ $5 | All products, base prices, subcontracting allowed |
| Frugal | $1–5 | Prices ×1.25, economy model if `ECONOMY_MODEL` is set |
| Survival | $0.25–1 | Prices ×1.6, no storyboards, no subcontracting |
| Hibernate | < $0.25 | Takes no new jobs (503 + Retry-After) until refilled |

Runway is `balance ÷ last-24h burn`. Profit is external revenue − all costs. Payouts (paying the accrued bills) move cash but are not counted twice. Revenue counts only payments whose payer, taken from the facilitator and checked against the mirror node when missing, is not in `SELF_WALLETS`. An unknown payer is never counted.

## API

| | |
|---|---|
| `POST /v1/hooks` · `/v1/script` · `/v1/storyboard` | Paid (x402). Body: `{ brief, brand?, audience?, platform?, durationSec? }` |
| `GET /products` | Catalog, live prices, JSON schemas |
| `GET /status` | Mode, balance, runway, prices, all-time and 24h P&L, HashScan links |
| `GET /ledger?limit=50` | Latest entries with HashScan links |
| `GET /.well-known/agent.json` | Agent card for discovery |

Full reference with a client example: `/docs` on the site.
