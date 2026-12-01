/** 라우터에서 쓰는 작은 도우미들 */
export class HttpError extends Error {
  constructor(status, message, code = null) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const bad = (msg, code) => new HttpError(400, msg, code);
export const unauthorized = (msg = '마을 입장이 필요해요.') => new HttpError(401, msg);
export const forbidden = (msg = '권한이 없어요.') => new HttpError(403, msg);
export const notFound = (msg = '찾을 수 없어요.') => new HttpError(404, msg);

/** async 라우트 핸들러 래퍼 */
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function str(value, { field, max = 500, required = true, trim = true } = {}) {
  let v = value === null || value === undefined ? '' : String(value);
  if (trim) v = v.trim();
  if (!v) {
    if (required) throw bad(`${field} 값을 입력해주세요.`);
    return null;
  }
  if (v.length > max) throw bad(`${field}은(는) ${max}자 이내로 입력해주세요.`);
  return v;
}

export function num(value, { field, min = -Infinity, max = Infinity, fallback = null } = {}) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) throw bad(`${field}은(는) 숫자여야 해요.`);
  if (n < min || n > max) throw bad(`${field}은(는) ${min} ~ ${max} 사이여야 해요.`);
  return n;
}

export function oneOf(value, allowed, { field, fallback = undefined } = {}) {
  if ((value === null || value === undefined || value === '') && fallback !== undefined) return fallback;
  if (!allowed.includes(value)) throw bad(`${field} 값이 올바르지 않아요.`);
  return value;
}

/** YYYY-MM-DD */
export function dateStr(value, { field = '날짜', fallback = null } = {}) {
  if (!value) return fallback;
  const v = String(value).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw bad(`${field} 형식은 YYYY-MM-DD 여야 해요.`);
  return v;
}
