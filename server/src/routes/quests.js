import { Router } from 'express';
import { uid, nowISO, logActivity } from '../db.js';
import { requireMember, canModify } from '../lib/auth.js';
import { wrap, str, num, oneOf, dateStr, notFound, forbidden } from '../lib/http.js';
import { broadcast } from '../sse.js';

const router = Router();
router.use(requireMember);

const SELECT = `SELECT q.*, r.name AS requester_name, r.character AS requester_character,
                       a.name AS accepter_name, a.character AS accepter_character,
                       d.name AS doer_name, d.character AS doer_character,
                       i.name AS item_name, i.unit AS item_unit, i.category AS item_category
                FROM quests q
                LEFT JOIN members r ON r.id = q.requested_by
                LEFT JOIN members a ON a.id = q.accepted_by
                LEFT JOIN members d ON d.id = q.done_by
                LEFT JOIN items   i ON i.id = q.item_id`;

const person = (id, name, character) => (id ? { id, name, character } : null);

const shape = (r) => ({
  id: r.id,
  name: r.name,
  amount: r.amount,
  note: r.note,
  reward: r.reward,
  status: r.status,
  itemId: r.item_id,
  itemName: r.item_name,
  itemUnit: r.item_unit,
  requestedBy: person(r.requested_by, r.requester_name, r.requester_character),
  acceptedBy: person(r.accepted_by, r.accepter_name, r.accepter_character),
  doneBy: person(r.done_by, r.doer_name, r.doer_character),
  createdAt: r.created_at,
  doneAt: r.done_at,
});

router.get('/', wrap((req, res) => {
  const status = req.query.status ? oneOf(req.query.status, ['open', 'done'], { field: '상태' }) : null;
  const rows = status
    ? req.db.prepare(`${SELECT} WHERE q.status = ? ORDER BY q.created_at DESC`).all(status)
    : req.db.prepare(`${SELECT} ORDER BY (q.status='open') DESC, q.created_at DESC`).all();
  res.json(rows.map(shape));
}));

/** 장보기 퀘스트 올리기 */
router.post('/', wrap((req, res) => {
  const name = str(req.body?.name, { field: '살 물건', max: 40 });
  const amount = str(req.body?.amount, { field: '수량', max: 20, required: false });
  const note = str(req.body?.note, { field: '메모', max: 200, required: false });
  const reward = str(req.body?.reward, { field: '보상', max: 40, required: false });
  const itemId = str(req.body?.itemId, { field: '연결된 물건', max: 64, required: false });
  const id = uid();
  req.db.prepare(
    "INSERT INTO quests (id, name, amount, note, reward, item_id, status, requested_by, created_at) VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?)",
  ).run(id, name, amount, note, reward, itemId, req.member.id, nowISO());
  logActivity(req.db, {
    type: 'quest.created',
    memberId: req.member.id,
    summary: `${req.member.name}님이 '${name}' 장보기 퀘스트를 올렸어요`,
    icon: 'scroll',
  });
  broadcast('quests');
  broadcast('activity');
  res.status(201).json(shape(req.db.prepare(`${SELECT} WHERE q.id = ?`).get(id)));
}));

router.patch('/:id', wrap((req, res) => {
  const quest = req.db.prepare('SELECT * FROM quests WHERE id = ?').get(req.params.id);
  if (!quest) throw notFound('그런 퀘스트는 없어요.');
  if (!canModify(req.member, quest.requested_by)) throw forbidden('올린 사람이나 이장님만 고칠 수 있어요.');
  const name = str(req.body?.name, { field: '살 물건', max: 40, required: false });
  const amount = str(req.body?.amount, { field: '수량', max: 20, required: false });
  const note = str(req.body?.note, { field: '메모', max: 200, required: false });
  const reward = str(req.body?.reward, { field: '보상', max: 40, required: false });
  req.db.prepare('UPDATE quests SET name = COALESCE(?, name), amount = COALESCE(?, amount), note = COALESCE(?, note), reward = COALESCE(?, reward) WHERE id = ?')
    .run(name, amount, note, reward, quest.id);
  broadcast('quests');
  res.json(shape(req.db.prepare(`${SELECT} WHERE q.id = ?`).get(quest.id)));
}));

