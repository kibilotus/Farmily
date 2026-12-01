import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, type Comment, type HomeData, type Post, type PostCategory } from '../api';
import { useAuth } from '../auth';
import { Avatar, Badge, EmptyState, Panel, Sprite } from '../components/Pixel';
import { VillageHeader } from '../components/VillageHeader';
import { Sheet } from '../components/Sheet';
import { Field, Select, TextArea, TextInput } from '../components/Field';
import { useMut, confirmAsk } from '../lib/hooks';
import { POST_CATEGORIES } from '../lib/icons';
import { timeAgo } from '../lib/format';

export default function Board() {
  const [filter, setFilter] = useState<PostCategory | 'all'>('all');
  const [writing, setWriting] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const { data: home } = useQuery({ queryKey: ['home'], queryFn: () => api<HomeData>('/home') });
  const { data: posts = [], isLoading } = useQuery({
    queryKey: ['posts', filter],
    queryFn: () => api<Post[]>(`/posts${filter === 'all' ? '' : `?category=${filter}`}`),
  });

  return (
    <>
      <VillageHeader title="주민 게시판" icon="mailbox" home={home} subtitle="가족에게 하고 싶은 말을 남겨보세요" />
      <div className="page">
        <div className="chips chips--wrap">
          <button type="button" className="chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
            <Sprite name="scroll" size={14} /> 전체
          </button>
          {POST_CATEGORIES.map((c) => (
            <button key={c.id} type="button" className="chip" aria-pressed={filter === c.id} onClick={() => setFilter(c.id)}>
              <Sprite name={c.icon} size={14} /> {c.label}
            </button>
          ))}
        </div>

        <button type="button" className="btn btn--gold btn--block" onClick={() => setWriting(true)}>
          <Sprite name="bubble" size={18} /> 새 글 쓰기
        </button>

        {isLoading && <p className="muted center pixel-text">게시판을 보는 중…</p>}

        {!isLoading && posts.length === 0 ? (
          <Panel variant="cream">
            <EmptyState image="empty_mailbox" text={'아직 글이 없어요.\n첫 번째 소식을 남겨보세요!'} />
          </Panel>
        ) : (
          <div className="stack">
            {posts.map((post) => {
              const category = POST_CATEGORIES.find((c) => c.id === post.category);
              return (
                <button key={post.id} type="button" className={`note${post.pinned ? ' note--pinned' : ''}`} onClick={() => setOpenId(post.id)}>
                  <div className="inline" style={{ marginBottom: 6 }}>
                    <Badge><Sprite name={category?.icon ?? 'bubble'} size={12} />{category?.label}</Badge>
                    {post.pinned && <Badge tone="danger">고정</Badge>}
                    <span className="spacer" />
                    <span className="row__meta">{timeAgo(post.createdAt)}</span>
                  </div>
                  {post.title && <p style={{ margin: '0 0 4px', fontWeight: 700 }}>{post.title}</p>}
                  <p className="note__body" style={{ maxHeight: 76, overflow: 'hidden' }}>{post.body}</p>
                  <div className="note__foot">
                    {post.author && <><Avatar person={post.author} size="sm" />{post.author.name}</>}
                    <span className="spacer" />
                    <span><Sprite name="bubble" size={12} /> {post.commentCount}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <WriteSheet open={writing} onClose={() => setWriting(false)} />
      <PostSheet id={openId} onClose={() => setOpenId(null)} />
    </>
  );
}

function WriteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { isAdmin } = useAuth();
  const [category, setCategory] = useState<PostCategory>('free');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);

  const create = useMut(
    (payload: { category: PostCategory; title?: string; body: string; pinned: boolean }) =>
      api('/posts', { method: 'POST', body: payload }),
    {
      invalidate: ['posts'],
      success: '게시판에 붙였어요!',
      onDone: () => { setTitle(''); setBody(''); setPinned(false); onClose(); },
    },
  );

  return (
    <Sheet open={open} onClose={onClose} title="새 글 쓰기" icon="bubble">
      <Field label="어떤 글인가요?">
        <Select value={category} onChange={(e) => setCategory(e.target.value as PostCategory)}>
          {POST_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </Select>
      </Field>
      <Field label="제목 (선택)">
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="예) 내일 엄마 생신이에요!" />
      </Field>
      <Field label="내용">
        <TextArea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder="가족에게 하고 싶은 말을 적어주세요." />
      </Field>
      <label className="inline" style={{ marginBottom: 12 }}>
        <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} style={{ width: 20, height: 20 }} />
        <span className="pixel-text tiny">{isAdmin ? '공지처럼 맨 위에 고정' : '중요해요! 맨 위에 고정'}</span>
      </label>
      <button type="button" className="btn btn--primary btn--block" disabled={!body.trim() || create.isPending}
        onClick={() => create.mutate({ category, title: title.trim() || undefined, body: body.trim(), pinned })}>
        게시판에 붙이기
      </button>
    </Sheet>
  );
}

function PostSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const { member, isAdmin } = useAuth();
  const [reply, setReply] = useState('');
  const [replyTo, setReplyTo] = useState<Comment | null>(null);

  const { data: post } = useQuery({
    queryKey: ['posts', 'detail', id],
    queryFn: () => api<Post>(`/posts/${id}`),
    enabled: !!id,
  });

  const addComment = useMut(
    (payload: { body: string; parentId?: string }) => api(`/posts/${id}/comments`, { method: 'POST', body: payload }),
    { invalidate: ['posts'], onDone: () => { setReply(''); setReplyTo(null); } },
  );
  const removeComment = useMut((cid: string) => api(`/comments/${cid}`, { method: 'DELETE' }), { invalidate: ['posts'] });
  const removePost = useMut((pid: string) => api(`/posts/${pid}`, { method: 'DELETE' }), {
    invalidate: ['posts'], success: '글을 지웠어요.', onDone: onClose,
  });
  const togglePin = useMut(
    (payload: { pid: string; pinned: boolean }) => api(`/posts/${payload.pid}`, { method: 'PATCH', body: { pinned: payload.pinned } }),
    { invalidate: ['posts'] },
  );

  const canEdit = !!post && (isAdmin || post.author?.id === member?.id);
  const category = POST_CATEGORIES.find((c) => c.id === post?.category);
  const roots = post?.comments?.filter((c) => !c.parentId) ?? [];
  const childrenOf = (cid: string) => post?.comments?.filter((c) => c.parentId === cid) ?? [];

  return (
    <Sheet open={!!id} onClose={onClose} title={post?.title || '게시글'} icon={category?.icon ?? 'bubble'}>
      {!post ? (
        <p className="muted center pixel-text">쪽지를 펴는 중…</p>
      ) : (
        <>
          <div className="inline" style={{ marginBottom: 8 }}>
            <Badge><Sprite name={category?.icon ?? 'bubble'} size={12} />{category?.label}</Badge>
            {post.pinned && <Badge tone="danger">고정</Badge>}
            <span className="spacer" />
            <span className="row__meta">{timeAgo(post.createdAt)}</span>
          </div>

          <article className="panel panel--paper" style={{ marginBottom: 12 }}>
            <p className="note__body" style={{ margin: 0 }}>{post.body}</p>
            <div className="note__foot">
              {post.author && <><Avatar person={post.author} size="sm" />{post.author.name}</>}
              {post.updatedBy && <span className="tiny muted">· {post.updatedBy.name}님이 고침</span>}
            </div>
          </article>

          {canEdit && (
            <div className="inline" style={{ marginBottom: 12 }}>
              <button type="button" className="btn btn--xs" onClick={() => togglePin.mutate({ pid: post.id, pinned: !post.pinned })}>
                {post.pinned ? '고정 풀기' : '맨 위에 고정'}
              </button>
              <span className="spacer" />
              <button type="button" className="btn btn--xs btn--danger"
                onClick={() => confirmAsk('이 글을 지울까요?') && removePost.mutate(post.id)}>
                글 지우기
              </button>
            </div>
          )}

          <h3 className="pixel-text" style={{ fontSize: 12, color: 'var(--ink-soft)', marginBottom: 6 }}>
            댓글 {post.comments?.length ?? 0}
          </h3>

          {roots.length === 0 && <p className="muted tiny">아직 댓글이 없어요. 가장 먼저 한마디 남겨보세요!</p>}

          <div className="stack stack--sm" style={{ marginBottom: 12 }}>
            {roots.map((c) => (
              <div key={c.id}>
                <CommentRow comment={c} onReply={() => setReplyTo(c)}
                  onDelete={isAdmin || c.author?.id === member?.id ? () => removeComment.mutate(c.id) : undefined} />
                {childrenOf(c.id).map((child) => (
                  <div key={child.id} style={{ paddingLeft: 22 }}>
                    <CommentRow comment={child} isChild
                      onDelete={isAdmin || child.author?.id === member?.id ? () => removeComment.mutate(child.id) : undefined} />
                  </div>
                ))}
              </div>
            ))}
          </div>

          {replyTo && (
            <p className="badge badge--info" style={{ marginBottom: 6 }}>
              {replyTo.author?.name}님에게 답글 · <button type="button" className="btn btn--xs btn--ghost" onClick={() => setReplyTo(null)}>취소</button>
            </p>
          )}
          <div className="inline">
            <TextInput
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              maxLength={500}
              placeholder={replyTo ? '답글을 남겨요' : '댓글을 남겨요'}
            />
            <button type="button" className="btn btn--primary btn--sm" disabled={!reply.trim() || addComment.isPending}
              onClick={() => addComment.mutate({ body: reply.trim(), parentId: replyTo?.id })}>
              등록
            </button>
          </div>
        </>
      )}
    </Sheet>
  );
}

function CommentRow({ comment, onReply, onDelete, isChild }: {
  comment: Comment; onReply?: () => void; onDelete?: () => void; isChild?: boolean;
}) {
  return (
    <div className="row" style={{ alignItems: 'flex-start' }}>
      {isChild && <span className="muted" style={{ marginTop: 4 }}>↳</span>}
      {comment.author && <Avatar person={comment.author} size="sm" />}
      <div className="row__main">
        <p style={{ margin: 0, fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{comment.body}</p>
        <p className="row__meta">
          {comment.author?.name} · {timeAgo(comment.createdAt)}
          {onReply && <> · <button type="button" className="btn btn--xs btn--ghost" onClick={onReply}>답글</button></>}
          {onDelete && <> · <button type="button" className="btn btn--xs btn--ghost" onClick={() => confirmAsk('댓글을 지울까요?') && onDelete()}>삭제</button></>}
        </p>
      </div>
    </div>
  );
}
