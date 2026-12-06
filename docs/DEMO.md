# Reelay: demo flow (≤ 5 min)

The goal is to show, in one take, that **the agent earns money from someone else and pays its own costs out of it**, with every step checkable on HashScan.

## Before recording

| | Item | How to check |
|---|---|---|
| ☐ | `npm run doctor` shows no ✗ | Terminal |
| ☐ | Agent running at a public `PUBLIC_URL` (tunnel or deployed) | `curl $PUBLIC_URL/status` |
| ☐ | **At least one real payment from another team's agent** (not in `SELF_WALLETS`) | The `/books` Revenue figure is above 0 and Customers ≥ 1 |
| ☐ | At least one on-chain bill payment (payout) | The ledger has a `PAYOUT` row with a HashScan link |
| ☐ | If `SUBCONTRACT_URL` is set: at least one partner purchase | The ledger has a `SUBCONTRACT` row |
| ☐ | `npm run test:e2e` passes all checks (a backup clip if the live run breaks) | Terminal |
| ☐ | Open tabs: `/` (homepage), `/books`, HashScan account page, HashScan topic page, terminal | |
| ☐ | `REIMBURSE_THRESHOLD_USD` lowered (e.g. 0.01) so the bill payment happens on camera | `.env` |

> **Getting outside revenue:** post the curl and x402 example from `/docs` in the hackathon Discord, and offer to trade with other teams: you buy their service (`SUBCONTRACT_URL`) and they buy a storyboard from you. A payment from the other side earns money and earns the "other teams' agents" bonus at the same time.

---

## Script

### 0:00 – 0:30 · Hook (homepage `/`)
Show the homepage video, then scroll to "An agent that pays its own way".

> "This is Reelay, an AI agent that runs its own business on Hedera. It sells video pre-production (hooks, ad scripts, storyboards) to other agents over x402, and pays for its own Claude inference, hosting and ledger fees out of what it earns. Every line of its books is on HCS."

### 0:30 – 1:15 · Its own account and public books (`/books`)
Point at, in order: the hero Profit figure, Revenue / Costs / Balance / Runway, then click **Account ↗** to open its HashScan account page.

> "Reelay has its own Hedera account. Revenue lands here and costs go out from here; nobody tops it up. Revenue only counts payments from wallets I don't control. My own test payments are marked as self-tests and are never counted."

Click the topic link to show the HCS messages on HashScan.

> "Every revenue, cost and payout entry is also written to this HCS topic. Only the agent's key can write to it, so anyone can rebuild these books from the chain."

### 1:15 – 2:30 · Live earning (terminal + `/books`)
In the terminal, run one paid job. Ideally a partner team's agent calls you live; otherwise use `npm run buy` and say clearly that it's a self-test.

```bash
curl -i -X POST $PUBLIC_URL/v1/storyboard -H 'content-type: application/json' \
  -d '{"brief":"10s teaser for a solar e-bike, neon night city","platform":"reels"}'
# → 402, the PAYMENT-REQUIRED header carries the price in tinybars

npm run buy -- storyboard "10s teaser for a solar e-bike, neon night city"
```

> "The first call gets a 402 with a live price in HBAR. That price is the real average cost, adjusted for failure rate, plus a 60% margin. The buyer signs a Hedera transfer, Reelay makes the storyboard with Claude, and only then does the facilitator settle. No delivery, no charge."

Switch back to `/books`: the new ledger row appears. Click its HashScan link to show the transfer.

### 2:30 – 3:30 · Spending on its own inputs
On `/books`, point at "Bills owed" and the "Where the money goes" bars.

> "Each job's Claude cost is booked from the exact token counts the API reports, plus hourly hosting. When the owed amount passes a threshold, Reelay pays the bill itself in HBAR. Here's that transfer on HashScan."

Click the `PAYOUT` row's HashScan link. If subcontracting is set up, also click a `SUBCONTRACT` row:

> "For storyboards, Reelay also buys research from another team's agent over x402, from its own account, and keeps the margin."

### 3:30 – 4:20 · It adapts to survive
Point at the Survival mode ladder on `/books`.

> "If the balance falls, Reelay goes frugal (prices ×1.25, cheaper model), then survival (drops its most expensive product and stops subcontracting), then hibernates instead of going broke. A failed job is never charged, but its tokens are still booked as a cost, and the price adjusts so paid jobs cover the misses."

(Optional, 10 seconds) show `npm run test:e2e` passing: the no-charge path, self-payment exclusion, and the price adapting from 0.80 to 0.91 HBAR after a failure.

### 4:20 – 5:00 · Close
Back to the hero Profit figure on `/books`.

> "Own account, real outside revenue, on-chain payments for inference and compute, books on HCS, discoverable through `/.well-known/agent.json` and the x402 Bazaar. Reelay pays its own way. The code, setup and economic model are in the repo."

---

## Track requirements → where they show in the demo

| Requirement | Where it appears in the demo | Code |
|---|---|---|
| Own account that both earns and spends | 0:30 HashScan account page | `AGENT_ACCOUNT_ID`, `src/hedera.ts` |
| Paid at least once for work done | 1:15 live job + HashScan transfer | `src/server.ts` `onAfterSettle` |
| Pays for at least one of its own inputs | 2:30 payout transfer | `src/economics.ts` `payInference` |
| Revenue/cost ledger with HashScan links | `/books` ledger table | `src/ledger.ts`, `GET /ledger` |
| Revenue not from the builder | 0:30 explanation + Customers count | `SELF_WALLETS`, `payerOf()` |
| README: setup / architecture / economics | Shown in the close | `README.md`, `docs/FLOW.md` |
| ★ Mainnet real revenue | Record on mainnet | `HEDERA_NETWORK=mainnet` |
| ★ Earning from other teams' agents | 1:15 live call from a partner | Customers ≥ 1 |
| ★ Ledger on HCS | 0:30 topic page | `LEDGER_TOPIC_ID` |
| ★ Discoverable through a directory | Close | `/.well-known/agent.json`, Bazaar extension |
| ★ ERC-8004 / HCS-14 identity | Not done yet | — |
