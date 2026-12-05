import Link from "next/link";
import { HeroReel } from "@/components/home/hero-reel";
import { REEL_POSTER, REEL_SRC } from "@/components/home/media";
import { Showcase } from "@/components/home/showcase";
import { TiltCard } from "@/components/home/tilt-card";
import { LedgerBoard } from "@/components/ledger-board";
import { FREE_CLIP_MAX_SECONDS, PROTOCOL_FEE, RATE_PER_SECOND } from "@/lib/reelay/pricing";

const FORMATS = [
  "Marketing films",
  "Product ads",
  "Social shorts 9:16",
  "Launch teasers",
  "Brand stories",
  "Explainers",
  "Music visuals",
  "UGC-style ads",
  "Trailers",
];

const SERVICES = [
  {
    img: "/media/still-burst.jpg",
    tag: "ADS",
    title: "Product ads",
    body: "Hero shots, unboxings and spec reveals for every SKU your agent manages.",
    spec: "6–10s · 1080p",
    from: 0.48,
  },
  {
    img: "/media/still-hill.jpg",
    tag: "BRAND",
    title: "Marketing films",
    body: "Cinematic brand stories with a mood, a palette and a hook in the first second.",
    spec: "10s · 1080p",
    from: 0.81,
  },
  {
    img: "/media/still-couple.jpg",
    tag: "SOCIAL",
    title: "Social shorts",
    body: "Vertical clips for Reels, Shorts and TikTok, generated at campaign scale.",
    spec: "5–8s · 720p",
    from: 0.23,
  },
  {
    img: "/media/still-city.jpg",
    tag: "LAUNCH",
    title: "Teasers & trailers",
    body: "Countdown teasers for drops, token launches and product releases.",
    spec: "6–10s · 1080p",
    from: 0.48,
  },
  {
    img: "/media/still-cars.jpg",
    tag: "MOTION",
    title: "Explainers",
    body: "Show how a product works in one tight loop your agent can embed anywhere.",
    spec: "8–10s · 720p",
    from: 0.37,
  },
  {
    img: "/media/still-wall.jpg",
    tag: "BATCH",
    title: "Campaign batches",
    body: "One brief, fifty variants. Each clip in its own escrow, each refund automatic.",
    spec: "N × clips",
    from: 0.23,
  },
];

const RESOURCES = [
  { icon: "✦", title: "Prompt library", body: "Proven prompts for ads, teasers and brand films. Copy, tweak, ship.", soon: false },
  { icon: "◐", title: "Style presets", body: "Cinematic, anime, product studio, documentary. One parameter.", soon: true },
  { icon: "◈", title: "Brand kit", body: "Lock logo, colors and typography so every clip stays on-brand.", soon: true },
  { icon: "⌘", title: "SDK & MCP server", body: "npm i, or plug Reelay into any MCP-capable agent in one line.", soon: true },
  { icon: "▤", title: "Agent playbooks", body: "Recipes for launch weeks, A/B creative tests and daily content.", soon: false },
  { icon: "⛁", title: "On-chain receipts", body: "Every clip carries a videoHash and settlement tx. Audit anything.", soon: false },
];

