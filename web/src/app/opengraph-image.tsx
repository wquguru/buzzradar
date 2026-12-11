import { ImageResponse } from "next/og";
import { getBoard } from "@/lib/api";
import { GradientText, OgFrame, clip, momentumHex, ogColors, ogSize } from "@/lib/ogCard";
import { ogFonts } from "@/lib/ogFont";
import { siteBase, siteTagline } from "@/lib/site";
import { momentumLabel } from "@/lib/labels";

export const alt = `爆点雷达 · ${siteTagline}`;
export const size = ogSize;
export const contentType = "image/png";
export const dynamic = "force-dynamic";

const lead = "每隔几小时，替你扫一遍社媒";
const what = "归成话题 · 算出热度与势头 · 给出今天能写的角度";

export default async function Image() {
  const [board, base] = await Promise.all([getBoard({}), siteBase()]);
  const top = (board?.topics ?? []).slice(0, 3).map((t) => ({ ...t, title: clip(t.title, 24) }));
  const texts = ["爆点雷达BuzzRadar开源自部署", siteTagline, lead, what, base.host, ...top.flatMap((t) => [t.title, momentumLabel[t.momentum], String(t.score)])];
  const fonts = await ogFonts(texts);

  return new ImageResponse(
    (
      <OgFrame host={base.host}>
        <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
          <div style={{ display: "flex", flexDirection: "column", width: top.length ? 540 : 1072, gap: 18 }}>
            <div style={{ display: "flex", fontSize: top.length ? 76 : 104, fontWeight: 700, lineHeight: 1.1 }}>{siteTagline}</div>
            <GradientText size={top.length ? 40 : 56}>{lead}</GradientText>
            <div style={{ display: "flex", fontSize: top.length ? 22 : 28, color: ogColors.muted, marginTop: 8 }}>{what}</div>
          </div>
          {top.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", width: 492, gap: 12 }}>
              {top.map((t) => (
                <div
                  key={t.id}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, padding: "14px 22px", borderRadius: 20, backgroundColor: "rgba(255,255,255,0.06)", border: `2px solid ${ogColors.line}` }}
                >
                  <div style={{ display: "block", flex: 1, fontSize: 25, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.title}</div>
                  <div style={{ display: "flex", fontSize: 22, fontWeight: 700, color: momentumHex(t.momentum) }}>{momentumLabel[t.momentum]}</div>
                  <GradientText size={40}>{String(t.score)}</GradientText>
                </div>
              ))}
            </div>
          )}
        </div>
      </OgFrame>
    ),
    { ...size, fonts },
  );
}
