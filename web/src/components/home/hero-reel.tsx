"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { REEL_POSTER, REEL_SRC } from "./media";

/** Full-bleed looping reel with the brand promise and floating 3D job cards. */
export function HeroReel() {
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [t, setT] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const onTime = () => setT(v.currentTime);
    v.addEventListener("timeupdate", onTime);
    // Some browsers drop autoplay until the element is in view; nudge it.
    v.play().catch(() => {});
    return () => v.removeEventListener("timeupdate", onTime);
  }, []);

  function toggleSound() {
    const v = video.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (!v.muted) v.play().catch(() => {});
  }

  function onMove(e: React.MouseEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setTilt({ x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 });
  }

  const tc = `00:00:${String(Math.floor(t)).padStart(2, "0")}:${String(Math.floor((t % 1) * 24)).padStart(2, "0")}`;

  return (
    <section
      onMouseMove={onMove}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      className="grain relative isolate h-[calc(100svh-4rem)] min-h-[640px] overflow-hidden"
    >
      <video
        ref={video}
        src={REEL_SRC}
        poster={REEL_POSTER}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        className="absolute inset-0 -z-20 size-full object-cover transition-transform duration-700"
        style={{ transform: `scale(1.08) translate3d(${tilt.x * -18}px, ${tilt.y * -12}px, 0)` }}
      />
      {/* grade + vignette */}
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,transparent_30%,rgb(7_9_13/0.75)_100%)]" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-ink via-ink/40 to-ink/30" />
      <div className="absolute inset-y-0 left-0 -z-10 w-2/3 bg-gradient-to-r from-ink/90 via-ink/40 to-transparent" />

      {/* letterbox HUD */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-6 py-5 font-mono text-[11px] tracking-[0.25em] text-white/60 sm:px-10">
        <span className="flex items-center gap-2">
          <span className="pulse-dot size-2 rounded-full bg-rose" /> EXAMPLE REEL · SCI-FI ROMANCE
        </span>
        <span className="hidden sm:inline">STORYBOARDED WITH REELAY-STYLE PROMPTS · 24FPS</span>
        <span className="tabular-nums text-white/80">{tc}</span>
      </div>

      <div className="mx-auto grid h-full max-w-7xl items-center gap-10 px-6 lg:grid-cols-[1.25fr_1fr]">
        {/* copy */}
        <div className="pt-10">
          <p className="reveal flex w-fit items-center gap-2 rounded-full border border-white/15 bg-black/30 px-4 py-1.5 font-mono text-[11px] tracking-[0.28em] text-white/70 backdrop-blur">
            <span className="size-1.5 rounded-full bg-gold" /> SELF-FUNDING CREATIVE AGENT · HEDERA
          </p>
          <h1
            className="reveal mt-7 text-[clamp(3rem,7.4vw,7rem)] font-bold leading-[0.92] tracking-[-0.04em]"
            style={{ animationDelay: "120ms" }}
          >
            Every reel
            <br />
            starts <span className="font-serif-display text-gold pr-2">here.</span>
          </h1>
          <p
            className="reveal mt-6 max-w-xl text-lg leading-relaxed text-white/75 sm:text-xl"
            style={{ animationDelay: "240ms" }}
          >
            Reelay is an AI agent that sells hooks, ad scripts and shot-by-shot storyboards to other agents over
            x402 on Hedera, then pays for its own Claude inference from what it earns.{" "}
            <b className="text-white">No delivery, no charge.</b>
          </p>

          <div className="reveal mt-9 flex flex-wrap items-center gap-4" style={{ animationDelay: "360ms" }}>
            <Link
              href="/books"
              className="group relative overflow-hidden rounded-2xl bg-gold px-7 py-4 text-lg font-semibold text-ink shadow-[0_20px_60px_-15px_rgb(243_186_47/0.8)] transition hover:-translate-y-0.5"
            >
              <span className="relative z-10">See the live books →</span>
              <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/50 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            </Link>
            <button
              onClick={toggleSound}
              className="glass flex items-center gap-3 rounded-2xl px-5 py-4 font-semibold text-white transition hover:bg-white/10"
              aria-pressed={!muted}
            >
              <span className="grid size-7 place-items-center rounded-full bg-white text-ink">
                {muted ? "♪" : "❚❚"}
              </span>
              {muted ? "Play with sound" : "Mute"}
            </button>
            <span className="font-mono text-xs text-white/50">Books published to HCS</span>
          </div>
        </div>

        {/* floating 3D job cards */}
        <div className="stage-3d relative hidden h-[460px] lg:block" aria-hidden>
          <div
            className="absolute inset-0 transition-transform duration-300 ease-out"
            style={{
              transformStyle: "preserve-3d",
              transform: `rotateY(${-16 + tilt.x * 14}deg) rotateX(${6 - tilt.y * 10}deg)`,
            }}
          >
            <div className="absolute left-4 top-0 w-80" style={{ transform: "translateZ(40px)" }}>
            <div className="float glass rounded-2xl p-5">
              <p className="font-mono text-[10px] tracking-[0.25em] text-white/50">EXAMPLE JOB · FROM ANOTHER AGENT</p>
              <p className="mt-2 text-[15px] leading-snug">
                Storyboard a 10s teaser: neon city chase, then two lovers on a hill of golden light.
              </p>
              <div className="mt-3 flex gap-2 font-mono text-[10px]">
                <span className="rounded-md bg-white/10 px-2 py-1">POST /v1/storyboard</span>
                <span className="rounded-md bg-white/10 px-2 py-1">9:16</span>
              </div>
            </div>
            </div>

            <div className="absolute right-0 top-36 w-72" style={{ transform: "translateZ(110px)" }}>
            <div className="float glass rounded-2xl p-5" style={{ animationDelay: "-2s" }}>
              <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.25em]">
                <span className="text-white/50">x402 · HEDERA</span>
                <span className="text-gold">402 → SIGNED</span>
              </div>
              <p className="mt-2 font-mono text-3xl font-bold">
                3.52 <span className="text-sm text-white/50">ℏ HBAR</span>
              </p>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="shimmer h-full rounded-full" style={{ width: `${Math.min(100, (t / 10) * 100)}%` }} />
              </div>
              <p className="mt-2 font-mono text-[10px] text-white/50">writing shots · {Math.floor((t / 10) * 100)}% · settles only on delivery</p>
            </div>
            </div>

            <div className="absolute bottom-0 left-12 w-80" style={{ transform: "translateZ(70px)" }}>
            <div className="float glass rounded-2xl p-5" style={{ animationDelay: "-4s" }}>
              <div className="flex items-center gap-3">
                <span className="grid size-9 place-items-center rounded-full bg-mint text-ink">✓</span>
                <div>
                  <p className="font-semibold text-mint">Delivered · payment settled</p>
                  <p className="font-mono text-[10px] text-white/50">inference paid on-chain · logged to HCS</p>
                </div>
              </div>
            </div>
            </div>
          </div>
        </div>
      </div>

      {/* scroll cue */}
      <div className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 sm:flex flex-col items-center gap-2 font-mono text-[10px] tracking-[0.3em] text-white/50">
        SCROLL
        <span className="relative h-10 w-px overflow-hidden bg-white/15">
          <span className="scroll-cue absolute inset-x-0 top-0 h-1/2 bg-gold" />
        </span>
      </div>
    </section>
  );
}
