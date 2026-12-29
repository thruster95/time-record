import type { DateStr } from '../types';
import { endOfWeek, startOfMonth, startOfWeek, startOfYear, addDays, endOfMonth, endOfYear } from './date';
import { computeStreaks, type Streaks } from './stats';

/** 공유용 일별 행 */
export interface DailyRow {
  date: DateStr;
  minutes: number;
}

/** 로컬 일별 합계와 원격 행을 비교해 올릴 것/지울 것을 계산 */
export function diffDaily(
  local: Map<DateStr, number>,
  remote: Map<DateStr, number>,
): { upserts: DailyRow[]; deletes: DateStr[] } {
  const upserts: DailyRow[] = [];
  for (const [date, minutes] of local) {
    if (minutes > 0 && remote.get(date) !== minutes) upserts.push({ date, minutes });
  }
  const deletes: DateStr[] = [];
  for (const date of remote.keys()) {
    if ((local.get(date) ?? 0) <= 0) deletes.push(date);
  }
  return { upserts, deletes };
}

export interface MemberSummary {
  today: number;
  week: number;
  month: number;
  year: number;
  /** 시작 전 누적 포함 전체 누적 */
  total: number;
  studyDays: number;
  streak: Streaks;
  /** 오늘 포함 최근 14일(오래된 날 → 오늘) 분 */
  recent: number[];
}

export function summarizeDaily(rows: DailyRow[], initialMinutes: number, today: DateStr): MemberSummary {
  const sum = (from: DateStr, to: DateStr) =>
    rows.reduce((a, r) => (r.date >= from && r.date <= to ? a + r.minutes : a), 0);
  const byDate = new Map(rows.map((r) => [r.date, r.minutes]));
  return {
    today: sum(today, today),
    week: sum(startOfWeek(today), endOfWeek(today)),
    month: sum(startOfMonth(today), endOfMonth(today)),
    year: sum(startOfYear(today), endOfYear(today)),
    total: initialMinutes + rows.reduce((a, r) => a + r.minutes, 0),
    studyDays: rows.filter((r) => r.minutes > 0).length,
    streak: computeStreaks(rows.filter((r) => r.minutes > 0).map((r) => r.date), today),
    recent: Array.from({ length: 14 }, (_, i) => byDate.get(addDays(today, i - 13)) ?? 0),
  };
}
