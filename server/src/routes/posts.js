import { Router } from 'express';
import { uid, nowISO, logActivity } from '../db.js';
import { requireMember, canModify } from '../lib/auth.js';
import { wrap, str, oneOf, num, notFound, forbidden } from '../lib/http.js';
import { broadcast } from '../sse.js';

const router = Router();
router.use(requireMember);

export const CATEGORIES = ['notice', 'request', 'suggestion', 'free'];
const CATEGORY_LABEL = { notice: '공지', request: '요청', suggestion: '건의', free: '자유' };

const SELECT_POST = `
  SELECT p.*, m.name AS author_name, m.character AS author_character,
         u.name AS updater_name,
         (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count
  FROM posts p
  LEFT JOIN members m ON m.id = p.author_id
  LEFT JOIN members u ON u.id = p.updated_by`;

const shape = (r) => ({
  id: r.id,
  category: r.category,
  title: r.title,
  body: r.body,
  pinned: !!r.pinned,
  author: r.author_id ? { id: r.author_id, name: r.author_name, character: r.author_character } : null,
  updatedBy: r.updated_by ? { id: r.updated_by, name: r.updater_name } : null,
  commentCount: r.comment_count ?? 0,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const shapeComment = (r) => ({
  id: r.id,
  postId: r.post_id,
  parentId: r.parent_id,
  body: r.body,
  author: r.author_id ? { id: r.author_id, name: r.author_name, character: r.author_character } : null,
  createdAt: r.created_at,
});

router.get('/', wrap((req, res) => {
  const category = req.query.category ? oneOf(req.query.category, CATEGORIES, { field: '분류' }) : null;
  const limit = num(req.query.limit, { field: 'limit', min: 1, max: 100, fallback: 50 });
  const rows = category
    ? req.db.prepare(`${SELECT_POST} WHERE p.category = ? ORDER BY p.pinned DESC, p.created_at DESC LIMIT ?`).all(category, limit)
    : req.db.prepare(`${SELECT_POST} ORDER BY p.pinned DESC, p.created_at DESC LIMIT ?`).all(limit);
  res.json(rows.map(shape));
}));

router.get('/:id', wrap((req, res) => {
  const row = req.db.prepare(`${SELECT_POST} WHERE p.id = ?`).get(req.params.id);
  if (!row) throw notFound('그런 글은 없어요.');
  const comments = req.db
    .prepare(
      `SELECT c.*, m.name AS author_name, m.character AS author_character
       FROM comments c LEFT JOIN members m ON m.id = c.author_id
       WHERE c.post_id = ? ORDER BY c.created_at`,
    )
    .all(row.id);
  res.json({ ...shape(row), comments: comments.map(shapeComment) });
}));

router.post('/', wrap((req, res) => {
  const body = str(req.body?.body, { field: '내용', max: 1000 });
  const title = str(req.body?.title, { field: '제목', max: 60, required: false });
  const category = oneOf(req.body?.category, CATEGORIES, { field: '분류', fallback: 'request' });
  const pinned = req.body?.pinned ? 1 : 0;
  const id = uid();
  req.db.prepare(
    'INSERT INTO posts (id, category, title, body, author_id, pinned, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  ).run(id, category, title, body, req.member.id, pinned, nowISO());
  logActivity(req.db, {
    type: 'post.created',
    memberId: req.member.id,
    summary: `${req.member.name}님이 [${CATEGORY_LABEL[category]}] ${title || body.slice(0, 18)} 글을 올렸어요`,
    icon: category === 'notice' ? 'sign' : 'bubble',
  });
  broadcast('posts');
  broadcast('activity');
  res.status(201).json(shape(req.db.prepare(`${SELECT_POST} WHERE p.id = ?`).get(id)));
}));

router.patch('/:id', wrap((req, res) => {
  const post = req.db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) throw notFound('그런 글은 없어요.');
  if (!canModify(req.member, post.author_id)) throw forbidden('내가 쓴 글이나 이장님만 수정할 수 있어요.');

  const body = str(req.body?.body, { field: '내용', max: 1000, required: false });
  const title = str(req.body?.title, { field: '제목', max: 60, required: false });
  const category = req.body?.category ? oneOf(req.body.category, CATEGORIES, { field: '분류' }) : null;
  const pinned = req.body?.pinned === undefined ? null : req.body.pinned ? 1 : 0;

  req.db.prepare(
    `UPDATE posts SET body = COALESCE(?, body), title = COALESCE(?, title), category = COALESCE(?, category),
            pinned = COALESCE(?, pinned), updated_at = ?, updated_by = ? WHERE id = ?`,
  ).run(body, title, category, pinned, nowISO(), req.member.id, post.id);

  broadcast('posts');
  res.json(shape(req.db.prepare(`${SELECT_POST} WHERE p.id = ?`).get(post.id)));
}));

router.delete('/:id', wrap((req, res) => {
  const post = req.db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) throw notFound('그런 글은 없어요.');
  if (!canModify(req.member, post.author_id)) throw forbidden('내가 쓴 글이나 이장님만 지울 수 있어요.');
  req.db.prepare('DELETE FROM posts WHERE id = ?').run(post.id);
  broadcast('posts');
  res.json({ ok: true });
}));

/** 댓글 달기 */
router.post('/:id/comments', wrap((req, res) => {
  const post = req.db.prepare('SELECT * FROM posts WHERE id = ?').get(req.params.id);
  if (!post) throw notFound('그런 글은 없어요.');
  const body = str(req.body?.body, { field: '댓글', max: 500 });
  const parentId = str(req.body?.parentId, { field: '답글 대상', max: 64, required: false });
  if (parentId) {
    const parent = req.db.prepare('SELECT id FROM comments WHERE id = ? AND post_id = ?').get(parentId, post.id);
    if (!parent) throw notFound('답글을 달 댓글을 찾을 수 없어요.');
  }
  const id = uid();
  req.db.prepare('INSERT INTO comments (id, post_id, parent_id, body, author_id, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, post.id, parentId, body, req.member.id, nowISO());
  logActivity(req.db, {
    type: 'comment.created',
    memberId: req.member.id,
    summary: `${req.member.name}님이 '${(post.title || post.body).slice(0, 14)}' 글에 댓글을 남겼어요`,
    icon: 'bubble',
  });
  broadcast('posts');
  broadcast('activity');
  const row = req.db
    .prepare('SELECT c.*, m.name AS author_name, m.character AS author_character FROM comments c LEFT JOIN members m ON m.id = c.author_id WHERE c.id = ?')
    .get(id);
  res.status(201).json(shapeComment(row));
}));

export default router;

/** 댓글 삭제용 별도 라우터 (/api/comments) */
export const commentsRouter = Router();
commentsRouter.use(requireMember);
commentsRouter.delete('/:id', wrap((req, res) => {
  const c = req.db.prepare('SELECT * FROM comments WHERE id = ?').get(req.params.id);
  if (!c) throw notFound('그런 댓글은 없어요.');
  if (!canModify(req.member, c.author_id)) throw forbidden('내가 쓴 댓글이나 이장님만 지울 수 있어요.');
  req.db.prepare('DELETE FROM comments WHERE id = ?').run(c.id);
  broadcast('posts');
  res.json({ ok: true });
}));
