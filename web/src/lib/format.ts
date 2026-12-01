/** 날짜·시간 표기 도우미 (모두 한국 시간 기준) */
const KST = 'Asia/Seoul';

export const todayKST = () => new Date().toLocaleDateString('sv-SE', { timeZone: KST });

/** 'YYYY-MM-DD HH:mm:ss'(UTC) → Date */
function parse(value: string): Date {
  if (!value) return new Date(NaN);
  return new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
}

export function timeAgo(value: string): string {
  const date = parse(value);
  if (Number.isNaN(date.getTime())) return '';
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 60) return '방금';
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)}일 전`;
  return date.toLocaleDateString('ko-KR', { timeZone: KST, month: 'long', day: 'numeric' });
}

export function clockTime(value: string): string {
  const date = parse(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('ko-KR', { timeZone: KST, hour: '2-digit', minute: '2-digit' });
}

export function prettyDate(ymd: string): string {
  const date = new Date(`${ymd}T00:00:00+09:00`);
  if (Number.isNaN(date.getTime())) return ymd;
  return date.toLocaleDateString('ko-KR', { timeZone: KST, month: 'long', day: 'numeric', weekday: 'short' });
}

export function dDay(days: number | null): string {
  if (days === null) return '';
  if (days < 0) return `지남 ${Math.abs(days)}일`;
  if (days === 0) return '오늘까지';
  return `D-${days}`;
}

export const metersAway = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)}km` : `${m}m`);

/** 숫자 수량을 보기 좋게 (3 → 3, 1.5 → 1.5) */
export const qty = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
