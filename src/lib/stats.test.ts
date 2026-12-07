import { describe, expect, it } from 'vitest';
import type { StudyRecord, Subject } from '../types';
import {
  buildSeries, computeStreaks, cumulativeSeries, heatLevel, periodTotals, subjectShares, summarizeRange, totalInitialMinutes,
} from './stats';
import { parseBackup, sanitizeAppData } from './backup';
import { recordsToCsv } from './csv';

let n = 0;
const rec = (date: string, minutes: number, subjectId = 'a'): StudyRecord => ({
  id: `r${n++}`, date, subjectId, minutes, memo: '', createdAt: '', updatedAt: '',
});
const subjects: Subject[] = [
  { id: 'a', name: '수학', color: '#16a34a', createdAt: '' },
  { id: 'b', name: '영어', color: '#2563eb', createdAt: '' },
];

describe('periodTotals', () => {
  // 오늘 = 2026-03-04(수). 주: 3/2~3/8, 월: 3월, 연: 2026
  const records = [
    rec('2026-03-04', 60),
    rec('2026-03-04', 30),
    rec('2026-03-02', 10), // 이번 주 월요일
    rec('2026-03-01', 20), // 지난 주 일요일 (이번 달)
    rec('2026-02-28', 40), // 지난 달
    rec('2025-12-31', 50), // 작년
    rec('2026-03-08', 5), // 이번 주 일요일(미래지만 범위 포함)
  ];
  it('경계 포함 집계', () => {
    const t = periodTotals(records, '2026-03-04');
    expect(t.today).toBe(90);
    expect(t.week).toBe(90 + 10 + 5);
    expect(t.month).toBe(90 + 10 + 20 + 5);
    expect(t.year).toBe(90 + 10 + 20 + 40 + 5);
    expect(t.all).toBe(215);
  });
  it('연초/월말 경계: 12/31 vs 1/1', () => {
    const r = [rec('2026-12-31', 10), rec('2027-01-01', 20)];
    expect(periodTotals(r, '2026-12-31').year).toBe(10);
    expect(periodTotals(r, '2027-01-01').year).toBe(20);
    expect(periodTotals(r, '2027-01-01').week).toBe(30); // 12/28~1/3 주
  });
});

describe('buildSeries', () => {
  const records = [rec('2026-03-01', 30), rec('2026-03-02', 60, 'b'), rec('2026-03-02', 15), rec('2026-04-15', 100)];
  it('일 단위 빈 날 0 채움', () => {
    const s = buildSeries(records, '2026-02-28', '2026-03-03', 'day');
    expect(s.map((p) => p.total)).toEqual([0, 30, 75, 0]);
    expect(s[2].bySubject).toEqual({ b: 60, a: 15 });
  });
  it('주 단위는 월요일 시작, 범위 시작이 주중이어도 해당 주 전체 집계 포함', () => {
    const s = buildSeries(records, '2026-03-01', '2026-03-08', 'week');
    expect(s.map((p) => p.key)).toEqual(['2026-02-23', '2026-03-02']);
    // 범위(3/1~) 안의 기록만 포함
    expect(s.map((p) => p.total)).toEqual([30, 75]);
  });
  it('월/연 단위', () => {
    const m = buildSeries(records, '2026-02-10', '2026-04-30', 'month');
    expect(m.map((p) => [p.key, p.total])).toEqual([['2026-02-01', 0], ['2026-03-01', 105], ['2026-04-01', 100]]);
    const y = buildSeries([...records, rec('2025-06-01', 7)], '2025-01-01', '2026-12-31', 'year');
    expect(y.map((p) => [p.key, p.total])).toEqual([['2025-01-01', 7], ['2026-01-01', 205]]);
  });
  it('누적', () => {
    const s = buildSeries(records, '2026-03-01', '2026-03-03', 'day');
    expect(cumulativeSeries(s).map((p) => p.cumulative)).toEqual([30, 105, 105]);
  });
  it('from > to 는 빈 배열', () => {
    expect(buildSeries(records, '2026-03-05', '2026-03-01', 'day')).toEqual([]);
  });
});

