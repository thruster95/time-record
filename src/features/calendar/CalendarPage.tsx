import { useMemo, useState } from 'react';
import { useStudy } from '../../store/StudyContext';
import { useToday } from '../../hooks/useToday';
import { useRecordEditor } from '../../components/records/RecordEditor';
import { RecordList } from '../../components/records/RecordList';
import { Card, PageHeader } from '../../components/ui/Card';
import { Button, IconButton } from '../../components/ui/Button';
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon, XIcon } from '../../components/ui/Icons';
import { addDays, addMonths, endOfMonth, formatKoreanDate, parseYmd, startOfMonth, startOfWeek, WEEKDAY_LABELS, weekdayMon0 } from '../../lib/date';
import { dailyTotals, filterRecords, heatLevel, sumRange } from '../../lib/stats';
import { formatCompact, formatDuration } from '../../lib/format';
import { HEAT_BG } from './heat';
import { YearHeatmap } from './YearHeatmap';
import { SubjectFilter } from './SubjectFilter';


export function CalendarPage() {
  const { records: allRecords, subjects, subjectMap } = useStudy();
  const today = useToday();
  const { openNew } = useRecordEditor();
  const [month, setMonth] = useState(() => startOfMonth(today));
  // 날짜를 눌렀을 때만 상세 패널을 보여 주기 위해 기본값은 선택 없음
  const [selected, setSelected] = useState<string | null>(null);
  const [subjectPick, setSubjectPick] = useState('');

  // 선택한 항목이 삭제되면 전체로 되돌린다. 이하 모든 집계는 필터된 기록만 사용한다.
  const subjectId = subjects.some((s) => s.id === subjectPick) ? subjectPick : '';
  const subjectName = subjectId ? subjectMap.get(subjectId)?.name : undefined;
  const records = useMemo(() => filterRecords(allRecords, { subjectId: subjectId || null }), [allRecords, subjectId]);

  const totals = useMemo(() => dailyTotals(records), [records]);
  const monthEnd = endOfMonth(month);
  const gridStart = startOfWeek(month);
  const weeks = Math.ceil((weekdayMon0(month) + parseYmd(monthEnd).d) / 7);
  const cells = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  const monthTotal = sumRange(records, month, monthEnd);
  const dayRecords = useMemo(
    () => (selected ? records.filter((r) => r.date === selected) : []).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [records, selected],
  );
  const { y, m } = parseYmd(month);

  const go = (n: number) => {
    const next = addMonths(month, n);
    setMonth(next);
  };

  return (
    <div>
      <PageHeader title="달력" />
      <div className="mx-auto max-w-3xl">
        <SubjectFilter subjects={subjects} value={subjectId} onChange={setSubjectPick} />
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-1">
              <IconButton label="이전 달" onClick={() => go(-1)}><ChevronLeftIcon /></IconButton>
              <h2 className="min-w-28 text-center text-base font-semibold">{y}년 {m}월</h2>
              <IconButton label="다음 달" onClick={() => go(1)}><ChevronRightIcon /></IconButton>
            </div>
            <div className="flex items-center gap-3">
              <span className="tabular hidden text-sm text-muted sm:inline">{subjectName ? `${subjectName} ` : ''}월 합계 {formatDuration(monthTotal)}</span>
              <Button size="sm" onClick={() => setMonth(startOfMonth(today))}>오늘</Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {WEEKDAY_LABELS.map((w, i) => (
              <div key={w} className={`pb-1 text-center text-xs ${i === 6 ? 'text-danger' : 'text-muted'}`}>{w}</div>
            ))}
            {cells.map((date) => {
              const inMonth = date >= month && date <= monthEnd;
              const minutes = totals.get(date) ?? 0;
              const level = heatLevel(minutes);
              const isSel = date === selected;
              return (
                <button
                  key={date}
                  onClick={() => {
                    setSelected(isSel ? null : date); // 같은 날짜를 다시 누르면 닫기
                    if (!inMonth) setMonth(startOfMonth(date));
                  }}
                  aria-label={`${formatKoreanDate(date)} ${minutes ? formatDuration(minutes) : '기록 없음'}`}
                  aria-pressed={isSel}
                  title={minutes ? formatDuration(minutes) : undefined}
                  style={{ background: HEAT_BG[level] }}
                  className={`flex aspect-square min-h-12 flex-col items-center justify-between rounded-lg p-1 text-xs transition sm:min-h-16 sm:p-1.5 ${
                    inMonth ? '' : 'opacity-35'
                  } ${isSel ? 'ring-2 ring-fg' : 'hover:ring-2 hover:ring-accent/60'} ${
                    date === today ? 'font-bold' : ''
                  } ${level >= 3 ? 'text-white' : 'text-fg'}`}
                >
                  <span className={`self-start leading-none ${date === today ? 'rounded-full bg-accent px-1.5 py-0.5 text-accent-fg' : ''}`}>
                    {parseYmd(date).d}
                  </span>
                  <span className="tabular w-full truncate text-center text-[10px] leading-none sm:text-xs">
                    {minutes > 0 ? formatCompact(minutes) : ''}
                  </span>
                </button>
              );
            })}
          </div>

          {selected && (
            <div className="mt-4 rounded-lg border border-line bg-surface-2 p-3">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{formatKoreanDate(selected)}</p>
                  <p className="tabular text-xs text-muted">
                    {subjectName ? `${subjectName} ` : ''}총{' '}
                    <span className="font-semibold text-accent">{formatDuration(totals.get(selected) ?? 0)}</span>
                  </p>
                </div>
                <Button size="sm" variant="primary" onClick={() => openNew(selected, subjectId ? { subjectId } : undefined)}>
                  <PlusIcon width={14} height={14} /> 추가
                </Button>
                <IconButton label="닫기" onClick={() => setSelected(null)}><XIcon width={16} height={16} /></IconButton>
              </div>
              {dayRecords.length === 0 ? (
                <p className="mt-2 rounded-lg bg-surface-2 px-3 py-2 text-center text-xs text-muted">
                  {subjectName ? `이 날의 ${subjectName} 기록이 없습니다.` : '이 날의 기록이 없습니다.'}
                </p>
              ) : (
                <div className="mt-1 max-h-56 overflow-y-auto">
                  <RecordList records={dayRecords} />
                </div>
              )}
            </div>
          )}

          <div className="mt-4 flex items-center justify-end gap-1.5 text-xs text-muted">
            적음
            {HEAT_BG.map((bg, i) => <span key={i} className="h-3.5 w-3.5 rounded" style={{ background: bg }} />)}
            많음
          </div>
        </Card>

        <YearHeatmap
          totals={totals}
          today={today}
          selected={selected ?? ''}
          label={subjectName}
          onSelect={(date) => { setSelected(date); setMonth(startOfMonth(date)); }}
        />
      </div>
    </div>
  );
}
