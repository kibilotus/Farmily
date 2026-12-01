import { randomBytes } from 'node:crypto';
import { nowISO, uid, getSetting } from '../db.js';
import { unauthorized, forbidden } from './http.js';

export const newToken = () => randomBytes(32).toString('hex');

export function createSession(db, memberId, userAgent) {
  const token = newToken();
  db.prepare('INSERT INTO sessions (token, member_id, user_agent, created_at, last_used_at) VALUES (?, ?, ?, ?, ?)')
    .run(token, memberId, (userAgent || '').slice(0, 200), nowISO(), nowISO());
  return token;
}

export function readToken(req) {
  const header = req.get('authorization');
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  if (typeof req.query?.token === 'string' && req.query.token) return req.query.token; // SSE 용
  return null;
}

export function memberFromToken(db, token) {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT m.* FROM sessions s JOIN members m ON m.id = s.member_id WHERE s.token = ?`,
    )
    .get(token);
  if (!row) return null;
  db.prepare('UPDATE sessions SET last_used_at = ? WHERE token = ?').run(nowISO(), token);
  db.prepare('UPDATE members SET last_seen_at = ? WHERE id = ?').run(nowISO(), row.id);
  return row;
}

/** 로그인 필수 미들웨어 */
export function requireMember(req, res, next) {
  const member = memberFromToken(req.db, readToken(req));
  if (!member) return next(unauthorized());
  if (member.status === 'pending') {
    return next(forbidden('아직 이장님의 승인을 기다리는 중이에요. 조금만 기다려 주세요!'));
  }
  req.member = member;
  next();
}

/** 관리자(이장) 전용 */
export function requireAdmin(req, res, next) {
  if (req.member?.role !== 'admin') return next(forbidden('이장님만 바꿀 수 있어요.'));
  next();
}

/** 글/물건을 수정·삭제할 수 있는 사람인지 (작성자 또는 이장) */
export function canModify(member, ownerId) {
  return member.role === 'admin' || (ownerId && member.id === ownerId);
}

export const inviteCodeOf = (db) => (getSetting(db, 'invite_code', '') || '').toUpperCase();
export const requiresApproval = (db) => getSetting(db, 'require_approval', 'true') !== 'false';
export { uid };
