import { useState, type FormEvent } from 'react';
import type { Subject } from '../../types';
import { DEFAULT_COLORS, useStudy } from '../../store/StudyContext';
import { Card, EmptyState, SectionTitle } from '../../components/ui/Card';
import { Button, IconButton } from '../../components/ui/Button';
import { EditIcon, TrashIcon } from '../../components/ui/Icons';
import { Modal } from '../../components/ui/Modal';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { inputClass, labelClass } from '../../components/ui/form';
import { SubjectDot } from '../../components/records/RecordList';
import { formatDuration, splitMinutes } from '../../lib/format';

export function SubjectManager() {
  const { subjects, records, deleteSubject } = useStudy();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<Subject | 'new' | null>(null);

  const onDelete = async (s: Subject) => {
    const mine = records.filter((r) => r.subjectId === s.id);
    const minutes = mine.reduce((a, r) => a + r.minutes, 0);
    const ok = await confirm({
      title: '공부 항목 삭제',
      message: mine.length
        ? `"${s.name}" 항목을 삭제하면 연결된 기록 ${mine.length}건(${formatDuration(minutes)})도 함께 삭제됩니다.\n계속할까요?`
        : `"${s.name}" 항목을 삭제할까요?`,
      confirmLabel: '삭제',
      danger: true,
    });
    if (ok) deleteSubject(s.id);
  };

  return (
    <Card>
      <SectionTitle action={<Button size="sm" variant="primary" onClick={() => setEditing('new')}>항목 추가</Button>}>
        공부 항목
      </SectionTitle>
      {subjects.length === 0 ? (
        <EmptyState>공부 항목이 없습니다. 항목을 추가해 주세요.</EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          {subjects.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-2.5">
              <SubjectDot color={s.color} />
              <span className="min-w-0 flex-1 truncate text-sm">{s.name}</span>
              {!!s.initialMinutes && <span className="tabular shrink-0 text-xs text-muted">시작 전 {formatDuration(s.initialMinutes)}</span>}
              <IconButton label={`${s.name} 수정`} onClick={() => setEditing(s)}><EditIcon width={16} height={16} /></IconButton>
              <IconButton label={`${s.name} 삭제`} onClick={() => onDelete(s)}><TrashIcon width={16} height={16} /></IconButton>
            </li>
          ))}
        </ul>
      )}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? '공부 항목 추가' : '공부 항목 수정'}>
        {editing && <SubjectForm key={editing === 'new' ? 'new' : editing.id} subject={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />}
      </Modal>
    </Card>
  );
}

function SubjectForm({ subject, onDone }: { subject: Subject | null; onDone: () => void }) {
  const { subjects, addSubject, updateSubject } = useStudy();
  const [name, setName] = useState(subject?.name ?? '');
  const [color, setColor] = useState(
    subject?.color ?? DEFAULT_COLORS.find((c) => !subjects.some((s) => s.color === c)) ?? DEFAULT_COLORS[0],
  );
  const init = splitMinutes(subject?.initialMinutes ?? 0);
  const [hours, setHours] = useState(init.hours ? String(init.hours) : '');
  const [mins, setMins] = useState(init.mins ? String(init.mins) : '');
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setError('항목 이름을 입력해 주세요.');
    if (subjects.some((s) => s.id !== subject?.id && s.name === trimmed)) return setError('같은 이름의 항목이 이미 있습니다.');
    const h = hours === '' ? 0 : Number(hours);
    const m = mins === '' ? 0 : Number(mins);
    if (!Number.isInteger(h) || !Number.isInteger(m) || h < 0 || m < 0 || m > 59) {
      return setError('시작 전 누적 시간은 0 이상의 정수, 분은 0~59 사이로 입력해 주세요.');
    }
    const initialMinutes = h * 60 + m;
    if (subject) updateSubject(subject.id, trimmed, color, initialMinutes);
    else addSubject(trimmed, color, initialMinutes);
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className={labelClass} htmlFor="sub-name">이름</label>
        <input id="sub-name" className={inputClass} value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} placeholder="예: 알고리즘" />
      </div>
      <div>
        <span className={labelClass}>색상</span>
        <div className="flex flex-wrap items-center gap-2">
          {DEFAULT_COLORS.map((c) => (
            <button
              key={c} type="button" aria-label={`색상 ${c}`} aria-pressed={color === c}
              onClick={() => setColor(c)}
              className={`h-7 w-7 rounded-full ring-offset-2 ring-offset-surface ${color === c ? 'ring-2 ring-fg' : ''}`}
              style={{ background: c }}
            />
          ))}
          <label className="ml-1 flex items-center gap-1.5 text-xs text-muted">
            직접 선택
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-7 w-9 cursor-pointer rounded border border-line bg-transparent p-0" />
          </label>
        </div>
      </div>
      <div>
        <span className={labelClass}>시작 전 누적 공부시간 (선택)</span>
        <div className="flex items-center gap-2">
          <input aria-label="누적 시간" type="number" inputMode="numeric" min={0} placeholder="0" className={inputClass} value={hours} onChange={(e) => setHours(e.target.value)} />
          <span className="text-sm text-muted">시간</span>
          <input aria-label="누적 분" type="number" inputMode="numeric" min={0} max={59} placeholder="0" className={inputClass} value={mins} onChange={(e) => setMins(e.target.value)} />
          <span className="text-sm text-muted">분</span>
        </div>
        <p className="mt-1 text-xs text-muted">이 앱을 쓰기 전에 이미 공부한 시간입니다. 홈의 전체 누적과 항목별 누적에만 반영됩니다.</p>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button onClick={onDone}>취소</Button>
        <Button type="submit" variant="primary">{subject ? '저장' : '추가'}</Button>
      </div>
    </form>
  );
}
