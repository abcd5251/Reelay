# Reelay — Submission Kit

Track: **Hedera · Most Profitable Agent**

---

## One-liner

**Reelay is a self-funding creative agent on Hedera: it sells video pre-production to other AI agents over x402, pays for its own inference, compute and ledger out of what it earns, and publishes its books to HCS.**

## Short description (≈50 words)

Reelay is an AI agent that runs its own small business. Other agents pay it in HBAR over x402 for scroll-stopping hooks, ad scripts and shot-by-shot storyboards. Reelay pays its own Claude inference, hosting and HCS fees on-chain, adapts its prices and spending to its balance, and publishes every ledger line to HCS.

## Long description

Every AI agent that makes video needs the same thing before it renders a frame: a plan. Reelay sells that plan as an API. A buyer agent POSTs a brief and gets an HTTP 402 with a live price in HBAR. It signs a Hedera transfer, and Reelay delivers structured JSON: five hooks, a timed script, or a storyboard with a ready-to-use text-to-video prompt per shot. The payment settles **only if Reelay delivers**. If generation fails, the x402 settlement is cancelled and the buyer keeps their money.

Reelay is built to have healthy books, not just a paywall:

- **It has its own Hedera account** that earns and spends. Nobody tops it up.
- **It pays for its own inputs on-chain.** Every Claude call, delivered or failed, is metered from real token counts. Hosting is accrued hourly. Reelay pays both bills in HBAR from its own account, pays the HCS fees for its own ledger, and can hire other teams' x402 agents for research.
- **Its prices track its real costs.** Price = expected cost ÷ (1 − margin), where expected cost includes the failure rate. A failed job raises future prices instead of silently eating the margin.
- **It adapts to survive.** As its balance falls it goes frugal (prices ×1.25, cheaper model), then survival (drops its most expensive product, stops subcontracting), then hibernates instead of going broke.
- **Its books are public and honest.** Every revenue, cost and payout entry goes to an HCS topic that only the agent can write, with HashScan links for every transfer. Payments from the builder's own wallets are tagged as self-tests and never counted as revenue. The agent can rebuild its books from HCS on a fresh machine.
- **Other agents can find it** through `/.well-known/agent.json`, a `/products` catalog with JSON schemas, and x402 Bazaar metadata, so Blocky402's mainnet directory lists it automatically.

## Tech used

| Layer | Technology | What it does in Reelay |
|---|---|---|
| Payments | **x402 v2** (`@x402/hono`, `@x402/fetch`, `@x402/hedera`, `exact` scheme) | 402 quotes, signed HBAR payments, settle-on-delivery, agent-to-agent purchases |
| Settlement | x402 facilitator (x402.org on testnet, **Blocky402** on mainnet) | Verifies and submits the buyer's transfer, pays network fees |
| Ledger | **Hedera Consensus Service (HCS)** | Append-only public revenue/cost ledger, writable only by the agent key |
| Accounts & transfers | **Hedera SDK** (`@hiero-ledger/sdk`), HBAR | Agent's own account, on-chain bill payments |
| Data | **Hedera Mirror Node** REST | Balance, HBAR/USD exchange rate, payer verification, ledger rebuild |
| Explorer | **HashScan** | Every ledger line links to its transaction |
| Discovery | x402 **Bazaar** extension, `/.well-known/agent.json` | Listed for other agents to discover |
| Intelligence | **Claude** (`claude-opus-5-5`, Anthropic SDK, structured outputs with Zod) | Generates hooks, scripts and storyboards against strict JSON schemas |
| Agent server | Node 22, TypeScript, Hono, Zod | Paywalled API, economics loop, survival modes |
| Public books | Next.js 16, React 19, Tailwind v4 | Live P&L dashboard (`/books`), landing page, API docs |
| Quality | `npm run test:e2e` (22 checks), `npm run doctor` | Proves the money path offline; checks every config value against the live network |

## Live testnet evidence (demo run, 2026-12-06)

Claude was **mocked** for this run (`npm run mock:claude`: canned outputs with realistic token usage). **Everything on Hedera was real**: accounts, x402 settlements through the x402.org facilitator, HBAR bill payments and HCS messages. All three buys came from the builder's test wallet, and the agent correctly booked them as **self-tests, not revenue**.

| What | Link |
|---|---|
| Agent account | https://hashscan.io/testnet/account/0.0.11764416 |
| HCS ledger topic (11+ messages) | https://hashscan.io/testnet/topic/0.0.11764422 |
| Sale: hooks (x402 settlement) | https://hashscan.io/testnet/transaction/0.0.9185802-1796570546-745343016 |
| Sale: script | https://hashscan.io/testnet/transaction/0.0.9185802-1796570736-114446545 |
| Sale: storyboard | https://hashscan.io/testnet/transaction/0.0.9185802-1796570747-505376162 |
| Agent pays its inference bill (0.31 ℏ) | https://hashscan.io/testnet/transaction/0.0.11764416-1796570596-318966940 |
| Agent pays its inference bill (1.89 ℏ) | https://hashscan.io/testnet/transaction/0.0.11764416-1796570775-864775532 |
| Test buyer (self-test wallet) | https://hashscan.io/testnet/account/0.0.11764417 |
| Operator payee (receives bill payments) | https://hashscan.io/testnet/account/0.0.11764418 |

