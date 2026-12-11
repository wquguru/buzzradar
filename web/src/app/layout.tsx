import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { CommandPalette } from "@/components/CommandPalette";
import { PlatformSprite } from "@/components/Icons";
import { MobileTabs, SiteFooter, SiteHeader } from "@/components/Shell";
import { siteBase, siteDescription, siteName, siteTagline } from "@/lib/site";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: await siteBase(),
    title: { default: `爆点雷达 · ${siteTagline}`, template: "%s · 爆点雷达" },
    description: siteDescription,
    openGraph: { type: "website", siteName, locale: "zh_CN", title: `爆点雷达 · ${siteTagline}`, description: siteDescription },
    twitter: { card: "summary_large_image", title: `爆点雷达 · ${siteTagline}`, description: siteDescription },
  };
}

export const viewport: Viewport = {
  themeColor: "#050607",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <PlatformSprite />
        <SiteHeader />
        <main className="relative z-10">{children}</main>
        <SiteFooter />
        <MobileTabs />
        <CommandPalette />
      </body>
    </html>
  );
}
