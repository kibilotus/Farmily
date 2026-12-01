#!/usr/bin/env node
/**
 * 데모 데이터 심기 (개발용)
 *   node tools/seed.mjs [서버주소] [입장코드]
 * 예) node tools/seed.mjs http://localhost:4000 FARM25
 * 이미 주민이 있는 마을에는 실행되지 않습니다.
 */
const BASE = process.argv[2] || process.env.SEED_BASE || 'http://localhost:4000';
const CODE = process.argv[3] || process.env.SEED_CODE || '';

const tokens = {};
let current = null;

async function call(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(current ? { Authorization: `Bearer ${current}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${data?.error ?? ''}`);
  return data;
}

const as = (name) => { current = tokens[name]; };

const village = await call('/auth/village');
if (!village.needsSetup) {
  console.error('이미 주민이 있는 마을이에요. 데모 데이터는 빈 마을에서만 심을 수 있어요.');
  process.exit(1);
}

// 1) 마을 만들기
const setup = await call('/auth/setup', {
  method: 'POST',
  body: {
    name: '아빠',
    villageName: '햇살드는 우리마을',
    motto: '밥은 먹었니? 가 인사인 우리 집',
    character: 'farmer_green',
  },
});
tokens['아빠'] = setup.token;
const code = CODE || setup.inviteCode;
console.log(`🏡 마을을 만들었어요 (입장 코드: ${setup.inviteCode})`);

// 2) 가족 입장 + 승인
for (const [name, character] of [['엄마', 'villager_pink'], ['지우', 'villager_blue'], ['하준', 'villager_yellow']]) {
  const joined = await call('/auth/login', { method: 'POST', body: { name, inviteCode: code, character } });
  tokens[name] = joined.token;
  as('아빠');
  const members = await call('/members');
  const target = members.find((m) => m.name === name);
  if (target?.status === 'pending') await call(`/members/${target.id}/approve`, { method: 'POST' });
}
console.log('👨‍👩‍👧‍👦 가족 4명이 마을에 모였어요');

// 3) 창고 채우기
const items = [
  { name: '우유', category: 'fridge', quantity: 0.5, unit: '팩', location: '냉장고 문쪽', days: 2, lowThreshold: 1 },
  { name: '계란', category: 'fridge', quantity: 10, unit: '개', location: '냉장고 2층', days: 12, lowThreshold: 4 },
  { name: '김치', category: 'fridge', quantity: 1, unit: '통', location: '김치냉장고', days: 60, lowThreshold: 1 },
  { name: '대파', category: 'ingredient', quantity: 2, unit: '대', location: '베란다', days: 3, lowThreshold: 1 },
  { name: '감자', category: 'ingredient', quantity: 6, unit: '개', location: '싱크대 아래', days: 20, lowThreshold: 2 },
  { name: '양파', category: 'ingredient', quantity: 4, unit: '개', location: '싱크대 아래', days: 25, lowThreshold: 2 },
  { name: '밥', category: 'ingredient', quantity: 3, unit: '공기', location: '밥솥', days: null, lowThreshold: 1 },
  { name: '돼지고기', category: 'freezer', quantity: 600, unit: 'g', location: '냉동실 1칸', days: 40, lowThreshold: 200 },
  { name: '고등어', category: 'freezer', quantity: 2, unit: '마리', location: '냉동실 2칸', days: 30, lowThreshold: 1 },
  { name: '화장지', category: 'supply', quantity: 2, unit: '롤', location: '베란다 수납장', days: null, lowThreshold: 3 },
  { name: '주방세제', category: 'supply', quantity: 1, unit: '통', location: '싱크대', days: null, lowThreshold: 1 },
];
const today = new Date();
for (const item of items) {
  as(item.category === 'supply' ? '엄마' : '아빠');
  const expiresAt = item.days === null ? '' : new Date(today.getTime() + item.days * 86400000).toISOString().slice(0, 10);
  await call('/items', { method: 'POST', body: { ...item, expiresAt } });
}
console.log('📦 창고에 물건 11개를 넣었어요');

// 4) 게시판
as('지우');
const milkPost = await call('/posts', {
  method: 'POST',
  body: { category: 'request', title: '우유가 다 떨어졌어요!', body: '내일 아침에 시리얼 먹으려면 우유가 필요해요. 누가 사다 주실 수 있나요?', pinned: true },
});
as('아빠');
await call(`/posts/${milkPost.id}/comments`, { method: 'POST', body: { body: '아빠가 퇴근길에 사 올게! 2팩이면 될까?' } });
as('지우');
await call(`/posts/${milkPost.id}/comments`, { method: 'POST', body: { body: '네! 감사합니다 🥛', parentId: (await call(`/posts/${milkPost.id}`)).comments[0].id } });

as('엄마');
await call('/posts', {
  method: 'POST',
  body: { category: 'notice', title: '토요일은 대청소 하는 날', body: '토요일 오전 10시에 다 같이 대청소해요. 각자 방은 각자 책임!', pinned: false },
});
as('하준');
await call('/posts', {
  method: 'POST',
  body: { category: 'free', title: '오늘 학교에서 상 받았어요', body: '과학 그림 그리기 대회에서 은상 받았어요! 저녁에 자랑할게요 🏅' },
});
as('엄마');
await call('/posts', {
  method: 'POST',
  body: { category: 'suggestion', title: '분리수거 당번 정해요', body: '매주 돌아가면서 하는 건 어때요? 이번 주는 제가 할게요.' },
});
console.log('📮 게시글 4개와 댓글을 남겼어요');

// 5) 오늘의 밥상
as('엄마');
await call('/meals', { method: 'PUT', body: { slot: 'breakfast', menu: '계란말이와 김치', memo: '7시 30분에 먹어요' } });
as('아빠');
await call('/meals', { method: 'PUT', body: { slot: 'lunch', menu: '김치볶음밥' } });
console.log('🍚 오늘의 밥상을 차렸어요');

// 6) 장보기 퀘스트
as('지우');
await call('/quests', { method: 'POST', body: { name: '우유', amount: '2팩', note: '저지방으로 부탁해요', reward: '설거지 면제권' } });
as('엄마');
await call('/quests', { method: 'POST', body: { name: '화장지', amount: '30롤', note: '베란다 수납장에 넣어주세요' } });
as('아빠');
const doneQuest = await call('/quests', { method: 'POST', body: { name: '간장', amount: '1병' } });
await call(`/quests/${doneQuest.id}/complete`, { method: 'POST', body: { restock: { quantity: 1, unit: '병', category: 'ingredient' } } });
console.log('🧺 장보기 퀘스트를 올렸어요');

console.log('\n✅ 데모 데이터 준비 끝! 입장 코드로 들어가 보세요.');
