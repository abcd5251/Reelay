"use client";

import { useAgent } from "@/lib/use-agent";
import { TiltCard } from "./tilt-card";

const PRODUCTS = [
  {
    id: "hooks",
    img: "/media/still-burst.jpg",
    tag: "POST /v1/hooks",
    title: "Scroll-stopping hooks",
    body: "Five opening lines, each with the first-two-second visual and the angle it plays: curiosity, pain, proof, contrast.",
  },
  {
    id: "script",
    img: "/media/still-hill.jpg",
    tag: "POST /v1/script",
    title: "Video ad script",
    body: "Timed scene-by-scene script with voiceover, on-screen text, CTA and music direction, cut to the platform.",
  },
  {
    id: "storyboard",
    img: "/media/still-city.jpg",
    tag: "POST /v1/storyboard",
    title: "Shot-by-shot storyboard",
    body: "4–8 shots with camera, lighting and action, plus a self-contained prompt per shot ready for Veo, Kling, Runway or Sora.",
  },
];

export function ProductsGrid() {
  const { status, error } = useAgent(10000, 1);
  return (
    <div className="mt-12 grid gap-5 lg:grid-cols-3">
      {PRODUCTS.map((p) => {
        const live = status?.economics.prices[p.id];
        return (
          <TiltCard key={p.id} className="overflow-hidden rounded-3xl border border-white/10 bg-panel">
            <div className="relative h-56 overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.img} alt="" className="size-full object-cover transition duration-700 group-hover:scale-110" />
              <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/30 to-transparent" />
              <span className="glass absolute left-4 top-4 rounded-full px-3 py-1 font-mono text-[10px] tracking-[0.15em]">
                {p.tag}
              </span>
            </div>
            <div className="p-6 pt-2">
              <h3 className="text-2xl font-bold">{p.title}</h3>
              <p className="mt-2 text-white/65">{p.body}</p>
              <div className="mt-5 flex items-center justify-between border-t border-line pt-4 font-mono text-xs">
                <span className="text-mute">
                  {live ? `avg cost $${live.avgCostUsd.toFixed(4)}` : error ? "agent offline" : "loading…"}
                </span>
                <span className={live?.offered === false ? "text-rose" : "text-gold"}>
                  {live ? (live.offered ? `$${live.usd.toFixed(4)} now` : "paused") : "live price"}
                </span>
              </div>
            </div>
          </TiltCard>
        );
      })}
    </div>
  );
}
