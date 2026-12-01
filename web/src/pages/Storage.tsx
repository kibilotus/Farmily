import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, type HomeData, type Item, type ItemCategory, type Quest } from '../api';
import { Avatar, Badge, EmptyState, Panel, Sprite } from '../components/Pixel';
import { VillageHeader } from '../components/VillageHeader';
import { Sheet } from '../components/Sheet';
import { Field, Select, TextInput } from '../components/Field';
import { useMut, confirmAsk } from '../lib/hooks';
import { ITEM_CATEGORIES, iconForItem } from '../lib/icons';
import { dDay, qty, timeAgo } from '../lib/format';

export default function Storage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'quest' ? 'quest' : 'stock';
  const { data: home } = useQuery({ queryKey: ['home'], queryFn: () => api<HomeData>('/home') });

  return (
    <>
      <VillageHeader title="우리 집 창고" icon="crate" home={home}
        subtitle={tab === 'stock' ? '무엇이 얼마나 남았을까요?' : '같이 장 보러 가요!'} />
      <div className="page">
        <div className="field__row">
          <button type="button" className={`btn btn--sm${tab === 'stock' ? ' btn--primary' : ''}`}
            onClick={() => setParams({})}>
            <Sprite name="crate" size={16} /> 창고
          </button>
          <button type="button" className={`btn btn--sm${tab === 'quest' ? ' btn--primary' : ''}`}
            onClick={() => setParams({ tab: 'quest' })}>
            <Sprite name="scroll" size={16} /> 장보기 퀘스트
            {home?.questOpenCount ? ` ${home.questOpenCount}` : ''}
          </button>
        </div>
        {tab === 'stock' ? <StockBoard /> : <QuestBoard />}
      </div>
    </>
  );
}

/* ───────────────────── 창고 ───────────────────── */

