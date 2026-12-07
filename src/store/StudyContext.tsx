import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import type { AppData, DeletedMark, RecordInput, StudyRecord, Subject } from '../types';
import { newId } from '../lib/id';
import { mergeIntoData, type SyncItem } from '../lib/sync';
import { studyRepository } from '../storage/localStorageRepository';
import type { StudyRepository } from '../storage/repository';

export const DEFAULT_COLORS = [
  '#16a34a', '#2563eb', '#9333ea', '#ea580c', '#db2777', '#0891b2', '#ca8a04', '#64748b',
];

const EMPTY_DATA: AppData = { version: 1, subjects: [], records: [] };

interface State {
  ready: boolean;
  data: AppData;
}

type Action =
  | { type: 'loaded'; data: AppData }
  | { type: 'replace'; data: AppData; now: string }
  | { type: 'applySync'; items: SyncItem[]; base?: AppData; now: number }
  | { type: 'addSubject'; subject: Subject }
  | { type: 'updateSubject'; id: string; name: string; color: string; initialMinutes: number; now: string }
  | { type: 'deleteSubject'; id: string; now: string }
  | { type: 'addRecord'; record: StudyRecord }
  | { type: 'updateRecord'; id: string; input: RecordInput; now: string }
  | { type: 'deleteRecord'; id: string; now: string };

/** 삭제 표식 목록에 추가 (같은 id가 이미 있으면 교체) */
function withMarks(prev: DeletedMark[] | undefined, marks: DeletedMark[]): DeletedMark[] {
  const ids = new Set(marks.map((m) => m.id));
  return [...(prev ?? []).filter((m) => !ids.has(m.id)), ...marks];
}

function reducer(state: State, action: Action): State {
  const { data } = state;
  switch (action.type) {
    case 'loaded':
      return { ready: true, data: action.data };
    case 'replace': {
      // 백업 복원/초기화: 새 데이터 전체를 "지금" 수정된 것으로 보고, 사라진 항목은 삭제 표식을 남긴다.
      const subjects = action.data.subjects.map((s) => ({ ...s, updatedAt: action.now }));
      const records = action.data.records.map((r) => ({ ...r, updatedAt: action.now }));
      const keep = new Set([...subjects.map((s) => s.id), ...records.map((r) => r.id)]);
      const marks: DeletedMark[] = [
        ...data.subjects.filter((s) => !keep.has(s.id)).map((s) => ({ id: s.id, kind: 'subject' as const, at: action.now })),
        ...data.records.filter((r) => !keep.has(r.id)).map((r) => ({ id: r.id, kind: 'record' as const, at: action.now })),
      ];
      const deleted = withMarks((data.deleted ?? []).filter((m) => !keep.has(m.id)), marks);
      return { ...state, data: { version: 1, subjects, records, ...(deleted.length ? { deleted } : {}) } };
    }
    case 'applySync': {
      const merged = mergeIntoData(action.base ?? data, action.items, action.now);
      return merged === data ? state : { ...state, data: merged };
    }
    case 'addSubject':
      return { ...state, data: { ...data, subjects: [...data.subjects, action.subject] } };
    case 'updateSubject':
      return {
        ...state,
        data: {
          ...data,
          subjects: data.subjects.map((s) =>
            s.id === action.id
              ? { ...s, name: action.name, color: action.color, initialMinutes: action.initialMinutes, updatedAt: action.now }
              : s,
          ),
        },
      };
    case 'deleteSubject': {
      const gone = data.records.filter((r) => r.subjectId === action.id);
      const marks: DeletedMark[] = [
        { id: action.id, kind: 'subject', at: action.now },
        ...gone.map((r) => ({ id: r.id, kind: 'record' as const, at: action.now })),
      ];
      return {
        ...state,
        data: {
          ...data,
          subjects: data.subjects.filter((s) => s.id !== action.id),
          records: data.records.filter((r) => r.subjectId !== action.id),
          deleted: withMarks(data.deleted, marks),
        },
      };
    }
    case 'addRecord':
      return { ...state, data: { ...data, records: [...data.records, action.record] } };
    case 'updateRecord':
      return {
        ...state,
        data: {
          ...data,
          records: data.records.map((r) =>
            r.id === action.id ? { ...r, ...action.input, updatedAt: action.now } : r,
          ),
        },
      };
    case 'deleteRecord':
      return {
        ...state,
        data: {
          ...data,
          records: data.records.filter((r) => r.id !== action.id),
          deleted: withMarks(data.deleted, [{ id: action.id, kind: 'record', at: action.now }]),
        },
      };
  }
}

