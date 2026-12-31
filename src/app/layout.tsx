import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { SITE } from "@/lib/site";
import "./globals.css";

const jakarta = localFont({ src: "../fonts/plus-jakarta-sans-latin-wght-normal.woff2", variable: "--font-jakarta", weight: "200 800", display: "swap" });
const jetbrains = localFont({ src: "../fonts/jetbrains-mono-latin-wght-normal.woff2", variable: "--font-jetbrains", weight: "100 800", display: "swap" });

const origin = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: { default: `${SITE.name}: ${SITE.tagline.toLowerCase()}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  authors: [{ name: SITE.author.name, url: SITE.author.url }],
  creator: SITE.author.name,
  manifest: "/manifest.json",
  icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "black-translucent" },
  openGraph: { title: SITE.name, description: SITE.description, type: "website", locale: "id_ID" },
};

export const viewport: Viewport = { themeColor: "#06090e", width: "device-width", initialScale: 1, viewportFit: "cover" };

// Before the first paint, so that neither the light theme nor Mode Lansia jumps into place.
const looks = `try{var d=document.documentElement,l=localStorage;if(l.getItem("deceng-obat-theme")==="light"){d.dataset.theme="light";document.querySelector('meta[name="theme-color"]')?.setAttribute("content","#eef5f5")}if(l.getItem("deceng-obat-lansia")==="on")d.dataset.lansia="on"}catch{}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" data-theme="dark" data-lansia="off" suppressHydrationWarning className={`${jakarta.variable} ${jetbrains.variable}`}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: looks }} />
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
