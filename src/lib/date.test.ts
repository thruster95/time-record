import { describe, expect, it } from 'vitest';
import {
  addDays, addMonths, diffDays, endOfMonth, endOfWeek, endOfYear, isValidYmd,
  startOfMonth, startOfWeek, startOfYear, todayKST, weekdayMon0, eachDay,
} from './date';

describe('todayKST', () => {
  it('UTC 14:59 은 같은 날, 15:00 부터 한국 다음 날', () => {
    expect(todayKST(new Date('2026-03-05T14:59:59Z'))).toBe('2026-03-05');
    expect(todayKST(new Date('2026-03-05T15:00:00Z'))).toBe('2026-03-06');
  });
  it('연말 경계', () => {
    expect(todayKST(new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01');
    expect(todayKST(new Date('2026-12-31T14:59:59Z'))).toBe('2026-12-31');
  });
});

describe('week (월~일)', () => {
  it('2026-03-01 은 일요일, 주 시작은 2/23(월)', () => {
    expect(weekdayMon0('2026-03-01')).toBe(6);
    expect(startOfWeek('2026-03-01')).toBe('2026-02-23');
    expect(endOfWeek('2026-03-01')).toBe('2026-03-01');
  });
  it('월요일은 자기 자신이 시작', () => {
    expect(startOfWeek('2026-03-02')).toBe('2026-03-02');
    expect(endOfWeek('2026-03-02')).toBe('2026-03-08');
  });
  it('연도를 걸치는 주', () => {
    expect(startOfWeek('2027-01-01')).toBe('2026-12-28');
    expect(endOfWeek('2026-12-28')).toBe('2027-01-03');
  });
});

describe('month/year', () => {
  it('윤년 2월', () => {
    expect(endOfMonth('2024-02-10')).toBe('2024-02-29');
    expect(endOfMonth('2026-02-10')).toBe('2026-02-28');
    expect(endOfMonth('2100-02-01')).toBe('2100-02-28');
  });
  it('월 이동은 항상 1일', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-01');
    expect(addMonths('2026-01-15', -1)).toBe('2025-12-01');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-01');
    expect(addMonths('2026-03-15', -15)).toBe('2024-12-01');
  });
  it('시작/끝', () => {
    expect(startOfMonth('2026-07-19')).toBe('2026-07-01');
    expect(startOfYear('2026-07-19')).toBe('2026-01-01');
    expect(endOfYear('2026-07-19')).toBe('2026-12-31');
  });
});

describe('day arithmetic', () => {
  it('addDays / diffDays', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(diffDays('2026-01-01', '2026-12-31')).toBe(364);
  });
  it('eachDay', () => {
    expect(eachDay('2026-02-27', '2026-03-02')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
  });
  it('isValidYmd', () => {
    expect(isValidYmd('2026-02-29')).toBe(false);
    expect(isValidYmd('2024-02-29')).toBe(true);
    expect(isValidYmd('2026-13-01')).toBe(false);
    expect(isValidYmd('abc')).toBe(false);
  });
});
