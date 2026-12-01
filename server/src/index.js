import express from 'express';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

import { openDatabase, seedDefaults, setSetting, getSetting } from './db.js';
import { addClient, heartbeat, clientCount } from './sse.js';
import { readToken, memberFromToken } from './lib/auth.js';
import { HttpError } from './lib/http.js';

import authRoutes from './routes/auth.js';
import memberRoutes from './routes/members.js';
import settingsRoutes from './routes/settings.js';
import postRoutes, { commentsRouter } from './routes/posts.js';
import mealRoutes from './routes/meals.js';
import itemRoutes from './routes/items.js';
import questRoutes from './routes/quests.js';
import activityRoutes from './routes/activity.js';
import placeRoutes from './routes/places.js';
import mapRoutes from './routes/map.js';
import homeRoutes from './routes/home.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../..');
dotenv.config({ path: resolve(ROOT, '.env') });

const PORT = Number(process.env.PORT || 4000);
const DB_FILE = process.env.DATABASE_FILE || resolve(ROOT, 'data/farmily.sqlite');

export function createApp(dbFile = DB_FILE) {
  const db = openDatabase(dbFile);
  seedDefaults(db, process.env);

  const app = express();
  app.set('trust proxy', Number(process.env.TRUST_PROXY || 0));
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));

  app.use((req, res, next) => {
    req.db = db;
    req.setSetting = (key, value, by) => setSetting(db, key, value, by);
    next();
  });

  // API 응답은 캐시하지 않는다 (가족끼리 항상 최신 정보를 보도록)
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    res.set('X-Content-Type-Options', 'nosniff');
    next();
  });

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, uptime: Math.round(process.uptime()), connections: clientCount() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/home', homeRoutes);
  app.use('/api/members', memberRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/posts', postRoutes);
  app.use('/api/comments', commentsRouter);
  app.use('/api/meals', mealRoutes);
  app.use('/api/items', itemRoutes);
  app.use('/api/quests', questRoutes);
  app.use('/api/activity', activityRoutes);
  app.use('/api/places', placeRoutes);
  app.use('/api/map', mapRoutes);

  /** 실시간 동기화 (Server-Sent Events) */
  app.get('/api/stream', (req, res) => {
    const member = memberFromToken(db, readToken(req));
    if (!member) return res.status(401).json({ error: '마을 입장이 필요해요.' });
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no', // nginx 버퍼링 방지
    });
    const remove = addClient(res, member);
    req.on('close', remove);
  });

  // 빌드된 프론트엔드 서빙 (운영 모드)
  const dist = resolve(ROOT, 'web/dist');
  if (existsSync(dist)) {
    app.use(express.static(dist, { maxAge: '1h', index: false }));
    app.get(/^(?!\/api\/).*/, (req, res) => res.sendFile(resolve(dist, 'index.html')));
  }

  app.use('/api', (req, res) => res.status(404).json({ error: '없는 길이에요.' }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    const status = err instanceof HttpError ? err.status : 500;
    if (status >= 500) console.error('[farmily]', err);
    res.status(status).json({
      error: status >= 500 ? '마을에 문제가 생겼어요. 잠시 뒤 다시 시도해주세요.' : err.message,
      code: err.code ?? null,
    });
  });

  return { app, db };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const { app, db } = createApp();
  const server = createServer(app);
  setInterval(heartbeat, 25_000).unref();
  server.listen(PORT, () => {
    const code = getSetting(db, 'invite_code', '');
    console.log('🌾 우리들의 작은 시골마을 서버가 열렸어요');
    console.log(`   주소: http://localhost:${PORT}`);
    console.log(`   DB  : ${DB_FILE}`);
    console.log(`   마을 입장 코드: ${code}`);
    if (!process.env.KAKAO_JS_KEY) console.log('   (참고) KAKAO_JS_KEY 가 없어 맛집 지도는 안내 화면으로 표시됩니다.');
  });
  const bye = () => { server.close(); db.close(); process.exit(0); };
  process.on('SIGINT', bye);
  process.on('SIGTERM', bye);
}