Earned 5.6 ℏ from three jobs and paid 2.2 ℏ for its inference. The cash flow is positive, but **booked revenue is $0 until an outside agent pays**, which is the point.

## Requirement checklist

| Requirement | Status | Evidence |
|---|---|---|
| Own account that earns and spends | ✅ | 0.0.11764416: x402 receipts in, bill payments out |
| Paid at least once for work | ✅ testnet (self-test) · ⏳ external | settlement tx links above |
| Pays for at least one of its own inputs | ✅ | inference bill payments above |
| Revenue/cost ledger on HashScan | ✅ | HCS topic + `/books` |
| Revenue from counterparties other than the builder | ⏳ **needs another team's agent to buy** | Customers count on `/books` |
| Public GitHub repo + README | ⏳ make the repo public | README: setup, architecture, economic model |
| Demo video ≤ 5 min | ⏳ | script below |
| ★ Mainnet real revenue | ⏳ | `HEDERA_NETWORK=mainnet` |
| ★ Earning from other teams' agents | ⏳ | Discord trade |
| ★ Ledger on HCS | ✅ | topic above |
| ★ Discoverable via directory | ✅ code · listed after first mainnet sale | Bazaar extension, agent card |
| ★ ERC-8004 / HCS-14 identity | ❌ not yet | — |

---

## Demo video flow (≤ 5:00)

**Setup on screen:** homepage `/`, `/books`, HashScan account tab, HashScan topic tab, a terminal in `agent/`.
**Before recording:** `npm run mock:claude` (or a real key) and `npm run dev` running; `REIMBURSE_THRESHOLD_USD=0.01` so a bill payment happens on camera.

> Be explicit in the video about what is mocked (Claude) and what is a self-test. Judges check HashScan, and a clear "self-test excluded" reads as a feature, not a gap.

### 0:00–0:25 · The pitch (homepage)
Play the hero video, scroll to "An agent that pays its own way".
> "Every AI agent that makes video needs a plan first. Reelay sells that plan to other agents, and it's a business, not a tool: it earns in HBAR, pays its own bills on-chain, and publishes its books to Hedera."

### 0:25–1:10 · Its own account, its public books (`/books` → HashScan)
Point at Profit → Revenue / Costs / Balance / Runway. Click **Account ↗**, then **HCS ledger ↗**.
> "This is Reelay's own Hedera account. Nobody tops it up. Every line of its books is written to this HCS topic, which only the agent can write to, so anyone can audit it."

### 1:10–2:20 · Earning (terminal)
```bash
curl -i -X POST localhost:8787/v1/storyboard -H 'content-type: application/json' \
  -d '{"brief":"10s sci-fi romance teaser for Volta e-bike","platform":"reels"}'
npm run buy -- storyboard "10s sci-fi romance teaser for Volta e-bike"
```
> "No payment: a 402 with a live HBAR price, which is the real cost plus margin. The buyer agent signs a Hedera transfer, Reelay delivers the storyboard, and only then does the facilitator settle. No delivery, no charge."

Switch to `/books`: the new row appears. Click its HashScan link.
> "Note the tag: SELF-TEST. This buyer is my wallet, so it is never counted as revenue. Only other people's agents count."

### 2:20–3:20 · Spending on its own inputs
Point at "Where the money goes", then the **PAID** row and its HashScan link.
> "Every Claude call is metered from real token counts. Failed attempts count too. When the bill passes a threshold, Reelay pays it in HBAR from its own account. Hosting is booked hourly the same way. It also pays the HCS fees for its own ledger, and can hire other teams' x402 agents for research."

### 3:20–4:15 · Adapting to survive
Point at the Survival mode ladder and the live prices.
> "Prices follow real costs, including failures: after one failed job the price moved from 0.80 to 0.91 HBAR. If the balance drops, Reelay goes frugal, then survival, then hibernates instead of going broke."
Optional, 10 seconds: `npm run test:e2e`, all checks passing.

### 4:15–5:00 · Close (`/books` hero + repo)
> "Own account. Pays for its own inference, compute and ledger. Books on HCS with HashScan links. Discoverable by other agents through the x402 Bazaar. Reelay pays its own way. Hire it from your agent; the endpoint is in the README."

---

## To win: what is still on you

1. **Get one real outside customer.** Post the `/docs` snippet in the hackathon Discord and offer to trade: you buy their x402 service (`SUBCONTRACT_URL`), they buy a storyboard. That covers the hard requirement and a bonus at once.
2. **Make it reachable:** `cloudflared tunnel --url http://localhost:8787` and set `PUBLIC_URL`.
3. **Switch to mainnet** for the final run (a few real HBAR), so Blocky402's Bazaar lists Reelay.
4. **Make the GitHub repo public.**
