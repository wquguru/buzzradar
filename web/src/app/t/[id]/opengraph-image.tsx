import { ImageResponse } from "next/og";
import { getTopic } from "@/lib/api";
import { compact } from "@/lib/format";
import { sparkPath } from "@/lib/geometry";
import { momentumLabel } from "@/lib/labels";
import { GradientText, MomentumPill, OgFrame, Pill, clip, momentumHex, ogColors, ogSize } from "@/lib/ogCard";
import { ogFonts } from "@/lib/ogFont";
import { siteBase, siteTagline } from "@/lib/site";
import type { Platform } from "@/lib/types";

export const alt = "爆点雷达话题";
export const size = ogSize;
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [d, base] = await Promise.all([getTopic(id), siteBase()]);

  if (!d) {
    const fonts = await ogFonts(["爆点雷达BuzzRadar开源自部署", siteTagline, base.host]);
    return new ImageResponse(
      (
        <OgFrame host={base.host}>
          <div style={{ display: "flex", fontSize: 96, fontWeight: 700 }}>{siteTagline}</div>
        </OgFrame>
      ),
      { ...size, fonts },
    );
  }

  const t = d.topic;
  const title = clip(t.title, 40);
  const summary = clip(t.summary, 64);
  const stats = `${t.posts} 帖 · ${t.authors} 位作者`;
  const views = d.posts.reduce((n, p) => n + p.views, 0);
  const viewText = views > 0 ? `${compact(views)} 浏览` : "";
  const foot = (Object.keys(t.platforms) as Platform[]).filter((p) => (t.platforms[p] ?? 0) > 0);
  const radar = clip(t.radarName, 10);
  const spark = sparkPath(t.spark, 300, 110, 6);
  const texts = ["爆点雷达BuzzRadar开源自部署热度中文空白", title, summary, stats, viewText, radar, momentumLabel[t.momentum], String(t.score), base.host];
  const fonts = await ogFonts(texts);

  return new ImageResponse(
    (
      <OgFrame host={base.host} foot={foot} badge={<Pill color={t.radarColor || ogColors.muted}>{radar}</Pill>}>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ display: "flex", fontSize: title.length > 24 ? 54 : 66, fontWeight: 700, lineHeight: 1.2 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 28, color: ogColors.muted, lineHeight: 1.4 }}>{summary}</div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                <div style={{ display: "flex", fontSize: 26, color: ogColors.muted }}>热度</div>
                <GradientText size={76}>{String(t.score)}</GradientText>
              </div>
              <MomentumPill momentum={t.momentum} />
              {t.zhGap && <Pill color="#ffb020">中文空白</Pill>}
              <div style={{ display: "flex", flexDirection: "column", fontSize: 26, color: ogColors.ink, marginLeft: 8 }}>
                <div style={{ display: "flex" }}>{stats}</div>
                {viewText && <div style={{ display: "flex", color: ogColors.muted }}>{viewText}</div>}
              </div>
            </div>
            {spark && (
              <svg width={300} height={110} viewBox="0 0 300 110">
                <path d={spark} fill="none" stroke={momentumHex(t.momentum)} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>
        </div>
      </OgFrame>
    ),
    { ...size, fonts },
  );
}
