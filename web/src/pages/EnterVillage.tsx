import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, ApiError, type VillageInfo } from '../api';
import { useAuth } from '../auth';
import { Avatar, Sprite } from '../components/Pixel';
import { Field, TextInput } from '../components/Field';
import characters from '../sprites.generated.json';

const CHARACTERS = characters.characters as { id: string; label: string; file: string }[];

function CharacterPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <div className="field">
      <span className="field__label">내 캐릭터 고르기</span>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
        {CHARACTERS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onChange(c.id)}
            aria-pressed={value === c.id}
            title={c.label}
            className="chip"
            style={{
              justifyContent: 'center',
              minHeight: 56,
              background: value === c.id ? 'var(--gold)' : 'var(--paper)',
            }}
          >
            <img src={`/sprites/${c.file}`} width={38} height={38} alt={c.label} style={{ imageRendering: 'pixelated' }} />
          </button>
        ))}
      </div>
    </div>
  );
}

export default function EnterVillage() {
  const { status, member, enter, createVillage, refresh, leave } = useAuth();
  const { data, isLoading } = useQuery({
    queryKey: ['village'],
    queryFn: () => api<VillageInfo>('/auth/village', { auth: false }),
    enabled: status === 'anonymous',
  });

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [character, setCharacter] = useState('farmer_green');
  const [villageName, setVillageName] = useState('우리들의 작은 시골마을');
  const [motto, setMotto] = useState('오늘도 우리 가족, 사이좋게!');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // ── 승인 대기 화면 ───────────────────────────────
  if (status === 'pending') {
    return (
      <div className="app">
        <Header subtitle="마을 입구" />
        <div className="page" style={{ alignItems: 'center', textAlign: 'center' }}>
          <Avatar person={member} size="lg" />
          <h1 style={{ fontSize: 16 }}>{member?.name}님, 조금만 기다려 주세요!</h1>
          <p className="muted" style={{ maxWidth: 300 }}>
            이장님이 마을 입장을 승인하면 바로 들어올 수 있어요.
            승인되면 아래 버튼을 눌러 새로고침해 주세요.
          </p>
          <img src="/sprites/empty_mailbox.svg" width={140} alt="" style={{ animation: 'bob 3s ease-in-out infinite' }} />
          <button type="button" className="btn btn--primary btn--block" onClick={() => void refresh()}>
            <Sprite name="star" size={16} /> 승인됐는지 확인하기
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => void leave()}>다른 이름으로 입장하기</button>
        </div>
      </div>
    );
  }

  const needsSetup = data?.needsSetup ?? false;
  const existing = data?.members?.filter((m) => m.status !== 'pending') ?? [];

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (needsSetup) {
        await createVillage({ name: name.trim(), villageName: villageName.trim(), motto: motto.trim(), character });
      } else {
        await enter({ name: name.trim(), inviteCode: code.trim().toUpperCase(), character });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : '입장하지 못했어요. 잠시 뒤 다시 시도해주세요.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="app">
      <Header subtitle={needsSetup ? '새 마을 만들기' : (data?.villageName ?? '')} />
      <form className="page" onSubmit={onSubmit}>
        <div className="wood-sign">
          <span className="wood-sign__label">WELCOME</span>
          <p className="wood-sign__text">
            {needsSetup ? '첫 번째 주민이 되어\n마을을 만들어 주세요!' : '우리 마을에 오신 걸 환영합니다!'}
          </p>
        </div>

        {isLoading && <p className="muted center pixel-text">마을 문을 여는 중…</p>}

        {needsSetup ? (
          <section className="panel">
            <Field label="마을 이름">
              <TextInput value={villageName} onChange={(e) => setVillageName(e.target.value)} maxLength={30} placeholder="우리들의 작은 시골마을" />
            </Field>
            <Field label="우리 마을 가훈" hint="나중에 마을 회관 간판에서 언제든 바꿀 수 있어요.">
              <TextInput value={motto} onChange={(e) => setMotto(e.target.value)} maxLength={60} placeholder="오늘도 우리 가족, 사이좋게!" />
            </Field>
            <Field label="이장님(나)의 이름">
              <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="예) 아빠" required />
            </Field>
            <CharacterPicker value={character} onChange={setCharacter} />
          </section>
        ) : (
          <section className="panel">
            <p className="pixel-text" style={{ fontSize: 13, marginTop: 0 }}>누구의 이름으로 마을에 입장할까요?</p>

            {existing.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 }}>
                {existing.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="chip"
                    aria-pressed={name === m.name}
                    onClick={() => { setName(m.name); setCharacter(m.character); }}
                    style={{ flexDirection: 'column', minHeight: 78, gap: 2, padding: 6 }}
                  >
                    <Avatar person={m} />
                    <span className="nowrap" style={{ maxWidth: '100%' }}>{m.name}</span>
                  </button>
                ))}
              </div>
            )}

            <Field label="이름" hint="목록에 없다면 새 이름을 적어 주세요. 가족이 되면 이장님이 승인해 줄 거예요.">
              <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="예) 엄마" required />
            </Field>

            <Field label="마을 입장 코드" hint="이 기기에서 처음 입장할 때만 필요해요. 다음부터는 이름만 고르면 됩니다.">
              <TextInput
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                maxLength={24}
                placeholder="예) ABC123"
                autoCapitalize="characters"
                style={{ fontFamily: 'var(--font-pixel)', letterSpacing: '0.2em' }}
                required
              />
            </Field>

            {!existing.some((m) => m.name === name) && <CharacterPicker value={character} onChange={setCharacter} />}
          </section>
        )}

        {error && (
          <p className="badge badge--danger" style={{ justifyContent: 'center', padding: 8 }}>{error}</p>
        )}

        <button type="submit" className="btn btn--primary btn--block" disabled={busy || !name.trim()}>
          <Sprite name="house" size={18} />
          {busy ? '문을 여는 중…' : needsSetup ? '마을 만들기' : '마을 입장하기'}
        </button>

        <p className="muted tiny center">
          {needsSetup
            ? '마을을 만들면 가족에게 알려줄 입장 코드가 발급돼요.'
            : '가족 외의 사람이 들어오지 못하도록 입장 코드로 한 번 확인해요.'}
        </p>
      </form>
    </div>
  );
}

function Header({ subtitle }: { subtitle: string }) {
  return (
    <header className="sky-header">
      <div className="sky-header__row">
        <div>
          <h1 className="sky-header__title">
            <Sprite name="tree" size={22} /> 우리들의 작은 시골마을
          </h1>
          <p className="sky-header__sub">{subtitle}</p>
        </div>
        <img src="/sprites/house.svg" width={44} height={44} alt="" style={{ animation: 'bob 3.4s ease-in-out infinite' }} />
      </div>
    </header>
  );
}
