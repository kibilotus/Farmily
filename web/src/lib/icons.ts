import type { ItemCategory, PostCategory, Slot } from '../api';

export const ITEM_CATEGORIES: { id: ItemCategory; label: string; icon: string }[] = [
  { id: 'ingredient', label: '식재료', icon: 'carrot' },
  { id: 'fridge', label: '냉장', icon: 'milk' },
  { id: 'freezer', label: '냉동', icon: 'fish' },
  { id: 'supply', label: '생필품', icon: 'soap' },
];

export const POST_CATEGORIES: { id: PostCategory; label: string; icon: string }[] = [
  { id: 'notice', label: '공지', icon: 'sign' },
  { id: 'request', label: '요청', icon: 'mailbox' },
  { id: 'suggestion', label: '건의', icon: 'bubble' },
  { id: 'free', label: '자유', icon: 'flower' },
];

export const SLOTS: { id: Slot; label: string; icon: string; hint: string }[] = [
  { id: 'breakfast', label: '아침', icon: 'egg', hint: '아침은 가볍게' },
  { id: 'lunch', label: '점심', icon: 'rice', hint: '점심은 든든하게' },
  { id: 'dinner', label: '저녁', icon: 'plate', hint: '저녁은 다같이' },
];

/** 물건 이름으로 어울리는 픽셀 아이콘 고르기 */
const NAME_HINTS: [RegExp, string][] = [
  [/우유|요거트|두유|치즈/, 'milk'],
  [/계란|달걀|에그/, 'egg'],
  [/당근|채소|야채|나물|파|양파/, 'carrot'],
  [/토마토|사과|과일|딸기|방울/, 'tomato'],
  [/생선|고등어|연어|회|새우|오징어/, 'fish'],
  [/닭|치킨|고기|삼겹|소고기|돼지/, 'chicken'],
  [/커피|차|음료|주스|콜라/, 'coffee'],
  [/라면|국수|면|파스타|떡볶이|우동/, 'noodle'],
  [/쌀|밥|곡물|잡곡/, 'rice'],
  [/휴지|세제|비누|샴푸|치약|세정|섬유/, 'soap'],
  [/빵|과자|간식|쿠키/, 'plate'],
];

export function iconForItem(name: string, category?: ItemCategory, explicit?: string | null): string {
  if (explicit) return explicit;
  for (const [re, icon] of NAME_HINTS) if (re.test(name)) return icon;
  const fallback = ITEM_CATEGORIES.find((c) => c.id === category);
  return fallback?.icon ?? 'crate';
}

export const CHARACTER_FALLBACK = 'villager_blue';
export const characterSrc = (id?: string | null) => `/sprites/char_${id || CHARACTER_FALLBACK}.svg`;
export const spriteSrc = (id: string) => `/sprites/${id}.svg`;
