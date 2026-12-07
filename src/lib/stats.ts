import type { DateStr, Granularity, StudyRecord, Subject } from '../types';
import {
  addDays,
  addMonths,
  diffDays,
  eachDay,
  endOfMonth,
  endOfWeek,
  endOfYear,
  inRange,
  monthKey,
  parseYmd,
  startOfMonth,
  startOfWeek,
  startOfYear,
  toDayNum,
} from './date';

export const sumMinutes = (records: StudyRecord[]): number => records.reduce((s, r) => s + r.minutes, 0);

export function filterRecords(
  records: StudyRecord[],
  opts: { from?: DateStr; to?: DateStr; subjectId?: string | null } = {},
): StudyRecord[] {
  const { from, to, subjectId } = opts;
  return records.filter(
    (r) => (!from || r.date >= from) && (!to || r.date <= to) && (!subjectId || r.subjectId === subjectId),
  );
}

export const sumRange = (records: StudyRecord[], from: DateStr, to: DateStr): number =>
  sumMinutes(filterRecords(records, { from, to }));

/** 홈 대시보드 기간 합계 */
export function periodTotals(records: StudyRecord[], today: DateStr) {
  return {
    today: sumRange(records, today, today),
    week: sumRange(records, startOfWeek(today), endOfWeek(today)),
    month: sumRange(records, startOfMonth(today), endOfMonth(today)),
    year: sumRange(records, startOfYear(today), endOfYear(today)),
    all: sumMinutes(records),
  };
}

export interface SubjectShare {
  subject: Subject;
  minutes: number;
  ratio: number;
}

/** 항목별 합계/비중 (분 내림차순, 0분 항목 제외) */
export function subjectShares(
  records: StudyRecord[],
  subjects: Subject[],
  includeInitial = false,
): SubjectShare[] {
  const byId = new Map<string, number>();
  for (const r of records) byId.set(r.subjectId, (byId.get(r.subjectId) ?? 0) + r.minutes);
  if (includeInitial) for (const s of subjects) byId.set(s.id, (byId.get(s.id) ?? 0) + (s.initialMinutes ?? 0));
  const total = [...byId.entries()].reduce((a, [id, v]) => a + (subjects.some((s) => s.id === id) ? v : 0), 0);
  return subjects
    .map((subject) => {
      const minutes = byId.get(subject.id) ?? 0;
      return { subject, minutes, ratio: total > 0 ? minutes / total : 0 };
    })
    .filter((s) => s.minutes > 0)
    .sort((a, b) => b.minutes - a.minutes);
}

/** 시작 전 누적 공부시간 합계 */
export const totalInitialMinutes = (subjects: Subject[]): number =>
  subjects.reduce((a, s) => a + (s.initialMinutes ?? 0), 0);

/** 날짜 → 총 분 */
export function dailyTotals(records: StudyRecord[]): Map<DateStr, number> {
  const map = new Map<DateStr, number>();
  for (const r of records) map.set(r.date, (map.get(r.date) ?? 0) + r.minutes);
  return map;
}

/** 날짜가 속한 버킷의 시작일 (일: 그날, 주: 월요일, 월: 1일, 연: 1/1) */
export function bucketStart(date: DateStr, g: Granularity): DateStr {
  switch (g) {
    case 'day':
      return date;
    case 'week':
      return startOfWeek(date);
    case 'month':
      return startOfMonth(date);
    case 'year':
      return startOfYear(date);
  }
}

function nextBucketStart(start: DateStr, g: Granularity): DateStr {
  switch (g) {
    case 'day':
      return addDays(start, 1);
    case 'week':
      return addDays(start, 7);
    case 'month':
      return addMonths(start, 1);
    case 'year':
      return `${String(parseYmd(start).y + 1).padStart(4, '0')}-01-01`;
  }
}

export function bucketLabel(start: DateStr, g: Granularity): string {
  const { y, m, d } = parseYmd(start);
  switch (g) {
    case 'day':
      return `${m}/${d}`;
    case 'week':
      return `${m}/${d}~`;
    case 'month':
      return `${String(y).slice(2)}.${String(m).padStart(2, '0')}`;
    case 'year':
      return `${y}`;
  }
}

export interface SeriesPoint {
  /** 버킷 시작일 */
  key: DateStr;
  label: string;
  total: number;
  /** subjectId → 분 */
  bySubject: Record<string, number>;
}

/** from~to를 단위별 버킷으로 나눠 합계를 구한다 (빈 구간은 0). */
export function buildSeries(
  records: StudyRecord[],
  from: DateStr,
  to: DateStr,
  g: Granularity,
): SeriesPoint[] {
  if (from > to) return [];
  const points = new Map<DateStr, SeriesPoint>();
  const order: DateStr[] = [];
  for (let s = bucketStart(from, g); s <= to; s = nextBucketStart(s, g)) {
    points.set(s, { key: s, label: bucketLabel(s, g), total: 0, bySubject: {} });
    order.push(s);
  }
  for (const r of records) {
    if (!inRange(r.date, from, to)) continue;
    const p = points.get(bucketStart(r.date, g));
    if (!p) continue;
    p.total += r.minutes;
    p.bySubject[r.subjectId] = (p.bySubject[r.subjectId] ?? 0) + r.minutes;
  }
  return order.map((k) => points.get(k)!);
}

/** base: 그래프 시작 시점까지의 누적(시작 전 누적 + 기간 이전 기록) */
export function cumulativeSeries(
  points: SeriesPoint[],
  base = 0,
): { key: DateStr; label: string; cumulative: number }[] {
  let acc = base;
  return points.map((p) => ({ key: p.key, label: p.label, cumulative: (acc += p.total) }));
}

export interface Streaks {
  current: number;
  longest: number;
}

/**
 * 연속 공부일수. 오늘 기록이 아직 없어도 어제까지 이어진 연속은 "현재 연속"으로 본다.
 */
export function computeStreaks(dates: Iterable<DateStr>, today: DateStr): Streaks {
  const nums = [...new Set(dates)].map(toDayNum).sort((a, b) => a - b);
  if (nums.length === 0) return { current: 0, longest: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < nums.length; i++) {
    run = nums[i] === nums[i - 1] + 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }

  const set = new Set(nums);
  const t = toDayNum(today);
  let cursor = set.has(t) ? t : t - 1;
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor--;
  }
  return { current, longest };
}

export interface RangeSummary {
  total: number;
  studyDays: number;
  /** 기간 내 전체 일수 (오늘 이후는 제외) */
  elapsedDays: number;
  avgPerDay: number;
  avgPerStudyDay: number;
}

export function summarizeRange(records: StudyRecord[], from: DateStr, to: DateStr, today: DateStr): RangeSummary {
  const inRangeRecords = filterRecords(records, { from, to });
  const total = sumMinutes(inRangeRecords);
  const studyDays = new Set(inRangeRecords.map((r) => r.date)).size;
  const effectiveTo = to > today ? today : to;
  const elapsedDays = effectiveTo < from ? 0 : diffDays(from, effectiveTo) + 1;
  return {
    total,
    studyDays,
    elapsedDays,
    avgPerDay: elapsedDays > 0 ? total / elapsedDays : 0,
    avgPerStudyDay: studyDays > 0 ? total / studyDays : 0,
  };
}

/** 히트맵 단계 0~4 (분 기준) */
export function heatLevel(minutes: number): 0 | 1 | 2 | 3 | 4 {
  if (minutes <= 0) return 0;
  if (minutes < 60) return 1;
  if (minutes < 180) return 2;
  if (minutes < 360) return 3;
  return 4;
}

export { eachDay, monthKey };
