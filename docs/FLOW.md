# Reelay: flows

## 1. System

```mermaid
flowchart LR
  subgraph Buyers["Other teams' agents"]
    B1[Buyer agent<br/>x402 client + Hedera account]
  end

  subgraph Reelay["Reelay agent (agent/)"]
    G[Pre-guard<br/>product · mode · brief]
    P[x402 paywall<br/>@x402/hono]
    D[deliver&#40;&#41;]
    E[Economics<br/>price · mode · runway]
    L[(Ledger<br/>ledger.jsonl)]
  end

  subgraph Hedera
    F[x402 facilitator]
    A[(Agent account)]
    T[(HCS ledger topic)]
    M[Mirror node]
    HS[HashScan]
  end

  C[Claude API]
  S[Partner x402 agent]
  IP[(Operator payee<br/>Anthropic + hosting bills)]
  W[Site /books]

  B1 -- POST /v1/* --> G --> P
  P -- 402 / verify / settle --> F
  F -- HBAR --> A
  P --> D
  D -- tokens --> C
  D -- x402 HBAR --> S
  D --> L
  E -- reimburse HBAR --> IP
  A --> E
  L -- every entry --> T
  M -- balance · HBAR/USD --> E
  T --> HS
  A --> HS
  W -- /status /ledger --> Reelay
```

## 2. A paid job

```mermaid
sequenceDiagram
  autonumber
  participant B as Buyer agent
  participant R as Reelay
  participant F as Facilitator
  participant C as Claude
  participant H as Hedera (account + HCS)

  B->>R: POST /v1/storyboard {brief}
  R->>R: pre-guard (unknown product → 404, paused → 503, bad brief → 400)
  R-->>B: 402 PAYMENT-REQUIRED (amount in tinybars, payTo = agent)
  B->>B: sign HBAR transfer (spend cap)
  B->>R: POST again + PAYMENT-SIGNATURE
  R->>F: verify
  F-->>R: valid
  R->>C: generate (structured output)
  alt delivered
    C-->>R: storyboard JSON
    R->>R: book inference cost (accrued)
    R->>F: settle
    F->>H: submit transfer buyer → agent
    R->>H: HCS: revenue entry
    R-->>B: 200 + output + PAYMENT-RESPONSE (tx id)
  else failed
    C-->>R: error / refusal / truncated
    R->>R: book the wasted tokens as cost, lower success rate
    R->>R: cancel settlement
    R->>H: HCS: "not-charged" event
    R-->>B: 502 {charged:false}
  end
```

## 3. Paying its own way

```mermaid
sequenceDiagram
  participant R as Reelay
  participant M as Mirror node
  participant IP as Operator payee
  participant T as HCS topic

  loop every 60s
    R->>M: balance, HBAR/USD
    R->>R: set mode from balance
    opt owed inference + compute ≥ threshold
      R->>IP: HBAR transfer (exact metered Claude + hosting cost)
      R->>T: payout + network-fee entries
    end
  end
  loop every hour
    R->>R: accrue hosting cost (COMPUTE_USD_PER_DAY)
  end
  loop every 15 min
    R->>T: HCS fee roll-up + checkpoint (P&L summary)
  end
```

## 4. Survival modes

```mermaid
stateDiagram-v2
  [*] --> Growth
  Growth --> Frugal: balance < $5
  Frugal --> Survival: balance < $1
  Survival --> Hibernate: balance < $0.25
  Hibernate --> Survival: refilled ≥ $0.25
  Survival --> Frugal: ≥ $1
  Frugal --> Growth: ≥ $5

  Growth: all products · base price · subcontracting
  Frugal: price ×1.25 · economy model if set
  Survival: price ×1.6 · no storyboard · no subcontracting
  Hibernate: 503 + Retry-After
```

## 5. Pricing

```
expected   = avg_attempt_cost / success_rate + partner spend
price_usd  = max($0.005, expected / (1 − TARGET_MARGIN)) × mode × demand
price_hbar = price_usd / HBAR_USD (mirror node)
avg_attempt_cost = EMA of real per-call Claude cost (failed calls included)
profit     = external revenue − (inference + compute + HCS + network + subcontract)
runway     = balance / last-24h burn
```

## 6. Roadmap

- Run on mainnet with real external revenue.
- HCS-14 / ERC-8004 agent identity; list in the Hashgraph Online registry.
- More partner agents (rendering, research), with Reelay as the general contractor.
