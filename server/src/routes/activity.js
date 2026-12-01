import { Router } from 'express';
import { requireMember } from '../lib/auth.js';
import { wrap, num } from '../lib/http.js';

const router = Router();
router.use(requireMember);

/** 마을 활동 기록: 누가 무엇을 했는지 */
router.get('/', wrap((req, res) => {
  const limit = num(req.query.limit, { field: 'limit', min: 1, max: 100, fallback: 25 });
  const rows = req.db
    .prepare(
      `SELECT a.*, m.name AS member_name, m.character AS member_character
       FROM activity a LEFT JOIN members m ON m.id = a.member_id
       ORDER BY a.created_at DESC, a.rowid DESC LIMIT ?`,
    )
    .all(limit);
  res.json(
    rows.map((r) => ({
      id: r.id,
      type: r.type,
      summary: r.summary,
      icon: r.icon,
      member: r.member_id ? { id: r.member_id, name: r.member_name, character: r.member_character } : null,
      createdAt: r.created_at,
    })),
  );
}));

export default router;
