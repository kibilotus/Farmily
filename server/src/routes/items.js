import { Router } from 'express';
import { uid, nowISO, logActivity } from '../db.js';
import { requireMember, canModify } from '../lib/auth.js';
import { wrap, str, num, oneOf, dateStr, notFound, forbidden, bad } from '../lib/http.js';
import { broadcast } from '../sse.js';

const router = Router();
router.use(requireMember);

export const CATEGORIES = ['ingredient', 'fridge', 'freezer', 'supply'];

const SELECT = `SELECT i.*, c.name AS creator_name, c.character AS creator_character, u.name AS updater_name
                FROM items i
                LEFT JOIN members c ON c.id = i.created_by
                LEFT JOIN members u ON u.id = i.updated_by`;

function daysLeft(dateStr) {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00+09:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const todayKst = new Date(now.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' }) + 'T00:00:00+09:00');
  return Math.round((target - todayKst) / 86400000);
}

const shape = (r) => {
  const left = daysLeft(r.expires_at);
  return {
    id: r.id,
    name: r.name,
    category: r.category,
    quantity: r.quantity,
    unit: r.unit,
    location: r.location,
    expiresAt: r.expires_at,
    daysLeft: left,
    expiringSoon: left !== null && left <= 3,
    expired: left !== null && left < 0,
    lowStock: Number(r.quantity) <= Number(r.low_threshold),
    lowThreshold: r.low_threshold,
    icon: r.icon,
    createdBy: r.created_by ? { id: r.created_by, name: r.creator_name, character: r.creator_character } : null,
    updatedBy: r.updated_by ? { id: r.updated_by, name: r.updater_name } : null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};

/** 재고가 부족해지면 장보기 퀘스트를 자동으로 올린다 */
function ensureQuest(db, item, member) {
  const open = db.prepare("SELECT id FROM quests WHERE item_id = ? AND status = 'open'").get(item.id);
  if (open) return null;
  const id = uid();
  db.prepare(
    "INSERT INTO quests (id, name, amount, note, item_id, status, requested_by, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?, ?)",
  ).run(id, item.name, `${item.low_threshold || 1}${item.unit}`, '재고가 부족해서 자동으로 올라온 퀘스트예요', item.id, member.id, nowISO());
  logActivity(db, {
    type: 'quest.auto',
    memberId: member.id,
    summary: `${item.name}이(가) 떨어져서 장보기 퀘스트가 올라왔어요`,
    icon: 'basket',
  });
  return id;
}

router.get('/', wrap((req, res) => {
  const category = req.query.category ? oneOf(req.query.category, CATEGORIES, { field: '분류' }) : null;
  const q = str(req.query.q, { field: '검색어', max: 40, required: false });
  let sql = SELECT;
  const params = [];
  const where = [];
  if (category) { where.push('i.category = ?'); params.push(category); }
  if (q) { where.push('i.name LIKE ?'); params.push(`%${q}%`); }
  if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
  sql += ' ORDER BY (i.expires_at IS NULL), i.expires_at, i.name';
  res.json(req.db.prepare(sql).all(...params).map(shape));
}));

router.post('/', wrap((req, res) => {
  const name = str(req.body?.name, { field: '물건 이름', max: 40 });
  const category = oneOf(req.body?.category, CATEGORIES, { field: '분류', fallback: 'ingredient' });
  const quantity = num(req.body?.quantity, { field: '수량', min: 0, max: 100000, fallback: 1 });
  const unit = str(req.body?.unit, { field: '단위', max: 10, required: false }) ?? '개';
  const location = str(req.body?.location, { field: '보관 위치', max: 30, required: false });
  const expiresAt = dateStr(req.body?.expiresAt, { field: '유통기한' });
  const lowThreshold = num(req.body?.lowThreshold, { field: '부족 기준', min: 0, max: 100000, fallback: 1 });
  const icon = str(req.body?.icon, { field: '아이콘', max: 20, required: false });

  const id = uid();
  req.db.prepare(
    `INSERT INTO items (id, name, category, quantity, unit, location, expires_at, low_threshold, icon, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, name, category, quantity, unit, location, expiresAt, lowThreshold, icon, req.member.id, nowISO());

  logActivity(req.db, {
    type: 'item.added',
    memberId: req.member.id,
    summary: `${req.member.name}님이 창고에 ${name} ${quantity}${unit}을(를) 넣었어요`,
    icon: icon || 'crate',
  });
  broadcast('items');
  broadcast('activity');
  res.status(201).json(shape(req.db.prepare(`${SELECT} WHERE i.id = ?`).get(id)));
}));

router.patch('/:id', wrap((req, res) => {
  const item = req.db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
  if (!item) throw notFound('그런 물건은 없어요.');

  const b = req.body ?? {};
  const name = str(b.name, { field: '물건 이름', max: 40, required: false });
  const category = b.category ? oneOf(b.category, CATEGORIES, { field: '분류' }) : null;
  const quantity = b.quantity === undefined ? null : num(b.quantity, { field: '수량', min: 0, max: 100000 });
  const unit = str(b.unit, { field: '단위', max: 10, required: false });
  const location = b.location === undefined ? null : (str(b.location, { field: '보관 위치', max: 30, required: false }) ?? '');
  const expiresAt = b.expiresAt === undefined ? null : (dateStr(b.expiresAt, { field: '유통기한' }) ?? '');
  const lowThreshold = b.lowThreshold === undefined ? null : num(b.lowThreshold, { field: '부족 기준', min: 0, max: 100000 });
  const icon = str(b.icon, { field: '아이콘', max: 20, required: false });

  req.db.prepare(
    `UPDATE items SET name = COALESCE(?, name), category = COALESCE(?, category), quantity = COALESCE(?, quantity),
            unit = COALESCE(?, unit), location = COALESCE(?, location),
            expires_at = CASE WHEN ? IS NULL THEN expires_at WHEN ? = '' THEN NULL ELSE ? END,
            low_threshold = COALESCE(?, low_threshold), icon = COALESCE(?, icon),
            updated_by = ?, updated_at = ? WHERE id = ?`,
  ).run(name, category, quantity, unit, location, expiresAt, expiresAt, expiresAt, lowThreshold, icon, req.member.id, nowISO(), item.id);

  const updated = req.db.prepare('SELECT * FROM items WHERE id = ?').get(item.id);
  if (Number(updated.quantity) <= Number(updated.low_threshold)) ensureQuest(req.db, updated, req.member);

  broadcast('items');
  broadcast('quests');
  res.json(shape(req.db.prepare(`${SELECT} WHERE i.id = ?`).get(item.id)));
}));

/** 물건을 썼어요 (수량 감소) */
router.post('/:id/consume', wrap((req, res) => {
  const item = req.db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
  if (!item) throw notFound('그런 물건은 없어요.');
  const amount = num(req.body?.amount, { field: '사용량', min: 0.01, max: 100000, fallback: 1 });
  const next = Math.max(0, Number((item.quantity - amount).toFixed(2)));
  req.db.prepare('UPDATE items SET quantity = ?, updated_by = ?, updated_at = ? WHERE id = ?')
    .run(next, req.member.id, nowISO(), item.id);

  logActivity(req.db, {
    type: 'item.consumed',
    memberId: req.member.id,
    summary: `${req.member.name}님이 ${item.name} ${amount}${item.unit}을(를) 썼어요 (남은 수량 ${next}${item.unit})`,
    icon: item.icon || 'basket',
  });

  const updated = req.db.prepare('SELECT * FROM items WHERE id = ?').get(item.id);
  let questId = null;
  if (next <= Number(item.low_threshold)) questId = ensureQuest(req.db, updated, req.member);

  broadcast('items');
  broadcast('quests');
  broadcast('activity');
  res.json({ item: shape(req.db.prepare(`${SELECT} WHERE i.id = ?`).get(item.id)), questCreated: questId });
}));

router.delete('/:id', wrap((req, res) => {
  const item = req.db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
  if (!item) throw notFound('그런 물건은 없어요.');
  if (!canModify(req.member, item.created_by)) throw forbidden('등록한 사람이나 이장님만 지울 수 있어요.');
  req.db.prepare('DELETE FROM items WHERE id = ?').run(item.id);
  logActivity(req.db, {
    type: 'item.removed',
    memberId: req.member.id,
    summary: `${req.member.name}님이 창고에서 ${item.name}을(를) 뺐어요`,
    icon: 'crate',
  });
  broadcast('items');
  broadcast('activity');
  res.json({ ok: true });
}));

export default router;
