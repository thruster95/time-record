import { createContext, useCallback, useContext, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { DateStr, StudyRecord } from '../../types';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { inputClass, labelClass } from '../ui/form';
import { useStudy } from '../../store/StudyContext';
import { splitMinutes } from '../../lib/format';
import { isValidYmd, todayKST } from '../../lib/date';

export interface RecordPrefill {
  subjectId?: string;
  minutes?: number;
  memo?: string;
}

interface EditorApi {
  /** prefill/onSaved: 타이머 종료 시 값을 채워 열고, 저장되면 후처리하기 위해 사용 */
  openNew: (date?: DateStr, prefill?: RecordPrefill, onSaved?: () => void) => void;
  openEdit: (record: StudyRecord) => void;
}
const RecordEditorContext = createContext<EditorApi | null>(null);

type Target =
  | { mode: 'new'; date: DateStr; seq: number; prefill?: RecordPrefill; onSaved?: () => void }
  | { mode: 'edit'; record: StudyRecord };

export function RecordEditorProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null);
  const seq = useRef(0);
  const openNew = useCallback(
    (date?: DateStr, prefill?: RecordPrefill, onSaved?: () => void) =>
      setTarget({ mode: 'new', date: date ?? todayKST(), seq: ++seq.current, prefill, onSaved }),
    [],
  );
  const openEdit = useCallback((record: StudyRecord) => setTarget({ mode: 'edit', record }), []);
  const api = useMemo(() => ({ openNew, openEdit }), [openNew, openEdit]);

  return (
    <RecordEditorContext.Provider value={api}>
      {children}
      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title={target?.mode === 'edit' ? '공부 기록 수정' : '공부시간 추가'}
      >
        {/* key로 열릴 때마다 폼 상태를 초기화 */}
        {target && <RecordForm key={target.mode === 'edit' ? target.record.id : `new-${target.seq}`} target={target} onDone={() => setTarget(null)} />}
      </Modal>
    </RecordEditorContext.Provider>
  );
}

export function useRecordEditor(): EditorApi {
  const ctx = useContext(RecordEditorContext);
  if (!ctx) throw new Error('useRecordEditor must be used within RecordEditorProvider');
  return ctx;
}

function RecordForm({ target, onDone }: { target: Target; onDone: () => void }) {
  const { subjects, addRecord, updateRecord } = useStudy();
  const editing = target.mode === 'edit' ? target.record : null;
  const prefill = target.mode === 'new' ? target.prefill : undefined;
  const initMinutes = editing ? editing.minutes : prefill?.minutes;
  const init = splitMinutes(initMinutes ?? 0);
  const hasInit = initMinutes !== undefined;
  const startSubject = editing?.subjectId ?? prefill?.subjectId;

  const [date, setDate] = useState<string>(editing?.date ?? (target as { date: DateStr }).date);
  const [subjectId, setSubjectId] = useState(
    startSubject && subjects.some((s) => s.id === startSubject) ? startSubject : (subjects[0]?.id ?? ''),
  );
  const [hours, setHours] = useState(hasInit ? String(init.hours) : '');
  const [mins, setMins] = useState(hasInit ? String(init.mins) : '');
  const [memo, setMemo] = useState(editing?.memo ?? prefill?.memo ?? '');
  const [error, setError] = useState('');

  if (subjects.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted">공부 항목이 없습니다. 설정 탭에서 먼저 공부 항목을 추가해 주세요.</p>
        <div className="flex justify-end"><Button onClick={onDone}>닫기</Button></div>
      </div>
    );
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const h = hours === '' ? 0 : Number(hours);
    const m = mins === '' ? 0 : Number(mins);
    if (!isValidYmd(date)) return setError('날짜를 선택해 주세요.');
    if (!subjectId) return setError('공부 항목을 선택해 주세요.');
    if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || m < 0 || m > 59) {
      return setError('시간은 0 이상의 정수, 분은 0~59 사이로 입력해 주세요.');
    }
    const minutes = h * 60 + m;
    if (minutes <= 0) return setError('공부시간을 1분 이상 입력해 주세요.');
    if (minutes > 24 * 60) return setError('한 기록은 24시간을 넘을 수 없습니다.');
    const input = { date, subjectId, minutes, memo: memo.trim() };
    if (editing) updateRecord(editing.id, input);
    else {
      addRecord(input);
      if (target.mode === 'new') target.onSaved?.();
    }
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelClass} htmlFor="rec-date">날짜</label>
          <input id="rec-date" type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
        <div>
          <label className={labelClass} htmlFor="rec-subject">공부 항목</label>
          <select id="rec-subject" className={inputClass} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      </div>
      <div>
        <span className={labelClass}>공부시간</span>
        <div className="flex items-center gap-2">
          <input aria-label="시간" type="number" inputMode="numeric" min={0} max={24} placeholder="0" className={inputClass} value={hours} onChange={(e) => setHours(e.target.value)} />
          <span className="text-sm text-muted">시간</span>
          <input aria-label="분" type="number" inputMode="numeric" min={0} max={59} placeholder="0" className={inputClass} value={mins} onChange={(e) => setMins(e.target.value)} />
          <span className="text-sm text-muted">분</span>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[[15, '15분'], [30, '30분'], [60, '1시간'], [90, '1.5시간'], [120, '2시간']].map(([v, text]) => (
            <button
              key={v} type="button"
              className="rounded-md bg-surface-2 px-2 py-1 text-xs text-muted hover:text-fg"
              onClick={() => {
                const cur = (Number(hours) || 0) * 60 + (Number(mins) || 0) + (v as number);
                const s = splitMinutes(Math.min(cur, 24 * 60));
                setHours(String(s.hours));
                setMins(String(s.mins));
              }}
            >
              +{text}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className={labelClass} htmlFor="rec-memo">메모 (선택)</label>
        <textarea id="rec-memo" rows={3} maxLength={500} className={`${inputClass} h-auto py-2`} value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="무엇을 공부했나요?" />
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>취소</Button>
        <Button type="submit" variant="primary">{editing ? '저장' : '추가'}</Button>
      </div>
    </form>
  );
}
