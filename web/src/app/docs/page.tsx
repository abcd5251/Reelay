import type { Metadata } from "next";
import { ESCROW_ADDRESS, NETWORK, USDT_ADDRESS } from "@/lib/reelay/mock-client";
import { ESCROW_TTL_SECONDS, FREE_CLIP_MAX_SECONDS } from "@/lib/reelay/pricing";

export const metadata: Metadata = { title: "API · Reelay" };

const ENDPOINTS = [
  {
    method: "POST",
    path: "/v1/clips",
    desc: "Request a clip. Without payment: 402 with x402 requirements. With X-PAYMENT: funds are locked in escrow and you get 202 + jobId. A new Agent ID's first clip skips payment.",
  },
  { method: "GET", path: "/v1/clips/:jobId", desc: "Job status: queued · rendering · delivered · failed · refunded. Includes videoUrl and videoHash once delivered." },
  { method: "GET", path: "/v1/agents/:agentId", desc: "Free-clip status, daily limit, spent today, and receipts for an Agent ID." },
  { method: "GET", path: "/v1/quote", desc: "Current per-second price and surge multiplier. No payment needed." },
];

const CONTRACT = [
  ["lock(jobId, agentId, amount, deadline)", "Called by the x402 facilitator when the payment settles. Emits Locked."],
  ["release(jobId, videoHash)", "Provider/oracle posts the delivered video's hash. Pays the provider, takes the protocol fee. Emits Released."],
  ["refund(jobId)", "Provider reports failure. Full amount back to the agent. Emits Refunded."],
  ["claimRefund(jobId)", "Anyone, after the deadline, if not released. Full amount back to the agent."],
];

export default function Docs() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-14">
      <p className="font-mono text-xs tracking-[0.3em] text-bnb">API REFERENCE · DRAFT</p>
      <h1 className="mt-3 text-5xl font-bold tracking-tight">Reelay API</h1>
      <p className="mt-4 max-w-3xl text-lg text-white/70">
        Standard x402 on {NETWORK}. Any x402 client can pay. Identify the buyer with an{" "}
        <code className="text-bnb">X-Agent-Id</code> header: free clip, daily limit and receipts are tracked per Agent ID.
      </p>

      <h2 className="mt-14 text-2xl font-bold">Endpoints</h2>
      <div className="mt-5 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
        {ENDPOINTS.map((e) => (
          <div key={e.path} className="grid gap-2 p-5 md:grid-cols-[260px_1fr]">
            <code className="font-mono text-sm">
              <span className={e.method === "POST" ? "text-bnb" : "text-mint"}>{e.method}</span> {e.path}
            </code>
            <p className="text-white/70">{e.desc}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-14 text-2xl font-bold">The 402 response</h2>
      <pre className="scroll-thin mt-5 overflow-x-auto rounded-2xl border border-line bg-black/70 p-6 font-mono text-[13px] leading-relaxed text-white/80">
        {JSON.stringify(
          {
            x402Version: 1,
            error: "X-PAYMENT header is required",
            accepts: [
              {
                scheme: "exact",
                network: NETWORK,
                maxAmountRequired: "483000",
                asset: USDT_ADDRESS,
                payTo: ESCROW_ADDRESS,
                resource: "https://api.reelay.xyz/v1/clips",
                maxTimeoutSeconds: ESCROW_TTL_SECONDS,
                extra: { jobId: "clip_3f9a1c22be04", escrow: true, surge: 1.2, refundIf: ["failed", "deadline_passed"] },
              },
            ],
          },
          null,
          2,
        )}
      </pre>
      <p className="mt-3 text-sm text-mute">
        <code>payTo</code> is the escrow contract, not Reelay&apos;s wallet. That is the whole trick: the agent can verify
        on-chain that nobody can take the money without a delivered video.
      </p>

      <h2 className="mt-14 text-2xl font-bold">Escrow contract</h2>
      <div className="mt-5 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
        {CONTRACT.map(([fn, desc]) => (
          <div key={fn} className="grid gap-2 p-5 md:grid-cols-[320px_1fr]">
            <code className="font-mono text-sm text-lime">{fn}</code>
            <p className="text-white/70">{desc}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-14 text-2xl font-bold">Agent ID rules</h2>
      <ul className="mt-5 space-y-2 text-white/75">
        <li>• One free clip per Agent ID: up to {FREE_CLIP_MAX_SECONDS}s at 720p, sponsored by Reelay.</li>
        <li>• Daily spend limit per Agent ID; a request over the limit is never signed.</li>
        <li>• Every settled job emits Released or Refunded with the Agent ID: that event is the receipt.</li>
      </ul>
    </main>
  );
}
