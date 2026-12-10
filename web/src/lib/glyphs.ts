export interface Glyph {
  label: string;
  strokes: string[];
  dots?: [number, number, number][];
}

export const glyphs: Record<string, Glyph> = {
  neuron: {
    label: "模型",
    strokes: ["M12 9.4V6.6", "M9.9 13.3 7 15.4", "M14.1 13.3 17 15.4", "M12 14.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z", "M12 6.6a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z", "M5.4 18.6a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z", "M18.6 18.6a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z", "M7.6 19.6c2.8 1.6 6 1.6 8.8 0"],
  },
  sparkles: {
    label: "创作",
    strokes: [
      "M10.5 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5Z",
      "M18 14.5c.3 1.6 1 2.3 2.5 2.5-1.5.3-2.2 1-2.5 2.5-.3-1.5-1-2.2-2.5-2.5 1.5-.2 2.2-.9 2.5-2.5Z",
    ],
  },
  terminal: { label: "编程", strokes: ["M6.5 4.5h11a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3Z", "m7.5 9.5 3 2.5-3 2.5", "M13 15h4"] },
  radar: { label: "雷达", strokes: ["M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z", "M12 16a4 4 0 1 0 0-8", "M12 12 18 6"], dots: [[12, 12, 1.6], [16.6, 15.4, 1.3]] },
  chart: { label: "趋势", strokes: ["M3.5 17.5 9 12l3.5 3.5 8-8", "M15 7.5h5.5V13"] },
  flame: { label: "热点", strokes: ["M12 21c3.6 0 6.5-2.6 6.5-6.2 0-3.9-2.7-6.4-4.2-9.3-.5 2.2-1.6 3.4-3 4-.1-2.4-1-4.4-2.6-6C9.2 7.8 5.5 10 5.5 14.8 5.5 18.4 8.4 21 12 21Z", "M12 21c-1.5 0-2.6-1.1-2.6-2.6 0-1.7 1.4-2.6 2.6-4.4 1.2 1.8 2.6 2.7 2.6 4.4 0 1.5-1.1 2.6-2.6 2.6Z"] },
  film: { label: "视频", strokes: ["M6.5 5h11a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z", "M10.3 9.3v5.4l4.5-2.7-4.5-2.7Z"] },
  music: { label: "音乐", strokes: ["M9 17.5V6.2l10-2.2v11.5", "M6.8 19.7a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z", "M16.8 17.7a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4Z", "M9 9.6 19 7.4"] },
  chat: { label: "讨论", strokes: ["M7.5 4.5h9a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H12l-4.5 3.5v-3.5a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3Z"], dots: [[8.7, 10.5, 1.1], [12, 10.5, 1.1], [15.3, 10.5, 1.1]] },
  bolt: { label: "发布", strokes: ["M13.2 3 5.5 13.5h6.3l-1 7.5 7.7-10.5h-6.3l1-7.5Z"] },
  globe: { label: "行业", strokes: ["M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z", "M12 20.5c-2.1-2.3-3.4-5.2-3.4-8.5S9.9 5.8 12 3.5c2.1 2.3 3.4 5.2 3.4 8.5s-1.3 6.2-3.4 8.5Z", "M3.5 12h17"] },
  coin: { label: "金融", strokes: ["M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17Z", "M14.6 9.3c-.5-.8-1.5-1.3-2.6-1.3-1.5 0-2.7.8-2.7 2 0 2.8 5.6 1.4 5.6 4.1 0 1.2-1.2 2-2.8 2-1.2 0-2.3-.5-2.8-1.4", "M12 6.6V8", "M12 16.1v1.3"] },
  game: { label: "游戏", strokes: ["M7.6 7.5h8.8a4 4 0 0 1 3.9 4.8l-.8 4a2.2 2.2 0 0 1-3.8 1.1L14 15.5h-4l-1.7 1.9a2.2 2.2 0 0 1-3.8-1.1l-.8-4a4 4 0 0 1 3.9-4.8Z", "M8.5 10.3v3", "M7 11.8h3"], dots: [[15.4, 10.8, 1], [17.1, 12.7, 1]] },
  flask: { label: "科研", strokes: ["M9.5 3.5h5", "M10.5 3.5v5.2L5.6 17.3a2.2 2.2 0 0 0 1.9 3.2h9a2.2 2.2 0 0 0 1.9-3.2L13.5 8.7V3.5", "M7.6 14.5h8.8"] },
  briefcase: { label: "职场", strokes: ["M6.5 7.5h11a3 3 0 0 1 3 3v6.5a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3v-6.5a3 3 0 0 1 3-3Z", "M9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5", "M3.5 13h17", "M12 12v2.2"] },
  rocket: { label: "创业", strokes: ["M14.8 4.2c2.4-.8 4.3-.7 4.9-.1.6.6.7 2.5-.1 4.9-.9 2.6-3 5-5.6 6.8l-3.8-3.8c1.8-2.6 4.2-4.7 6.6-5.8", "M10.2 12l-3.4-.4 2.6-2.9 3.1.4", "M12 13.8l.4 3.4 2.9-2.6-.4-3.1", "M7.2 16.8c-1 .5-1.8 1.8-2 3.4 1.6-.2 2.9-1 3.4-2"], dots: [[16.2, 7.8, 1.3]] },
};

export const glyphNames = Object.keys(glyphs);

const hints: [RegExp, string][] = [
  [/fde|forward.?deployed|前线|部署工程|职场|招聘|career|job/i, "briefcase"],
  [/编程|代码|开发|agent|code|coding|dev|cli/i, "terminal"],
  [/模型|model|llm|gpt|claude|gemini/i, "neuron"],
  [/视频|video|影|film|短剧/i, "film"],
  [/音乐|music|歌|audio/i, "music"],
  [/创作|设计|art|design|绘|creat/i, "sparkles"],
  [/币|crypto|金融|股|finance|market|投资/i, "coin"],
  [/游戏|game/i, "game"],
  [/科研|论文|paper|research|science/i, "flask"],
  [/创业|startup|独立|indie|产品/i, "rocket"],
  [/讨论|社区|community|reddit/i, "chat"],
];

export function glyphFor(icon: string | undefined, name: string): string {
  if (icon && glyphs[icon]) return icon;
  for (const [re, g] of hints) if (re.test(name)) return g;
  return "flame";
}
