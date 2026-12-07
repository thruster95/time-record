import { useMemo } from 'react';
import { useStudy } from '../../store/StudyContext';
import { useToday } from '../../hooks/useToday';
import { useRecordEditor } from '../../components/records/RecordEditor';
import { RecordList, SubjectDot } from '../../components/records/RecordList';
import { Card, EmptyState, PageHeader, SectionTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { PlusIcon } from '../../components/ui/Icons';
import { TimerCard } from './TimerCard';
import { periodTotals, subjectShares, totalInitialMinutes } from '../../lib/stats';
import { formatDuration, formatPercent } from '../../lib/format';
import { formatKoreanDate } from '../../lib/date';

function StatCard({ label, minutes, primary = false }: { label: string; minutes: number; primary?: boolean }) {
  return (
    <Card className={primary ? 'bg-accent-soft' : ''}>
      <p className="text-xs text-muted">{label}</p>
      <p className={`tabular mt-1 text-lg font-bold sm:text-xl ${primary ? 'text-accent' : ''}`}>{formatDuration(minutes)}</p>
    </Card>
  );
}

export function HomePage() {
  const { records, subjects } = useStudy();
  const today = useToday();
  const { openNew } = useRecordEditor();

  const totals = useMemo(() => periodTotals(records, today), [records, today]);
  const shares = useMemo(() => subjectShares(records, subjects, true), [records, subjects]);
  const initial = totalInitialMinutes(subjects);
  const recent = useMemo(
    () =>
      [...records]
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
        .slice(0, 10),
    [records],
  );

  return (
    <div>
      <PageHeader
        title="홈"
        action={
          <Button variant="primary" onClick={() => openNew(today)}>
            <PlusIcon width={16} height={16} /> 공부시간 추가
          </Button>
        }
      />
      <p className="-mt-3 mb-4 text-sm text-muted">{formatKoreanDate(today)}</p>

      <TimerCard />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="오늘" minutes={totals.today} primary />
        <StatCard label="이번 주 (월~일)" minutes={totals.week} />
        <StatCard label="이번 달" minutes={totals.month} />
        <StatCard label="올해" minutes={totals.year} />
        <div className="col-span-2 lg:col-span-1"><StatCard label="전체 누적" minutes={totals.all + initial} /></div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <SectionTitle>항목별 누적</SectionTitle>
          {shares.length === 0 ? (
            <EmptyState>아직 기록이 없습니다. 첫 공부시간을 추가해 보세요.</EmptyState>
          ) : (
            <ul className="space-y-3.5">
              {shares.map(({ subject, minutes, ratio }) => (
                <li key={subject.id}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <SubjectDot color={subject.color} />
                      <span className="truncate">{subject.name}</span>
                    </span>
                    <span className="tabular shrink-0 text-muted">
                      {formatDuration(minutes)} · {formatPercent(ratio)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full" style={{ width: `${ratio * 100}%`, background: subject.color }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {initial > 0 && (
            <p className="mt-4 text-xs text-muted">시작 전 누적 {formatDuration(initial)} 포함 (설정 &gt; 공부 항목에서 수정)</p>
          )}
        </Card>

        <Card>
          <SectionTitle>최근 기록</SectionTitle>
          {recent.length === 0 ? <EmptyState>표시할 기록이 없습니다.</EmptyState> : <RecordList records={recent} showDate />}
        </Card>
      </div>
    </div>
  );
}
