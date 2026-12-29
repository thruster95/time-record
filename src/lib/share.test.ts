import { describe, expect, it } from 'vitest';
import { diffDaily, summarizeDaily, type SharedSubject } from './share';

describe('diffDaily', () => {
  it('새 항목/바뀐 값은 올리고, 없어진 것은 지운다', () => {
    const local = new Map([['2026-03-01|a', 30], ['2026-03-02|a', 60], ['2026-03-02|b', 10]]);
    const remote = new Map([['2026-03-01|a', 30], ['2026-03-02|a', 45], ['2026-03-09|b', 5]]);
    const d = diffDaily(local, remote);
    expect(d.upserts).toEqual([
      { date: '2026-03-02', subjectId: 'a', minutes: 60 },
      { date: '2026-03-02', subjectId: 'b', minutes: 10 },
    ]);
    expect(d.deletes).toEqual([{ date: '2026-03-09', subjectId: 'b' }]);
  });
  it('0분이 된 항목은 지운다', () => {
    expect(diffDaily(new Map([['2026-03-01|a', 0]]), new Map([['2026-03-01|a', 20]]))).toEqual({
      upserts: [], deletes: [{ date: '2026-03-01', subjectId: 'a' }],
    });
  });
});

describe('summarizeDaily', () => {
  // 오늘 = 2026-03-04(수): 주 3/2~3/8, 월 3월, 연 2026
  const subjects: SharedSubject[] = [
    { id: 'a', name: '수학', color: '#f00', initialMinutes: 100 },
    { id: 'b', name: '영어', color: '#0f0', initialMinutes: 40 },
  ];
  const rows = [
    { date: '2026-03-04', subjectId: 'a', minutes: 40 },
    { date: '2026-03-04', subjectId: 'b', minutes: 20 },
    { date: '2026-03-03', subjectId: 'a', minutes: 30 },
    { date: '2026-03-01', subjectId: 'b', minutes: 20 },
    { date: '2025-12-31', subjectId: 'a', minutes: 50 },
  ];
  it('전체: 항목을 합쳐 기간별 합계와 누적', () => {
    const s = summarizeDaily(rows, subjects, '2026-03-04');
    expect(s).toMatchObject({ today: 60, week: 90, month: 110, year: 110, total: 140 + 160, studyDays: 4 });
  });
  it('항목 이름 필터: 그 항목만 집계', () => {
    const s = summarizeDaily(rows, subjects, '2026-03-04', '수학');
    expect(s).toMatchObject({ today: 40, week: 70, month: 70, total: 100 + 120, studyDays: 3 });
    expect(s.streak).toEqual({ current: 2, longest: 2 });
  });
  it('그 항목이 없는 사람은 0', () => {
    const s = summarizeDaily(rows, subjects, '2026-03-04', '국어');
    expect(s).toMatchObject({ today: 0, total: 0, studyDays: 0 });
  });
  it('최근 14일', () => {
    const s = summarizeDaily(rows, subjects, '2026-03-04');
    expect(s.recent).toHaveLength(14);
    expect(s.recent[13]).toBe(60);
    expect(s.recent[12]).toBe(30);
    expect(s.recent[10]).toBe(20);
  });
});
