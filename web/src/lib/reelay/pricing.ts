import type { ClipRequest, Quote, Resolution } from "./types";

/** GPU cost per second of output video, in USDT. */
export const RATE_PER_SECOND: Record<Resolution, number> = {
  "720p": 0.04,
  "1080p": 0.07,
};

/** Reelay's protocol fee, charged only when escrow is released. */
export const PROTOCOL_FEE = 0.15;

/** Free clip every new Agent ID gets: up to this many seconds at 720p. */
export const FREE_CLIP_MAX_SECONDS = 5;

/** Escrow deadline. Short so the timeout path is watchable in a demo; production would use ~600s. */
export const ESCROW_TTL_SECONDS = 20;

export const TOKEN = "USDT";

/** Price rises with GPU queue depth: +10% per job above 3, capped at 1.8x. */
export function surgeFor(queueDepth: number): number {
  return Math.min(1.8, 1 + Math.max(0, queueDepth - 3) * 0.1);
}

const round = (n: number, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

export function quoteFor(req: ClipRequest, queueDepth: number): Quote {
  const perSecond = RATE_PER_SECOND[req.resolution];
  const surge = surgeFor(queueDepth);
  const gpuCost = round(perSecond * req.seconds * surge);
  const fee = round(gpuCost * PROTOCOL_FEE);
  return {
    perSecond,
    surge: round(surge, 2),
    queueDepth,
    gpuCost,
    fee,
    total: round(gpuCost + fee),
  };
}

export function isFreeEligible(req: ClipRequest, freeClipUsed: boolean) {
  return (
    !freeClipUsed &&
    req.resolution === "720p" &&
    req.seconds <= FREE_CLIP_MAX_SECONDS
  );
}

export const usd = (n: number, d = 2) =>
  `${n.toFixed(d)} ${TOKEN}`;
