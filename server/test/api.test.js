import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { rmSync } from 'node:fs';
import { createApp } from '../src/index.js';

const DB = '/tmp/farmily-test.sqlite';
let server; let base; let db;

before(async () => {
  for (const suffix of ['', '-wal', '-shm']) rmSync(`${DB}${suffix}`, { force: true });
  process.env.VILLAGE_INVITE_CODE = 'TESTCODE';
  const created = createApp(DB);
  db = created.db;
  server = createServer(created.app);
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => { server?.close(); db?.close(); });

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

let dad; let kid;

test('마을이 비어 있으면 setup 이 필요하다', async () => {
  const { body } = await api('/api/auth/village');
  assert.equal(body.needsSetup, true);
  assert.deepEqual(body.members, []);
});

test('첫 번째 사람이 마을을 만들면 이장이 된다', async () => {
  const { status, body } = await api('/api/auth/setup', {
    method: 'POST',
    body: { name: '아빠', villageName: '포근마을', motto: '매일 웃는 우리 가족', character: 'farmer_green' },
  });
  assert.equal(status, 201);
  assert.equal(body.member.role, 'admin');
  assert.equal(body.inviteCode, 'TESTCODE');
  dad = body.token;
});

test('두 번째 setup 은 거절된다', async () => {
  const { status } = await api('/api/auth/setup', { method: 'POST', body: { name: '해커' } });
  assert.equal(status, 400);
});

test('잘못된 입장 코드는 막힌다', async () => {
  const { status, body } = await api('/api/auth/login', { method: 'POST', body: { name: '아들', inviteCode: 'WRONG' } });
  assert.equal(status, 401);
  assert.equal(body.code, 'BAD_CODE');
});

test('새 주민은 입장 코드로 들어오고 승인 대기 상태가 된다', async () => {
  const { status, body } = await api('/api/auth/login', {
    method: 'POST',
    body: { name: '아들', inviteCode: 'TESTCODE', character: 'villager_blue' },
  });
  assert.equal(status, 201);
  assert.equal(body.member.status, 'pending');
  kid = body.token;
  const blocked = await api('/api/home', { token: kid });
  assert.equal(blocked.status, 403);
});

test('이장이 승인하면 바로 활동할 수 있다', async () => {
  const members = await api('/api/members', { token: dad });
  const target = members.body.find((m) => m.name === '아들');
  const { status } = await api(`/api/members/${target.id}/approve`, { method: 'POST', token: dad });
  assert.equal(status, 200);
  const home = await api('/api/home', { token: kid });
  assert.equal(home.status, 200);
  assert.equal(home.body.villageName, '포근마을');
});

test('구성원은 이장 전용 설정을 바꿀 수 없다', async () => {
  const { status } = await api('/api/settings', { method: 'PATCH', token: kid, body: { motto: '내 맘대로' } });
  assert.equal(status, 403);
  const ok = await api('/api/settings', { method: 'PATCH', token: dad, body: { motto: '사이좋게 지내자' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.motto, '사이좋게 지내자');
});

test('게시글과 댓글이 저장되고 작성자가 기록된다', async () => {
  const post = await api('/api/posts', {
    method: 'POST', token: kid,
    body: { category: 'request', title: '우유가 떨어졌어요', body: '학교 가기 전에 마실 우유가 없어요!', pinned: true },
  });
  assert.equal(post.status, 201);
  assert.equal(post.body.author.name, '아들');
  assert.equal(post.body.pinned, true);

  const comment = await api(`/api/posts/${post.body.id}/comments`, {
    method: 'POST', token: dad, body: { body: '아빠가 퇴근길에 사 올게!' },
  });
  assert.equal(comment.status, 201);

  const detail = await api(`/api/posts/${post.body.id}`, { token: kid });
  assert.equal(detail.body.comments.length, 1);
  assert.equal(detail.body.comments[0].author.name, '아빠');

  // 남의 글은 지울 수 없다
  const other = await api('/api/posts', { method: 'POST', token: dad, body: { body: '아빠 글' } });
  const denied = await api(`/api/posts/${other.body.id}`, { method: 'DELETE', token: kid });
  assert.equal(denied.status, 403);
});

test('재고를 다 쓰면 장보기 퀘스트가 자동으로 올라온다', async () => {
  const item = await api('/api/items', {
    method: 'POST', token: dad,
    body: { name: '우유', category: 'fridge', quantity: 1, unit: '팩', location: '냉장고 문쪽', expiresAt: '2030-01-01', lowThreshold: 1 },
  });
  assert.equal(item.status, 201);

  const used = await api(`/api/items/${item.body.id}/consume`, { method: 'POST', token: kid, body: { amount: 1 } });
  assert.equal(used.body.item.quantity, 0);
  assert.ok(used.body.questCreated, '퀘스트가 자동 생성되어야 한다');

  const quests = await api('/api/quests?status=open', { token: kid });
  const quest = quests.body.find((q) => q.name === '우유');
  assert.ok(quest);

  const done = await api(`/api/quests/${quest.id}/complete`, {
    method: 'POST', token: kid, body: { restock: { quantity: 2 } },
  });
  assert.equal(done.body.quest.status, 'done');
  assert.equal(done.body.quest.doneBy.name, '아들');

  const items = await api('/api/items', { token: dad });
  assert.equal(items.body.find((i) => i.name === '우유').quantity, 2);
});

test('식단을 등록하면 덮어쓰기되고 추천 메뉴가 나온다', async () => {
  await api('/api/items', { method: 'POST', token: dad, body: { name: '김치', quantity: 1, unit: '포기' } });
  await api('/api/items', { method: 'POST', token: dad, body: { name: '계란', quantity: 10, unit: '개' } });
  await api('/api/items', { method: 'POST', token: dad, body: { name: '밥', quantity: 3, unit: '공기' } });

  const first = await api('/api/meals', { method: 'PUT', token: dad, body: { slot: 'dinner', menu: '라면' } });
  assert.equal(first.body.menu, '라면');
  const second = await api('/api/meals', { method: 'PUT', token: kid, body: { slot: 'dinner', menu: '김치볶음밥' } });
  assert.equal(second.body.menu, '김치볶음밥');

  const day = await api('/api/meals', { token: kid });
  assert.equal(day.body.meals.dinner.menu, '김치볶음밥');
  assert.equal(day.body.meals.breakfast, null);

  const sug = await api('/api/meals/suggestions?slot=dinner', { token: kid });
  assert.ok(sug.body.suggestions.length > 0);
  assert.ok(sug.body.suggestions.some((s) => s.name === '김치볶음밥'));
});

test('마을 활동 기록이 쌓인다', async () => {
  const { body } = await api('/api/activity?limit=50', { token: kid });
  const summaries = body.map((a) => a.summary).join('\n');
  assert.match(summaries, /아들님이 '우유'을\(를\) 사 왔어요/);
  assert.match(summaries, /저녁 메뉴를 '김치볶음밥'/);
  assert.match(summaries, /창고에 우유 1팩을\(를\) 넣었어요/);
});

test('대시보드가 필요한 정보를 한 번에 돌려준다', async () => {
  const { body } = await api('/api/home', { token: dad });
  assert.equal(body.motto, '사이좋게 지내자');
  assert.equal(body.posts.length, 2);
  assert.equal(body.posts[0].pinned, true, '고정 글이 맨 위');
  assert.equal(body.meals.dinner.menu, '김치볶음밥');
  assert.ok(body.activity.length > 0);
  assert.ok(body.members.length === 2);
});

test('지도 키가 없으면 안내 상태로 응답한다', async () => {
  const { body } = await api('/api/map/config', { token: dad });
  assert.equal(body.mapEnabled, false);
  assert.equal(body.searchEnabled, false);
  const nearby = await api('/api/map/restaurants', { token: dad });
  assert.equal(nearby.status, 400); // 주소 미등록
});

test('로그아웃하면 토큰이 무효가 된다', async () => {
  const login = await api('/api/auth/login', { method: 'POST', body: { name: '아빠', inviteCode: 'TESTCODE' } });
  const temp = login.body.token;
  assert.equal((await api('/api/auth/me', { token: temp })).status, 200);
  await api('/api/auth/logout', { method: 'POST', token: temp });
  assert.equal((await api('/api/auth/me', { token: temp })).status, 401);
});
