import Database from 'better-sqlite3';
import { randomUUID, randomBytes } from 'node:crypto';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const uid = () => randomUUID();
export const nowISO = () => new Date().toISOString().replace('T', ' ').slice(0, 19);

/** 사람이 읽기 쉬운 마을 입장 코드 (혼동되는 글자 제외) */
export function makeInviteCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(6);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export function openDatabase(file) {
  mkdirSync(dirname(resolve(file)), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(readFileSync(resolve(__dirname, 'schema.sql'), 'utf8'));
  return db;
}

export function getSetting(db, key, fallback = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

export function setSetting(db, key, value, memberId = null) {
  db.prepare(
    `INSERT INTO settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
  ).run(key, value === null || value === undefined ? null : String(value), nowISO(), memberId);
}

export function allSettings(db) {
  const rows = db.prepare('SELECT key, value, updated_at, updated_by FROM settings').all();
  return Object.fromEntries(rows.map((r) => [r.key, r]));
}

/** 최초 실행 시 기본값 주입 */
export function seedDefaults(db, env) {
  const defaults = {
    village_name: '우리들의 작은 시골마을',
    motto: '오늘도 우리 마을은 평화롭습니다 🌾',
    require_approval: env.REQUIRE_APPROVAL === 'false' ? 'false' : 'true',
    invite_code: env.VILLAGE_INVITE_CODE?.trim() || makeInviteCode(),
    address: '',
    address_road: '',
    lat: '',
    lng: '',
  };
  const existing = new Set(db.prepare('SELECT key FROM settings').all().map((r) => r.key));
  for (const [key, value] of Object.entries(defaults)) {
    if (!existing.has(key)) setSetting(db, key, value);
  }
  // .env 로 코드를 강제한 경우에는 항상 동기화
  if (env.VILLAGE_INVITE_CODE?.trim()) setSetting(db, 'invite_code', env.VILLAGE_INVITE_CODE.trim());
}

/** 마을 활동 기록 남기기 */
export function logActivity(db, { type, memberId = null, summary, icon = null }) {
  db.prepare('INSERT INTO activity (id, type, member_id, summary, icon, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(uid(), type, memberId, summary, icon, nowISO());
  // 최근 300건만 유지
  db.prepare(
    'DELETE FROM activity WHERE id NOT IN (SELECT id FROM activity ORDER BY created_at DESC, rowid DESC LIMIT 300)',
  ).run();
}
