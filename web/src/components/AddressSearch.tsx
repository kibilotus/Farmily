import { useState } from 'react';
import { api, ApiError, type AddressHit } from '../api';
import { Sheet } from './Sheet';
import { Field, TextInput } from './Field';
import { Sprite } from './Pixel';
import { useMut } from '../lib/hooks';

/** 카카오 주소 검색으로 우리 마을 위치를 등록하는 시트 */
export function AddressSearchSheet({ open, onClose, searchEnabled }: {
  open: boolean; onClose: () => void; searchEnabled: boolean;
}) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<AddressHit[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [manual, setManual] = useState('');

  const save = useMut(
    (body: Record<string, unknown>) => api('/settings', { method: 'PATCH', body }),
    { invalidate: ['settings', 'map', 'restaurants'], success: '우리 마을 위치를 등록했어요!', onDone: onClose },
  );

  async function search() {
    setError(null);
    try {
      setHits(await api<AddressHit[]>(`/map/address?q=${encodeURIComponent(query)}`));
    } catch (err) {
      setHits([]);
      setError(err instanceof ApiError ? err.message : '주소를 찾지 못했어요.');
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title="우리 마을 위치 등록" icon="pin">
      {searchEnabled ? (
        <>
          <Field label="주소 검색" hint="도로명·지번 주소나 건물 이름으로 찾을 수 있어요.">
            <div className="inline">
              <TextInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void search(); }}
                placeholder="예) 서울 중구 세종대로 110"
                maxLength={60}
              />
              <button type="button" className="btn btn--sm btn--primary" onClick={() => void search()} disabled={!query.trim()}>
                찾기
              </button>
            </div>
          </Field>

          {error && <p className="badge badge--danger" style={{ marginBottom: 8 }}>{error}</p>}

          {hits && hits.length === 0 && !error && <p className="muted tiny">검색 결과가 없어요. 다른 말로 찾아보세요.</p>}

          <div className="stack stack--sm">
            {hits?.map((hit, index) => (
              <button
                key={`${hit.address}-${index}`}
                type="button"
                className="note"
                onClick={() => save.mutate({
                  address: hit.address, addressRoad: hit.roadAddress, lat: hit.lat, lng: hit.lng,
                })}
              >
                <div className="inline">
                  <Sprite name="pin" size={20} />
                  <div className="row__main">
                    <p className="row__title">{hit.place || hit.address}</p>
                    <p className="row__meta">{hit.roadAddress || hit.address}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className="muted" style={{ marginTop: 0 }}>
            카카오 REST API 키가 없어서 주소 검색은 사용할 수 없어요.
            주소를 직접 적어 두면 가족끼리 확인용으로 쓸 수 있습니다.
          </p>
          <Field label="우리 집 주소">
            <TextInput value={manual} onChange={(e) => setManual(e.target.value)} maxLength={120} placeholder="예) 서울 중구 세종대로 110" />
          </Field>
          <button type="button" className="btn btn--primary btn--block" disabled={!manual.trim() || save.isPending}
            onClick={() => save.mutate({ address: manual.trim(), addressRoad: '', lat: null, lng: null })}>
            주소 저장하기
          </button>
        </>
      )}
    </Sheet>
  );
}
