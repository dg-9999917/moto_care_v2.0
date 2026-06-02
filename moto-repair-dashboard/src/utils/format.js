// ── 전화번호 ────────────────────────────────────────────────────────
// 숫자만 뽑아 000-0000-0000 형태로 포맷 (11자리 기준)
export function fmtPhone(raw) {
  const d = String(raw || '').replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 7) return `${d.slice(0, 3)}-${d.slice(3)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}

// input onChange용 — 숫자만 뽑아 즉시 포맷
export function onPhoneChange(raw) {
  return fmtPhone(raw.replace(/\D/g, ''));
}

// 유효성: 하이픈 제거 후 11자리 여부
export function isValidPhone(val) {
  return String(val || '').replace(/\D/g, '').length === 11;
}

// ── 숫자 (비용·주행거리) ────────────────────────────────────────────
// 정수에 천 단위 콤마 (표시용). 빈 값이면 빈 문자열 반환
export function fmtNum(val) {
  if (val === '' || val == null) return '';
  const n = parseInt(String(val).replace(/,/g, ''), 10);
  if (isNaN(n) || n < 0) return '';
  return n.toLocaleString('ko-KR');
}

// input onChange용 — 숫자 외 문자 제거 후 콤마 포맷
export function onNumChange(raw) {
  const digits = String(raw).replace(/[^\d]/g, '');
  if (digits === '') return '';
  return parseInt(digits, 10).toLocaleString('ko-KR');
}

// 콤마 제거 → 정수 변환 (저장/전송용). 빈 값이면 undefined
export function parseNum(val) {
  if (val === '' || val == null) return undefined;
  const n = parseInt(String(val).replace(/,/g, ''), 10);
  return isNaN(n) ? undefined : n;
}
