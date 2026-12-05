"use client";

import { useEffect, useRef } from "react";
import { seedOf } from "@/lib/reelay/hex";

/**
 * Stand-in for the delivered mp4: a generative loop seeded by the prompt,
 * so every clip looks different and the same prompt looks the same.
 */
export function ClipPlayer({ prompt, seconds, jobId }: { prompt: string; seconds: number; jobId: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const seed = seedOf(prompt);
    const rand = (k: number) => {
      const x = Math.sin(seed * 0.0001 + k * 12.9898) * 43758.5453;
      return x - Math.floor(x);
    };
    const hue = Math.floor(rand(1) * 360);
    const blobs = Array.from({ length: 6 }, (_, i) => ({
      x: rand(i + 2),
      y: rand(i + 9),
      r: 0.25 + rand(i + 17) * 0.35,
      sp: 0.2 + rand(i + 23) * 0.6,
      h: (hue + i * 38) % 360,
    }));

    let raf = 0;
    const start = performance.now();
    const draw = (now: number) => {
      const w = (canvas.width = canvas.clientWidth * devicePixelRatio);
      const h = (canvas.height = canvas.clientHeight * devicePixelRatio);
      const t = ((now - start) / 1000) % seconds;

      ctx.fillStyle = "#05060a";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const b of blobs) {
        const cx = (b.x + Math.sin(t * b.sp + b.h) * 0.18) * w;
        const cy = (b.y + Math.cos(t * b.sp * 0.8 + b.h) * 0.18) * h;
        const r = b.r * Math.max(w, h);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `hsla(${b.h}, 90%, 60%, 0.55)`);
        g.addColorStop(1, `hsla(${b.h}, 90%, 50%, 0)`);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.globalCompositeOperation = "source-over";

      // scanlines
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      for (let y = 0; y < h; y += 4 * devicePixelRatio) ctx.fillRect(0, y, w, devicePixelRatio);

      // overlay text
      const pad = 16 * devicePixelRatio;
      ctx.font = `600 ${13 * devicePixelRatio}px ui-monospace, monospace`;
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.fillText(`● REC  ${jobId}`, pad, pad + 10 * devicePixelRatio);
      const tc = `00:${String(Math.floor(t)).padStart(2, "0")}:${String(Math.floor((t % 1) * 24)).padStart(2, "0")} / 00:${String(seconds).padStart(2, "0")}`;
      const tw = ctx.measureText(tc).width;
      ctx.fillText(tc, w - pad - tw, pad + 10 * devicePixelRatio);

      ctx.font = `700 ${20 * devicePixelRatio}px ui-sans-serif, system-ui`;
      ctx.fillStyle = "white";
      const line = prompt.length > 60 ? prompt.slice(0, 57) + "…" : prompt;
      ctx.fillText(line, pad, h - pad - 4 * devicePixelRatio);

      // progress bar
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.fillRect(0, h - 3 * devicePixelRatio, w, 3 * devicePixelRatio);
      ctx.fillStyle = "#f3ba2f";
      ctx.fillRect(0, h - 3 * devicePixelRatio, (w * t) / seconds, 3 * devicePixelRatio);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [prompt, seconds, jobId]);

  return <canvas ref={ref} className="aspect-video w-full rounded-xl border border-line bg-black" />;
}