/** 내가 다녀올게요! */
router.post('/:id/accept', wrap((req, res) => {
  const quest = req.db.prepare('SELECT * FROM quests WHERE id = ?').get(req.params.id);
  if (!quest) throw notFound('그런 퀘스트는 없어요.');
  const mine = quest.accepted_by === req.member.id;
  req.db.prepare('UPDATE quests SET accepted_by = ? WHERE id = ?').run(mine ? null : req.member.id, quest.id);
  if (!mine) {
    logActivity(req.db, {
      type: 'quest.accepted',
      memberId: req.member.id,
      summary: `${req.member.name}님이 '${quest.name}' 퀘스트를 맡았어요`,
      icon: 'star',
    });
    broadcast('activity');
  }
  broadcast('quests');
  res.json(shape(req.db.prepare(`${SELECT} WHERE q.id = ?`).get(quest.id)));
}));

/** 사 왔어요! (원하면 창고 재고도 함께 채웁니다) */
router.post('/:id/complete', wrap((req, res) => {
  const quest = req.db.prepare('SELECT * FROM quests WHERE id = ?').get(req.params.id);
  if (!quest) throw notFound('그런 퀘스트는 없어요.');

  const restock = req.body?.restock;
  let restocked = null;
  if (restock) {
    const quantity = num(restock.quantity, { field: '수량', min: 0, max: 100000, fallback: 1 });
    if (quest.item_id && req.db.prepare('SELECT id FROM items WHERE id = ?').get(quest.item_id)) {
      req.db.prepare('UPDATE items SET quantity = quantity + ?, updated_by = ?, updated_at = ?, expires_at = COALESCE(?, expires_at) WHERE id = ?')
        .run(quantity, req.member.id, nowISO(), dateStr(restock.expiresAt, { field: '유통기한' }), quest.item_id);
      restocked = quest.item_id;
    } else {
      const id = uid();
      req.db.prepare(
        `INSERT INTO items (id, name, category, quantity, unit, location, expires_at, low_threshold, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      ).run(
        id,
        quest.name,
        oneOf(restock.category, ['ingredient', 'fridge', 'freezer', 'supply'], { field: '분류', fallback: 'ingredient' }),
        quantity,
        str(restock.unit, { field: '단위', max: 10, required: false }) ?? '개',
        str(restock.location, { field: '보관 위치', max: 30, required: false }),
        dateStr(restock.expiresAt, { field: '유통기한' }),
        req.member.id,
        nowISO(),
      );
      restocked = id;
    }
    broadcast('items');
  }

  req.db.prepare("UPDATE quests SET status = 'done', done_by = ?, done_at = ? WHERE id = ?")
    .run(req.member.id, nowISO(), quest.id);
  logActivity(req.db, {
    type: 'quest.done',
    memberId: req.member.id,
    summary: `${req.member.name}님이 '${quest.name}'을(를) 사 왔어요 🎉`,
    icon: 'basket',
  });
  broadcast('quests');
  broadcast('activity');
  res.json({ quest: shape(req.db.prepare(`${SELECT} WHERE q.id = ?`).get(quest.id)), restockedItemId: restocked });
}));

/** 다시 퀘스트로 올리기 */
router.post('/:id/reopen', wrap((req, res) => {
  const quest = req.db.prepare('SELECT * FROM quests WHERE id = ?').get(req.params.id);
  if (!quest) throw notFound('그런 퀘스트는 없어요.');
  req.db.prepare("UPDATE quests SET status = 'open', done_by = NULL, done_at = NULL WHERE id = ?").run(quest.id);
  broadcast('quests');
  res.json(shape(req.db.prepare(`${SELECT} WHERE q.id = ?`).get(quest.id)));
}));

router.delete('/:id', wrap((req, res) => {
  const quest = req.db.prepare('SELECT * FROM quests WHERE id = ?').get(req.params.id);
  if (!quest) throw notFound('그런 퀘스트는 없어요.');
  if (!canModify(req.member, quest.requested_by)) throw forbidden('올린 사람이나 이장님만 지울 수 있어요.');
  req.db.prepare('DELETE FROM quests WHERE id = ?').run(quest.id);
  broadcast('quests');
  res.json({ ok: true });
}));

export default router;
