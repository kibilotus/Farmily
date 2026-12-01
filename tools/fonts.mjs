#!/usr/bin/env node
/**
 * 폰트 자체 호스팅 스크립트.
 * CDN 없이도 동작하도록 npm 패키지의 woff2 를 web/public/fonts 로 복사합니다.
 *  - Galmuri (픽셀 한글 폰트, SIL OFL)  : 제목 · 버튼 · 간판
 *  - Pretendard (둥근 고딕, SIL OFL)    : 본문 가독성
 */
import { cpSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'web/public/fonts');
const GALMURI = resolve(ROOT, 'node_modules/galmuri/dist');
const PRETENDARD = resolve(ROOT, 'node_modules/pretendard/dist/web/variable');

if (!existsSync(GALMURI) || !existsSync(PRETENDARD)) {
  console.error('폰트 패키지를 찾을 수 없어요. 먼저 `npm install` 을 실행해주세요.');
  process.exit(1);
}

mkdirSync(resolve(OUT, 'galmuri'), { recursive: true });
for (const file of ['Galmuri11.woff2', 'Galmuri11-Bold.woff2', 'Galmuri14.woff2']) {
  copyFileSync(resolve(GALMURI, file), resolve(OUT, 'galmuri', file));
}
copyFileSync(resolve(ROOT, 'node_modules/galmuri/ofl.md'), resolve(OUT, 'galmuri', 'OFL.md'));

mkdirSync(resolve(OUT, 'pretendard'), { recursive: true });
copyFileSync(
  resolve(PRETENDARD, 'pretendardvariable-dynamic-subset.css'),
  resolve(OUT, 'pretendard', 'pretendardvariable-dynamic-subset.css'),
);
cpSync(resolve(PRETENDARD, 'woff2-dynamic-subset'), resolve(OUT, 'pretendard', 'woff2-dynamic-subset'), { recursive: true });
copyFileSync(resolve(ROOT, 'node_modules/pretendard/README.md'), resolve(OUT, 'pretendard', 'README.md'));

console.log('🔤 폰트 복사 완료 (Galmuri · Pretendard, SIL OFL)');
