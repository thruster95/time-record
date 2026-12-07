import { describe, expect, it } from 'vitest';
import {
  elapsedMs, elapsedToMinutes, formatClock, parseTimer, pauseTimer, resumeTimer, startTimer,
} from './timer';

describe('timer', () => {
  it('실행/일시정지/재개 시 경과 시간 누적', () => {
    let s = startTimer('a', '2026-03-01', 1_000);
    expect(elapsedMs(s, 61_000)).toBe(60_000);
    s = pauseTimer(s, 61_000);
    expect(elapsedMs(s, 999_999)).toBe(60_000); // 정지 중에는 흐르지 않음
    s = resumeTimer(s, 100_000);
    expect(elapsedMs(s, 130_000)).toBe(90_000);
  });
  it('중복 호출은 상태를 바꾸지 않음', () => {
    const s = startTimer('a', '2026-03-01', 0);
    expect(resumeTimer(s, 5)).toBe(s);
    const p = pauseTimer(s, 10);
    expect(pauseTimer(p, 20)).toBe(p);
  });
  it('시계가 뒤로 가도 음수가 되지 않음', () => {
    expect(elapsedMs(startTimer('a', '2026-03-01', 5_000), 1_000)).toBe(0);
  });
  it('분 변환: 반올림, 최소 1분, 최대 24시간', () => {
    expect(elapsedToMinutes(0)).toBe(0);
    expect(elapsedToMinutes(10_000)).toBe(1);
    expect(elapsedToMinutes(89_000)).toBe(1);
    expect(elapsedToMinutes(90_000)).toBe(2);
    expect(elapsedToMinutes(3_600_000)).toBe(60);
    expect(elapsedToMinutes(30 * 3_600_000)).toBe(1440);
  });
  it('시계 표시', () => {
    expect(formatClock(0)).toBe('00:00:00');
    expect(formatClock(12_345_000)).toBe('03:25:45');
    expect(formatClock(-5)).toBe('00:00:00');
  });
  it('저장값 검증', () => {
    expect(parseTimer({ subjectId: 'a', startedDate: '2026-03-01', accumulatedMs: 5, runningSince: null })).not.toBeNull();
    expect(parseTimer({ subjectId: 'a', startedDate: '2026-03-01', accumulatedMs: -1, runningSince: null })).toBeNull();
    expect(parseTimer('x')).toBeNull();
  });
});
