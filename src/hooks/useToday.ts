import { useEffect, useState } from 'react';
import { todayKST } from '../lib/date';

/** 한국 시간 기준 오늘. 자정이 지나면 자동 갱신된다. */
export function useToday(): string {
  const [today, setToday] = useState(() => todayKST());
  useEffect(() => {
    const tick = () => setToday((prev) => {
      const next = todayKST();
      return next === prev ? prev : next;
    });
    const id = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return today;
}
