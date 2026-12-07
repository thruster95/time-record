import type { DateStr } from '../types';

/**
 * 공부 타이머 상태. 경과 시간을 "누적 ms + 현재 구간 시작 시각"으로 저장하므로
 * 새로고침하거나 탭을 닫아도 시간이 계속 흐른 것으로 복원된다.
 */
export interface TimerState {
  subjectId: string;
  /** 타이머를 시작한 날짜(한국 시간). 기록 날짜로 사용 */
  startedDate: DateStr;
  accumulatedMs: number;
  /** 실행 중이면 현재 구간의 시작 시각(epoch ms), 일시정지면 null */
  runningSince: number | null;
}

export const MAX_RECORD_MINUTES = 24 * 60;

export function startTimer(subjectId: string, startedDate: DateStr, now: number): TimerState {
  return { subjectId, startedDate, accumulatedMs: 0, runningSince: now };
}

export function pauseTimer(s: TimerState, now: number): TimerState {
  return s.runningSince === null ? s : { ...s, accumulatedMs: elapsedMs(s, now), runningSince: null };
}

export function resumeTimer(s: TimerState, now: number): TimerState {
  return s.runningSince === null ? { ...s, runningSince: now } : s;
}

export function elapsedMs(s: TimerState, now: number): number {
  return s.accumulatedMs + (s.runningSince === null ? 0 : Math.max(0, now - s.runningSince));
}

/** 경과 시간 → 기록용 분. 반올림하되 시작했다면 최소 1분, 최대 24시간. */
export function elapsedToMinutes(ms: number): number {
  if (ms <= 0) return 0;
  return Math.min(MAX_RECORD_MINUTES, Math.max(1, Math.round(ms / 60_000)));
}

/** 12345000 → "03:25:45" */
export function formatClock(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(h)}:${p(m)}:${p(s)}`;
}

/** localStorage에서 읽은 값 검증 */
export function parseTimer(raw: unknown): TimerState | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (
    typeof o.subjectId !== 'string' ||
    typeof o.startedDate !== 'string' ||
    typeof o.accumulatedMs !== 'number' ||
    !Number.isFinite(o.accumulatedMs) ||
    o.accumulatedMs < 0 ||
    !(o.runningSince === null || (typeof o.runningSince === 'number' && Number.isFinite(o.runningSince)))
  ) {
    return null;
  }
  return {
    subjectId: o.subjectId,
    startedDate: o.startedDate,
    accumulatedMs: o.accumulatedMs,
    runningSince: o.runningSince as number | null,
  };
}
