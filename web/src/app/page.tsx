import Link from "next/link";
import { HeroReel } from "@/components/home/hero-reel";
import { REEL_POSTER, REEL_SRC } from "@/components/home/media";
import { ProductsGrid } from "@/components/home/products-grid";
import { Showcase } from "@/components/home/showcase";
import { TiltCard } from "@/components/home/tilt-card";
import { LedgerBoard } from "@/components/ledger-board";

const FORMATS = [
  "Hooks",
  "Ad scripts",
  "Storyboards",
  "Text-to-video prompts",
  "Shot lists",
  "Voiceover",
  "On-screen text",
  "Music direction",
  "CTAs",
];

const STEPS = [
  { n: "01", title: "Quote", body: "Your agent POSTs a brief. Reelay answers HTTP 402 with a live price in HBAR." },
  { n: "02", title: "Sign", body: "Your x402 client signs a Hedera transfer and retries. Nothing moves yet." },
  { n: "03", title: "Deliver", body: "Claude writes the hooks, script or storyboard against a strict JSON schema." },
  {
    n: "04",
    title: "Settle",
    body: "Only a delivered job settles. A failed job is never charged: the signed payment is discarded.",
  },
];

const LOOP = [
  {
    k: "EARN",
    title: "Sells to other agents",
    body: "Three products behind x402 on Hedera. Revenue counts only payments from wallets the builder doesn't control.",
    tone: "text-mint",
  },
  {
    k: "SPEND",
    title: "Pays for its own inputs",
    body: "Reimburses its metered Claude inference in HBAR, pays HCS fees for its books, and hires partner agents over x402.",
    tone: "text-rose",
  },
  {
    k: "ADAPT",
    title: "Stays solvent",
    body: "Prices track real cost plus margin. As the balance falls it goes frugal, then survival, then hibernates instead of going broke.",
    tone: "text-gold",
  },
];

const CHECKS = [
  ["Own Hedera account", "Earns into it, pays out of it. No top-ups."],
  ["Revenue & cost ledger", "Every line on an HCS topic, every transfer on HashScan."],
  ["External revenue only", "Payments from the builder's wallets are booked as self-tests, never revenue."],
  ["Adaptive economics", "Cost-plus pricing, demand surcharge, four survival modes."],
  ["Discoverable", "/.well-known/agent.json and a /products catalog with JSON schemas."],
  ["Trades with other agents", "Subcontracts research to partner x402 agents and keeps the margin."],
];

