import { useCallback, useEffect, useState } from 'react';
import { parseTimer, pauseTimer, resumeTimer, startTimer, type TimerState } from '../lib/timer';
import { todayKST } from '../lib/date';

const KEY = 'studylog.timer.v1';

function load(): TimerState | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parseTimer(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

/** 타이머 상태(localStorage 영속) + 실행 중일 때 1초마다 갱신되는 현재 시각 */
export function useTimer() {
  const [state, setState] = useState<TimerState | null>(load);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (state) localStorage.setItem(KEY, JSON.stringify(state));
    else localStorage.removeItem(KEY);
  }, [state]);

  const running = state?.runningSince != null;
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [running]);

  const start = useCallback((subjectId: string) => {
    setNow(Date.now());
    setState(startTimer(subjectId, todayKST(), Date.now()));
  }, []);
  const pause = useCallback(() => setState((s) => (s ? pauseTimer(s, Date.now()) : s)), []);
  const resume = useCallback(() => setState((s) => (s ? resumeTimer(s, Date.now()) : s)), []);
  const reset = useCallback(() => setState(null), []);

  return { state, now, running, start, pause, resume, reset };
}
