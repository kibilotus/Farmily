import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, type HomeData, type Post, type Slot, type Suggestion } from '../api';
import { useAuth } from '../auth';
import { Avatar, EmptyState, Panel, Sprite } from '../components/Pixel';
import { VillageHeader } from '../components/VillageHeader';
import { Sheet } from '../components/Sheet';
import { Field, TextArea, TextInput } from '../components/Field';
import { useMut } from '../lib/hooks';
import { SLOTS, POST_CATEGORIES, iconForItem } from '../lib/icons';
import { dDay, timeAgo } from '../lib/format';

export default function Hall() {
  const { isAdmin } = useAuth();
  const { data: home, isLoading } = useQuery({ queryKey: ['home'], queryFn: () => api<HomeData>('/home') });

  const [mottoOpen, setMottoOpen] = useState(false);
  const [postOpen, setPostOpen] = useState(false);
  const [mealSlot, setMealSlot] = useState<Slot | null>(null);

  if (isLoading || !home) {
    return (
      <>
        <VillageHeader title="마을 회관" icon="house" subtitle="불러오는 중…" />
        <div className="page"><p className="muted center pixel-text">마을 소식을 가져오는 중…</p></div>
      </>
    );
  }

  return (
    <>
      <VillageHeader title={home.villageName} icon="house" home={home} />

      <div className="page">
        {/* ① 우리 마을의 가훈 */}
        <div className="wood-sign" style={{ animation: 'sway 6s ease-in-out infinite' }}>
          <span className="wood-sign__label">우리 마을의 가훈</span>
          <p className="wood-sign__text">{home.motto || '아직 가훈이 없어요'}</p>
          {isAdmin && (
            <button type="button" className="btn btn--xs" style={{ marginTop: 10 }} onClick={() => setMottoOpen(true)}>
              가훈 고치기
            </button>
          )}
        </div>

        {/* ③ 오늘의 밥상 */}
        <Panel title="오늘의 밥상" icon="plate" variant="cream"
          action={<span className="badge badge--info">{home.date.slice(5).replace('-', '월 ')}일</span>}>
          <div className="grid-3">
            {SLOTS.map((slot) => {
              const meal = home.meals[slot.id];
              return (
                <button
                  key={slot.id}
                  type="button"
                  className="panel"
                  onClick={() => setMealSlot(slot.id)}
                  style={{ padding: 9, textAlign: 'center', boxShadow: 'var(--hard-shadow-sm)' }}
                >
                  <Sprite name={slot.icon} size={26} />
                  <p className="pixel-text tiny" style={{ margin: '4px 0 2px', color: 'var(--ink-soft)' }}>{slot.label}</p>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 700, wordBreak: 'keep-all' }}>
                    {meal ? meal.menu : <span className="muted" style={{ fontWeight: 400 }}>정하기</span>}
                  </p>
                  {meal?.author && (
                    <span className="inline tiny muted" style={{ justifyContent: 'center', marginTop: 4 }}>
                      <Avatar person={meal.author} size="sm" /> {meal.author.name}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <Suggestions suggestions={home.suggestions} nextSlot={home.nextSlot} stockTotal={home.stock.total} />
        </Panel>

        {/* ② 마을 게시판 */}
        <Panel title="마을 게시판" icon="mailbox"
          action={<button type="button" className="btn btn--xs btn--gold" onClick={() => setPostOpen(true)}>+ 글쓰기</button>}>
          {home.posts.length === 0 ? (
            <EmptyState image="empty_mailbox" text={'아직 올라온 소식이 없어요.\n가족에게 전할 말을 남겨보세요!'} />
          ) : (
            <div className="stack">
              {home.posts.map((post) => <PostPreview key={post.id} post={post} />)}
              <Link to="/board" className="btn btn--sm btn--block">게시판 전체 보기</Link>
            </div>
          )}
        </Panel>

        {/* 장보기 퀘스트 요약 */}
        {home.quests.length > 0 && (
          <Panel title="장보기 퀘스트" icon="scroll" variant="paper"
            action={<Link to="/storage?tab=quest" className="btn btn--xs">게시판 가기</Link>}>
            <div className="stack stack--sm">
              {home.quests.map((quest) => (
                <div key={quest.id} className="row">
                  <Sprite name="basket" size={22} />
                  <div className="row__main">
                    <p className="row__title">{quest.name} {quest.amount && <span className="muted tiny">{quest.amount}</span>}</p>
                    <p className="row__meta">{quest.requestedBy?.name ?? '마을'} 님의 부탁</p>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {/* 유통기한 임박 */}
        {home.expiring.length > 0 && (
          <Panel title="곧 상해요!" icon="clock" variant="paper"
            action={<Link to="/storage" className="btn btn--xs">창고 가기</Link>}>
            <div className="inline inline--wrap">
              {home.expiring.map((item) => (
                <span key={item.id} className={`badge ${item.daysLeft < 0 ? 'badge--danger' : 'badge--warn'}`}>
                  <Sprite name={iconForItem(item.name, undefined, item.icon)} size={14} />
                  {item.name} {dDay(item.daysLeft)}
                </span>
              ))}
            </div>
          </Panel>
        )}

        {/* 마을 활동 기록 */}
        <Panel title="마을 활동 기록" icon="scroll" variant="cream">
          {home.activity.length === 0 ? (
            <EmptyState image="empty_crate" text={'아직 기록이 없어요.\n오늘 하루를 마을에 남겨보세요.'} />
          ) : (
            <div className="stack stack--sm">
              {home.activity.map((log) => (
                <div key={log.id} className="row">
                  {log.member ? <Avatar person={log.member} size="sm" /> : <Sprite name={log.icon ?? 'star'} size={22} />}
                  <div className="row__main">
                    <p style={{ margin: 0, fontSize: 13 }}>{log.summary}</p>
                    <p className="row__meta">{timeAgo(log.createdAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* 오늘 마을에 있는 주민들 */}
        <Panel title="오늘의 주민들" icon="heart" variant="cream">
          <div className="inline inline--wrap">
            {home.members.map((m) => (
              <span key={m.id} className="chip" style={{ pointerEvents: 'none' }}>
                <Avatar person={m} size="sm" />
                {m.name}{m.role === 'admin' && <Sprite name="star" size={12} />}
              </span>
            ))}
          </div>
        </Panel>
      </div>

      <MottoSheet open={mottoOpen} onClose={() => setMottoOpen(false)} motto={home.motto} />
      <PostSheet open={postOpen} onClose={() => setPostOpen(false)} />
      <MealSheet slot={mealSlot} onClose={() => setMealSlot(null)} home={home} />
    </>
  );
}

function PostPreview({ post }: { post: Post }) {
  const category = POST_CATEGORIES.find((c) => c.id === post.category);
  return (
    <article className={`note${post.pinned ? ' note--pinned' : ''}`}>
      <div className="inline" style={{ marginBottom: 6 }}>
        <span className="badge"><Sprite name={category?.icon ?? 'bubble'} size={12} />{category?.label}</span>
        {post.pinned && <span className="badge badge--danger">고정</span>}
        <span className="spacer" />
        <span className="row__meta">{timeAgo(post.createdAt)}</span>
      </div>
      {post.title && <p style={{ margin: '0 0 4px', fontWeight: 700 }}>{post.title}</p>}
      <p className="note__body">{post.body}</p>
      <div className="note__foot">
        {post.author && <><Avatar person={post.author} size="sm" />{post.author.name}</>}
        <span className="spacer" />
        {post.commentCount > 0 && <span><Sprite name="bubble" size={12} /> {post.commentCount}</span>}
      </div>
    </article>
  );
}

function Suggestions({ suggestions, nextSlot, stockTotal }: { suggestions: Suggestion[]; nextSlot: Slot; stockTotal: number }) {
  const [picked, setPicked] = useState<Suggestion | null>(null);
  const slotLabel = SLOTS.find((s) => s.id === nextSlot)?.label ?? '오늘';

  const setMeal = useMut(
    (vars: { slot: Slot; menu: string }) => api('/meals', { method: 'PUT', body: vars }),
    { invalidate: ['meals'], success: (_d, v) => `${slotLabel} 메뉴를 '${v.menu}'(으)로 정했어요!`, onDone: () => setPicked(null) },
  );

  const addQuest = useMut(
    (vars: { name: string }) => api('/quests', { method: 'POST', body: vars }),
    { invalidate: ['quests'], success: (_d, v) => `'${v.name}'을(를) 장보기 퀘스트에 올렸어요!` },
  );

  if (stockTotal === 0) {
    return (
      <p className="muted tiny" style={{ marginTop: 10 }}>
        창고에 재료를 등록하면 있는 재료로 만들 수 있는 메뉴를 추천해 드려요.
      </p>
    );
  }

  return (
    <div style={{ marginTop: 12 }}>
      <p className="pixel-text tiny" style={{ color: 'var(--ink-soft)', marginBottom: 6 }}>
        <Sprite name="star" size={12} /> 창고 재료로 만드는 {slotLabel} 추천
      </p>
      <div className="stack stack--sm">
        {suggestions.map((s) => (
          <div key={s.name} className="row" style={{ alignItems: 'flex-start' }}>
            <Sprite name={s.icon} size={24} />
            <div className="row__main">
              <p className="row__title">{s.name}</p>
              <p className="row__meta">{s.reason}</p>
              {s.missing.length > 0 && (
                <p className="tiny muted" style={{ margin: '2px 0 0' }}>부족: {s.missing.join(', ')}</p>
              )}
            </div>
            <button type="button" className="btn btn--xs btn--primary" onClick={() => setPicked(s)}>선택</button>
          </div>
        ))}
      </div>

      <Sheet open={!!picked} onClose={() => setPicked(null)} title={picked?.name ?? ''} icon={picked?.icon}>
        {picked && (
          <div className="stack">
            <p className="muted" style={{ margin: 0 }}>{picked.reason}</p>
            <div className="inline inline--wrap">
              {picked.ingredients.map((ing) => (
                <span key={ing} className={`badge ${picked.missing.includes(ing) ? 'badge--warn' : 'badge--ok'}`}>{ing}</span>
              ))}
            </div>
            <div className="field__row">
              {SLOTS.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  className={`btn btn--sm${slot.id === nextSlot ? ' btn--primary' : ''}`}
                  onClick={() => setMeal.mutate({ slot: slot.id, menu: picked.name })}
                  disabled={setMeal.isPending}
                >
                  {slot.label}으로
                </button>
              ))}
            </div>
            {picked.missing.length > 0 && (
              <button
                type="button"
                className="btn btn--gold btn--block"
                onClick={() => picked.missing.forEach((name) => addQuest.mutate({ name }))}
                disabled={addQuest.isPending}
              >
                <Sprite name="scroll" size={16} /> 부족한 재료 {picked.missing.length}개 퀘스트로 올리기
              </button>
            )}
          </div>
        )}
      </Sheet>
    </div>
  );
}

function MottoSheet({ open, onClose, motto }: { open: boolean; onClose: () => void; motto: string }) {
  const [value, setValue] = useState(motto);
  const save = useMut(
    (text: string) => api('/settings', { method: 'PATCH', body: { motto: text } }),
    { invalidate: ['settings'], success: '마을 가훈을 바꿨어요!', onDone: onClose },
  );
  return (
    <Sheet open={open} onClose={onClose} title="마을 가훈 고치기" icon="sign">
      <Field label="가훈" hint="마을 회관 간판에 걸립니다. (최대 60자)">
        <TextInput value={value} onChange={(e) => setValue(e.target.value)} maxLength={60} />
      </Field>
      <button type="button" className="btn btn--primary btn--block" disabled={!value.trim() || save.isPending}
        onClick={() => save.mutate(value.trim())}>
        간판에 걸기
      </button>
    </Sheet>
  );
}

function PostSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [body, setBody] = useState('');
  const [title, setTitle] = useState('');
  const [pinned, setPinned] = useState(false);
  const create = useMut(
    (vars: { title?: string; body: string; pinned: boolean }) => api('/posts', { method: 'POST', body: { ...vars, category: 'request' } }),
    { invalidate: ['posts'], success: '게시판에 붙였어요!', onDone: () => { setBody(''); setTitle(''); setPinned(false); onClose(); } },
  );
  return (
    <Sheet open={open} onClose={onClose} title="마을 게시판에 글 남기기" icon="mailbox">
      <Field label="한 줄 제목 (선택)">
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="예) 우유가 떨어졌어요" />
      </Field>
      <Field label="내용">
        <TextArea value={body} onChange={(e) => setBody(e.target.value)} maxLength={1000} placeholder="예) 내일 아침에 마실 우유가 없어요!" />
      </Field>
      <label className="inline" style={{ marginBottom: 12 }}>
        <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} style={{ width: 20, height: 20 }} />
        <span className="pixel-text tiny">중요한 요청이에요 (맨 위에 고정)</span>
      </label>
      <button type="button" className="btn btn--primary btn--block" disabled={!body.trim() || create.isPending}
        onClick={() => create.mutate({ title: title.trim() || undefined, body: body.trim(), pinned })}>
        게시판에 붙이기
      </button>
    </Sheet>
  );
}

function MealSheet({ slot, onClose, home }: { slot: Slot | null; onClose: () => void; home: HomeData }) {
  const current = slot ? home.meals[slot] : null;
  const [menu, setMenu] = useState('');
  const [memo, setMemo] = useState('');
  const label = SLOTS.find((s) => s.id === slot)?.label ?? '';

  const save = useMut(
    (vars: { slot: Slot; menu: string; memo?: string }) => api('/meals', { method: 'PUT', body: vars }),
    { invalidate: ['meals'], success: `${label} 메뉴를 정했어요!`, onDone: onClose },
  );
  const remove = useMut(
    (id: string) => api(`/meals/${id}`, { method: 'DELETE' }),
    { invalidate: ['meals'], success: '식단을 비웠어요.', onDone: onClose },
  );

  return (
    <Sheet open={!!slot} onClose={onClose} title={`${label} 메뉴 정하기`} icon={SLOTS.find((s) => s.id === slot)?.icon}>
      {current && (
        <p className="muted tiny" style={{ marginTop: 0 }}>
          지금은 <b>{current.menu}</b>
          {current.author ? ` · ${current.author.name}님이 정했어요` : ''}
        </p>
      )}
      <Field label="메뉴">
        <TextInput
          defaultValue={current?.menu ?? ''}
          onChange={(e) => setMenu(e.target.value)}
          maxLength={80}
          placeholder="예) 김치찌개와 계란말이"
          autoFocus
        />
      </Field>
      <Field label="메모 (선택)">
        <TextInput defaultValue={current?.memo ?? ''} onChange={(e) => setMemo(e.target.value)} maxLength={200} placeholder="예) 7시에 다같이 먹어요" />
      </Field>
      {home.suggestions.length > 0 && (
        <div className="chips" style={{ marginBottom: 12 }}>
          {home.suggestions.map((s) => (
            <button key={s.name} type="button" className="chip" onClick={() => slot && save.mutate({ slot, menu: s.name })}>
              <Sprite name={s.icon} size={14} /> {s.name}
            </button>
          ))}
        </div>
      )}
      <div className="field__row">
        {current && (
          <button type="button" className="btn btn--danger" onClick={() => remove.mutate(current.id)} disabled={remove.isPending}>
            비우기
          </button>
        )}
        <button
          type="button"
          className="btn btn--primary"
          disabled={save.isPending}
          onClick={() => {
            if (!slot) return;
            const finalMenu = (menu || current?.menu || '').trim();
            if (!finalMenu) return;
            save.mutate({ slot, menu: finalMenu, memo: (memo || current?.memo || '').trim() || undefined });
          }}
        >
          이걸로 정하기
        </button>
      </div>
    </Sheet>
  );
}
