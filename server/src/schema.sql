-- 우리들의 작은 시골마을 : 데이터베이스 스키마
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- 마을 공통 설정 (가훈, 주소, 입장 코드 등)
CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_by TEXT
);

-- 가족 구성원(주민)
CREATE TABLE IF NOT EXISTS members (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  character  TEXT NOT NULL DEFAULT 'villager_blue',
  role       TEXT NOT NULL DEFAULT 'member',   -- admin | member
  status     TEXT NOT NULL DEFAULT 'active',   -- active | pending
  greeting   TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen_at TEXT
);

-- 기기별 로그인 세션 (초대 코드는 기기당 최초 1회만)
CREATE TABLE IF NOT EXISTS sessions (
  token        TEXT PRIMARY KEY,
  member_id    TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  user_agent   TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  last_used_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sessions_member ON sessions(member_id);

-- 마을 게시판 / 주민 게시판 (category 로 구분)
CREATE TABLE IF NOT EXISTS posts (
  id         TEXT PRIMARY KEY,
  category   TEXT NOT NULL DEFAULT 'request', -- notice | request | suggestion | free
  title      TEXT,
  body       TEXT NOT NULL,
  author_id  TEXT REFERENCES members(id) ON DELETE SET NULL,
  pinned     INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT,
  updated_by TEXT REFERENCES members(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_posts_created ON posts(pinned DESC, created_at DESC);

-- 댓글 / 답글
CREATE TABLE IF NOT EXISTS comments (
  id         TEXT PRIMARY KEY,
  post_id    TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  parent_id  TEXT REFERENCES comments(id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  author_id  TEXT REFERENCES members(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id, created_at);

-- 오늘의 밥상
CREATE TABLE IF NOT EXISTS meals (
  id         TEXT PRIMARY KEY,
  date       TEXT NOT NULL,                   -- YYYY-MM-DD
  slot       TEXT NOT NULL,                   -- breakfast | lunch | dinner
  menu       TEXT NOT NULL,
  memo       TEXT,
  author_id  TEXT REFERENCES members(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT,
  updated_by TEXT REFERENCES members(id) ON DELETE SET NULL,
  UNIQUE(date, slot)
);

-- 우리 집 창고 (재고)
CREATE TABLE IF NOT EXISTS items (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT 'ingredient', -- ingredient | fridge | freezer | supply
  quantity    REAL NOT NULL DEFAULT 1,
  unit        TEXT NOT NULL DEFAULT '개',
  location    TEXT,
  expires_at  TEXT,
  low_threshold REAL NOT NULL DEFAULT 1,
  icon        TEXT,
  created_by  TEXT REFERENCES members(id) ON DELETE SET NULL,
  updated_by  TEXT REFERENCES members(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT
);
CREATE INDEX IF NOT EXISTS idx_items_category ON items(category, name);

-- 장보기 퀘스트 (Help Wanted 게시판)
CREATE TABLE IF NOT EXISTS quests (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  amount      TEXT,
  note        TEXT,
  item_id     TEXT REFERENCES items(id) ON DELETE SET NULL,
  status      TEXT NOT NULL DEFAULT 'open',   -- open | done
  reward      TEXT,
  requested_by TEXT REFERENCES members(id) ON DELETE SET NULL,
  accepted_by TEXT REFERENCES members(id) ON DELETE SET NULL,
  done_by     TEXT REFERENCES members(id) ON DELETE SET NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  done_at     TEXT
);
CREATE INDEX IF NOT EXISTS idx_quests_status ON quests(status, created_at DESC);

-- 마을 활동 기록
CREATE TABLE IF NOT EXISTS activity (
  id         TEXT PRIMARY KEY,
  type       TEXT NOT NULL,
  member_id  TEXT REFERENCES members(id) ON DELETE SET NULL,
  summary    TEXT NOT NULL,
  icon       TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_activity_created ON activity(created_at DESC);

-- 저장해 둔 우리 가족 맛집
CREATE TABLE IF NOT EXISTS places (
  id         TEXT PRIMARY KEY,
  place_id   TEXT UNIQUE,
  name       TEXT NOT NULL,
  category   TEXT,
  address    TEXT,
  phone      TEXT,
  lat        REAL,
  lng        REAL,
  url        TEXT,
  memo       TEXT,
  saved_by   TEXT REFERENCES members(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
