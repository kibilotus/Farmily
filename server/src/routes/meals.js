import { Router } from 'express';
import { uid, nowISO, logActivity } from '../db.js';
import { requireMember } from '../lib/auth.js';
import { wrap, str, oneOf, dateStr, notFound } from '../lib/http.js';
import { broadcast } from '../sse.js';
import { suggestMeals } from '../lib/recipes.js';

const router = Router();
router.use(requireMember);

export const SLOTS = ['breakfast', 'lunch', 'dinner'];
const SLOT_LABEL = { breakfast: '아침', lunch: '점심', dinner: '저녁' };
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }); // YYYY-MM-DD

const shape = (r) => ({
  id: r.id,
  date: r.date,
  slot: r.slot,
  menu: r.menu,
  memo: r.memo,
  author: r.author_id ? { id: r.author_id, name: r.author_name, character: r.author_character } : null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const SELECT = `SELECT m.*, a.name AS author_name, a.character AS author_character
                FROM meals m LEFT JOIN members a ON a.id = m.author_id`;

/** 창고 재고를 활용한 오늘의 추천 메뉴 */
router.get('/suggestions', wrap((req, res) => {
  const slot = req.query.slot ? oneOf(req.query.slot, SLOTS, { field: '끼니' }) : null;
  const items = req.db.prepare('SELECT name, quantity, expires_at FROM items').all();
  res.json({ slot, suggestions: suggestMeals(items, { slot, limit: 3 }), stockCount: items.length });
}));

/** 하루치 식단 */
router.get('/', wrap((req, res) => {
  const date = dateStr(req.query.date, { fallback: today() });
  const rows = req.db.prepare(`${SELECT} WHERE m.date = ?`).all(date);
  const meals = Object.fromEntries(SLOTS.map((s) => [s, null]));
  for (const row of rows) meals[row.slot] = shape(row);
  res.json({ date, meals });
}));

/** 식단 등록 / 수정 (같은 날짜·끼니는 덮어쓰기) */
router.put('/', wrap((req, res) => {
  const date = dateStr(req.body?.date, { fallback: today() });
  const slot = oneOf(req.body?.slot, SLOTS, { field: '끼니' });
  const menu = str(req.body?.menu, { field: '메뉴', max: 80 });
  const memo = str(req.body?.memo, { field: '메모', max: 200, required: false });

  const existing = req.db.prepare('SELECT * FROM meals WHERE date = ? AND slot = ?').get(date, slot);
  if (existing) {
    req.db.prepare('UPDATE meals SET menu = ?, memo = ?, updated_at = ?, updated_by = ? WHERE id = ?')
      .run(menu, memo, nowISO(), req.member.id, existing.id);
  } else {
    req.db.prepare('INSERT INTO meals (id, date, slot, menu, memo, author_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid(), date, slot, menu, memo, req.member.id, nowISO());
  }
  logActivity(req.db, {
    type: 'meal.set',
    memberId: req.member.id,
    summary: `${req.member.name}님이 ${date === today() ? '오늘' : date} ${SLOT_LABEL[slot]} 메뉴를 '${menu}'(으)로 정했어요`,
    icon: 'plate',
  });
  broadcast('meals');
  broadcast('activity');
  const row = req.db.prepare(`${SELECT} WHERE m.date = ? AND m.slot = ?`).get(date, slot);
  res.json(shape(row));
}));

router.delete('/:id', wrap((req, res) => {
  const meal = req.db.prepare('SELECT * FROM meals WHERE id = ?').get(req.params.id);
  if (!meal) throw notFound('그런 식단은 없어요.');
  req.db.prepare('DELETE FROM meals WHERE id = ?').run(meal.id);
  broadcast('meals');
  res.json({ ok: true });
}));

export default router;
