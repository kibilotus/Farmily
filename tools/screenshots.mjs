#!/usr/bin/env node
/**
 * README 용 모바일 스크린샷 찍기 (개발용)
 *   node tools/screenshots.mjs [서버주소] [입장코드] [이름]
 * Playwright 가 설치되어 있어야 합니다. (npm i -D playwright)
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
for (const candidate of ['playwright', 'playwright-core', '/opt/node-tools/node_modules/playwright']) {
  try { ({ chromium } = require(candidate)); break; } catch { /* 다음 후보 */ }
}
if (!chromium) {
  console.error('Playwright 를 찾을 수 없어요. `npm i -D playwright` 후 다시 실행해주세요.');
  process.exit(1);
}

const BASE = process.argv[2] || 'http://localhost:4000';
const CODE = process.argv[3] || 'FARM25';
const NAME = process.argv[4] || '아빠';
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../docs/images');
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  locale: 'ko-KR',
  timezoneId: 'Asia/Seoul',
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
const shot = async (name) => {
  await page.waitForTimeout(700);
  await page.screenshot({ path: resolve(OUT, `${name}.png`) });
  console.log(`📸 ${name}.png`);
};

// 1. 마을 입장 화면
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.getByRole('button', { name: new RegExp(NAME) }).first().click().catch(() => {});
await page.getByPlaceholder('예) ABC123').fill(CODE);
await shot('01-enter');

// 2. 마을 회관
await page.getByRole('button', { name: /마을 입장하기/ }).click();
await page.waitForSelector('.wood-sign__text', { timeout: 10000 });
await shot('02-hall');

// 3. 오늘의 밥상 시트
await page.getByRole('button', { name: /저녁/ }).first().click();
await shot('03-meal-sheet');
await page.getByRole('button', { name: '닫기' }).click();

// 4. 맛집 탐방
await page.getByRole('link', { name: /맛집 탐방/ }).click();
await shot('04-food');

// 5. 우리 집 창고
await page.getByRole('link', { name: /우리 집 창고/ }).click();
await page.waitForSelector('.chips');
await shot('05-storage');

// 6. 장보기 퀘스트 게시판
await page.getByRole('button', { name: /장보기 퀘스트/ }).click();
await shot('06-quests');

// 7. 주민 게시판
await page.getByRole('link', { name: /주민 게시판/ }).click();
await page.waitForSelector('.note');
await shot('07-board');

// 8. 게시글 상세 (댓글)
await page.locator('.note').first().click();
await shot('08-post');
await page.getByRole('button', { name: '닫기' }).click();

// 9. 마을 관리소
await page.getByRole('link', { name: /마을 관리소/ }).click();
await page.waitForSelector('.panel');
await shot('09-office');

await browser.close();
console.log('\n✅ 스크린샷을 docs/images 에 저장했어요.');
