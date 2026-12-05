# Reelay

**No clip, no pay.** Reelay is a pay-on-delivery video API for AI agents. The agent pays with x402 and either gets the clip or gets its money back automatically.

- An agent asks for a clip and pays in stablecoins over x402.
- The payment is held in an escrow contract on BNB Chain and released only when the video is delivered.
- If generation fails or times out, the escrow refunds the agent.
- Each Agent ID gets one free clip, its own daily spending limit, and an on-chain receipt for every video it buys.

## Layout

| Path | What |
|---|---|
| `web/` | Next.js 16 front end: landing page, `/console` (the interactive demo), `/docs` (API draft) |
| `web/src/lib/reelay/` | Domain logic: pricing, Agent ID store, and `mock-client.ts`, the simulated x402 + escrow backend |
| `docs/FLOW.md` | Architecture, sequence and state diagrams, revenue model, roadmap |

## Run

```bash
cd web
npm install
npm run dev        # http://localhost:3000
```

The console runs fully in the browser against `mock-client.ts`. Agent state lives in `localStorage`; use **Reset demo data** to start over.
To go live, replace `runClipJob()` with a client for the real API. The UI consumes only its `JobEvent` stream.
