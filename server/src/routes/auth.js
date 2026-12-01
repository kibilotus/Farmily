import { Router } from 'express';
import { uid, nowISO, getSetting, logActivity } from '../db.js';
import { createSession, readToken, memberFromToken, inviteCodeOf, requiresApproval } from '../lib/auth.js';
import { wrap, str, bad, unauthorized, HttpError } from '../lib/http.js';
import { broadcast } from '../sse.js';

const router = Router();

// ── 입장 코드 무차별 입력 방지 (IP 당 10분에 10회) ───────────────
const attempts = new Map();
function checkRate(ip) {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const entry = attempts.get(ip) ?? { count: 0, start: now };
  if (now - entry.start > windowMs) {
    entry.count = 0;
    entry.start = now;
  }
  if (entry.count >= 10) {
    throw new HttpError(429, '입장 코드를 너무 여러 번 틀렸어요. 10분 뒤에 다시 시도해주세요.');
  }
  attempts.set(ip, entry);
  return () => {
    entry.count += 1;
    attempts.set(ip, entry);
  };
}

const publicMember = (m) => ({ id: m.id, name: m.name, character: m.character, status: m.status, role: m.role });

/** 마을 입장 화면에서 쓰는 공개 정보 */
router.get('/village', wrap((req, res) => {
  const members = req.db
    .prepare("SELECT id, name, character, status, role FROM members ORDER BY (role='admin') DESC, created_at")
    .all();
  res.json({
    villageName: getSetting(req.db, 'village_name', '우리들의 작은 시골마을'),
    needsSetup: members.length === 0,
    requireApproval: requiresApproval(req.db),
    members: members.map(publicMember),
  });
}));

/** 최초 1회: 마을 만들기 (첫 사람이 이장이 됩니다) */
router.post('/setup', wrap((req, res) => {
  const count = req.db.prepare('SELECT COUNT(*) AS c FROM members').get().c;
  if (count > 0) throw bad('이미 마을이 만들어져 있어요. 이름을 골라 입장해주세요.');

  const name = str(req.body?.name, { field: '이름', max: 20 });
  const villageName = str(req.body?.villageName, { field: '마을 이름', max: 30, required: false }) ?? '우리들의 작은 시골마을';
  const motto = str(req.body?.motto, { field: '가훈', max: 60, required: false }) ?? '오늘도 우리 마을은 평화롭습니다 🌾';
  const character = str(req.body?.character, { field: '캐릭터', max: 40, required: false }) ?? 'farmer_green';

  const id = uid();
  req.db.prepare(
    "INSERT INTO members (id, name, character, role, status, created_at, last_seen_at) VALUES (?, ?, ?, 'admin', 'active', ?, ?)",
  ).run(id, name, character, nowISO(), nowISO());

  req.setSetting('village_name', villageName, id);
  req.setSetting('motto', motto, id);

  logActivity(req.db, { type: 'village.created', memberId: id, summary: `${name}님이 ${villageName}을(를) 열었어요`, icon: 'house' });
  const token = createSession(req.db, id, req.get('user-agent'));
  broadcast('members');
  res.status(201).json({
    token,
    member: publicMember(req.db.prepare('SELECT * FROM members WHERE id = ?').get(id)),
    inviteCode: inviteCodeOf(req.db),
  });
}));

/** 이름(+ 새 기기라면 입장 코드)으로 마을 입장 */
router.post('/login', wrap((req, res) => {
  const name = str(req.body?.name, { field: '이름', max: 20 });
  const code = str(req.body?.inviteCode, { field: '입장 코드', max: 24, required: false });
  const character = str(req.body?.character, { field: '캐릭터', max: 40, required: false });

  const total = req.db.prepare('SELECT COUNT(*) AS c FROM members').get().c;
  if (total === 0) throw bad('아직 마을이 없어요. 먼저 마을을 만들어주세요.', 'NEEDS_SETUP');

  const member = req.db.prepare('SELECT * FROM members WHERE lower(name) = lower(?)').get(name);
  const expected = inviteCodeOf(req.db);

  // 기기에 세션이 없으면 이름이 있든 없든 입장 코드를 한 번 확인한다
  const fail = checkRate(req.ip || 'unknown');
  if (!code || code.toUpperCase() !== expected) {
    fail();
    throw new HttpError(401, '마을 입장 코드가 맞지 않아요. 가족에게 코드를 물어보세요!', 'BAD_CODE');
  }

  if (member) {
    const token = createSession(req.db, member.id, req.get('user-agent'));
    if (character && character !== member.character) {
      req.db.prepare('UPDATE members SET character = ? WHERE id = ?').run(character, member.id);
    }
    req.db.prepare('UPDATE members SET last_seen_at = ? WHERE id = ?').run(nowISO(), member.id);
    broadcast('members');
    return res.json({ token, member: publicMember(req.db.prepare('SELECT * FROM members WHERE id = ?').get(member.id)) });
  }

  // 새로운 가족 구성원
  const status = requiresApproval(req.db) ? 'pending' : 'active';
  const id = uid();
  req.db.prepare(
    "INSERT INTO members (id, name, character, role, status, created_at, last_seen_at) VALUES (?, ?, ?, 'member', ?, ?, ?)",
  ).run(id, name, character || 'villager_blue', status, nowISO(), nowISO());
  logActivity(req.db, {
    type: 'member.joined',
    memberId: id,
    summary: status === 'pending' ? `${name}님이 마을 입구에서 기다리고 있어요` : `${name}님이 마을에 이사왔어요`,
    icon: 'mailbox',
  });
  const token = createSession(req.db, id, req.get('user-agent'));
  broadcast('members');
  return res.status(201).json({ token, member: publicMember(req.db.prepare('SELECT * FROM members WHERE id = ?').get(id)) });
}));

/** 현재 로그인한 주민 (승인 대기 상태도 그대로 알려준다) */
router.get('/me', wrap((req, res) => {
  const member = memberFromToken(req.db, readToken(req));
  if (!member) throw unauthorized();
  res.json({
    member: publicMember(member),
    greeting: member.greeting,
    villageName: getSetting(req.db, 'village_name', '우리들의 작은 시골마을'),
  });
}));

router.post('/logout', wrap((req, res) => {
  const token = readToken(req);
  if (token) req.db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.json({ ok: true });
}));

export default router;
