import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api, type HomeData, type MapConfig, type Restaurant, type SavedPlace } from '../api';
import { useAuth } from '../auth';
import { Avatar, Badge, EmptyState, Panel, Sprite } from '../components/Pixel';
import { VillageHeader } from '../components/VillageHeader';
import { Sheet } from '../components/Sheet';
import { AddressSearchSheet } from '../components/AddressSearch';
import { useMut, confirmAsk } from '../lib/hooks';
import { useKakaoSdk, deliveryLinks } from '../lib/kakao';
import { metersAway } from '../lib/format';

export default function Food() {
  const { isAdmin } = useAuth();
  const [filter, setFilter] = useState('all');
  const [radius, setRadius] = useState(1500);
  const [selected, setSelected] = useState<Restaurant | null>(null);
  const [addressOpen, setAddressOpen] = useState(false);

  const { data: home } = useQuery({ queryKey: ['home'], queryFn: () => api<HomeData>('/home') });
  const { data: config } = useQuery({ queryKey: ['map'], queryFn: () => api<MapConfig>('/map/config') });
  const { data: saved = [] } = useQuery({ queryKey: ['places'], queryFn: () => api<SavedPlace[]>('/places') });

  const hasCenter = !!config?.center;
  const { data: nearby, isLoading, error } = useQuery({
    queryKey: ['restaurants', filter, radius, config?.center?.lat, config?.center?.lng],
    queryFn: () => api<{ places: Restaurant[]; count: number }>(`/map/restaurants?filter=${filter}&radius=${radius}`),
    enabled: hasCenter && !!config?.searchEnabled,
  });

  const places = nearby?.places ?? [];

  return (
    <>
      <VillageHeader title="맛집 탐방" icon="pin" home={home} subtitle="마을 주변에 뭐가 있을까?" />
      <div className="page">
        {/* 우리 마을 위치 */}
        <Panel title="우리 마을 위치" icon="house"
          action={isAdmin ? <button type="button" className="btn btn--xs" onClick={() => setAddressOpen(true)}>
            {config?.address ? '바꾸기' : '등록하기'}
          </button> : undefined}>
          {config?.address ? (
            <>
              <p style={{ margin: 0, fontWeight: 700 }}>{config.addressRoad || config.address}</p>
              <p className="row__meta">{config.address}</p>
            </>
          ) : (
            <p className="muted tiny" style={{ margin: 0 }}>
              {isAdmin ? '주소를 등록하면 주변 맛집을 찾아볼 수 있어요.' : '이장님이 주소를 등록하면 주변 맛집을 볼 수 있어요.'}
            </p>
          )}
        </Panel>

        {/* 지도 */}
        {config && !config.mapEnabled && (
          <Panel variant="cream">
            <EmptyState
              image="empty_crate"
              text={'지도를 보려면 카카오 지도 키가 필요해요.\n.env 파일에 KAKAO_JS_KEY 와\nKAKAO_REST_KEY 를 넣고 다시 켜주세요.'}
            />
          </Panel>
        )}

        {config?.mapEnabled && !hasCenter && (
          <Panel variant="cream">
            <EmptyState image="empty_mailbox" text={'아직 마을 위치가 없어요.\n주소를 등록하면 지도가 열려요!'} />
          </Panel>
        )}

        {config?.mapEnabled && hasCenter && (
          <KakaoMap jsKey={config.jsKey} center={config.center!} places={places} onSelect={setSelected} />
        )}

        {/* 카테고리 필터 */}
        {hasCenter && config?.searchEnabled && (
          <>
            <div className="chips">
              {config.filters.map((f) => (
                <button key={f.id} type="button" className="chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                  <Sprite name={f.icon} size={14} /> {f.label}
                </button>
              ))}
            </div>
            <div className="chips">
              {[500, 1000, 1500, 3000].map((r) => (
                <button key={r} type="button" className="chip" aria-pressed={radius === r} onClick={() => setRadius(r)}>
                  {r >= 1000 ? `${r / 1000}km` : `${r}m`}
                </button>
              ))}
            </div>
          </>
        )}

        {/* 맛집 목록 */}
        {hasCenter && config?.searchEnabled && (
          <Panel title={`주변 맛집 ${places.length}곳`} icon="noodle">
            {isLoading && <p className="muted center pixel-text">마을 주변을 둘러보는 중…</p>}
            {error && <p className="badge badge--danger">{(error as Error).message}</p>}
            {!isLoading && !error && places.length === 0 && (
              <EmptyState image="empty_plate" text={'이 조건에는 가게가 없어요.\n범위를 넓혀 볼까요?'} />
            )}
            <div className="stack stack--sm">
              {places.slice(0, 30).map((place) => (
                <button key={place.placeId} type="button" className="row" style={{ width: '100%', textAlign: 'left', background: 'none', border: 'none', borderBottom: '1px dashed var(--paper-line)' }}
                  onClick={() => setSelected(place)}>
                  <Sprite name="pin" size={22} />
                  <div className="row__main">
                    <p className="row__title">{place.name}</p>
                    <p className="row__meta">{place.category} · {metersAway(place.distance)}</p>
                  </div>
                  <Badge>{metersAway(place.distance)}</Badge>
                </button>
              ))}
            </div>
          </Panel>
        )}

        {/* 찜한 맛집 */}
        <SavedPlaces saved={saved} />

        <p className="muted tiny center">
          배달 주문은 각 배달 앱에서 직접 해주세요. 이 화면은 가게를 찾고 앱으로 이동하는 것만 도와드려요.
        </p>
      </div>

      <AddressSearchSheet open={addressOpen} onClose={() => setAddressOpen(false)} searchEnabled={config?.searchEnabled ?? false} />
      <PlaceSheet place={selected} onClose={() => setSelected(null)} saved={saved} />
    </>
  );
}

