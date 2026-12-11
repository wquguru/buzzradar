import type { ReactNode } from "react";
import { momentumLabel, platformLabel, platforms } from "./labels";
import type { Momentum, Platform } from "./types";

export const ogSize = { width: 1200, height: 630 };

const ink = "#f5f6f8";
const muted = "#9ea5b0";
const line = "rgba(255,255,255,0.12)";
const brand = "linear-gradient(90deg, #ff5a1f 0%, #ff2d87 55%, #8b5cff 100%)";

const momentumColor: Record<Momentum, string> = {
  new: "#ff2d87",
  rising: "#19c37d",
  steady: "#9ea5b0",
  cooling: "#ff5a5f",
};

const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="256" height="256"><defs><linearGradient id="w" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#ff5a1f"/><stop offset="0.5" stop-color="#ff2d87"/><stop offset="1" stop-color="#8b5cff"/></linearGradient><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b1b24"/><stop offset="1" stop-color="#050507"/></linearGradient></defs><rect width="32" height="32" rx="9.5" fill="url(#t)"/><rect x="0.4" y="0.4" width="31.2" height="31.2" rx="9.1" fill="none" stroke="#fff" stroke-opacity="0.16" stroke-width="0.8"/><path d="M8.6 6.2V25.6" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><path d="M12.2 14.2A5.2 5.2 0 0 1 12.2 24.6" fill="none" stroke="url(#w)" stroke-width="3.4" stroke-linecap="round"/><path d="M17.08 10.22A10.4 10.4 0 0 1 17.08 28.58" fill="none" stroke="url(#w)" stroke-width="3.4" stroke-linecap="round" opacity="0.7"/><circle cx="12.2" cy="19.4" r="2.2" fill="url(#w)"/></svg>`;
const logo = `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString("base64")}`;

export function clip(s: string, max: number): string {
  const chars = Array.from(s.trim());
  return chars.length <= max ? chars.join("") : `${chars.slice(0, max - 1).join("").trimEnd()}…`;
}

export function GradientText({ children, size }: { children: ReactNode; size: number }) {
  return (
    <div style={{ display: "flex", fontSize: size, fontWeight: 700, backgroundImage: brand, backgroundClip: "text", color: "transparent", lineHeight: 1.15 }}>
      {children}
    </div>
  );
}

export function Pill({ children, color }: { children: ReactNode; color: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", fontSize: 26, fontWeight: 700, color, border: `2px solid ${color}`, borderRadius: 999, padding: "6px 20px" }}>
      {children}
    </div>
  );
}

export function MomentumPill({ momentum }: { momentum: Momentum }) {
  return <Pill color={momentumColor[momentum]}>{momentumLabel[momentum]}</Pill>;
}

export function momentumHex(m: Momentum): string {
  return momentumColor[m];
}

export function OgFrame({ host, badge, foot, children }: { host: string; badge?: ReactNode; foot?: Platform[]; children: ReactNode }) {
  const shown = foot && foot.length > 0 ? foot : platforms;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: "56px 64px",
        backgroundColor: "#050607",
        backgroundImage: "radial-gradient(circle at 85% 0%, rgba(255,45,135,0.28), rgba(5,6,7,0) 55%), radial-gradient(circle at 0% 100%, rgba(255,90,31,0.18), rgba(5,6,7,0) 50%)",
        color: ink,
        fontFamily: "Noto Sans SC",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ display: "flex", width: 60, height: 60, backgroundImage: `url(${logo})`, backgroundSize: "60px 60px" }} />
          <div style={{ display: "flex", fontSize: 32, fontWeight: 700 }}>爆点雷达</div>
          <div style={{ display: "flex", fontSize: 28, color: muted }}>BuzzRadar</div>
        </div>
        {badge}
      </div>
      <div style={{ display: "flex", flex: 1, flexDirection: "column", justifyContent: "center" }}>{children}</div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: `2px solid ${line}`, paddingTop: 24 }}>
        <div style={{ display: "flex", gap: 14 }}>
          {shown.map((p) => (
            <div key={p} style={{ display: "flex", fontSize: 24, color: ink, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 999, padding: "6px 18px" }}>
              {platformLabel[p]}
            </div>
          ))}
        </div>
        <div style={{ display: "flex", fontSize: 24, color: muted }}>{`${host} · 开源自部署`}</div>
      </div>
    </div>
  );
}

export const ogColors = { ink, muted, line };
