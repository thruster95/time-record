import type { StudyRecord, Subject } from '../types';

function cell(v: string | number): string {
  let s = String(v);
  // 스프레드시트 수식 주입 방지
  if (/^[=+\-@\t\r]/.test(s) && typeof v === 'string') s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** 엑셀 호환을 위해 UTF-8 BOM 포함 */
export function recordsToCsv(records: StudyRecord[], subjects: Subject[]): string {
  const names = new Map(subjects.map((s) => [s.id, s.name]));
  const rows = [...records]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((r) =>
      [
        r.date,
        names.get(r.subjectId) ?? '(삭제된 항목)',
        r.minutes,
        Math.floor(r.minutes / 60),
        r.minutes % 60,
        r.memo,
      ]
        .map(cell)
        .join(','),
    );
  return '﻿' + ['날짜,항목,총 분,시간,분,메모', ...rows].join('\r\n') + '\r\n';
}
