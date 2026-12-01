import { Router } from 'express';
import { nowISO, logActivity } from '../db.js';
import { requireMember, requireAdmin } from '../lib/auth.js';
import { wrap, str, bad, notFound, forbidden, oneOf } from '../lib/http.js';
import { broadcast } from '../sse.js';

const router = Router();
router.use(requireMember);

const shape = (m) => ({
  id: m.id,
  name: m.name,
  character: m.character,
  role: m.role,
  status: m.status,
  greeting: m.greeting,
  createdAt: m.created_at,
  lastSeenAt: m.last_seen_at,
});

router.get('/', wrap((req, res) => {
  const rows = req.db
    .prepare("SELECT * FROM members ORDER BY (status='pending') DESC, (role='admin') DESC, created_at")
    .all();
  res.json(rows.map(shape));
}));

/** 프로필 수정: 본인 또는 이장 */
router.patch('/:id', wrap((req, res) => {
  const target = req.db.prepare('SELECT * FROM members WHERE id = ?').get(req.params.id);
  if (!target) throw notFound('그런 주민은 없어요.');
  const isSelf = target.id === req.member.id;
  const isAdmin = req.member.role === 'admin';
  if (!isSelf && !isAdmin) throw forbidden('본인 또는 이장님만 수정할 수 있어요.');

  const name = str(req.body?.name, { field: '이름', max: 20, required: false });
  const character = str(req.body?.character, { field: '캐릭터', max: 40, required: false });
  const greeting = str(req.body?.greeting, { field: '한 줄 소개', max: 60, required: false });

  if (name && name.toLowerCase() !== target.name.toLowerCase()) {
    const dup = req.db.prepare('SELECT id FROM members WHERE lower(name) = lower(?)').get(name);
    if (dup) throw bad('이미 같은 이름의 주민이 있어요.');
  }
  if (name) req.db.prepare('UPDATE members SET name = ? WHERE id = ?').run(name, target.id);
  if (character) req.db.prepare('UPDATE members SET character = ? WHERE id = ?').run(character, target.id);
  if (greeting !== null) req.db.prepare('UPDATE members SET greeting = ? WHERE id = ?').run(greeting, target.id);

  if (isAdmin && req.body?.role) {
    const role = oneOf(req.body.role, ['admin', 'member'], { field: '권한' });
    if (role === 'member' && target.role === 'admin') {
      const admins = req.db.prepare("SELECT COUNT(*) AS c FROM members WHERE role='admin'").get().c;
      if (admins <= 1) throw bad('마을에 이장님이 한 분은 있어야 해요.');
    }
    req.db.prepare('UPDATE members SET role = ? WHERE id = ?').run(role, target.id);
  }

  broadcast('members');
  res.json(shape(req.db.prepare('SELECT * FROM members WHERE id = ?').get(target.id)));
}));

/** 입장 승인 (이장 전용) */
router.post('/:id/approve', requireAdmin, wrap((req, res) => {
  const target = req.db.prepare('SELECT * FROM members WHERE id = ?').get(req.params.id);
  if (!target) throw notFound('그런 주민은 없어요.');
  req.db.prepare("UPDATE members SET status = 'active' WHERE id = ?").run(target.id);
  logActivity(req.db, {
    type: 'member.approved',
    memberId: req.member.id,
    summary: `${req.member.name}님이 ${target.name}님의 마을 입장을 승인했어요`,
    icon: 'heart',
  });
  broadcast('members');
  broadcast('activity');
  res.json(shape(req.db.prepare('SELECT * FROM members WHERE id = ?').get(target.id)));
}));

/** 주민 내보내기 (이장 전용) */
router.delete('/:id', requireAdmin, wrap((req, res) => {
  const target = req.db.prepare('SELECT * FROM members WHERE id = ?').get(req.params.id);
  if (!target) throw notFound('그런 주민은 없어요.');
  if (target.id === req.member.id) throw bad('이장님 본인은 내보낼 수 없어요.');
  req.db.prepare('DELETE FROM members WHERE id = ?').run(target.id);
  logActivity(req.db, {
    type: 'member.removed',
    memberId: req.member.id,
    summary: `${target.name}님이 마을을 떠났어요`,
    icon: 'mailbox',
  });
  broadcast('members');
  broadcast('activity');
  res.json({ ok: true });
}));

/** 내 기기 세션 정리 (다른 기기 모두 로그아웃) */
router.post('/me/sessions/reset', wrap((req, res) => {
  req.db.prepare('DELETE FROM sessions WHERE member_id = ?').run(req.member.id);
  res.json({ ok: true, at: nowISO() });
}));

export default router;
