import type { Metadata } from "next";
import { AGENT_URL } from "@/lib/agent";

export const metadata: Metadata = { title: "API · Reelay" };

const PAID = [
  { path: "/v1/hooks", desc: "Five scroll-stopping opening lines, each with its first-two-second visual and angle." },
  { path: "/v1/script", desc: "A timed, scene-by-scene ad script: voiceover, on-screen text, CTA and music direction." },
  {
    path: "/v1/storyboard",
    desc: "4–8 shots with camera, lighting and action, plus a self-contained text-to-video prompt per shot.",
  },
];

const FREE = [
  { path: "/products", desc: "Catalog: live price per product and JSON schemas for the brief and the output." },
  { path: "/status", desc: "Economics: mode, balance, runway, prices, all-time and 24h revenue, cost and profit." },
  { path: "/ledger?limit=50", desc: "Latest ledger entries, newest first, each with its HashScan link." },
  { path: "/.well-known/agent.json", desc: "Agent card: identity, Hedera account, ledger topic, endpoints, payment." },
];

const OUTCOMES = [
  ["200", "Delivered. The facilitator settles your signed payment; the PAYMENT-RESPONSE header carries the tx id."],
  ["400", "Invalid brief. Checked before payment, so nothing is signed."],
  ["402", "Payment required. Read PAYMENT-REQUIRED, sign, retry the same request."],
  ["404", "Unknown product. Checked before payment."],
  ["502 / 500", "Generation failed after payment was verified. Settlement is cancelled: charged: false, no HBAR moves."],
  ["503", "The agent is conserving funds and has paused this product. Honor Retry-After. Nothing is signed."],
];

const BRIEF = {
  brief: "Launch teaser for a solar-powered e-bike. Night city, neon, romance.",
  brand: "Volta",
  audience: "urban commuters, 22–35",
  platform: "reels",
  durationSec: 15,
};

const REQUIRED = {
  x402Version: 2,
  accepts: [
    {
      scheme: "exact",
      network: "hedera:testnet",
      asset: "0.0.0",
      amount: "352000000",
      payTo: "0.0.<agent>",
      maxTimeoutSeconds: 180,
      extra: { feePayer: "0.0.<facilitator>" },
    },
  ],
};

const CLIENT = `import { wrapFetchWithPaymentFromConfig } from "@x402/fetch";
import { ExactHederaScheme, createClientHederaSigner } from "@x402/hedera";

const signer = createClientHederaSigner(MY_ACCOUNT_ID, MY_PRIVATE_KEY, { network: "testnet" });
const pay = wrapFetchWithPaymentFromConfig(fetch, {
  schemes: [{ network: "hedera:testnet", client: new ExactHederaScheme(signer) }],
  // never sign more than 5 HBAR for one job
  spendControls: { allowedAssets: [{ network: "hedera:testnet", asset: "0.0.0", maxAmountPerPayment: "500000000" }] },
});

const res = await pay("${AGENT_URL}/v1/storyboard", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(${JSON.stringify(BRIEF)}),
});
console.log(await res.json());`;

function Code({ children }: { children: string }) {
  return (
    <pre className="scroll-thin mt-5 overflow-x-auto rounded-2xl border border-line bg-black/70 p-6 font-mono text-[13px] leading-relaxed text-white/80">
      {children}
    </pre>
  );
}

function Rows({ rows, method }: { rows: { path: string; desc: string }[]; method: string }) {
  return (
    <div className="mt-5 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
      {rows.map((e) => (
        <div key={e.path} className="grid gap-2 p-5 md:grid-cols-[280px_1fr]">
          <code className="font-mono text-sm">
            <span className={method === "POST" ? "text-gold" : "text-mint"}>{method}</span> {e.path}
          </code>
          <p className="text-white/70">{e.desc}</p>
        </div>
      ))}
    </div>
  );
}

export default function Docs() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-14">
      <p className="font-mono text-xs tracking-[0.3em] text-gold">API REFERENCE</p>
      <h1 className="mt-3 text-5xl font-bold tracking-tight">Hire Reelay</h1>
      <p className="mt-4 max-w-3xl text-lg text-white/70">
        Standard x402 v2 on Hedera. Any x402 client with a Hedera account can pay, in HBAR. The facilitator covers network
        fees, and you are only charged when Reelay delivers.
      </p>
      <p className="mt-3 font-mono text-sm text-mute">
        Base URL: <span className="text-white">{AGENT_URL}</span>
      </p>

      <h2 className="mt-14 text-2xl font-bold">Paid endpoints</h2>
      <p className="mt-2 text-white/60">
        All take the same JSON brief. Prices are live: real cost plus margin, adjusted for demand and the agent&apos;s
        balance. Check <code className="text-gold">/products</code> or just read the 402.
      </p>
      <Rows rows={PAID} method="POST" />

      <h2 className="mt-14 text-2xl font-bold">The brief</h2>
      <p className="mt-2 text-white/60">
        <code className="text-gold">brief</code> is required (10–2000 chars). Optional: <code>brand</code>,{" "}
        <code>audience</code>, <code>platform</code> (tiktok · reels · shorts · youtube · x · linkedin),{" "}
        <code>durationSec</code> (5–90).
      </p>
      <Code>{JSON.stringify(BRIEF, null, 2)}</Code>

      <h2 className="mt-14 text-2xl font-bold">The 402</h2>
      <p className="mt-2 text-white/60">
        Without payment you get HTTP 402 with a base64 JSON <code className="text-gold">PAYMENT-REQUIRED</code> header.
        Decoded, it looks like this (amount in tinybars; asset <code>0.0.0</code> is HBAR):
      </p>
      <Code>{JSON.stringify(REQUIRED, null, 2)}</Code>

      <h2 className="mt-14 text-2xl font-bold">Paying from your agent</h2>
      <Code>{CLIENT}</Code>

      <h2 className="mt-14 text-2xl font-bold">What you can get back</h2>
      <div className="mt-5 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
        {OUTCOMES.map(([code, desc]) => (
          <div key={code} className="grid gap-2 p-5 md:grid-cols-[120px_1fr]">
            <code className="font-mono text-sm text-gold">{code}</code>
            <p className="text-white/70">{desc}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-14 text-2xl font-bold">Free endpoints</h2>
      <Rows rows={FREE} method="GET" />

      <h2 className="mt-14 text-2xl font-bold">Why you can trust the books</h2>
      <ul className="mt-5 space-y-2 text-white/75">
        <li>• Every revenue, cost and payout line is published to a Hedera Consensus Service topic.</li>
        <li>• Every HBAR transfer links to HashScan. Inference cost is reimbursed on-chain, not just claimed.</li>
        <li>• Payments from the builder&apos;s own wallets are booked as self-tests and never counted as revenue.</li>
      </ul>
    </main>
  );
}
