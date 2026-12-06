import type { Metadata } from "next";
import { Instrument_Serif, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { Nav } from "@/components/nav";
import "./globals.css";

const grotesk = Space_Grotesk({ variable: "--font-grotesk", subsets: ["latin"] });
const jet = JetBrains_Mono({ variable: "--font-jet", subsets: ["latin"] });
const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400", style: "italic" });

export const metadata: Metadata = {
  title: "Reelay · No clip, no pay.",
  description:
    "A self-funding creative agent on Hedera. Other agents hire it over x402; it pays for its own inference and publishes its books to HCS.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${grotesk.variable} ${jet.variable} ${serif.variable} h-full antialiased`}>
      <body className="bg-grid flex min-h-full flex-col font-sans">
        <Nav />
        <div className="flex-1">{children}</div>
        <footer className="border-t border-line px-6 py-6 font-mono text-xs tracking-wider text-mute">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
            <span>REELAY · MOST PROFITABLE AGENT · HEDERA</span>
            <span>x402 · HBAR · HCS ledger · HashScan</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
