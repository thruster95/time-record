import { useState } from 'react';
import { useStudy } from '../../store/StudyContext';
import { useTimer } from '../../hooks/useTimer';
import { useRecordEditor } from '../../components/records/RecordEditor';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { inputClass } from '../../components/ui/form';
import { elapsedMs, elapsedToMinutes, formatClock } from '../../lib/timer';
import { formatDuration } from '../../lib/format';

export function TimerCard() {
  const { subjects, subjectMap } = useStudy();
  const { openNew } = useRecordEditor();
  const confirm = useConfirm();
  const timer = useTimer();
  const [pick, setPick] = useState('');

  const { state } = timer;
  const subjectId = state?.subjectId ?? (subjects.some((s) => s.id === pick) ? pick : (subjects[0]?.id ?? ''));
  const elapsed = state ? elapsedMs(state, timer.now) : 0;

  const finish = () => {
    if (!state) return;
    // 일시정지 후 기록 창을 연다. 저장하면 타이머 초기화, 취소하면 시간은 그대로 남는다.
    timer.pause();
    const minutes = elapsedToMinutes(elapsedMs(state, Date.now()));
    openNew(state.startedDate, { subjectId: state.subjectId, minutes }, timer.reset);
  };

  const discard = async () => {
    const ok = await confirm({
      title: '타이머 초기화',
      message: `${formatClock(elapsed)} (${formatDuration(elapsedToMinutes(elapsed))})을 기록하지 않고 버릴까요?`,
      confirmLabel: '버리기',
      danger: true,
    });
    if (ok) timer.reset();
  };

  return (
    <Card className="mb-5">
      <SectionTitle>공부 타이머</SectionTitle>
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
        <div className="text-center sm:text-left">
          <p
            className={`tabular text-4xl font-bold tracking-tight sm:text-5xl ${
              timer.running ? 'text-accent' : state ? 'text-fg' : 'text-muted'
            }`}
            aria-live="off"
          >
            {formatClock(elapsed)}
          </p>
          <p className="mt-1 text-sm text-muted">
            {!state && '항목을 고르고 시작하세요'}
            {state && `${subjectMap.get(state.subjectId)?.name ?? '(삭제된 항목)'} · ${timer.running ? '공부 중' : '일시정지'}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          {!state ? (
            <>
              <select
                aria-label="타이머 항목"
                className={`${inputClass} w-auto`}
                value={subjectId}
                onChange={(e) => setPick(e.target.value)}
              >
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <Button variant="primary" disabled={!subjectId} onClick={() => timer.start(subjectId)}>
                시작
              </Button>
            </>
          ) : (
            <>
              {timer.running ? (
                <Button onClick={timer.pause}>일시정지</Button>
              ) : (
                <Button variant="primary" onClick={timer.resume}>계속</Button>
              )}
              <Button variant="primary" onClick={finish}>종료 · 기록</Button>
              <Button variant="ghost" onClick={discard}>초기화</Button>
            </>
          )}
        </div>
      </div>
      {subjects.length === 0 && <p className="mt-3 text-sm text-muted">설정 탭에서 공부 항목을 먼저 추가해 주세요.</p>}
    </Card>
  );
}
