import "server-only";

type Weight = 400 | 700;

export interface OgFont {
  name: string;
  data: ArrayBuffer;
  weight: Weight;
  style: "normal";
}

const family = "Noto Sans SC";

export function fontFileUrl(css: string): string | null {
  const m = css.match(/src:\s*url\(([^)]+)\)\s*format\(['"]?(?:opentype|truetype)['"]?\)/);
  return m ? m[1] : null;
}

export function glyphs(texts: string[]): string {
  return Array.from(new Set(Array.from(texts.join("") + "0123456789…"))).join("");
}

async function load(text: string, weight: Weight): Promise<OgFont | null> {
  try {
    const q = new URLSearchParams({ family: `${family}:wght@${weight}`, text });
    const css = await (await fetch(`https://fonts.googleapis.com/css2?${q}`, { signal: AbortSignal.timeout(6000) })).text();
    const url = fontFileUrl(css);
    if (!url) return null;
    const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) return null;
    return { name: family, data: await res.arrayBuffer(), weight, style: "normal" };
  } catch {
    return null;
  }
}

export async function ogFonts(texts: string[]): Promise<OgFont[]> {
  const text = glyphs(texts);
  const fonts = await Promise.all([load(text, 400), load(text, 700)]);
  return fonts.filter((f): f is OgFont => f !== null);
}
