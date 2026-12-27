import { useMemo, useState } from 'react';
import type { DateStr } from '../../types';
import { Card, SectionTitle } from '../../components/ui/Card';
import { IconButton } from '../../components/ui/Button';
import { ChevronLeftIcon, ChevronRightIcon } from '../../components/ui/Icons';
import { daysInMonth, formatKoreanDate, formatYmd } from '../../lib/date';
import { heatLevel } from '../../lib/stats';
import { formatDuration } from '../../lib/format';
import { HEAT_BG } from './heat';

const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

interface Props {
  /** 날짜 → 총 공부 분 */
  totals: Map<DateStr, number>;
  today: DateStr;
  selected: DateStr;
  onSelect: (date: DateStr) => void;
  /** 필터 중인 항목 이름(제목에 표시) */
  label?: string;
}

/** 열 = 1~12월, 행 = 1~31일. 해당 연도에 공부한 날을 한눈에 보여 준다. */
export function YearHeatmap({ totals, today, selected, onSelect, label }: Props) {
  const [year, setYear] = useState(() => Number(today.slice(0, 4)));

  const summary = useMemo(() => {
    let days = 0;
    let minutes = 0;
    const prefix = `${String(year).padStart(4, '0')}-`;
    for (const [date, m] of totals) {
      if (date.startsWith(prefix) && m > 0) {
        days++;
        minutes += m;
      }
    }
    return { days, minutes };
  }, [totals, year]);

  return (
    <Card className="mt-5">
      <SectionTitle
        action={
          <div className="flex items-center gap-1">
            <IconButton label="이전 연도" onClick={() => setYear((y) => y - 1)}><ChevronLeftIcon /></IconButton>
            <span className="tabular min-w-12 text-center text-sm font-semibold">{year}</span>
            <IconButton label="다음 연도" onClick={() => setYear((y) => y + 1)}><ChevronRightIcon /></IconButton>
          </div>
        }
      >
        {year}년 {label ? `${label} ` : ''}공부한 날
      </SectionTitle>
      <p className="tabular mb-3 text-sm text-muted">
        <span className="font-semibold text-accent">{summary.days}일</span> · {formatDuration(summary.minutes)}
      </p>

      <div className="overflow-x-auto">
        <div className="mx-auto grid min-w-[320px] max-w-xl grid-cols-[1.25rem_repeat(12,minmax(0,1fr))] gap-[2px] sm:gap-1">
          <div />
          {MONTHS.map((m) => (
            <div key={m} className="pb-0.5 text-center text-[9px] text-muted sm:pb-1 sm:text-xs">{m}월</div>
          ))}

          {DAYS.map((d) => (
            <Row key={d} day={d} year={year} totals={totals} today={today} selected={selected} onSelect={onSelect} />
          ))}
        </div>
      </div>
    </Card>
  );
}

function Row({
  day, year, totals, today, selected, onSelect,
}: Props & { day: number; year: number }) {
  return (
    <>
      <div className="flex h-2.5 items-center justify-end pr-1 text-[8px] leading-none text-muted sm:h-[18px] sm:text-[10px]">{day}</div>
      {MONTHS.map((m) => {
        // 존재하지 않는 날짜(예: 2월 30일)는 빈 칸
        if (day > daysInMonth(year, m)) return <div key={m} />;
        const date = formatYmd(year, m, day);
        const minutes = totals.get(date) ?? 0;
        const isSel = date === selected;
        return (
          <button
            key={m}
            type="button"
            onClick={() => onSelect(date)}
            aria-label={`${formatKoreanDate(date)} ${minutes ? formatDuration(minutes) : '기록 없음'}`}
            title={`${formatKoreanDate(date)}${minutes ? ` · ${formatDuration(minutes)}` : ''}`}
            style={{ background: HEAT_BG[heatLevel(minutes)] }}
            className={`h-2.5 rounded-[2px] sm:h-[18px] sm:rounded-[3px] ${date > today ? 'opacity-50' : ''} ${
              isSel ? 'ring-2 ring-fg' : date === today ? 'ring-2 ring-accent' : 'hover:ring-2 hover:ring-accent/60'
            }`}
          />
        );
      })}
    </>
  );
}
