import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import { CommandPalette } from "@/components/CommandPalette";
import { PlatformSprite } from "@/components/Icons";
import { MobileTabs, SiteFooter, SiteHeader } from "@/components/Shell";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "爆点雷达 · 此刻正在爆的事", template: "%s · 爆点雷达" },
  description: "自部署的社媒爆点雷达：每隔几小时扫一遍 X、TikTok、Reddit、YouTube，把正在爆的事归成话题，算出热度与势头，并给出可写角度。",
};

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
