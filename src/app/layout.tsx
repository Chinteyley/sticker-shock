import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "Sticker Shock — Pricing Migration & Blast-Radius Software Factory",
  description:
    "We changed one line on our pricing page. Here's the customer who would wake up to a $1,827 invoice. Built with Factory Primitives, Vercel Board, and OpenUI.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${mono.variable} dark`}>
      <body className="min-h-screen bg-[#06070A] font-sans text-[#F8FAFC] antialiased selection:bg-rose-500/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
