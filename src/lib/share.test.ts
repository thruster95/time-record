import { describe, expect, it } from 'vitest';
import { diffDaily, summarizeDaily } from './share';

describe('diffDaily', () => {
  it('새 날/바뀐 날은 올리고, 없어진 날은 지운다', () => {
    const local = new Map([['2026-03-01', 30], ['2026-03-02', 60], ['2026-03-03', 10]]);
    const remote = new Map([['2026-03-01', 30], ['2026-03-02', 45], ['2026-03-09', 5]]);
    const d = diffDaily(local, remote);
    expect(d.upserts).toEqual([{ date: '2026-03-02', minutes: 60 }, { date: '2026-03-03', minutes: 10 }]);
    expect(d.deletes).toEqual(['2026-03-09']);
  });
  it('0분이 된 날은 지운다', () => {
    expect(diffDaily(new Map([['2026-03-01', 0]]), new Map([['2026-03-01', 20]]))).toEqual({
      upserts: [], deletes: ['2026-03-01'],
    });
  });
});

describe('summarizeDaily', () => {
  // 오늘 = 2026-03-04(수): 주 3/2~3/8, 월 3월, 연 2026
  const rows = [
    { date: '2026-03-04', minutes: 60 },
    { date: '2026-03-03', minutes: 30 },
    { date: '2026-03-01', minutes: 20 },
    { date: '2025-12-31', minutes: 50 },
  ];
  it('기간별 합계와 누적', () => {
    const s = summarizeDaily(rows, 100, '2026-03-04');
    expect(s).toMatchObject({ today: 60, week: 90, month: 110, year: 110, total: 260, studyDays: 4 });
  });
  it('연속일수와 최근 14일', () => {
    const s = summarizeDaily(rows, 0, '2026-03-04');
    expect(s.streak).toEqual({ current: 2, longest: 2 });
    expect(s.recent).toHaveLength(14);
    expect(s.recent[13]).toBe(60);
    expect(s.recent[12]).toBe(30);
    expect(s.recent[11]).toBe(0);
    expect(s.recent[10]).toBe(20);
  });
});
