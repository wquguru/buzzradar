CREATE TABLE radars (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  focus TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  queries TEXT NOT NULL DEFAULT '[]',
  exclude TEXT NOT NULL DEFAULT '[]',
  enabled INTEGER NOT NULL DEFAULT 1,
  interval_min INTEGER NOT NULL DEFAULT 180,
  position INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE posts (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  url TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT '',
  followers INTEGER NOT NULL DEFAULT 0,
  community TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL DEFAULT '',
  posted_at INTEGER NOT NULL,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);
CREATE INDEX posts_last_seen ON posts(last_seen);

CREATE TABLE topics (
  id TEXT PRIMARY KEY,
  radar_id TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  angle TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL DEFAULT 'other',
  heat REAL NOT NULL DEFAULT 0,
  peak_heat REAL NOT NULL DEFAULT 0,
  peak_at INTEGER NOT NULL DEFAULT 0,
  posts INTEGER NOT NULL DEFAULT 0,
  authors INTEGER NOT NULL DEFAULT 0,
  platforms TEXT NOT NULL DEFAULT '{}',
  first_seen INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX topics_radar_seen ON topics(radar_id, last_seen);
CREATE INDEX topics_first_seen ON topics(first_seen);

CREATE TABLE topic_posts (
  topic_id TEXT NOT NULL,
  post_id TEXT NOT NULL,
  PRIMARY KEY (topic_id, post_id)
);
CREATE INDEX topic_posts_post ON topic_posts(post_id);

CREATE TABLE snaps (
  topic_id TEXT NOT NULL,
  at INTEGER NOT NULL,
  heat REAL NOT NULL,
  posts INTEGER NOT NULL,
  PRIMARY KEY (topic_id, at)
);

CREATE TABLE scans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  radar_id TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  finished_at INTEGER NOT NULL DEFAULT 0,
  calls INTEGER NOT NULL DEFAULT 0,
  failed INTEGER NOT NULL DEFAULT 0,
  posts INTEGER NOT NULL DEFAULT 0,
  kept INTEGER NOT NULL DEFAULT 0,
  topics INTEGER NOT NULL DEFAULT 0,
  cost_micro INTEGER NOT NULL DEFAULT 0,
  platforms TEXT NOT NULL DEFAULT '{}',
  error TEXT NOT NULL DEFAULT ''
);
CREATE INDEX scans_radar_started ON scans(radar_id, started_at);

CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