function KakaoMap({ jsKey, center, places, onSelect }: {
  jsKey: string | null;
  center: { lat: number; lng: number };
  places: Restaurant[];
  onSelect: (place: Restaurant) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markersRef = useRef<any[]>([]);
  const state = useKakaoSdk(jsKey);

  useEffect(() => {
    if (state !== 'ready' || !boxRef.current || mapRef.current) return;
    const { kakao } = window;
    mapRef.current = new kakao.maps.Map(boxRef.current, {
      center: new kakao.maps.LatLng(center.lat, center.lng),
      level: 4,
    });
    const home = new kakao.maps.Marker({
      position: new kakao.maps.LatLng(center.lat, center.lng),
      map: mapRef.current,
      title: '우리 집',
      zIndex: 10,
    });
    home.setMap(mapRef.current);
  }, [state, center]);

  useEffect(() => {
    if (state !== 'ready' || !mapRef.current) return;
    const { kakao } = window;
    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = places.slice(0, 40).map((place) => {
      const marker = new kakao.maps.Marker({
        position: new kakao.maps.LatLng(place.lat, place.lng),
        map: mapRef.current,
        title: place.name,
      });
      kakao.maps.event.addListener(marker, 'click', () => onSelect(place));
      return marker;
    });
  }, [state, places, onSelect]);

  return (
    <div className="panel" style={{ padding: 6 }}>
      {state === 'error' ? (
        <EmptyState image="empty_crate" text={'지도를 불러오지 못했어요.\n카카오 개발자 콘솔에 이 사이트 도메인이\n등록되어 있는지 확인해주세요.'} />
      ) : (
        <div ref={boxRef} style={{ width: '100%', height: 260, background: 'var(--sky)' }} role="application" aria-label="마을 주변 지도" />
      )}
      <p className="muted tiny center" style={{ margin: '6px 0 0' }}>
        지도를 두 손가락으로 확대·축소할 수 있어요. 마커를 누르면 가게 정보가 나와요.
      </p>
    </div>
  );
}

function SavedPlaces({ saved }: { saved: SavedPlace[] }) {
  const remove = useMut((id: string) => api(`/places/${id}`, { method: 'DELETE' }), {
    invalidate: ['places'], success: '찜을 풀었어요.',
  });

  return (
    <Panel title="우리 가족 찜한 맛집" icon="heart" variant="cream">
      {saved.length === 0 ? (
        <EmptyState image="empty_plate" text={'아직 찜한 가게가 없어요.\n마음에 드는 집을 저장해 두세요!'} />
      ) : (
        <div className="stack stack--sm">
          {saved.map((place) => (
            <div key={place.id} className="row">
              <Sprite name="heart" size={20} />
              <div className="row__main">
                <p className="row__title">{place.name}</p>
                <p className="row__meta">
                  {place.category}
                  {place.savedBy ? ` · ${place.savedBy.name}님이 찜` : ''}
                </p>
              </div>
              {place.savedBy && <Avatar person={place.savedBy} size="sm" />}
              {place.placeUrl && (
                <a className="btn btn--xs" href={place.placeUrl} target="_blank" rel="noreferrer noopener">지도</a>
              )}
              <button type="button" className="btn btn--xs btn--ghost"
                onClick={() => confirmAsk(`${place.name} 찜을 풀까요?`) && remove.mutate(place.id)}>✕</button>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

function PlaceSheet({ place, onClose, saved }: { place: Restaurant | null; onClose: () => void; saved: SavedPlace[] }) {
  const alreadySaved = !!place && saved.some((s) => s.placeId === place.placeId);
  const save = useMut(
    (body: Record<string, unknown>) => api('/places', { method: 'POST', body }),
    { invalidate: ['places'], success: '우리 마을 맛집으로 찜했어요!' },
  );

  return (
    <Sheet open={!!place} onClose={onClose} title={place?.name ?? ''} icon="pin">
      {place && (
        <div className="stack">
          <div className="inline inline--wrap">
            <Badge>{place.category}</Badge>
            <Badge tone="info">{metersAway(place.distance)}</Badge>
          </div>
          <p style={{ margin: 0 }}>{place.roadAddress || place.address}</p>
          {place.phone && <p className="row__meta" style={{ margin: 0 }}>{place.phone}</p>}

          <div className="field__row">
            {place.phone && (
              <a className="btn btn--sm" href={`tel:${place.phone.replace(/[^0-9+]/g, '')}`}>전화 걸기</a>
            )}
            <a className="btn btn--sm btn--primary" href={place.placeUrl} target="_blank" rel="noreferrer noopener">
              카카오맵에서 보기
            </a>
          </div>
          <p className="muted tiny" style={{ margin: 0 }}>평점·리뷰·메뉴는 카카오맵 상세 페이지에서 볼 수 있어요.</p>

          <h3 className="pixel-text" style={{ fontSize: 12, color: 'var(--ink-soft)' }}>배달 앱으로 이동</h3>
          <div className="grid-2">
            {deliveryLinks(place.name, place.address).map((link) => (
              <a key={link.id} className="btn btn--sm" href={link.url} target="_blank" rel="noreferrer noopener">
                <Sprite name={link.icon} size={16} /> {link.label}
              </a>
            ))}
          </div>
          <p className="muted tiny" style={{ margin: 0 }}>
            주문은 각 앱에서 직접 해주세요. (이 서비스는 주문 기능을 제공하지 않아요.)
          </p>

          <button
            type="button"
            className="btn btn--gold btn--block"
            disabled={alreadySaved || save.isPending}
            onClick={() => save.mutate({
              placeId: place.placeId,
              name: place.name,
              category: place.category,
              address: place.roadAddress || place.address,
              phone: place.phone,
              lat: place.lat,
              lng: place.lng,
              placeUrl: place.placeUrl,
            })}
          >
            <Sprite name="heart" size={16} /> {alreadySaved ? '이미 찜한 가게예요' : '우리 가족 맛집으로 찜하기'}
          </button>
        </div>
      )}
    </Sheet>
  );
}
