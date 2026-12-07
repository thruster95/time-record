import type { AppData, DeletedMark, StudyRecord, Subject } from '../types';

/**
 * 기기 간 동기화용 순수 로직 (네트워크 없음).
 * 항목/기록을 "id + 수정시각 + 삭제여부"를 가진 SyncItem으로 보고,
 * 같은 id는 수정시각이 더 최근인 쪽이 이기는(last-write-wins) 방식으로 병합한다.
 */
export type SyncKind = 'subject' | 'record';

export interface SyncItem {
  id: string;
  kind: SyncKind;
  /** 수정(또는 삭제) 시각, epoch ms */
  at: number;
  deleted: boolean;
  data: Subject | StudyRecord | null;
}

const ms = (iso: string | undefined): number => {
  const t = Date.parse(iso ?? '');
  return Number.isNaN(t) ? 0 : t;
};

/** b가 a보다 "더 새로운" 버전인가 (같은 시각이면 삭제가 이긴다) */
function isNewer(b: SyncItem, a: SyncItem): boolean {
  return b.at > a.at || (b.at === a.at && b.deleted && !a.deleted);
}

export function toItems(data: AppData): SyncItem[] {
  const map = new Map<string, SyncItem>();
  const put = (item: SyncItem) => {
    const cur = map.get(item.id);
    if (!cur || isNewer(item, cur)) map.set(item.id, item);
  };
  for (const s of data.subjects) {
    put({ id: s.id, kind: 'subject', at: ms(s.updatedAt ?? s.createdAt), deleted: false, data: s });
  }
  for (const r of data.records) put({ id: r.id, kind: 'record', at: ms(r.updatedAt), deleted: false, data: r });
  for (const d of data.deleted ?? []) put({ id: d.id, kind: d.kind, at: ms(d.at), deleted: true, data: null });
  return [...map.values()];
}

/** base 데이터에 원격 항목을 병합한 새 데이터를 반환. 변화가 없으면 base 그대로. */
export function mergeIntoData(base: AppData, remote: SyncItem[], now: number): AppData {
  const map = new Map(toItems(base).map((i) => [i.id, i]));
  let changed = false;
  for (const r of remote) {
    const cur = map.get(r.id);
    if (!cur || isNewer(r, cur)) {
      map.set(r.id, r);
      changed = true;
    }
  }

  const items = [...map.values()];
  const subjects = items
    .filter((i) => !i.deleted && i.kind === 'subject')
    .map((i) => i.data as Subject)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const subjectIds = new Set(subjects.map((s) => s.id));

  const records: StudyRecord[] = [];
  const deleted: DeletedMark[] = items
    .filter((i) => i.deleted)
    .map((i) => ({ id: i.id, kind: i.kind, at: new Date(i.at).toISOString() }));
  for (const i of items) {
    if (i.deleted || i.kind !== 'record') continue;
    const rec = i.data as StudyRecord;
    if (subjectIds.has(rec.subjectId)) records.push(rec);
    else {
      // 항목이 삭제된 뒤 다른 기기에서 추가된 기록 → 함께 삭제 처리
      deleted.push({ id: rec.id, kind: 'record', at: new Date(now).toISOString() });
      changed = true;
    }
  }

  if (!changed) return base;
  return { version: 1, subjects, records, ...(deleted.length ? { deleted } : {}) };
}

/** 원격보다 로컬이 더 새로운(또는 원격에 없는) 항목 = 업로드 대상 */
export function itemsToPush(data: AppData, remote: SyncItem[]): SyncItem[] {
  const remoteMap = new Map(remote.map((r) => [r.id, r]));
  return toItems(data).filter((l) => {
    const r = remoteMap.get(l.id);
    return !r || isNewer(l, r);
  });
}

/** 설치 직후의 기본 데이터(국어/수학/영어, 기록 없음)인가 */
export function isPristine(data: AppData): boolean {
  const defaults = ['국어', '수학', '영어'];
  return (
    data.records.length === 0 &&
    !(data.deleted?.length) &&
    data.subjects.length === 3 &&
    data.subjects.every((s, i) => s.name === defaults[i] && !s.initialMinutes)
  );
}