function StockBoard() {
  const [category, setCategory] = useState<ItemCategory | 'all'>('all');
  const [editing, setEditing] = useState<Item | null>(null);
  const [adding, setAdding] = useState(false);

  const { data: items = [], isLoading } = useQuery({ queryKey: ['items'], queryFn: () => api<Item[]>('/items') });

  const filtered = useMemo(
    () => (category === 'all' ? items : items.filter((i) => i.category === category)),
    [items, category],
  );
  const warnings = useMemo(() => ({
    expiring: items.filter((i) => i.expiringSoon && !i.expired).length,
    expired: items.filter((i) => i.expired).length,
    low: items.filter((i) => i.lowStock).length,
  }), [items]);

  const consume = useMut(
    (vars: { id: string; amount: number }) => api(`/items/${vars.id}/consume`, { method: 'POST', body: { amount: vars.amount } }),
    { invalidate: ['items', 'quests'] },
  );
  const remove = useMut(
    (id: string) => api(`/items/${id}`, { method: 'DELETE' }),
    { invalidate: ['items'], success: '창고에서 뺐어요.' },
  );

  return (
    <>
      {(warnings.expiring > 0 || warnings.expired > 0 || warnings.low > 0) && (
        <div className="inline inline--wrap">
          {warnings.expired > 0 && <Badge tone="danger"><Sprite name="clock" size={12} />유통기한 지남 {warnings.expired}</Badge>}
          {warnings.expiring > 0 && <Badge tone="warn"><Sprite name="clock" size={12} />임박 {warnings.expiring}</Badge>}
          {warnings.low > 0 && <Badge tone="info"><Sprite name="basket" size={12} />부족 {warnings.low}</Badge>}
        </div>
      )}

      <div className="chips chips--wrap">
        <button type="button" className="chip" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>
          <Sprite name="crate" size={14} /> 전체 {items.length}
        </button>
        {ITEM_CATEGORIES.map((c) => (
          <button key={c.id} type="button" className="chip" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}>
            <Sprite name={c.icon} size={14} /> {c.label} {items.filter((i) => i.category === c.id).length}
          </button>
        ))}
      </div>

      <button type="button" className="btn btn--gold btn--block" onClick={() => setAdding(true)}>
        <Sprite name="seedling" size={18} /> 창고에 물건 넣기
      </button>

      {isLoading && <p className="muted center pixel-text">창고 문을 여는 중…</p>}

      {!isLoading && filtered.length === 0 ? (
        <Panel variant="cream">
          <EmptyState image="empty_crate" text={'창고가 텅 비었어요.\n오늘 산 물건을 넣어 볼까요?'} />
        </Panel>
      ) : (
        <div className="stack">
          {filtered.map((item) => (
            <article key={item.id} className="panel" style={{ padding: 10 }}>
              <div className="inline" style={{ alignItems: 'flex-start' }}>
                <Sprite name={iconForItem(item.name, item.category, item.icon)} size={34} />
                <div className="row__main">
                  <p className="row__title">
                    {item.name}{' '}
                    <span className="pixel-text" style={{ color: 'var(--sage-dark)' }}>
                      {qty(item.quantity)}{item.unit}
                    </span>
                  </p>
                  <p className="row__meta">
                    {ITEM_CATEGORIES.find((c) => c.id === item.category)?.label}
                    {item.location ? ` · ${item.location}` : ''}
                    {item.createdBy ? ` · ${item.createdBy.name}님 등록` : ''}
                  </p>
                  <div className="inline inline--wrap" style={{ marginTop: 5 }}>
                    {item.expired && <Badge tone="danger">유통기한 지남</Badge>}
                    {item.expiringSoon && !item.expired && <Badge tone="warn"><Sprite name="clock" size={12} />{dDay(item.daysLeft)}</Badge>}
                    {!item.expiringSoon && item.expiresAt && <Badge><Sprite name="clock" size={12} />{item.expiresAt.slice(5)}</Badge>}
                    {item.lowStock && <Badge tone="info">부족해요</Badge>}
                  </div>
                </div>
                {item.createdBy && <Avatar person={item.createdBy} size="sm" />}
              </div>
              <div className="inline" style={{ marginTop: 9 }}>
                <button type="button" className="btn btn--xs" disabled={item.quantity <= 0 || consume.isPending}
                  onClick={() => consume.mutate({ id: item.id, amount: 1 })}>
                  −1 썼어요
                </button>
                <button type="button" className="btn btn--xs" onClick={() => setEditing(item)}>고치기</button>
                <span className="spacer" />
                <button type="button" className="btn btn--xs btn--danger"
                  onClick={() => confirmAsk(`${item.name}을(를) 창고에서 뺄까요?`) && remove.mutate(item.id)}>
                  빼기
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <ItemSheet open={adding} onClose={() => setAdding(false)} />
      <ItemSheet open={!!editing} onClose={() => setEditing(null)} item={editing ?? undefined} />
    </>
  );
}

function ItemSheet({ open, onClose, item }: { open: boolean; onClose: () => void; item?: Item }) {
  const editMode = !!item;
  const [form, setForm] = useState({
    name: item?.name ?? '',
    category: (item?.category ?? 'ingredient') as ItemCategory,
    quantity: String(item?.quantity ?? 1),
    unit: item?.unit ?? '개',
    location: item?.location ?? '',
    expiresAt: item?.expiresAt ?? '',
    lowThreshold: String(item?.lowThreshold ?? 1),
  });
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const save = useMut(
    (body: Record<string, unknown>) =>
      editMode ? api(`/items/${item!.id}`, { method: 'PATCH', body }) : api('/items', { method: 'POST', body }),
    { invalidate: ['items', 'quests'], success: editMode ? '물건 정보를 고쳤어요.' : '창고에 넣었어요!', onDone: onClose },
  );

  return (
    <Sheet open={open} onClose={onClose} title={editMode ? '물건 고치기' : '창고에 물건 넣기'} icon="crate">
      <Field label="물건 이름">
        <TextInput value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={40} placeholder="예) 우유" autoFocus={!editMode} />
      </Field>
      <Field label="어디에 둘까요?">
        <Select value={form.category} onChange={(e) => set('category', e.target.value as ItemCategory)}>
          {ITEM_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </Select>
      </Field>
      <div className="field__row">
        <Field label="수량">
          <TextInput type="number" inputMode="decimal" min={0} step="0.5" value={form.quantity} onChange={(e) => set('quantity', e.target.value)} />
        </Field>
        <Field label="단위">
          <TextInput value={form.unit} onChange={(e) => set('unit', e.target.value)} maxLength={10} placeholder="개 / 팩 / g" />
        </Field>
      </div>
      <div className="field__row">
        <Field label="보관 위치">
          <TextInput value={form.location} onChange={(e) => set('location', e.target.value)} maxLength={30} placeholder="냉장고 문쪽" />
        </Field>
        <Field label="유통기한">
          <TextInput type="date" value={form.expiresAt} onChange={(e) => set('expiresAt', e.target.value)} />
        </Field>
      </div>
      <Field label="이만큼 남으면 '부족해요'" hint="이 수량 이하가 되면 장보기 퀘스트가 자동으로 올라와요.">
        <TextInput type="number" inputMode="decimal" min={0} step="0.5" value={form.lowThreshold} onChange={(e) => set('lowThreshold', e.target.value)} />
      </Field>
      <button
        type="button"
        className="btn btn--primary btn--block"
        disabled={!form.name.trim() || save.isPending}
        onClick={() => save.mutate({
          name: form.name.trim(),
          category: form.category,
          quantity: Number(form.quantity) || 0,
          unit: form.unit.trim() || '개',
          location: form.location.trim(),
          expiresAt: form.expiresAt || '',
          lowThreshold: Number(form.lowThreshold) || 0,
        })}
      >
        {editMode ? '고치기' : '창고에 넣기'}
      </button>
    </Sheet>
  );
}

/* ─────────────── 장보기 퀘스트 보드 ─────────────── */

function QuestBoard() {
  const [adding, setAdding] = useState(false);
  const [completing, setCompleting] = useState<Quest | null>(null);
  const { data: quests = [], isLoading } = useQuery({ queryKey: ['quests'], queryFn: () => api<Quest[]>('/quests') });

  const open = quests.filter((q) => q.status === 'open');
  const done = quests.filter((q) => q.status === 'done').slice(0, 8);

  const accept = useMut((id: string) => api(`/quests/${id}/accept`, { method: 'POST' }), { invalidate: ['quests'] });
  const remove = useMut((id: string) => api(`/quests/${id}`, { method: 'DELETE' }), { invalidate: ['quests'], success: '퀘스트를 내렸어요.' });
  const reopen = useMut((id: string) => api(`/quests/${id}/reopen`, { method: 'POST' }), { invalidate: ['quests'] });

  return (
    <>
      <Panel variant="wood" className="center">
        <h2 className="pixel-text" style={{ color: '#fff6e0', textShadow: '0 2px 0 rgba(0,0,0,.4)', fontSize: 16 }}>
          HELP WANTED
        </h2>
        <p className="pixel-text tiny" style={{ color: '#fff6e0', margin: '4px 0 0' }}>
          사다 줄 사람을 찾습니다!
        </p>
      </Panel>

      <button type="button" className="btn btn--gold btn--block" onClick={() => setAdding(true)}>
        <Sprite name="scroll" size={18} /> 장보기 퀘스트 올리기
      </button>

      {isLoading && <p className="muted center pixel-text">게시판을 확인하는 중…</p>}

      {!isLoading && open.length === 0 ? (
        <Panel variant="cream"><EmptyState image="empty_mailbox" text={'지금은 사야 할 게 없어요.\n평화로운 하루네요!'} /></Panel>
      ) : (
        <div className="grid-2">
          {open.map((quest) => (
            <article key={quest.id} className="note" style={{ background: '#fffdf2' }}>
              <div className="center">
                <Sprite name="basket" size={28} />
                <p style={{ margin: '4px 0 0', fontWeight: 700, fontSize: 14 }}>{quest.name}</p>
                {quest.amount && <p className="pixel-text tiny" style={{ margin: 0, color: 'var(--ink-soft)' }}>{quest.amount}</p>}
              </div>
              {quest.note && <p className="tiny muted" style={{ marginTop: 6 }}>{quest.note}</p>}
              {quest.reward && (
                <p className="badge badge--warn" style={{ marginTop: 6 }}>
                  <Sprite name="star" size={12} /> 보상 {quest.reward}
                </p>
              )}
              <div className="note__foot" style={{ flexWrap: 'wrap' }}>
                {quest.requestedBy && <><Avatar person={quest.requestedBy} size="sm" />{quest.requestedBy.name}</>}
              </div>
              {quest.acceptedBy && (
                <p className="badge badge--ok" style={{ marginTop: 6 }}>
                  <Avatar person={quest.acceptedBy} size="sm" /> {quest.acceptedBy.name}님이 맡았어요
                </p>
              )}
              <div className="stack stack--sm" style={{ marginTop: 8 }}>
                <button type="button" className="btn btn--xs" onClick={() => accept.mutate(quest.id)}>
                  {quest.acceptedBy ? '맡기 취소' : '내가 다녀올게요'}
                </button>
                <button type="button" className="btn btn--xs btn--primary" onClick={() => setCompleting(quest)}>사 왔어요!</button>
                <button type="button" className="btn btn--xs btn--ghost"
                  onClick={() => confirmAsk(`'${quest.name}' 퀘스트를 내릴까요?`) && remove.mutate(quest.id)}>
                  내리기
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {done.length > 0 && (
        <Panel title="최근에 사 온 것들" icon="star" variant="cream">
          <div className="stack stack--sm">
            {done.map((quest) => (
              <div key={quest.id} className="row">
                {quest.doneBy ? <Avatar person={quest.doneBy} size="sm" /> : <Sprite name="basket" size={22} />}
                <div className="row__main">
                  <p className="row__title" style={{ textDecoration: 'line-through', color: 'var(--ink-soft)' }}>{quest.name}</p>
                  <p className="row__meta">{quest.doneBy?.name}님 · {quest.doneAt ? timeAgo(quest.doneAt) : ''}</p>
                </div>
                <button type="button" className="btn btn--xs" onClick={() => reopen.mutate(quest.id)}>다시</button>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <QuestSheet open={adding} onClose={() => setAdding(false)} />
      <CompleteSheet quest={completing} onClose={() => setCompleting(null)} />
    </>
  );
}

function QuestSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form, setForm] = useState({ name: '', amount: '', note: '', reward: '' });
  const create = useMut(
    (body: typeof form) => api('/quests', { method: 'POST', body }),
    { invalidate: ['quests'], success: '게시판에 퀘스트를 붙였어요!', onDone: () => { setForm({ name: '', amount: '', note: '', reward: '' }); onClose(); } },
  );
  return (
    <Sheet open={open} onClose={onClose} title="장보기 퀘스트 올리기" icon="scroll">
      <Field label="무엇을 사 올까요?">
        <TextInput value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={40} placeholder="예) 우유" autoFocus />
      </Field>
      <div className="field__row">
        <Field label="수량">
          <TextInput value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} maxLength={20} placeholder="2팩" />
        </Field>
        <Field label="보상 (선택)">
          <TextInput value={form.reward} onChange={(e) => setForm({ ...form, reward: e.target.value })} maxLength={40} placeholder="설거지 면제권" />
        </Field>
      </div>
      <Field label="메모 (선택)">
        <TextInput value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={200} placeholder="예) 저지방으로 부탁해요" />
      </Field>
      <button type="button" className="btn btn--primary btn--block" disabled={!form.name.trim() || create.isPending}
        onClick={() => create.mutate(form)}>
        게시판에 붙이기
      </button>
    </Sheet>
  );
}

function CompleteSheet({ quest, onClose }: { quest: Quest | null; onClose: () => void }) {
  const [restock, setRestock] = useState(true);
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('개');
  const [category, setCategory] = useState<ItemCategory>('ingredient');
  const [expiresAt, setExpiresAt] = useState('');

  const complete = useMut(
    (body: Record<string, unknown>) => api(`/quests/${quest!.id}/complete`, { method: 'POST', body }),
    { invalidate: ['quests', 'items'], success: '수고했어요! 마을에 기록해 뒀어요 🎉', onDone: onClose },
  );

  return (
    <Sheet open={!!quest} onClose={onClose} title={`'${quest?.name ?? ''}' 사 왔어요!`} icon="basket">
      <label className="inline" style={{ marginBottom: 10 }}>
        <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} style={{ width: 20, height: 20 }} />
        <span className="pixel-text tiny">창고 재고도 같이 채우기</span>
      </label>
      {restock && (
        <>
          <div className="field__row">
            <Field label="수량">
              <TextInput type="number" inputMode="decimal" min={0} step="0.5" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            </Field>
            {!quest?.itemId && (
              <Field label="단위">
                <TextInput value={unit} onChange={(e) => setUnit(e.target.value)} maxLength={10} />
              </Field>
            )}
          </div>
          {!quest?.itemId && (
            <Field label="어디에 둘까요?">
              <Select value={category} onChange={(e) => setCategory(e.target.value as ItemCategory)}>
                {ITEM_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </Select>
            </Field>
          )}
          <Field label="유통기한 (선택)">
            <TextInput type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
          </Field>
        </>
      )}
      <button
        type="button"
        className="btn btn--primary btn--block"
        disabled={complete.isPending}
        onClick={() => complete.mutate(restock
          ? { restock: { quantity: Number(quantity) || 1, unit, category, expiresAt: expiresAt || undefined } }
          : {})}
      >
        퀘스트 완료!
      </button>
    </Sheet>
  );
}
