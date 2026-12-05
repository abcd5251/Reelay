import { REEL_POSTER, REEL_SRC } from "./media";

const SIDE = [
  { img: "/media/still-city.jpg", genre: "Launch teaser", meta: "6s · 1080p", price: "0.48" },
  { img: "/media/still-burst.jpg", genre: "Product ad", meta: "8s · 1080p", price: "0.64" },
  { img: "/media/still-hill.jpg", genre: "Brand film", meta: "10s · 1080p", price: "0.81" },
  { img: "/media/still-couple.jpg", genre: "Social short", meta: "5s · 720p", price: "FREE" },
];

const POSE = [
  { rot: 38, z: -260, x: -10 },
  { rot: 20, z: -90, x: -40 },
  { rot: -20, z: -90, x: 40 },
  { rot: -38, z: -260, x: 10 },
];

/** A curved 3D wall of delivered clips, the live reel in the middle. */
export function Showcase() {
  const cards = [SIDE[0], SIDE[1], null, SIDE[2], SIDE[3]];
  return (
    <div className="stage-3d relative mx-auto flex h-[420px] max-w-7xl items-center justify-center">
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-72 w-[70%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-bnb/20 blur-[100px]" />
      {cards.map((c, i) => {
        if (!c) {
          return (
            <figure
              key="live"
              className="relative z-10 mx-6 w-[min(46vw,520px)] shrink-0 overflow-hidden rounded-2xl border border-bnb/50 shadow-[0_40px_120px_-30px_rgb(243_186_47/0.6)]"
            >
              <video
                src={REEL_SRC}
                poster={REEL_POSTER}
                autoPlay
                muted
                loop
                playsInline
                className="aspect-video w-full object-cover"
              />
              <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/90 to-transparent p-4">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.25em] text-bnb">NOW PLAYING</p>
                  <p className="font-semibold">Sci-fi romance · 10s</p>
                </div>
                <span className="rounded-md bg-mint/20 px-2 py-1 font-mono text-[10px] text-mint">DELIVERED</span>
              </figcaption>
            </figure>
          );
        }
        const p = POSE[i < 2 ? i : i - 1];
        return (
          <figure
            key={c.img}
            className="relative hidden w-[min(22vw,260px)] shrink-0 overflow-hidden rounded-2xl border border-white/10 md:block"
            style={{ transform: `translateX(${p.x}px) translateZ(${p.z}px) rotateY(${p.rot}deg)` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.img} alt="" className="aspect-[4/5] w-full object-cover brightness-90" />
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3">
              <p className="text-sm font-semibold">{c.genre}</p>
              <p className="flex justify-between font-mono text-[10px] text-white/60">
                <span>{c.meta}</span>
                <span className="text-bnb">{c.price === "FREE" ? "FREE" : `${c.price} USDT`}</span>
              </p>
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
