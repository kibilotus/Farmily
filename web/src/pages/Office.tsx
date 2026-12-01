import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, type HomeData, type MapConfig, type Member, type Settings } from '../api';
import { useAuth } from '../auth';
import { Avatar, Badge, Panel, Sprite } from '../components/Pixel';
import { VillageHeader } from '../components/VillageHeader';
import { Sheet } from '../components/Sheet';
import { Field, TextInput } from '../components/Field';
import { AddressSearchSheet } from '../components/AddressSearch';
import { useMut, confirmAsk } from '../lib/hooks';
import { useToast } from '../components/Toast';
import characters from '../sprites.generated.json';
import { timeAgo } from '../lib/format';

const CHARACTERS = characters.characters as { id: string; label: string; file: string }[];

export default function Office() {
  const { member, isAdmin, leave, refresh } = useAuth();
  const toast = useToast();
  const [profileOpen, setProfileOpen] = useState(false);
  const [addressOpen, setAddressOpen] = useState(false);
  const [villageOpen, setVillageOpen] = useState(false);

  const { data: home } = useQuery({ queryKey: ['home'], queryFn: () => api<HomeData>('/home') });
  const { data: settings } = useQuery({ queryKey: ['settings'], queryFn: () => api<Settings>('/settings') });
  const { data: members = [] } = useQuery({ queryKey: ['members'], queryFn: () => api<Member[]>('/members') });
  const { data: mapConfig } = useQuery({ queryKey: ['map'], queryFn: () => api<MapConfig>('/map/config') });

  const approve = useMut((id: string) => api(`/members/${id}/approve`, { method: 'POST' }), {
    invalidate: ['members'], success: '마을 입장을 승인했어요!',
  });
  const removeMember = useMut((id: string) => api(`/members/${id}`, { method: 'DELETE' }), {
    invalidate: ['members'], success: '주민을 내보냈어요.',
  });
  const setRole = useMut(
    (vars: { id: string; role: 'admin' | 'member' }) => api(`/members/${vars.id}`, { method: 'PATCH', body: { role: vars.role } }),
    { invalidate: ['members'], success: '권한을 바꿨어요.' },
  );
  const patchSettings = useMut(
    (body: Record<string, unknown>) => api('/settings', { method: 'PATCH', body }),
    { invalidate: ['settings'], success: '마을 설정을 바꿨어요.' },
  );
  const resetSessions = useMut(() => api('/members/me/sessions/reset', { method: 'POST' }), {
    success: '모든 기기에서 로그아웃했어요.', onDone: () => void leave(),
  });

  const pending = members.filter((m) => m.status === 'pending');
  const active = members.filter((m) => m.status === 'active');

  return (
    <>
      <VillageHeader title="마을 관리소" icon="sign" home={home} subtitle="우리 마을을 가꾸는 곳" />
      <div className="page">
        {/* 내 프로필 */}
        <Panel title="내 주민 정보" icon="heart"
          action={<button type="button" className="btn btn--xs" onClick={() => setProfileOpen(true)}>고치기</button>}>
          <div className="inline">
            <Avatar person={member} size="lg" />
            <div className="row__main">
              <p className="row__title">
                {member?.name} {isAdmin && <Badge tone="warn"><Sprite name="star" size={12} />이장</Badge>}
              </p>
              <p className="row__meta">{member?.greeting || '한 줄 소개를 적어보세요'}</p>
            </div>
          </div>
        </Panel>

        {/* 승인 대기 */}
        {isAdmin && pending.length > 0 && (
          <Panel title="마을 입구에서 기다리는 사람" icon="mailbox" variant="paper">
            <div className="stack stack--sm">
              {pending.map((m) => (
                <div key={m.id} className="row">
                  <Avatar person={m} />
                  <div className="row__main">
                    <p className="row__title">{m.name}</p>
                    <p className="row__meta">{timeAgo(m.createdAt ?? '')}에 도착</p>
                  </div>
                  <button type="button" className="btn btn--xs btn--primary" onClick={() => approve.mutate(m.id)}>승인</button>
                  <button type="button" className="btn btn--xs btn--danger"
                    onClick={() => confirmAsk(`${m.name}님을 돌려보낼까요?`) && removeMember.mutate(m.id)}>거절</button>
                </div>
              ))}
            </div>
          </Panel>
        )}

        {/* 가족 구성원 */}
        <Panel title={`우리 가족 ${active.length}명`} icon="house">
          <div className="stack stack--sm">
            {active.map((m) => (
              <div key={m.id} className="row">
                <Avatar person={m} />
                <div className="row__main">
                  <p className="row__title">
                    {m.name} {m.role === 'admin' && <Badge tone="warn">이장</Badge>}
                    {m.id === member?.id && <span className="muted tiny"> (나)</span>}
                  </p>
                  <p className="row__meta">
                    {m.greeting || (m.lastSeenAt ? `${timeAgo(m.lastSeenAt)} 접속` : '아직 둘러보는 중')}
                  </p>
                </div>
                {isAdmin && m.id !== member?.id && (
                  <>
                    <button type="button" className="btn btn--xs"
                      onClick={() => setRole.mutate({ id: m.id, role: m.role === 'admin' ? 'member' : 'admin' })}>
                      {m.role === 'admin' ? '이장 해제' : '이장 맡기기'}
                    </button>
                    <button type="button" className="btn btn--xs btn--danger"
                      onClick={() => confirmAsk(`${m.name}님을 마을에서 내보낼까요? 쓴 글은 남습니다.`) && removeMember.mutate(m.id)}>
                      내보내기
                    </button>
                  </>
                )}
              </div>
            ))}
          </div>
        </Panel>

        {/* 마을 설정 (이장 전용) */}
        {isAdmin ? (
          <>
            <Panel title="마을 정보" icon="sign"
              action={<button type="button" className="btn btn--xs" onClick={() => setVillageOpen(true)}>고치기</button>}>
              <div className="row">
                <Sprite name="house" size={22} />
                <div className="row__main">
                  <p className="row__title">{settings?.villageName}</p>
                  <p className="row__meta">마을 이름</p>
                </div>
              </div>
              <div className="row">
                <Sprite name="scroll" size={22} />
                <div className="row__main">
                  <p className="row__title">{settings?.motto || '가훈이 없어요'}</p>
                  <p className="row__meta">우리 마을의 가훈</p>
                </div>
              </div>
            </Panel>

            <Panel title="우리 마을 위치" icon="pin"
              action={<button type="button" className="btn btn--xs" onClick={() => setAddressOpen(true)}>등록</button>}>
              {settings?.address ? (
                <>
                  <p style={{ margin: 0 }}>{settings.addressRoad || settings.address}</p>
                  <p className="row__meta">{settings.address}</p>
                  {!settings.lat && <p className="tiny muted">좌표가 없어 지도에는 표시되지 않아요.</p>}
                </>
              ) : (
                <p className="muted tiny" style={{ margin: 0 }}>주소를 등록하면 맛집 탐방 탭에서 주변 가게를 찾아봐요.</p>
              )}
            </Panel>

            <Panel title="마을 입장 코드" icon="star" variant="paper">
              <p className="muted tiny" style={{ marginTop: 0 }}>
                가족에게만 알려주세요. 새 기기에서 처음 입장할 때 한 번 입력하면 그 뒤로는 이름만 고르면 돼요.
              </p>
              <div className="inline" style={{ marginBottom: 10 }}>
                <code className="panel pixel-text" style={{ flex: 1, padding: '10px 12px', letterSpacing: '0.25em', fontSize: 16, textAlign: 'center' }}>
                  {settings?.inviteCode ?? '••••••'}
                </code>
                <button type="button" className="btn btn--sm"
                  onClick={() => {
                    if (settings?.inviteCode) {
                      void navigator.clipboard?.writeText(settings.inviteCode);
                      toast('입장 코드를 복사했어요!', 'good');
                    }
                  }}>
                  복사
                </button>
              </div>
              <button type="button" className="btn btn--sm btn--block"
                onClick={() => confirmAsk('코드를 새로 발급하면 예전 코드는 쓸 수 없어요. 계속할까요?') && patchSettings.mutate({ regenerateInviteCode: true })}>
                새 코드 발급
              </button>
              <label className="inline" style={{ marginTop: 12 }}>
                <input
                  type="checkbox"
                  checked={settings?.requireApproval ?? true}
                  onChange={(e) => patchSettings.mutate({ requireApproval: e.target.checked })}
                  style={{ width: 20, height: 20 }}
                />
                <span className="pixel-text tiny">새 주민은 이장 승인 받기 (권장)</span>
              </label>
            </Panel>
          </>
        ) : (
          <Panel title="마을 정보" icon="sign" variant="cream">
            <p style={{ margin: 0 }}>{settings?.villageName}</p>
            <p className="row__meta">{settings?.motto}</p>
            <p className="muted tiny" style={{ marginTop: 8 }}>
              마을 이름·가훈·주소·입장 코드는 이장님만 바꿀 수 있어요.
            </p>
          </Panel>
        )}

        <Panel title="지도 연결 상태" icon="pin" variant="cream">
          <div className="row">
            <Sprite name={mapConfig?.mapEnabled ? 'star' : 'clock'} size={20} />
            <div className="row__main">
              <p className="row__title">{mapConfig?.mapEnabled ? '지도 사용 가능' : '지도 키 없음'}</p>
              <p className="row__meta">
                {mapConfig?.mapEnabled
                  ? '카카오 지도로 주변 맛집을 볼 수 있어요.'
                  : '.env 파일에 KAKAO_JS_KEY / KAKAO_REST_KEY 를 넣으면 켜져요.'}
              </p>
            </div>
          </div>
        </Panel>

        <Panel title="기기 관리" icon="crate" variant="cream">
          <div className="stack stack--sm">
            <button type="button" className="btn btn--block" onClick={() => void refresh()}>내 정보 새로고침</button>
            <button type="button" className="btn btn--block" onClick={() => void leave()}>이 기기에서 로그아웃</button>
            <button type="button" className="btn btn--danger btn--block"
              onClick={() => confirmAsk('모든 기기에서 로그아웃할까요? 다시 입장하려면 입장 코드가 필요해요.') && resetSessions.mutate()}>
              모든 기기에서 로그아웃
            </button>
          </div>
        </Panel>

        <p className="muted tiny center">우리들의 작은 시골마을 · 가족 전용 공간</p>
      </div>

      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
      <AddressSearchSheet open={addressOpen} onClose={() => setAddressOpen(false)} searchEnabled={mapConfig?.searchEnabled ?? false} />
      <VillageSheet open={villageOpen} onClose={() => setVillageOpen(false)} settings={settings} />
    </>
  );
}

function ProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { member, refresh } = useAuth();
  const [name, setName] = useState(member?.name ?? '');
  const [greeting, setGreeting] = useState(member?.greeting ?? '');
  const [character, setCharacter] = useState(member?.character ?? 'villager_blue');

  const save = useMut(
    (body: Record<string, unknown>) => api(`/members/${member!.id}`, { method: 'PATCH', body }),
    { invalidate: ['members'], success: '내 정보를 고쳤어요!', onDone: () => { void refresh(); onClose(); } },
  );

  return (
    <Sheet open={open} onClose={onClose} title="내 주민 정보 고치기" icon="heart">
      <Field label="이름">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={20} />
      </Field>
      <Field label="한 줄 소개">
        <TextInput value={greeting} onChange={(e) => setGreeting(e.target.value)} maxLength={60} placeholder="예) 설거지 담당" />
      </Field>
      <div className="field">
        <span className="field__label">내 캐릭터</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
          {CHARACTERS.map((c) => (
            <button key={c.id} type="button" className="chip" aria-pressed={character === c.id} title={c.label}
              onClick={() => setCharacter(c.id)}
              style={{ justifyContent: 'center', minHeight: 56, background: character === c.id ? 'var(--gold)' : 'var(--paper)' }}>
              <img src={`/sprites/${c.file}`} width={38} height={38} alt={c.label} style={{ imageRendering: 'pixelated' }} />
            </button>
          ))}
        </div>
      </div>
      <button type="button" className="btn btn--primary btn--block" disabled={!name.trim() || save.isPending}
        onClick={() => save.mutate({ name: name.trim(), greeting, character })}>
        저장하기
      </button>
    </Sheet>
  );
}

function VillageSheet({ open, onClose, settings }: { open: boolean; onClose: () => void; settings?: Settings }) {
  const [villageName, setVillageName] = useState(settings?.villageName ?? '');
  const [motto, setMotto] = useState(settings?.motto ?? '');
  const save = useMut(
    (body: Record<string, unknown>) => api('/settings', { method: 'PATCH', body }),
    { invalidate: ['settings'], success: '마을 정보를 바꿨어요!', onDone: onClose },
  );
  return (
    <Sheet open={open} onClose={onClose} title="마을 정보 고치기" icon="sign">
      <Field label="마을 이름">
        <TextInput value={villageName} onChange={(e) => setVillageName(e.target.value)} maxLength={30} />
      </Field>
      <Field label="우리 마을의 가훈">
        <TextInput value={motto} onChange={(e) => setMotto(e.target.value)} maxLength={60} />
      </Field>
      <button type="button" className="btn btn--primary btn--block" disabled={save.isPending}
        onClick={() => save.mutate({ villageName: villageName.trim(), motto: motto.trim() })}>
        저장하기
      </button>
    </Sheet>
  );
}
