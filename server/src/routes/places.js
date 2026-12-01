import { Router } from 'express';
import { uid, nowISO, logActivity } from '../db.js';
import { requireMember, canModify } from '../lib/auth.js';
import { wrap, str, num, notFound, forbidden } from '../lib/http.js';
import { broadcast } from '../sse.js';

const router = Router();
router.use(requireMember);

const SELECT = `SELECT p.*, m.name AS saver_name, m.character AS saver_character
                FROM places p LEFT JOIN members m ON m.id = p.saved_by`;

const shape = (r) => ({
  id: r.id,
  placeId: r.place_id,
  name: r.name,
  category: r.category,
  address: r.address,
  phone: r.phone,
  lat: r.lat,
  lng: r.lng,
  placeUrl: r.url,
  memo: r.memo,
  savedBy: r.saved_by ? { id: r.saved_by, name: r.saver_name, character: r.saver_character } : null,
  createdAt: r.created_at,
});

/** 우리 가족이 찜한 맛집 */
router.get('/', wrap((req, res) => {
  res.json(req.db.prepare(`${SELECT} ORDER BY p.created_at DESC`).all().map(shape));
}));

router.post('/', wrap((req, res) => {
  const name = str(req.body?.name, { field: '가게 이름', max: 60 });
  const placeId = str(req.body?.placeId, { field: '장소 ID', max: 40, required: false });
  if (placeId) {
    const dup = req.db.prepare('SELECT * FROM places WHERE place_id = ?').get(placeId);
    if (dup) return res.json(shape(req.db.prepare(`${SELECT} WHERE p.id = ?`).get(dup.id)));
  }
  const id = uid();
  req.db.prepare(
    'INSERT INTO places (id, place_id, name, category, address, phone, lat, lng, url, memo, saved_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
  ).run(
    id,
    placeId,
    name,
    str(req.body?.category, { field: '분류', max: 40, required: false }),
    str(req.body?.address, { field: '주소', max: 120, required: false }),
    str(req.body?.phone, { field: '전화번호', max: 30, required: false }),
    num(req.body?.lat, { field: '위도', min: -90, max: 90, fallback: null }),
    num(req.body?.lng, { field: '경도', min: -180, max: 180, fallback: null }),
    str(req.body?.placeUrl, { field: '링크', max: 300, required: false }),
    str(req.body?.memo, { field: '메모', max: 200, required: false }),
    req.member.id,
    nowISO(),
  );
  logActivity(req.db, {
    type: 'place.saved',
    memberId: req.member.id,
    summary: `${req.member.name}님이 '${name}'을(를) 우리 마을 맛집으로 찜했어요`,
    icon: 'pin',
  });
  broadcast('places');
  broadcast('activity');
  res.status(201).json(shape(req.db.prepare(`${SELECT} WHERE p.id = ?`).get(id)));
}));

router.delete('/:id', wrap((req, res) => {
  const place = req.db.prepare('SELECT * FROM places WHERE id = ?').get(req.params.id);
  if (!place) throw notFound('그런 맛집은 없어요.');
  if (!canModify(req.member, place.saved_by)) throw forbidden('찜한 사람이나 이장님만 지울 수 있어요.');
  req.db.prepare('DELETE FROM places WHERE id = ?').run(place.id);
  broadcast('places');
  res.json({ ok: true });
}));

export default router;
