import type { DateStr, StudyRecord } from '../types';
import { endOfWeek, startOfMonth, startOfWeek, startOfYear, addDays, endOfMonth, endOfYear } from './date';
import { computeStreaks, type Streaks } from './stats';

/** 공유용 일별·항목별 행 */
export interface DailyRow {
  date: DateStr;
  subjectId: string;
  minutes: number;
}

/** 공유용 공부 항목 */
export interface SharedSubject {
  id: string;
  name: string;
  color: string;
  initialMinutes: number;
}

export const dailyKey = (date: DateStr, subjectId: string) => `${date}|${subjectId}`;

/** 기록을 (날짜, 항목)별 합계로 */
export function dailyBySubject(records: StudyRecord[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const r of records) {
    const k = dailyKey(r.date, r.subjectId);
    map.set(k, (map.get(k) ?? 0) + r.minutes);
  }
  return map;
}

/** 로컬 합계와 원격 행을 비교해 올릴 것/지울 것을 계산 (키: 날짜|항목) */
export function diffDaily(
  local: Map<string, number>,
  remote: Map<string, number>,
): { upserts: DailyRow[]; deletes: { date: DateStr; subjectId: string }[] } {
  const split = (k: string) => {
    const i = k.indexOf('|');
    return { date: k.slice(0, i), subjectId: k.slice(i + 1) };
  };
  const upserts: DailyRow[] = [];
  for (const [k, minutes] of local) {
    if (minutes > 0 && remote.get(k) !== minutes) upserts.push({ ...split(k), minutes });
  }
  const deletes: { date: DateStr; subjectId: string }[] = [];
  for (const k of remote.keys()) {
    if ((local.get(k) ?? 0) <= 0) deletes.push(split(k));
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
  /** 항목별 이번 주·최근 14일 (그래프 색 구분용). 시간이 있는 항목만. */
  parts: { id: string; week: number; recent: number[] }[];
}

/** 항목 이름 필터('' = 전체)를 적용해 요약. 같은 이름의 항목은 합친다. */
export function summarizeDaily(
  rows: DailyRow[],
  subjects: SharedSubject[],
  today: DateStr,
  subjectName = '',
): MemberSummary {
  const ids = new Set(subjects.filter((s) => !subjectName || s.name === subjectName).map((s) => s.id));
  const initial = subjects.filter((s) => ids.has(s.id)).reduce((a, s) => a + s.initialMinutes, 0);
  const byDate = new Map<DateStr, number>();
  for (const r of rows) {
    if (subjectName && !ids.has(r.subjectId)) continue;
    byDate.set(r.date, (byDate.get(r.date) ?? 0) + r.minutes);
  }
  const days = [...byDate].filter(([, m]) => m > 0);
  const sum = (from: DateStr, to: DateStr) =>
    days.reduce((a, [d, m]) => (d >= from && d <= to ? a + m : a), 0);
  const w0 = startOfWeek(today);
  const w1 = endOfWeek(today);
  const parts = subjects
    .filter((s) => ids.has(s.id))
    .map((s) => {
      const per = new Map<DateStr, number>();
      for (const r of rows) if (r.subjectId === s.id) per.set(r.date, (per.get(r.date) ?? 0) + r.minutes);
      return {
        id: s.id,
        week: [...per].reduce((a, [d, m]) => (d >= w0 && d <= w1 ? a + m : a), 0),
        recent: Array.from({ length: 14 }, (_, i) => per.get(addDays(today, i - 13)) ?? 0),
      };
    })
    .filter((p) => p.week > 0 || p.recent.some((m) => m > 0));
  return {
    parts,
    today: sum(today, today),
    week: sum(startOfWeek(today), endOfWeek(today)),
    month: sum(startOfMonth(today), endOfMonth(today)),
    year: sum(startOfYear(today), endOfYear(today)),
    total: initial + days.reduce((a, [, m]) => a + m, 0),
    studyDays: days.length,
    streak: computeStreaks(days.map(([d]) => d), today),
    recent: Array.from({ length: 14 }, (_, i) => byDate.get(addDays(today, i - 13)) ?? 0),
  };
}
