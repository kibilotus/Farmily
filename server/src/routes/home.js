import { Router } from 'express';
import { getSetting } from '../db.js';
import { requireMember } from '../lib/auth.js';
import { wrap } from '../lib/http.js';
import { suggestMeals } from '../lib/recipes.js';

const router = Router();
router.use(requireMember);

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
const SLOTS = ['breakfast', 'lunch', 'dinner'];

/** 마을 회관(메인 대시보드)에 필요한 정보를 한 번에 */
router.get('/', wrap((req, res) => {
  const db = req.db;
  const date = today();

  const posts = db
    .prepare(
      `SELECT p.*, m.name AS author_name, m.character AS author_character,
              (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
       FROM posts p LEFT JOIN members m ON m.id = p.author_id
       ORDER BY p.pinned DESC, p.created_at DESC LIMIT 3`,
    )
    .all();

  const mealRows = db
    .prepare(
      `SELECT m.*, a.name AS author_name, a.character AS author_character
       FROM meals m LEFT JOIN members a ON a.id = m.author_id WHERE m.date = ?`,
    )
    .all(date);
  const meals = Object.fromEntries(SLOTS.map((s) => [s, null]));
  for (const row of mealRows) {
    meals[row.slot] = {
      id: row.id,
      date: row.date,
      slot: row.slot,
      menu: row.menu,
      memo: row.memo,
      author: row.author_id ? { id: row.author_id, name: row.author_name, character: row.author_character } : null,
    };
  }

  const items = db.prepare('SELECT * FROM items').all();
  const hour = Number(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', hour12: false }));
  const nextSlot = hour < 9 ? 'breakfast' : hour < 15 ? 'lunch' : 'dinner';

  const activity = db
    .prepare(
      `SELECT a.*, m.name AS member_name, m.character AS member_character
       FROM activity a LEFT JOIN members m ON m.id = a.member_id
       ORDER BY a.created_at DESC, a.rowid DESC LIMIT 6`,
    )
    .all();

  const quests = db
    .prepare(
      `SELECT q.*, r.name AS requester_name, r.character AS requester_character
       FROM quests q LEFT JOIN members r ON r.id = q.requested_by
       WHERE q.status = 'open' ORDER BY q.created_at DESC LIMIT 4`,
    )
    .all();

  const expiring = items
    .map((i) => {
      const t = i.expires_at ? new Date(`${i.expires_at}T00:00:00+09:00`) : null;
      const base = new Date(`${date}T00:00:00+09:00`);
      return { ...i, daysLeft: t ? Math.round((t - base) / 86400000) : null };
    })
    .filter((i) => i.daysLeft !== null && i.daysLeft <= 3)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 5)
    .map((i) => ({ id: i.id, name: i.name, daysLeft: i.daysLeft, quantity: i.quantity, unit: i.unit, icon: i.icon }));

  res.json({
    date,
    villageName: getSetting(db, 'village_name', '우리들의 작은 시골마을'),
    motto: getSetting(db, 'motto', ''),
    me: { id: req.member.id, name: req.member.name, character: req.member.character, role: req.member.role },
    posts: posts.map((p) => ({
      id: p.id,
      category: p.category,
      title: p.title,
      body: p.body,
      pinned: !!p.pinned,
      commentCount: p.comment_count,
      author: p.author_id ? { id: p.author_id, name: p.author_name, character: p.author_character } : null,
      createdAt: p.created_at,
    })),
    meals,
    nextSlot,
    suggestions: suggestMeals(items, { slot: nextSlot, limit: 3 }),
    quests: quests.map((q) => ({
      id: q.id,
      name: q.name,
      amount: q.amount,
      requestedBy: q.requested_by ? { id: q.requested_by, name: q.requester_name, character: q.requester_character } : null,
    })),
    questOpenCount: db.prepare("SELECT COUNT(*) AS c FROM quests WHERE status='open'").get().c,
    expiring,
    stock: {
      total: items.length,
      low: items.filter((i) => Number(i.quantity) <= Number(i.low_threshold)).length,
    },
    activity: activity.map((a) => ({
      id: a.id,
      type: a.type,
      summary: a.summary,
      icon: a.icon,
      member: a.member_id ? { id: a.member_id, name: a.member_name, character: a.member_character } : null,
      createdAt: a.created_at,
    })),
    members: db.prepare("SELECT id, name, character, role, status, last_seen_at FROM members WHERE status='active' ORDER BY created_at").all()
      .map((m) => ({ id: m.id, name: m.name, character: m.character, role: m.role, lastSeenAt: m.last_seen_at })),
    pendingCount: db.prepare("SELECT COUNT(*) AS c FROM members WHERE status='pending'").get().c,
  });
}));

export default router;