export function createDefaultData(): AppData {
  const now = new Date().toISOString();
  const names = ['국어', '수학', '영어'];
  return {
    version: 1,
    subjects: names.map((name, i) => ({
      id: newId(), name, color: DEFAULT_COLORS[i], createdAt: now, updatedAt: now,
    })),
    records: [],
  };
}

interface StudyContextValue {
  ready: boolean;
  data: AppData;
  subjects: Subject[];
  records: StudyRecord[];
  subjectMap: Map<string, Subject>;
  addSubject: (name: string, color: string, initialMinutes?: number) => void;
  updateSubject: (id: string, name: string, color: string, initialMinutes?: number) => void;
  deleteSubject: (id: string) => void;
  addRecord: (input: RecordInput) => void;
  updateRecord: (id: string, input: RecordInput) => void;
  deleteRecord: (id: string) => void;
  replaceAll: (data: AppData) => void;
  resetAll: () => void;
  /** 클라우드 동기화: 원격 항목을 병합한다. base를 주면 현재 데이터 대신 base에 병합한다. */
  applySync: (items: SyncItem[], base?: AppData) => void;
}

const StudyContext = createContext<StudyContextValue | null>(null);

export function StudyProvider({
  children,
  repository = studyRepository,
}: {
  children: ReactNode;
  repository?: StudyRepository;
}) {
  const [state, dispatch] = useReducer(reducer, { ready: false, data: EMPTY_DATA });
  const loadedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    repository.load().then((data) => {
      if (!cancelled) {
        loadedRef.current = true;
        dispatch({ type: 'loaded', data: data ?? createDefaultData() });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [repository]);

  // 로드 완료 후 변경될 때마다 저장
  useEffect(() => {
    if (state.ready && loadedRef.current) void repository.save(state.data);
  }, [state.ready, state.data, repository]);

  const addSubject = useCallback((name: string, color: string, initialMinutes = 0) => {
    const now = new Date().toISOString();
    dispatch({
      type: 'addSubject',
      subject: { id: newId(), name: name.trim(), color, initialMinutes, createdAt: now, updatedAt: now },
    });
  }, []);
  const updateSubject = useCallback(
    (id: string, name: string, color: string, initialMinutes = 0) =>
      dispatch({ type: 'updateSubject', id, name: name.trim(), color, initialMinutes, now: new Date().toISOString() }),
    [],
  );
  const deleteSubject = useCallback(
    (id: string) => dispatch({ type: 'deleteSubject', id, now: new Date().toISOString() }),
    [],
  );
  const addRecord = useCallback((input: RecordInput) => {
    const now = new Date().toISOString();
    dispatch({ type: 'addRecord', record: { id: newId(), ...input, createdAt: now, updatedAt: now } });
  }, []);
  const updateRecord = useCallback(
    (id: string, input: RecordInput) => dispatch({ type: 'updateRecord', id, input, now: new Date().toISOString() }),
    [],
  );
  const deleteRecord = useCallback(
    (id: string) => dispatch({ type: 'deleteRecord', id, now: new Date().toISOString() }),
    [],
  );
  const replaceAll = useCallback(
    (data: AppData) => dispatch({ type: 'replace', data, now: new Date().toISOString() }),
    [],
  );
  const resetAll = useCallback(
    () => dispatch({ type: 'replace', data: EMPTY_DATA, now: new Date().toISOString() }),
    [],
  );
  const applySync = useCallback(
    (items: SyncItem[], base?: AppData) => dispatch({ type: 'applySync', items, base, now: Date.now() }),
    [],
  );

  const value = useMemo<StudyContextValue>(
    () => ({
      ready: state.ready,
      data: state.data,
      subjects: state.data.subjects,
      records: state.data.records,
      subjectMap: new Map(state.data.subjects.map((s) => [s.id, s])),
      addSubject, updateSubject, deleteSubject, addRecord, updateRecord, deleteRecord,
      replaceAll, resetAll, applySync,
    }),
    [state, addSubject, updateSubject, deleteSubject, addRecord, updateRecord, deleteRecord, replaceAll, resetAll, applySync],
  );

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used within StudyProvider');
  return ctx;
}
