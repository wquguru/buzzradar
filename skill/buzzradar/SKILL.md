---
name: buzzradar
description: 读「爆点雷达」：一个自部署服务，每隔几小时扫 X、TikTok、Reddit、YouTube，把互动最高的帖子归成话题，算出热度、势头（新起 / 升温 / 平稳 / 降温），并给出中文可写角度。用于找选题、追热点、写日报、判断一件事还能热几天。Triggers on "今天什么在爆"、"找选题"、"爆点"、"热点雷达"、"buzzradar"、"这几天什么热"、"给我几个能写的角度"。
---

# 爆点雷达

雷达地址按顺序取：环境变量 `BUZZRADAR_URL` → 用户在对话里给的地址 → 问用户一次。下面用 `$R` 指代它。

## 读

| 要什么 | 请求 |
|---|---|
| 一屏读完的摘要（首选） | `curl -s $R/api/digest.md` |
| 只看某个关注面 | `curl -s "$R/api/digest.md?radar=<id>"` |
| JSON 热榜（可筛类型） | `curl -s "$R/api/board?radar=<id>&kind=launch"` |
| 单个话题：全部证据帖 + 热度走势 | `curl -s $R/api/topics/<id>` |
| 过去 14 天的爆点记录 | `curl -s "$R/api/timeline?days=14"` |
| 有哪些关注面、下一轮什么时候 | `curl -s $R/api/overview` |

`kind` 取 `launch`（发布）、`work`（作品）、`discussion`（讨论）、`industry`（行业）、`other`。

## 怎么回答

1. 先读 `digest.md`。用户点名领域时先查 `overview` 里有没有对应的关注面，有就带 `radar=`。
2. 挑 3–5 个话题。优先「新起」「升温」且跨平台的；「降温」的只在用户要复盘时提。
3. 每个话题给：一句话是什么 → 证据 2–3 条（平台 · 作者 · 互动 · 链接，原样来自雷达）→ 势头 → 可写角度（雷达给的角度可以改写得更贴合用户的账号，但不要编造事实）。
4. 雷达的摘要只记录「大家在聊什么」，不等于事实成立。涉及数字、发布日期、传闻的，提醒用户点开证据链接核实再写。
5. 雷达是空的或连不上：说清楚，并告诉用户 `docker compose ps` / `docker compose logs server` 去查。

## 写（需要管理口令）

只在用户明确要求时做。口令在 `BUZZRADAR_ADMIN_TOKEN`，不要打印它。

```sh
curl -X POST $R/api/radars/<id>/scan -H "Authorization: Bearer $BUZZRADAR_ADMIN_TOKEN"
```

新建关注面：`POST $R/api/radars`，body 为 `{"name","focus","queries":[{"platform":"x|tiktok|reddit|youtube","query":"..."}],"intervalMin":180}`。X 用高级搜索语法（如 `(Sora OR Veo) min_faves:300`），Reddit 填版块名，TikTok / YouTube 填关键词。每条搜索每轮调用一次：X 约 $0.0005，YouTube 约 $0.0003，Reddit / TikTok 走免费额度。
