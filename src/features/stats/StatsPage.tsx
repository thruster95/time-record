import { useMemo, useState } from 'react';
import { useStudy } from '../../store/StudyContext';
import { useToday } from '../../hooks/useToday';
import { Card, EmptyState, PageHeader, SectionTitle } from '../../components/ui/Card';
import { Segmented } from '../../components/ui/Segmented';
import { inputClass, labelClass } from '../../components/ui/form';
import { addDays, isValidYmd, startOfYear } from '../../lib/date';
import {
  buildSeries, computeStreaks, cumulativeSeries, filterRecords, subjectShares, sumMinutes, summarizeRange, totalInitialMinutes,
} from '../../lib/stats';
import { formatDuration } from '../../lib/format';
import type { Granularity } from '../../types';
import { CumulativeChart, ShareChart, TimeChart } from './Charts';

type Preset = '7d' | '30d' | '90d' | 'year' | '1y' | 'all' | 'custom';

const PRESETS: { value: Preset; label: string }[] = [
  { value: '7d', label: '최근 7일' },
  { value: '30d', label: '최근 30일' },
  { value: '90d', label: '최근 90일' },
  { value: 'year', label: '올해' },
  { value: '1y', label: '최근 1년' },
  { value: 'all', label: '전체' },
  { value: 'custom', label: '직접 선택' },
];
const GRANULARITIES: { value: Granularity; label: string }[] = [
  { value: 'day', label: '일별' },
  { value: 'week', label: '주별' },
  { value: 'month', label: '월별' },
  { value: 'year', label: '연도별' },
];
const DEFAULT_PRESET: Record<Granularity, Preset> = { day: '30d', week: '90d', month: '1y', year: 'all' };
const UNIT_LABEL: Record<Granularity, string> = { day: '일', week: '주', month: '월', year: '연' };

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="!p-3.5">
      <p className="text-xs text-muted">{label}</p>
      <p className="tabular mt-1 text-base font-bold sm:text-lg">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-muted">{hint}</p>}
    </Card>
  );
}