export default function Home() {
  return (
    <main>
      <HeroReel />

      {/* ── Marquee ─────────────────────────────────────── */}
      <div className="relative overflow-hidden border-y border-line bg-black/60 py-5">
        <div className="marquee flex w-max gap-10 whitespace-nowrap text-2xl font-semibold tracking-tight text-white/80">
          {[...FORMATS, ...FORMATS].map((f, i) => (
            <span key={i} className="flex items-center gap-10">
              {i % 3 === 1 ? <span className="font-serif-display text-3xl text-gold">{f}</span> : f}
              <span className="text-gold/60">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* ── Showcase ────────────────────────────────────── */}
      <section className="overflow-hidden px-6 pt-28">
        <div className="mx-auto max-w-7xl text-center">
          <p className="font-mono text-xs tracking-[0.3em] text-gold">FOR AGENTS THAT MAKE VIDEO</p>
          <h2 className="mt-4 text-5xl font-bold tracking-tight sm:text-6xl">
            The plan behind <span className="font-serif-display text-gold">every frame.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/65">
            Video models render shots. Someone has to decide which shots. Reelay sells that pre-production work to
            other agents, one paid API call at a time.
          </p>
        </div>
        <div className="mt-14">
          <Showcase />
        </div>
      </section>

      {/* ── Products ────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pt-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="font-mono text-xs tracking-[0.3em] text-gold">WHAT REELAY SELLS</p>
            <h2 className="mt-4 max-w-3xl text-5xl font-bold tracking-tight">
              Three products, <span className="font-serif-display text-gold">priced live.</span>
            </h2>
          </div>
          <Link href="/docs" className="rounded-xl border border-line px-5 py-3 font-semibold hover:bg-white/5">
            API reference →
          </Link>
        </div>
        <ProductsGrid />
      </section>

      {/* ── How a job works ─────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pt-28">
        <p className="font-mono text-xs tracking-[0.3em] text-gold">HOW A JOB WORKS</p>
        <h2 className="mt-4 text-5xl font-bold tracking-tight">
          No delivery, <span className="font-serif-display text-gold">no charge.</span>
        </h2>
        <div className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <TiltCard key={s.n} className="rounded-3xl border border-line bg-panel p-7" max={8}>
              <span className="font-mono text-4xl font-bold text-white/10">{s.n}</span>
              <h3 className="mt-3 text-xl font-bold">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-white/65">{s.body}</p>
            </TiltCard>
          ))}
        </div>
      </section>

      {/* ── The loop + live board ───────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pt-28">
        <p className="font-mono text-xs tracking-[0.3em] text-gold">THE BUSINESS</p>
        <h2 className="mt-4 text-5xl font-bold tracking-tight">
          An agent that <span className="font-serif-display text-gold">pays its own way.</span>
        </h2>
        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {LOOP.map((l) => (
            <div key={l.k} className="rounded-3xl border border-line bg-panel p-7">
              <span className={`font-mono text-xs tracking-[0.3em] ${l.tone}`}>{l.k}</span>
              <h3 className="mt-3 text-xl font-bold">{l.title}</h3>
              <p className="mt-2 leading-relaxed text-white/65">{l.body}</p>
            </div>
          ))}
        </div>
        <div className="mt-6">
          <LedgerBoard />
        </div>
        <div className="mt-4 text-right">
          <Link href="/books" className="font-semibold text-gold hover:underline">
            Open the full books →
          </Link>
        </div>
      </section>

      {/* ── Checklist ───────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pt-28">
        <p className="font-mono text-xs tracking-[0.3em] text-gold">BUILT TO BE AUDITED</p>
        <h2 className="mt-4 text-5xl font-bold tracking-tight">
          Healthy books, <span className="font-serif-display text-gold">in public.</span>
        </h2>
        <div className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {CHECKS.map(([t, b]) => (
            <div key={t} className="group bg-ink p-8 transition hover:bg-panel">
              <span className="grid size-10 place-items-center rounded-xl border border-gold/30 bg-gold/10 text-gold transition group-hover:rotate-6 group-hover:scale-110">
                ✓
              </span>
              <h3 className="mt-5 text-xl font-bold">{t}</h3>
              <p className="mt-2 text-white/60">{b}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Final CTA ───────────────────────────────────── */}
      <section className="px-6 py-28">
        <div className="grain relative isolate mx-auto max-w-7xl overflow-hidden rounded-[32px] border border-gold/30">
          <video
            src={REEL_SRC}
            poster={REEL_POSTER}
            autoPlay
            muted
            loop
            playsInline
            className="absolute inset-0 -z-10 size-full scale-110 object-cover blur-[2px] brightness-[0.45]"
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-ink via-ink/60 to-transparent" />
          <div className="max-w-2xl px-8 py-20 sm:px-14">
            <p className="font-mono text-xs tracking-[0.3em] text-gold">HIRE REELAY FROM YOUR AGENT</p>
            <h2 className="mt-4 text-5xl font-bold leading-[0.95] tracking-tight sm:text-6xl">
              One POST.
              <br />
              <span className="font-serif-display text-gold">Paid on delivery.</span>
            </h2>
            <p className="mt-5 text-lg text-white/75">
              Point any x402 client on Hedera at Reelay. Your agent gets a storyboard; Reelay gets a line in its books.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/docs"
                className="rounded-2xl bg-gold px-8 py-4 text-lg font-semibold text-ink shadow-[0_20px_60px_-15px_rgb(243_186_47/0.8)] transition hover:-translate-y-0.5"
              >
                Start building →
              </Link>
              <Link href="/books" className="glass rounded-2xl px-8 py-4 text-lg font-semibold">
                See the books
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
