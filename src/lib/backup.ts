import type { AppData, DeletedMark, StudyRecord, Subject } from '../types';
import { isValidYmd } from './date';
import { newId } from './id';

const HEX = /^#[0-9a-fA-F]{6}$/;

export function serializeBackup(data: AppData): string {
  return JSON.stringify(
    { version: 1, subjects: data.subjects, records: data.records, exportedAt: new Date().toISOString() },
    null,
    2,
  );
}

/**
 * 백업 JSON을 검증/정제한다. 잘못된 형식이면 Error를 던진다.
 * 존재하지 않는 항목을 참조하는 기록은 제외한다.
 */
export function parseBackup(text: string): AppData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('JSON 형식이 올바르지 않습니다.');
  }
  return sanitizeAppData(raw);
}

export function sanitizeAppData(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') throw new Error('백업 파일 형식이 올바르지 않습니다.');
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.subjects) || !Array.isArray(obj.records)) {
    throw new Error('항목 또는 기록 데이터가 없습니다.');
  }
  const now = new Date().toISOString();

  const subjects: Subject[] = [];
  const ids = new Set<string>();
  for (const s of obj.subjects as Record<string, unknown>[]) {
    if (!s || typeof s.id !== 'string' || typeof s.name !== 'string' || !s.name.trim()) continue;
    if (ids.has(s.id)) continue;
    ids.add(s.id);
    subjects.push({
      id: s.id,
      name: s.name.trim().slice(0, 40),
      color: typeof s.color === 'string' && HEX.test(s.color) ? s.color : '#16a34a',
      createdAt: typeof s.createdAt === 'string' ? s.createdAt : now,
      ...(typeof s.updatedAt === 'string' ? { updatedAt: s.updatedAt } : {}),
      ...(Number(s.initialMinutes) > 0 ? { initialMinutes: Math.round(Number(s.initialMinutes)) } : {}),
    });
  }

  const records: StudyRecord[] = [];
  const recordIds = new Set<string>();
  for (const r of obj.records as Record<string, unknown>[]) {
    if (!r || !isValidYmd(r.date) || typeof r.subjectId !== 'string' || !ids.has(r.subjectId)) continue;
    const minutes = Number(r.minutes);
    if (!Number.isFinite(minutes) || minutes <= 0) continue;
    let id = typeof r.id === 'string' && r.id ? r.id : newId();
    if (recordIds.has(id)) id = newId();
    recordIds.add(id);
    records.push({
      id,
      date: r.date,
      subjectId: r.subjectId,
      minutes: Math.round(minutes),
      memo: typeof r.memo === 'string' ? r.memo : '',
      createdAt: typeof r.createdAt === 'string' ? r.createdAt : now,
      updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : now,
    });
  }
  const deleted: DeletedMark[] = [];
  if (Array.isArray(obj.deleted)) {
    for (const d of obj.deleted as Record<string, unknown>[]) {
      if (d && typeof d.id === 'string' && (d.kind === 'subject' || d.kind === 'record') && typeof d.at === 'string') {
        deleted.push({ id: d.id, kind: d.kind, at: d.at });
      }
    }
  }
  return { version: 1, subjects, records, ...(deleted.length ? { deleted } : {}) };
}
