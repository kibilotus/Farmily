import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { rmSync } from 'node:fs';
import { createApp } from '../src/index.js';

const DB = '/tmp/farmily-sse-test.sqlite';
let server; let base; let db; let token;

before(async () => {
  for (const suffix of ['', '-wal', '-shm']) rmSync(`${DB}${suffix}`, { force: true });
  process.env.VILLAGE_INVITE_CODE = 'SSECODE';
  const created = createApp(DB);
  db = created.db;
  server = createServer(created.app);
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
  const res = await fetch(`${base}/api/auth/setup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: '아빠' }),
  });
  token = (await res.json()).token;
});

after(() => { server?.close(); db?.close(); });

test('누군가 글을 올리면 다른 화면에 실시간으로 알림이 간다', async () => {
  const controller = new AbortController();
  const stream = await fetch(`${base}/api/stream?token=${token}`, { signal: controller.signal });
  assert.equal(stream.status, 200);
  assert.match(stream.headers.get('content-type') ?? '', /text\/event-stream/);

  const reader = stream.body.getReader();
  const decoder = new TextDecoder();

  const first = await reader.read();
  assert.match(decoder.decode(first.value), /event: hello/);

  // 다른 가족이 글을 올린 상황
  await fetch(`${base}/api/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ body: '실시간 알림 테스트' }),
  });

  let received = '';
  const deadline = Date.now() + 5000;
  while (!received.includes('event: changed') && Date.now() < deadline) {
    const { value, done } = await reader.read();
    if (done) break;
    received += decoder.decode(value);
  }
  controller.abort();

  assert.match(received, /event: changed/);
  assert.match(received, /"resource":"posts"/);
});

test('토큰 없이 스트림에 접속할 수 없다', async () => {
  const res = await fetch(`${base}/api/stream`);
  assert.equal(res.status, 401);
  await res.text();
});
