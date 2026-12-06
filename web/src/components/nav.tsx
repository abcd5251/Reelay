"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/books", label: "The Books" },
  { href: "/docs", label: "API" },
];

export function Logo() {
  return (
    <span className="grid size-9 place-items-center rounded-xl bg-gold text-ink shadow-[0_0_24px_-4px_rgb(243_186_47/0.7)]">
      <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden>
        <rect x="3" y="5" width="18" height="14" rx="3" stroke="currentColor" strokeWidth="2.2" />
        <path d="M10 9.2v5.6l4.6-2.8L10 9.2Z" fill="currentColor" />
      </svg>
    </span>
  );
}

export function Nav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink/80 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <Logo />
          <span className="text-xl font-bold tracking-tight">Reelay</span>
        </Link>
        <div className="hidden items-center gap-1 sm:flex">
          {LINKS.map((l) => {
            const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-lg px-3.5 py-2 text-sm transition ${
                  active ? "bg-gold/10 text-gold" : "text-mute hover:text-white"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-2 rounded-full border border-line px-3 py-1.5 font-mono text-[11px] tracking-[0.18em] text-mute md:flex">
            <span className="pulse-dot size-1.5 rounded-full bg-mint" />
            HEDERA TESTNET
          </span>
          <Link
            href="/books"
            className="rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-ink transition hover:brightness-110"
          >
            See the books
          </Link>
        </div>
      </nav>
    </header>
  );
}
