import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import type { AppData, RecordInput, StudyRecord, Subject } from '../types';
import { newId } from '../lib/id';
import { studyRepository } from '../storage/localStorageRepository';
import type { StudyRepository } from '../storage/repository';

export const DEFAULT_COLORS = [
  '#16a34a', '#2563eb', '#9333ea', '#ea580c', '#db2777', '#0891b2', '#ca8a04', '#64748b',
];

interface State {
  ready: boolean;
  data: AppData;
}

type Action =
  | { type: 'loaded'; data: AppData }
  | { type: 'replace'; data: AppData }
  | { type: 'addSubject'; subject: Subject }
  | { type: 'updateSubject'; id: string; name: string; color: string; initialMinutes: number }
  | { type: 'deleteSubject'; id: string }
  | { type: 'addRecord'; record: StudyRecord }
  | { type: 'updateRecord'; id: string; input: RecordInput; now: string }
  | { type: 'deleteRecord'; id: string };

function reducer(state: State, action: Action): State {
  const { data } = state;
  switch (action.type) {
    case 'loaded':
      return { ready: true, data: action.data };
    case 'replace':
      return { ...state, data: action.data };
    case 'addSubject':
      return { ...state, data: { ...data, subjects: [...data.subjects, action.subject] } };
    case 'updateSubject':
      return {
        ...state,
        data: {
          ...data,
          subjects: data.subjects.map((s) =>
            s.id === action.id
              ? { ...s, name: action.name, color: action.color, initialMinutes: action.initialMinutes }
              : s,
          ),
        },
      };
    case 'deleteSubject':
      return {
        ...state,
        data: {
          ...data,
          subjects: data.subjects.filter((s) => s.id !== action.id),
          records: data.records.filter((r) => r.subjectId !== action.id),
        },
      };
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
      return { ...state, data: { ...data, records: data.records.filter((r) => r.id !== action.id) } };
  }
}

export function createDefaultData(): AppData {
  const now = new Date().toISOString();
  const names = ['국어', '수학', '영어'];
  return {
    version: 1,
    subjects: names.map((name, i) => ({ id: newId(), name, color: DEFAULT_COLORS[i], createdAt: now })),
    records: [],
  };
}

interface StudyContextValue {
  ready: boolean;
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
}

const StudyContext = createContext<StudyContextValue | null>(null);

export function StudyProvider({
  children,
  repository = studyRepository,
}: {
  children: ReactNode;
  repository?: StudyRepository;
}) {
  const [state, dispatch] = useReducer(reducer, { ready: false, data: { version: 1, subjects: [], records: [] } });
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
    dispatch({
      type: 'addSubject',
      subject: { id: newId(), name: name.trim(), color, initialMinutes, createdAt: new Date().toISOString() },
    });
  }, []);
  const updateSubject = useCallback(
    (id: string, name: string, color: string, initialMinutes = 0) =>
      dispatch({ type: 'updateSubject', id, name: name.trim(), color, initialMinutes }),
    [],
  );
  const deleteSubject = useCallback((id: string) => dispatch({ type: 'deleteSubject', id }), []);
  const addRecord = useCallback((input: RecordInput) => {
    const now = new Date().toISOString();
    dispatch({ type: 'addRecord', record: { id: newId(), ...input, createdAt: now, updatedAt: now } });
  }, []);
  const updateRecord = useCallback(
    (id: string, input: RecordInput) => dispatch({ type: 'updateRecord', id, input, now: new Date().toISOString() }),
    [],
  );
  const deleteRecord = useCallback((id: string) => dispatch({ type: 'deleteRecord', id }), []);
  const replaceAll = useCallback((data: AppData) => dispatch({ type: 'replace', data }), []);
  const resetAll = useCallback(() => dispatch({ type: 'replace', data: { version: 1, subjects: [], records: [] } }), []);

  const value = useMemo<StudyContextValue>(
    () => ({
      ready: state.ready,
      subjects: state.data.subjects,
      records: state.data.records,
      subjectMap: new Map(state.data.subjects.map((s) => [s.id, s])),
      addSubject, updateSubject, deleteSubject, addRecord, updateRecord, deleteRecord, replaceAll, resetAll,
    }),
    [state, addSubject, updateSubject, deleteSubject, addRecord, updateRecord, deleteRecord, replaceAll, resetAll],
  );

  return <StudyContext.Provider value={value}>{children}</StudyContext.Provider>;
}

export function useStudy(): StudyContextValue {
  const ctx = useContext(StudyContext);
  if (!ctx) throw new Error('useStudy must be used within StudyProvider');
  return ctx;
}