export function StatsPage() {
  const { records, subjects } = useStudy();
  const today = useToday();
  const [granularity, setGranularity] = useState<Granularity>('day');
  const [preset, setPreset] = useState<Preset>('30d');
  const [custom, setCustom] = useState({ from: addDays(today, -29), to: today });
  const [subjectId, setSubjectId] = useState('');

  const filtered = useMemo(() => filterRecords(records, { subjectId: subjectId || null }), [records, subjectId]);

  const range = useMemo(() => {
    switch (preset) {
      case '7d': return { from: addDays(today, -6), to: today };
      case '30d': return { from: addDays(today, -29), to: today };
      case '90d': return { from: addDays(today, -89), to: today };
      case 'year': return { from: startOfYear(today), to: today };
      case '1y': return { from: addDays(today, -364), to: today };
      case 'all': {
        const min = filtered.reduce((m, r) => (r.date < m ? r.date : m), today);
        return { from: min, to: today };
      }
      case 'custom': return custom;
    }
  }, [preset, today, filtered, custom]);

  const validRange = isValidYmd(range.from) && isValidYmd(range.to) && range.from <= range.to;

  const series = useMemo(
    () => (validRange ? buildSeries(filtered, range.from, range.to, granularity) : []),
    [filtered, range, granularity, validRange],
  );
  // 누적 시작값 = 시작 전 누적(선택한 항목 기준) + 조회 시작일 이전의 기록
  const cumulativeBase = useMemo(() => {
    const initial = totalInitialMinutes(subjectId ? subjects.filter((s) => s.id === subjectId) : subjects);
    const before = validRange ? sumMinutes(filtered.filter((r) => r.date < range.from)) : 0;
    return { initial, total: initial + before };
  }, [subjects, subjectId, filtered, range.from, validRange]);
  const cumulative = useMemo(() => cumulativeSeries(series, cumulativeBase.total), [series, cumulativeBase]);
  const summary = useMemo(
    () => summarizeRange(filtered, range.from, range.to, today),
    [filtered, range, today],
  );
  const inRange = useMemo(() => filterRecords(filtered, range), [filtered, range]);
  const shares = useMemo(() => subjectShares(inRange, subjects), [inRange, subjects]);
  const streaks = useMemo(() => computeStreaks(filtered.map((r) => r.date), today), [filtered, today]);
  const bucketAvg = series.length ? summary.total / series.length : 0;

  const chartSubjects = subjectId ? subjects.filter((s) => s.id === subjectId) : subjects;

  const onGranularity = (g: Granularity) => {
    setGranularity(g);
    if (preset !== 'custom') setPreset(DEFAULT_PRESET[g]);
  };
  const setFrom = (from: string) => { setCustom({ from, to: range.to }); setPreset('custom'); };
  const setTo = (to: string) => { setCustom({ from: range.from, to }); setPreset('custom'); };

  return (
    <div>
      <PageHeader title="통계" />

      <Card className="mb-5">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <Segmented label="집계 단위" value={granularity} onChange={onGranularity} options={GRANULARITIES} />
          <div>
            <label className={labelClass} htmlFor="st-preset">기간</label>
            <select id="st-preset" className={`${inputClass} w-auto`} value={preset} onChange={(e) => setPreset(e.target.value as Preset)}>
              {PRESETS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <div>
              <label className={labelClass} htmlFor="st-from">시작일</label>
              <input id="st-from" type="date" className={`${inputClass} w-auto`} value={range.from} max={range.to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
            </div>
            <span className="pb-2 text-muted">~</span>
            <div>
              <label className={labelClass} htmlFor="st-to">종료일</label>
              <input id="st-to" type="date" className={`${inputClass} w-auto`} value={range.to} min={range.from} onChange={(e) => e.target.value && setTo(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="st-subject">공부 항목</label>
            <select id="st-subject" className={`${inputClass} w-auto`} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">전체</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </div>
        </div>
        {!validRange && <p role="alert" className="mt-3 text-sm text-danger">시작일이 종료일보다 늦을 수 없습니다.</p>}
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <Metric label="기간 합계" value={formatDuration(summary.total)} />
        <Metric label="일 평균" value={formatDuration(summary.avgPerDay)} hint={`${summary.elapsedDays}일 기준`} />
        <Metric label="공부한 날 평균" value={formatDuration(summary.avgPerStudyDay)} />
        {granularity !== 'day'
          ? <Metric label={`${UNIT_LABEL[granularity]} 평균`} value={formatDuration(bucketAvg)} hint={`${series.length}${granularity === 'week' ? '주' : granularity === 'month' ? '개월' : '년'} 기준`} />
          : <Metric label="공부한 날" value={`${summary.studyDays}일`} />}
        {granularity !== 'day' && <Metric label="공부한 날" value={`${summary.studyDays}일`} />}
        <Metric label="현재 연속" value={`${streaks.current}일`} hint="전체 기간 기준" />
        <Metric label="최장 연속" value={`${streaks.longest}일`} hint="전체 기간 기준" />
      </div>

      <div className="mt-5 grid gap-5">
        <Card>
          <SectionTitle>{GRANULARITIES.find((g) => g.value === granularity)!.label} 공부시간</SectionTitle>
          {inRange.length === 0 ? <EmptyState>선택한 기간에 기록이 없습니다.</EmptyState> : <TimeChart series={series} subjects={chartSubjects} />}
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <SectionTitle>누적 공부시간 추이</SectionTitle>
            {inRange.length === 0 && cumulativeBase.total === 0 ? (
              <EmptyState>선택한 기간에 기록이 없습니다.</EmptyState>
            ) : (
              <>
                <CumulativeChart data={cumulative} />
                <p className="mt-2 text-xs text-muted">
                  조회 시작 시점 누적 {formatDuration(cumulativeBase.total)}
                  {cumulativeBase.initial > 0 && ` (시작 전 누적 ${formatDuration(cumulativeBase.initial)} 포함)`}에서 이어서 계산합니다.
                </p>
              </>
            )}
          </Card>
          <Card>
            <SectionTitle>항목별 비중</SectionTitle>
            {shares.length === 0 ? <EmptyState>선택한 기간에 기록이 없습니다.</EmptyState> : <ShareChart shares={shares} />}
          </Card>
        </div>
      </div>
    </div>
  );
}
