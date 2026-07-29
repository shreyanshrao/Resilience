import type { Metadata } from "next";
import "./globals.css";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Resilience Builder — Supply Chain War-Gaming Platform",
  description:
    "An interactive war-gaming console for procurement and supply-chain leaders, with live Claude-powered scenario generation, coaching and market-grounded analysis.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
