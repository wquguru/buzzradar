<p align="center">
  <img src="docs/icon.png" width="128" height="128" alt="BuzzRadar icon">
</p>

<h1 align="center">BuzzRadar</h1>

<p align="center">A self-hosted radar for what's blowing up on X, TikTok, Reddit and YouTube — grouped into topics, scored for heat and momentum, each with an angle you can write today.</p>

<p align="center"><a href="README.md">简体中文</a> · <a href="README.en.md">English</a></p>

<p align="center">
  <a href="https://buzzradar.wqu.guru"><img src="https://img.shields.io/badge/Live-buzzradar.wqu.guru-FF2D87?style=for-the-badge&labelColor=0B0B0F" alt="Live" height="36"></a>
  <a href="#quick-start"><img src="https://img.shields.io/badge/Deploy-docker%20compose%20up-7CFFB2?style=for-the-badge&labelColor=0B0F0D" alt="Deploy" height="36"></a>
  <a href="skill/buzzradar/SKILL.md"><img src="https://img.shields.io/badge/Agent-Skill-FF7AD9?style=for-the-badge&labelColor=0B0F0D" alt="Agent Skill" height="36"></a>
  <a href="https://monid.ai?fpr=wquguru-42ac53"><img src="https://img.shields.io/badge/Data-Monid-111111?style=for-the-badge&labelColor=0B0B0F" alt="Data by Monid" height="36"></a>
  <a href="https://x.com/wquguru"><img src="https://img.shields.io/badge/Follow-@wquguru-000000?style=for-the-badge&logo=x&logoColor=white" alt="Follow @wquguru on X" height="36"></a>
</p>

<p align="center">⭐ If it caught a story for you before everyone else did, a star helps other creators find it.</p>

<p align="center">
  <img src="docs/media/demo.gif" width="800" alt="The home page opens on a heat streamgraph where each ribbon is a topic. Hovering highlights one, ⌘K jumps to Mosaic, the topic page shows its curve and copies a brief, then the 14-day burst log">
</p>

<p align="center"><sub>Three focus areas, 45 topics, $0.005 per scan round. Every topic comes with heat, 48-hour growth, a writing angle and links to the original posts.</sub></p>

## Quick start

No keys, demo data:

```sh
git clone https://github.com/wquguru/buzzradar && cd buzzradar
make demo
open http://localhost:3000
```

Real data needs two keys:

```sh
cp .env.example .env      # MONID_API_KEY, BUZZRADAR_LLM_API_KEY, BUZZRADAR_ADMIN_TOKEN
make up
```

No Monid key yet? [Sign up at Monid](https://monid.ai?fpr=wquguru-42ac53); it powers all the social data collection (referral link).

The first scan starts within a minute; the four default focus areas (models & products, AI creation, AI coding & agents, FDE) take about three minutes.

To go public without opening ports, create a Cloudflare tunnel whose public hostname points at `http://web:3000`, put its token in `CLOUDFLARE_TUNNEL_TOKEN`, and run `make tunnel`.

## What you get

- **Trending** — a heat streamgraph up top where each ribbon is a topic (wider is hotter, click to open), then the hottest topic's curve and evidence, a rising-now list, and a grid of topic cards with heat, 48-hour growth and trend line. ⌘K searches topics from any page. Evidence posts and platform counts carry the official X / TikTok / Reddit / YouTube marks, and every focus area has its own icon (15 hand-drawn glyphs). Momentum (new / rising / steady / cooling) comes from heat snapshots, not from the model.
- **Topic page** — what happened, a writing angle, the heat curve, and evidence posts ranked by engagement. One click copies a brief.
- **Burst log** — every topic that broke out in the last 14 days: when, how hot, for how long.
- **Agent Skill + Markdown digest** — let Claude Code or Codex read the radar for you.

## How it works

1. A focus area is a set of platform searches plus one sentence on what you care about. [Monid](https://monid.ai?fpr=wquguru-42ac53) fetches the posts; Reddit and TikTok use free endpoints first.
2. Posts are filtered by engagement floors, exclude terms and a 72-hour window (max 140 candidates).
3. An OpenAI-compatible model (default `qwen/qwen3.7-flash` on OpenRouter) assigns posts to existing or new topics and writes a summary and angle. Invalid output is retried once, then the round is dropped.
4. Scoring is deterministic: post score = log10(engagement) × 36h decay; topic heat = top 8 posts × cross-platform and multi-author bonus. +15% vs. a 5-hour-old snapshot is rising, −20% is cooling.
5. Everything lives in your own SQLite, kept for 30 days.

## Cost

Measured: three focus areas every 3 hours cost about $0.005 per round in Monid calls — roughly $1.20/month (about $1.60 with the FDE area), plus model tokens. `BUZZRADAR_BUDGET_USD` (default 3) caps paid calls per month; past it, only free endpoints run.

## Development

```sh
make hooks     # pre-commit: no comments, gofmt, eslint
make verify    # build + test (-race) + golangci-lint + eslint + knip + no-comment check
```

There are no comments in the code — names, types and tests carry the intent. See [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE)
