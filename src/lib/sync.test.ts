import { describe, expect, it } from 'vitest';
import type { AppData, StudyRecord, Subject } from '../types';
import { isPristine, itemsToPush, mergeIntoData, toItems, type SyncItem } from './sync';

const t = (s: string) => `2026-03-01T${s}.000Z`;
const subj = (id: string, at = t('09:00:00')): Subject => ({ id, name: id, color: '#16a34a', createdAt: at, updatedAt: at });
const rec = (id: string, subjectId: string, minutes: number, at = t('09:00:00')): StudyRecord => ({
  id, date: '2026-03-01', subjectId, minutes, memo: '', createdAt: at, updatedAt: at,
});
const data = (subjects: Subject[], records: StudyRecord[], deleted: AppData['deleted'] = []): AppData => ({
  version: 1, subjects, records, ...(deleted.length ? { deleted } : {}),
});
const NOW = Date.parse(t('12:00:00'));

describe('mergeIntoData', () => {
  it('원격에만 있는 항목을 가져온다', () => {
    const remote = toItems(data([subj('a')], [rec('r1', 'a', 30)]));
    const merged = mergeIntoData(data([], []), remote, NOW);
    expect(merged.subjects.map((s) => s.id)).toEqual(['a']);
    expect(merged.records.map((r) => r.id)).toEqual(['r1']);
  });

  it('같은 기록은 더 나중에 수정한 쪽이 이긴다', () => {
    const local = data([subj('a')], [rec('r1', 'a', 30, t('10:00:00'))]);
    const older = toItems(data([subj('a')], [rec('r1', 'a', 99, t('09:30:00'))]));
    const newer = toItems(data([subj('a')], [rec('r1', 'a', 45, t('11:00:00'))]));
    expect(mergeIntoData(local, older, NOW)).toBe(local); // 변화 없으면 같은 참조
    expect(mergeIntoData(local, newer, NOW).records[0].minutes).toBe(45);
  });

  it('원격 삭제가 더 최근이면 로컬 기록을 지운다', () => {
    const local = data([subj('a')], [rec('r1', 'a', 30, t('10:00:00'))]);
    const remote: SyncItem[] = [{ id: 'r1', kind: 'record', at: Date.parse(t('11:00:00')), deleted: true, data: null }];
    const merged = mergeIntoData(local, remote, NOW);
    expect(merged.records).toHaveLength(0);
    expect(merged.deleted?.map((d) => d.id)).toEqual(['r1']);
  });

  it('삭제 후 다른 기기에서 더 나중에 수정했다면 살아난다', () => {
    const local = data([subj('a')], [], [{ id: 'r1', kind: 'record', at: t('10:00:00') }]);
    const remote = toItems(data([subj('a')], [rec('r1', 'a', 20, t('11:00:00'))]));
    expect(mergeIntoData(local, remote, NOW).records.map((r) => r.id)).toEqual(['r1']);
  });

  it('삭제된 항목을 참조하는 기록은 함께 삭제 처리', () => {
    const local = data([], [], [{ id: 'a', kind: 'subject', at: t('11:00:00') }]);
    const remote = toItems(data([subj('a', t('08:00:00'))], [rec('r1', 'a', 30, t('10:00:00'))]));
    const merged = mergeIntoData(local, remote, NOW);
    expect(merged.subjects).toHaveLength(0);
    expect(merged.records).toHaveLength(0);
    expect(merged.deleted?.map((d) => d.id).sort()).toEqual(['a', 'r1']);
  });

  it('두 기기에서 각각 추가한 기록은 모두 남는다', () => {
    const local = data([subj('a')], [rec('r1', 'a', 30)]);
    const remote = toItems(data([subj('a')], [rec('r2', 'a', 60)]));
    expect(mergeIntoData(local, remote, NOW).records.map((r) => r.id).sort()).toEqual(['r1', 'r2']);
  });
});

describe('itemsToPush', () => {
  it('원격에 없거나 더 최근인 로컬 항목만 올린다', () => {
    const local = data([subj('a')], [rec('r1', 'a', 30, t('10:00:00')), rec('r2', 'a', 5, t('10:00:00')), rec('r3', 'a', 7, t('10:00:00'))]);
    const remote = toItems(data([subj('a')], [rec('r1', 'a', 30, t('10:00:00')), rec('r2', 'a', 1, t('09:00:00'))]));
    expect(itemsToPush(local, remote).map((i) => i.id).sort()).toEqual(['r2', 'r3']);
  });
  it('병합 후에는 올릴 것이 없다 (수렴)', () => {
    const local = data([subj('a')], [rec('r1', 'a', 30, t('10:00:00'))], [{ id: 'r9', kind: 'record', at: t('10:30:00') }]);
    const remote = toItems(data([subj('a')], [rec('r1', 'a', 31, t('11:00:00'))]));
    const merged = mergeIntoData(local, remote, NOW);
    expect(itemsToPush(merged, [...remote, ...toItems(local).filter((i) => i.id === 'r9')])).toEqual([]);
  });
});

describe('isPristine', () => {
  const mk = (names: string[]) => data(names.map((n) => subj(n)).map((s) => ({ ...s, name: s.id })), []);
  it('기본 3항목+기록 없음만 true', () => {
    expect(isPristine(mk(['국어', '수학', '영어']))).toBe(true);
    expect(isPristine(mk(['국어', '수학']))).toBe(false);
    expect(isPristine(data(mk(['국어', '수학', '영어']).subjects, [rec('r', '국어', 5)]))).toBe(false);
  });
});