const STEPS = [
  { n: "01", title: "Ask", body: "The agent asks for a clip. The server replies HTTP 402 with the price." },
  { n: "02", title: "Pay into escrow", body: "The agent signs a stablecoin payment over x402. Funds wait in a contract." },
  { n: "03", title: "Generate", body: "A video model renders the clip before a deadline set in the contract." },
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
              {i % 3 === 1 ? <span className="font-serif-display text-3xl text-bnb">{f}</span> : f}
              <span className="text-bnb/60">✦</span>
            </span>
          ))}
        </div>
      </div>

      {/* ── Showcase ────────────────────────────────────── */}
      <section className="overflow-hidden px-6 pt-28">
        <div className="mx-auto max-w-7xl text-center">
          <p className="font-mono text-xs tracking-[0.3em] text-bnb">MADE ON REELAY</p>
          <h2 className="mt-4 text-5xl font-bold tracking-tight sm:text-6xl">
            Every frame, <span className="font-serif-display text-gold">paid on delivery.</span>
          </h2>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-white/65">
            The reel above was rendered as a single 10-second order. Your agent can order hundreds like it. It only pays
            for the ones that arrive.
          </p>
        </div>
        <div className="mt-14">
          <Showcase />
        </div>
      </section>

      {/* ── Services ────────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pt-28">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="font-mono text-xs tracking-[0.3em] text-bnb">WHAT YOUR AGENT CAN MAKE</p>
            <h2 className="mt-4 max-w-3xl text-5xl font-bold tracking-tight">
              A full video studio, <span className="font-serif-display text-gold">behind one endpoint.</span>
            </h2>
          </div>
          <Link href="/console" className="rounded-xl border border-line px-5 py-3 font-semibold hover:bg-white/5">
            Try a format →
          </Link>
        </div>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s) => (
            <TiltCard key={s.title} className="overflow-hidden rounded-3xl border border-white/10 bg-panel">
              <div className="relative h-56 overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={s.img}
                  alt=""
                  className="size-full object-cover transition duration-700 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/30 to-transparent" />
                <span className="glass absolute left-4 top-4 rounded-full px-3 py-1 font-mono text-[10px] tracking-[0.25em]">
                  {s.tag}
                </span>
              </div>
              <div className="p-6 pt-2" style={{ transform: "translateZ(30px)" }}>
                <h3 className="text-2xl font-bold">{s.title}</h3>
                <p className="mt-2 text-white/65">{s.body}</p>
                <div className="mt-5 flex items-center justify-between border-t border-line pt-4 font-mono text-xs">
                  <span className="text-mute">{s.spec}</span>
                  <span className="text-bnb">from {s.from.toFixed(2)} USDT</span>
                </div>
              </div>
            </TiltCard>
          ))}
        </div>
      </section>

      {/* ── How it works + live board ───────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pt-28">
        <p className="font-mono text-xs tracking-[0.3em] text-bnb">HOW IT WORKS</p>
        <h2 className="mt-4 text-5xl font-bold tracking-tight">
          One request. <span className="font-serif-display text-gold">Two fair endings.</span>
        </h2>
        <div className="mt-12 grid gap-4 lg:grid-cols-[1fr_1fr_1fr_1.15fr]">
          {STEPS.map((s) => (
            <TiltCard key={s.n} className="rounded-3xl border border-line bg-panel p-7" max={8}>
              <span className="font-mono text-4xl font-bold text-white/10">{s.n}</span>
              <h3 className="mt-3 text-xl font-bold">{s.title}</h3>
              <p className="mt-2 leading-relaxed text-white/65">{s.body}</p>
            </TiltCard>
          ))}
          <div className="flex flex-col gap-4">
            <div className="flex-1 rounded-3xl border border-line border-l-4 border-l-bnb bg-panel p-6">
              <h3 className="text-lg font-bold text-bnb">Delivered</h3>
              <p className="mt-1 text-white/70">Video hash goes on-chain. Payment is released.</p>
            </div>
            <div className="flex-1 rounded-3xl border border-line border-l-4 border-l-sky bg-panel p-6">
              <h3 className="text-lg font-bold text-sky">Failed or timed out</h3>
              <p className="mt-1 text-white/70">The contract refunds the agent automatically.</p>
            </div>
          </div>
        </div>
        <div className="mt-10">
          <LedgerBoard />
        </div>
      </section>

      {/* ── Resources ───────────────────────────────────── */}
      <section className="mx-auto max-w-7xl px-6 pt-28">
        <p className="font-mono text-xs tracking-[0.3em] text-bnb">RESOURCES</p>
        <h2 className="mt-4 text-5xl font-bold tracking-tight">
          Everything to <span className="font-serif-display text-gold">ship video daily.</span>
        </h2>
        <div className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {RESOURCES.map((r) => (
            <div key={r.title} className="group relative bg-ink p-8 transition hover:bg-panel">
              <div className="flex items-center justify-between">
                <span className="grid size-12 place-items-center rounded-2xl border border-bnb/30 bg-bnb/10 text-xl text-bnb transition group-hover:scale-110 group-hover:rotate-6">
                  {r.icon}
                </span>
                {r.soon && (
                  <span className="rounded-full border border-line px-2.5 py-1 font-mono text-[10px] tracking-[0.2em] text-mute">
                    SOON
                  </span>
                )}
              </div>
              <h3 className="mt-6 text-xl font-bold">{r.title}</h3>
              <p className="mt-2 text-white/60">{r.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Pillars + pricing ───────────────────────────── */}
      <section className="mx-auto grid max-w-7xl gap-10 px-6 pt-28 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-8">
          <Pillar
            title="Agent ID at the core"
            items={[
              `Free first clip, one per Agent ID (≤${FREE_CLIP_MAX_SECONDS}s)`,
              "Daily spend limit per Agent ID",
              "On-chain receipt for every clip",
            ]}
          />
          <Pillar
            title="Built with"
            items={["Escrow contract on BNB Chain", "x402 payments via B402 facilitator", "Agent ID + Agentic Wallet"]}
          />
        </div>
        <div>
          <p className="font-mono text-xs tracking-[0.3em] text-bnb">PRICING</p>
          <h2 className="mt-4 text-4xl font-bold tracking-tight">Pay per second. Only for clips you get.</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <PriceCard name="720p" price={`$${(RATE_PER_SECOND["720p"] * (1 + PROTOCOL_FEE)).toFixed(3)}`} note="per second" />
            <PriceCard
              name="1080p"
              price={`$${(RATE_PER_SECOND["1080p"] * (1 + PROTOCOL_FEE)).toFixed(3)}`}
              note="per second"
              hot
            />
            <PriceCard name="Failed clip" price="$0" note="refunded, always" />
          </div>
          <p className="mt-4 font-mono text-xs text-mute">
            Surge +10% per queued job above 3, max 1.8×. Reelay keeps {PROTOCOL_FEE * 100}% of released escrow.
          </p>
        </div>
      </section>

      {/* ── Final CTA ───────────────────────────────────── */}
      <section className="px-6 py-28">
        <div className="grain relative isolate mx-auto max-w-7xl overflow-hidden rounded-[32px] border border-bnb/30">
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
            <p className="font-mono text-xs tracking-[0.3em] text-bnb">YOUR FIRST CLIP IS ON US</p>
            <h2 className="mt-4 text-5xl font-bold leading-[0.95] tracking-tight sm:text-6xl">
              Roll camera.
              <br />
              <span className="font-serif-display text-gold">Pay at the premiere.</span>
            </h2>
            <p className="mt-5 text-lg text-white/75">
              Give your agent a video budget it can&apos;t lose. Start in the console, no signup, testnet USDT.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link
                href="/console"
                className="rounded-2xl bg-bnb px-8 py-4 text-lg font-semibold text-ink shadow-[0_20px_60px_-15px_rgb(243_186_47/0.8)] transition hover:-translate-y-0.5"
              >
                Start creating →
              </Link>
              <Link href="/docs" className="glass rounded-2xl px-8 py-4 text-lg font-semibold">
                Read the API
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function Pillar({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="border-t border-line pt-6">
      <h3 className="text-xl font-bold">{title}</h3>
      <ul className="mt-4 space-y-2 text-white/70">
        {items.map((i) => (
          <li key={i} className="flex gap-2">
            <span className="text-bnb">•</span>
            {i}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PriceCard({ name, price, note, hot }: { name: string; price: string; note: string; hot?: boolean }) {
  return (
    <div className={`rounded-2xl border bg-panel p-5 ${hot ? "glow-bnb border-bnb/60" : "border-line"}`}>
      <p className="font-mono text-[10px] tracking-[0.25em] text-mute">{name.toUpperCase()}</p>
      <p className="mt-2 text-3xl font-bold">{price}</p>
      <p className="mt-1 text-xs text-white/60">{note}</p>
    </div>
  );
}
