import "server-only";
import { headers } from "next/headers";

export const siteName = "爆点雷达 BuzzRadar";
export const siteTagline = "此刻正在爆的事";
export const siteDescription = "自部署的社媒爆点雷达：每隔几小时扫一遍 X、TikTok、Reddit、YouTube，把正在爆的事归成话题，算出热度与势头，并给出可写角度。";

export function baseFrom(host: string | null, proto: string | null): URL {
  const h = host ?? "localhost:3000";
  const local = h.startsWith("localhost") || h.startsWith("127.");
  return new URL(`${proto ?? (local ? "http" : "https")}://${h}`);
}

export async function siteBase(): Promise<URL> {
  const h = await headers();
  return baseFrom(h.get("x-forwarded-host") ?? h.get("host"), h.get("x-forwarded-proto"));
}
