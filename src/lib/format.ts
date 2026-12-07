/** 분 → "2시간 30분" / "45분" / "0분" */
export function formatDuration(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}분`;
  if (m === 0) return `${h}시간`;
  return `${h}시간 ${m}분`;
}

/** 분 → "2h30m" (달력 셀 등 좁은 공간용) */
export function formatCompact(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h${m}m`;
}

/** 분 → 소수 시간 (그래프 축용) */
export function toHours(minutes: number): number {
  return Math.round((minutes / 60) * 100) / 100;
}

export function formatPercent(ratio: number): string {
  if (!isFinite(ratio)) return '0%';
  const p = ratio * 100;
  return `${p >= 10 || p === 0 ? Math.round(p) : p.toFixed(1)}%`;
}

export function splitMinutes(minutes: number): { hours: number; mins: number } {
  return { hours: Math.floor(minutes / 60), mins: minutes % 60 };
}
