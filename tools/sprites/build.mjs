#!/usr/bin/env node
// 문자 그리드 → SVG 픽셀 아트 생성기
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PALETTE } from './palette.mjs';
import { SIZE, SPRITES, VILLAGER, VILLAGER_HAT, CHARACTERS } from './sprites.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../..');
const OUT_DIRS = [resolve(ROOT, 'web/public/sprites')];

/** 행 길이/개수를 size 에 맞춰 투명으로 채운다 */
function normalize(rows, size = SIZE) {
  const out = rows.slice(0, size).map((r) => r.padEnd(size, '.').slice(0, size));
  while (out.length < size) out.push('.'.repeat(size));
  return out;
}

/** 같은 색이 가로로 이어지면 하나의 rect 로 합쳐 파일 크기를 줄인다 */
function toSvg(rows, colors, size = SIZE) {
  const grid = normalize(rows, size);
  const parts = [];
  for (let y = 0; y < size; y += 1) {
    let x = 0;
    while (x < size) {
      const ch = grid[y][x];
      if (ch === '.') { x += 1; continue; }
      const color = colors[ch];
      if (!color) throw new Error(`알 수 없는 팔레트 문자 '${ch}' (y=${y}, x=${x})`);
      let run = 1;
      while (x + run < size && grid[y][x + run] === ch) run += 1;
      parts.push(`<rect x="${x}" y="${y}" width="${run}" height="1" fill="${color}"/>`);
      x += run;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 4}" height="${size * 4}" shape-rendering="crispEdges">${parts.join('')}</svg>\n`;
}

function write(name, svg) {
  for (const dir of OUT_DIRS) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(resolve(dir, `${name}.svg`), svg);
  }
}

const manifest = { items: [], characters: [] };

for (const [name, rows] of Object.entries(SPRITES)) {
  write(name, toSvg(rows, PALETTE));
  manifest.items.push(name);
}

for (const c of CHARACTERS) {
  const colors = { ...PALETTE, H: c.hair, X: c.shirt, Z: c.shade, A: c.hat ?? '#000000' };
  const rows = c.hat ? VILLAGER_HAT : VILLAGER;
  write(`char_${c.id}`, toSvg(rows, colors));
  manifest.characters.push({ id: c.id, label: c.label, shirt: c.shirt, file: `char_${c.id}.svg` });
}

// ── README/빈 화면용 합성 장면 ───────────────────────────────
function place(rows, colors, ox, oy, scale = 1, size = SIZE) {
  const grid = normalize(rows, size);
  const parts = [];
  for (let y = 0; y < size; y += 1) {
    let x = 0;
    while (x < size) {
      const ch = grid[y][x];
      if (ch === '.') { x += 1; continue; }
      let run = 1;
      while (x + run < size && grid[y][x + run] === ch) run += 1;
      parts.push(`<rect x="${ox + x * scale}" y="${oy + y * scale}" width="${run * scale}" height="${scale}" fill="${colors[ch]}"/>`);
      x += run;
    }
  }
  return parts.join('');
}

function scene(width, height, body, sky = '#bfe3f5') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width * 2}" height="${height * 2}" shape-rendering="crispEdges"><rect width="${width}" height="${height}" fill="${sky}"/>${body}</svg>\n`;
}

// 배너: 하늘 + 잔디 + 집 + 나무 + 울타리 + 꽃
{
  const W = 240, H = 90;
  let body = `<rect y="58" width="${W}" height="${H - 58}" fill="#9fd27f"/><rect y="58" width="${W}" height="2" fill="#6fa75c"/>`;
  body += `<circle cx="206" cy="18" r="9" fill="#f7e9a8"/>`;
  for (let i = 0; i < 4; i += 1) body += place(SPRITES.tree, PALETTE, 4 + i * 54, 26, 2);
  body += place(SPRITES.house, PALETTE, 92, 22, 3);
  for (let i = 0; i < 8; i += 1) body += place(SPRITES.fence, PALETTE, i * 30, 62, 2);
  body += place(SPRITES.flower, PALETTE, 20, 72, 1);
  body += place(SPRITES.flower, PALETTE, 212, 70, 1);
  body += place(SPRITES.carrot, PALETTE, 62, 72, 1);
  write('banner', scene(W, H, body));
}

// 빈 상태 일러스트: 텅 빈 나무 상자
{
  const W = 64, H = 48;
  let body = `<rect y="34" width="${W}" height="${H - 34}" fill="#9fd27f"/>`;
  body += place(SPRITES.crate, PALETTE, 16, 10, 2);
  body += place(SPRITES.flower, PALETTE, 4, 30, 1);
  body += place(SPRITES.seedling, PALETTE, 46, 30, 1);
  write('empty_crate', scene(W, H, body, '#eef7e4'));
}

// 빈 상태 일러스트: 편지 없는 우편함
{
  const W = 64, H = 48;
  let body = `<rect y="34" width="${W}" height="${H - 34}" fill="#9fd27f"/>`;
  body += place(SPRITES.mailbox, PALETTE, 16, 8, 2);
  body += place(SPRITES.flower, PALETTE, 48, 28, 1);
  write('empty_mailbox', scene(W, H, body, '#eef7e4'));
}

// 빈 상태 일러스트: 빈 접시
{
  const W = 64, H = 48;
  let body = `<rect y="34" width="${W}" height="${H - 34}" fill="#d8b483"/>`;
  body += place(SPRITES.plate, PALETTE, 16, 12, 2);
  write('empty_plate', scene(W, H, body, '#f7efdc'));
}


// ── README 용 스프라이트 시트 / 팔레트 ──────────────────
{
  const names = Object.keys(SPRITES).filter((n) => !n.endsWith('_tile'));
  const cols = 8;
  const cell = 26;
  const rows = Math.ceil((names.length + CHARACTERS.length) / cols);
  const W = cols * cell + 8;
  const H = rows * cell + 8;
  let body = '';
  const all = [
    ...names.map((n) => ({ rows: SPRITES[n], colors: PALETTE })),
    ...CHARACTERS.map((c) => ({
      rows: c.hat ? VILLAGER_HAT : VILLAGER,
      colors: { ...PALETTE, H: c.hair, X: c.shirt, Z: c.shade, A: c.hat ?? '#000000' },
    })),
  ];
  all.forEach((sprite, index) => {
    const x = 4 + (index % cols) * cell + 5;
    const y = 4 + Math.floor(index / cols) * cell + 5;
    body += place(sprite.rows, sprite.colors, x, y, 1);
  });
  write('sheet', scene(W, H, body, '#f6ecd6'));
}

{
  const entries = Object.entries(PALETTE);
  const cols = 8;
  const cell = 18;
  const rows = Math.ceil(entries.length / cols);
  const W = cols * cell + 4;
  const H = rows * cell + 4;
  let body = '';
  entries.forEach(([, color], index) => {
    const x = 2 + (index % cols) * cell;
    const y = 2 + Math.floor(index / cols) * cell;
    body += `<rect x="${x}" y="${y}" width="${cell - 2}" height="${cell - 2}" fill="${color}" stroke="#2a2118" stroke-width="1"/>`;
  });
  write('palette', scene(W, H, body, '#f6ecd6'));
}

writeFileSync(resolve(ROOT, 'web/src/sprites.generated.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`🌾 스프라이트 ${manifest.items.length}개 + 캐릭터 ${manifest.characters.length}종 생성 완료`);
