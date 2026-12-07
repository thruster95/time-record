import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import type { Subject } from '../../types';
import type { SubjectShare, SeriesPoint } from '../../lib/stats';
import { formatDuration, formatPercent } from '../../lib/format';
import { SubjectDot } from '../../components/records/RecordList';

const axisTick = { fill: 'var(--muted)', fontSize: 11 };
const hoursTick = (h: number) => `${+h.toFixed(1)}h`;

function TooltipBox({ title, rows, total }: { title: string; rows: { name: string; color: string; minutes: number }[]; total?: number }) {
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-lg">
      <p className="mb-1 font-semibold text-fg">{title}</p>
      {rows.map((r) => (
        <p key={r.name} className="flex items-center gap-1.5 text-muted">
          <SubjectDot color={r.color} /> {r.name} <span className="tabular ml-auto pl-3 text-fg">{formatDuration(r.minutes)}</span>
        </p>
      ))}
      {total !== undefined && rows.length > 1 && (
        <p className="mt-1 flex border-t border-line pt-1 text-muted">합계 <span className="tabular ml-auto pl-3 font-semibold text-fg">{formatDuration(total)}</span></p>
      )}
    </div>
  );
}

export function TimeChart({ series, subjects }: { series: SeriesPoint[]; subjects: Subject[] }) {
  const data = series.map((p) => ({
    ...p,
    ...Object.fromEntries(subjects.map((s) => [s.id, (p.bySubject[s.id] ?? 0) / 60])),
  }));
  // 기록이 있는 항목만 스택에 포함
  const used = subjects.filter((s) => series.some((p) => (p.bySubject[s.id] ?? 0) > 0));
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: 'var(--line)' }} minTickGap={12} />
          <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={hoursTick} />
          <Tooltip
            cursor={{ fill: 'var(--surface-2)' }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as SeriesPoint;
              const rows = used
                .filter((s) => (p.bySubject[s.id] ?? 0) > 0)
                .map((s) => ({ name: s.name, color: s.color, minutes: p.bySubject[s.id] }));
              return <TooltipBox title={p.key} rows={rows} total={p.total} />;
            }}
          />
          {used.map((s, i) => (
            <Bar key={s.id} dataKey={s.id} stackId="t" fill={s.color} radius={i === used.length - 1 ? [3, 3, 0, 0] : 0} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CumulativeChart({ data }: { data: { key: string; label: string; cumulative: number }[] }) {
  const chart = data.map((d) => ({ ...d, hours: d.cumulative / 60 }));
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chart} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="var(--line)" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={{ stroke: 'var(--line)' }} minTickGap={24} />
          <YAxis tick={axisTick} tickLine={false} axisLine={false} tickFormatter={hoursTick} />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const d = payload[0].payload as { key: string; cumulative: number };
              return <TooltipBox title={d.key} rows={[{ name: '누적', color: 'var(--accent)', minutes: d.cumulative }]} />;
            }}
          />
          <Area type="monotone" dataKey="hours" stroke="var(--accent)" strokeWidth={2} fill="var(--accent)" fillOpacity={0.15} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ShareChart({ shares }: { shares: SubjectShare[] }) {
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="h-48 w-48 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={shares} dataKey="minutes" nameKey="subject.name" innerRadius={52} outerRadius={84} paddingAngle={shares.length > 1 ? 2 : 0} stroke="none" isAnimationActive={false}>
              {shares.map((s) => <Cell key={s.subject.id} fill={s.subject.color} />)}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const s = payload[0].payload as SubjectShare;
                return <TooltipBox title={`${s.subject.name} · ${formatPercent(s.ratio)}`} rows={[{ name: '공부시간', color: s.subject.color, minutes: s.minutes }]} />;
              }}
            />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-2 text-sm">
        {shares.map((s) => (
          <li key={s.subject.id} className="flex items-center gap-2">
            <SubjectDot color={s.subject.color} />
            <span className="truncate">{s.subject.name}</span>
            <span className="tabular ml-auto shrink-0 text-muted">{formatDuration(s.minutes)} · {formatPercent(s.ratio)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
