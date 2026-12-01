import { Router } from 'express';
import { getSetting } from '../db.js';
import { requireMember } from '../lib/auth.js';
import { wrap, str, num, HttpError } from '../lib/http.js';

const router = Router();
router.use(requireMember);

const KAKAO_BASE = 'https://dapi.kakao.com/v2/local';

/** 카테고리 필터: 카카오 category_name 에 들어 있는 단어로 거른다 */
export const FOOD_FILTERS = [
  { id: 'all', label: '전체', icon: 'plate', group: 'FD6', match: null },
  { id: 'korean', label: '한식', icon: 'rice', group: 'FD6', match: ['한식', '백반', '국밥', '찌개'] },
  { id: 'chinese', label: '중식', icon: 'noodle', group: 'FD6', match: ['중식', '중국'] },
  { id: 'japanese', label: '일식', icon: 'fish', group: 'FD6', match: ['일식', '초밥', '돈가스', '라멘'] },
  { id: 'western', label: '양식', icon: 'plate', group: 'FD6', match: ['양식', '피자', '파스타', '햄버거'] },
  { id: 'snack', label: '분식', icon: 'noodle', group: 'FD6', match: ['분식', '떡볶이', '김밥'] },
  { id: 'chicken', label: '치킨', icon: 'chicken', group: 'FD6', match: ['치킨', '닭'] },
  { id: 'cafe', label: '카페', icon: 'coffee', group: 'CE7', match: null },
];

const restKey = () => process.env.KAKAO_REST_KEY?.trim() || '';
const jsKey = () => process.env.KAKAO_JS_KEY?.trim() || '';

async function kakao(path, params) {
  const key = restKey();
  if (!key) throw new HttpError(503, '카카오 REST API 키가 설정되어 있지 않아요.', 'NO_KAKAO_KEY');
  const url = new URL(`${KAKAO_BASE}/${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== null && v !== undefined && v !== '') url.searchParams.set(k, String(v));
  }
  let response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `KakaoAK ${key}` },
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    throw new HttpError(502, '카카오 지도 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해주세요.', 'KAKAO_UNREACHABLE');
  }
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new HttpError(
      response.status === 401 || response.status === 403 ? 503 : 502,
      response.status === 401 || response.status === 403
        ? '카카오 API 키가 올바르지 않거나 권한이 없어요. 키와 허용 도메인을 확인해주세요.'
        : `카카오 지도 응답 오류 (${response.status})`,
      'KAKAO_ERROR',
    );
  }
  return response.json();
}

/** 지도 사용 가능 여부 + 마을 좌표 */
router.get('/config', wrap((req, res) => {
  const lat = Number(getSetting(req.db, 'lat', '')) || null;
  const lng = Number(getSetting(req.db, 'lng', '')) || null;
  res.json({
    mapEnabled: Boolean(jsKey()),
    searchEnabled: Boolean(restKey()),
    jsKey: jsKey() || null,
    address: getSetting(req.db, 'address', ''),
    addressRoad: getSetting(req.db, 'address_road', ''),
    center: lat && lng ? { lat, lng } : null,
    filters: FOOD_FILTERS.map(({ id, label, icon }) => ({ id, label, icon })),
  });
}));

/** 주소 검색 (마을 위치 등록용) */
router.get('/address', wrap(async (req, res) => {
  const query = str(req.query.q, { field: '검색어', max: 60 });
  const data = await kakao('search/address.json', { query, size: 10 });
  const keyword = data.documents.length
    ? { documents: [] }
    : await kakao('search/keyword.json', { query, size: 10 }); // 건물명으로도 찾아본다
  const docs = [...data.documents, ...keyword.documents];
  res.json(
    docs.map((d) => ({
      address: d.address_name,
      roadAddress: d.road_address?.address_name || d.road_address_name || '',
      place: d.place_name || '',
      lat: Number(d.y),
      lng: Number(d.x),
    })),
  );
}));

/** 마을 주변 맛집 */
router.get('/restaurants', wrap(async (req, res) => {
  const lat = num(req.query.lat, { field: '위도', min: -90, max: 90, fallback: Number(getSetting(req.db, 'lat', '')) || null });
  const lng = num(req.query.lng, { field: '경도', min: -180, max: 180, fallback: Number(getSetting(req.db, 'lng', '')) || null });
  if (!lat || !lng) throw new HttpError(400, '먼저 우리 마을 주소를 등록해주세요.', 'NO_ADDRESS');

  const filterId = str(req.query.filter, { field: '분류', max: 20, required: false }) ?? 'all';
  const filter = FOOD_FILTERS.find((f) => f.id === filterId) ?? FOOD_FILTERS[0];
  const radius = num(req.query.radius, { field: '반경', min: 100, max: 20000, fallback: 1500 });

  const pages = filter.match ? [1, 2, 3] : [1, 2];
  const results = [];
  for (const page of pages) {
    const data = await kakao('search/category.json', {
      category_group_code: filter.group,
      x: lng,
      y: lat,
      radius,
      sort: 'distance',
      size: 15,
      page,
    });
    results.push(...data.documents);
    if (data.meta?.is_end) break;
  }

  const seen = new Set();
  const places = results
    .filter((d) => {
      if (seen.has(d.id)) return false;
      seen.add(d.id);
      if (!filter.match) return true;
      return filter.match.some((word) => (d.category_name || '').includes(word) || (d.place_name || '').includes(word));
    })
    .map((d) => ({
      placeId: d.id,
      name: d.place_name,
      category: (d.category_name || '').split('>').pop()?.trim() || '',
      categoryFull: d.category_name,
      address: d.address_name,
      roadAddress: d.road_address_name,
      phone: d.phone,
      distance: Number(d.distance),
      lat: Number(d.y),
      lng: Number(d.x),
      placeUrl: d.place_url, // 카카오맵 상세 페이지 (평점·리뷰는 여기서 확인)
    }))
    .sort((a, b) => a.distance - b.distance);

  res.json({ center: { lat, lng }, radius, filter: filter.id, count: places.length, places });
}));

export default router;
