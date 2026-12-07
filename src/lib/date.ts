import type { DateStr } from '../types';

/**
 * 날짜 유틸. 모든 날짜는 'YYYY-MM-DD' 문자열이며, 연산은 UTC 일수(day number)로 수행하므로
 * 실행 환경의 타임존/DST에 영향받지 않는다. "오늘"만 한국 시간(UTC+9)으로 계산한다.
 */
const DAY_MS = 86_400_000;
const KST_OFFSET_MS = 9 * 3_600_000;

const pad = (n: number, len = 2) => String(n).padStart(len, '0');

export function formatYmd(y: number, m: number, d: number): DateStr {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

export function parseYmd(s: DateStr): { y: number; m: number; d: number } {
  const [y, m, d] = s.split('-').map(Number);
  return { y, m, d };
}

export function isValidYmd(s: unknown): s is DateStr {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const { y, m, d } = parseYmd(s);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** 1970-01-01 기준 일수 */
export function toDayNum(s: DateStr): number {
  const { y, m, d } = parseYmd(s);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function fromDayNum(n: number): DateStr {
  const dt = new Date(n * DAY_MS);
  return formatYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** 한국 시간 기준 오늘 날짜 */
export function todayKST(now: Date = new Date()): DateStr {
  return fromDayNum(Math.floor((now.getTime() + KST_OFFSET_MS) / DAY_MS));
}

export function addDays(s: DateStr, n: number): DateStr {
  return fromDayNum(toDayNum(s) + n);
}

/** b - a (일) */
export function diffDays(a: DateStr, b: DateStr): number {
  return toDayNum(b) - toDayNum(a);
}

/** 월요일=0 … 일요일=6 */
export function weekdayMon0(s: DateStr): number {
  // 1970-01-01은 목요일(월=0 기준 3)
  return (((toDayNum(s) + 3) % 7) + 7) % 7;
}

export const startOfWeek = (s: DateStr): DateStr => addDays(s, -weekdayMon0(s));
export const endOfWeek = (s: DateStr): DateStr => addDays(startOfWeek(s), 6);

export function startOfMonth(s: DateStr): DateStr {
  const { y, m } = parseYmd(s);
  return formatYmd(y, m, 1);
}
export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
export function endOfMonth(s: DateStr): DateStr {
  const { y, m } = parseYmd(s);
  return formatYmd(y, m, daysInMonth(y, m));
}
export const startOfYear = (s: DateStr): DateStr => `${pad(parseYmd(s).y, 4)}-01-01`;
export const endOfYear = (s: DateStr): DateStr => `${pad(parseYmd(s).y, 4)}-12-31`;

/** 월 단위 이동. 항상 해당 월의 1일을 반환한다. */
export function addMonths(s: DateStr, n: number): DateStr {
  const { y, m } = parseYmd(s);
  const idx = y * 12 + (m - 1) + n;
  return formatYmd(Math.floor(idx / 12), (((idx % 12) + 12) % 12) + 1, 1);
}

export function addYears(s: DateStr, n: number): DateStr {
  const { y, m, d } = parseYmd(s);
  return formatYmd(y + n, m, Math.min(d, daysInMonth(y + n, m)));
}

export function monthKey(s: DateStr): string {
  return s.slice(0, 7);
}

/** from~to(포함) 날짜 목록 */
export function eachDay(from: DateStr, to: DateStr): DateStr[] {
  const out: DateStr[] = [];
  for (let n = toDayNum(from), end = toDayNum(to); n <= end; n++) out.push(fromDayNum(n));
  return out;
}

export function inRange(s: DateStr, from: DateStr, to: DateStr): boolean {
  return s >= from && s <= to; // 고정폭 문자열이라 사전순 비교 가능
}

const WEEKDAYS_KO = ['월', '화', '수', '목', '금', '토', '일'];
export const WEEKDAY_LABELS = WEEKDAYS_KO;

/** 예: 2026년 3월 5일 (목) */
export function formatKoreanDate(s: DateStr): string {
  const { y, m, d } = parseYmd(s);
  return `${y}년 ${m}월 ${d}일 (${WEEKDAYS_KO[weekdayMon0(s)]})`;
}