describe('computeStreaks', () => {
  it('오늘 기록이 있으면 오늘부터 센다', () => {
    expect(computeStreaks(['2026-03-02', '2026-03-03', '2026-03-04'], '2026-03-04')).toEqual({ current: 3, longest: 3 });
  });
  it('오늘 미기록이면 어제까지의 연속 유지', () => {
    expect(computeStreaks(['2026-03-02', '2026-03-03'], '2026-03-04').current).toBe(2);
  });
  it('이틀 이상 비면 현재 연속 0, 최장은 유지', () => {
    expect(computeStreaks(['2026-03-01', '2026-03-02', '2026-03-03'], '2026-03-05')).toEqual({ current: 0, longest: 3 });
  });
  it('월/연 경계 연속 및 중복 날짜', () => {
    const d = ['2026-12-30', '2026-12-31', '2026-12-31', '2027-01-01', '2027-01-03'];
    expect(computeStreaks(d, '2027-01-03')).toEqual({ current: 1, longest: 3 });
  });
  it('빈 입력', () => {
    expect(computeStreaks([], '2026-03-04')).toEqual({ current: 0, longest: 0 });
  });
});

describe('summarizeRange', () => {
  it('미래 일자는 평균 분모에서 제외', () => {
    const r = [rec('2026-03-01', 60), rec('2026-03-03', 120)];
    const s = summarizeRange(r, '2026-03-01', '2026-03-31', '2026-03-04');
    expect(s).toMatchObject({ total: 180, studyDays: 2, elapsedDays: 4, avgPerDay: 45, avgPerStudyDay: 90 });
  });
});

describe('misc', () => {
  it('subjectShares', () => {
    const s = subjectShares([rec('2026-03-01', 30), rec('2026-03-01', 90, 'b')], subjects);
    expect(s.map((x) => [x.subject.id, x.minutes, x.ratio])).toEqual([['b', 90, 0.75], ['a', 30, 0.25]]);
  });
  it('subjectShares: 시작 전 누적 포함', () => {
    const subs = [{ ...subjects[0], initialMinutes: 100 }, subjects[1]];
    const s = subjectShares([rec('2026-03-01', 100, 'b')], subs, true);
    expect(s.map((x) => [x.subject.id, x.minutes, x.ratio])).toEqual([['a', 100, 0.5], ['b', 100, 0.5]]);
    expect(totalInitialMinutes(subs)).toBe(100);
    expect(subjectShares([], subs).length).toBe(0);
  });
  it('backup: initialMinutes 보존', () => {
    const d = sanitizeAppData({ subjects: [{ ...subjects[0], initialMinutes: 90 }], records: [] });
    expect(d.subjects[0].initialMinutes).toBe(90);
  });
  it('heatLevel', () => {
    expect([0, 1, 59, 60, 179, 180, 359, 360].map(heatLevel)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });
  it('csv: 이스케이프와 BOM', () => {
    const csv = recordsToCsv([{ ...rec('2026-03-01', 90), memo: '인용 "따옴표", 쉼표\n줄바꿈' }], subjects);
    expect(csv.startsWith('﻿날짜,항목,총 분,시간,분,메모')).toBe(true);
    expect(csv).toContain('2026-03-01,수학,90,1,30,"인용 ""따옴표"", 쉼표\n줄바꿈"');
    expect(recordsToCsv([{ ...rec('2026-03-01', 5), memo: '=1+1' }], subjects)).toContain("'=1+1");
  });
  it('backup: 왕복 및 잘못된 데이터 정제', () => {
    const data = { version: 1 as const, subjects, records: [rec('2026-03-01', 30)] };
    expect(parseBackup(JSON.stringify(data))).toEqual(data);
    const dirty = sanitizeAppData({
      subjects,
      records: [rec('2026-02-30', 10), rec('2026-03-01', 0), rec('2026-03-01', 10, 'zzz'), rec('2026-03-01', 10.4)],
    });
    expect(dirty.records).toHaveLength(1);
    expect(dirty.records[0].minutes).toBe(10);
    expect(() => parseBackup('not json')).toThrow();
    expect(() => parseBackup('{"a":1}')).toThrow();
  });
});

describe('cumulativeSeries base', () => {
  it('시작값(시작 전 누적 + 기간 이전 기록)에서 이어서 누적', () => {
    const s = buildSeries([rec('2026-03-01', 30), rec('2026-03-02', 60)], '2026-03-01', '2026-03-03', 'day');
    expect(cumulativeSeries(s, 500).map((p) => p.cumulative)).toEqual([530, 590, 590]);
  });
});
