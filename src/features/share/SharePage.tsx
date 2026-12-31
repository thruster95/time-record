import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSync } from '../../sync/SyncProvider';
import { getClient } from '../../sync/supabaseClient';
import { fetchMembers, isMissingShareSetup, type Member } from '../../sync/sharing';
import { useToday } from '../../hooks/useToday';
import { addDays, formatKoreanDate } from '../../lib/date';
import { summarizeDaily, type MemberSummary } from '../../lib/share';
import { formatDuration } from '../../lib/format';
import { Card, EmptyState, PageHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

interface Row {
  member: Member;
  summary: MemberSummary;
}

export function SharePage() {
  const sync = useSync();
  const today = useToday();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [subject, setSubject] = useState('');

  const load = useCallback(async () => {
    if (!sync.userId) return;
    setLoading(true);
    try {
      const client = await getClient();
      setMembers(await fetchMembers(client));
      setError(null);
    } catch (e) {
      setError(
        isMissingShareSetup(e)
          ? '공유 기능용 테이블이 없습니다. README의 "공부시간 공유" 설정(supabase/share.sql)을 먼저 실행해 주세요.'
          : ((e as Error)?.message ?? '불러오지 못했습니다.'),
      );
    } finally {
      setLoading(false);
    }
  }, [sync.userId]);

  // 열 때, 그리고 보이는 동안 1분마다 새로 불러온다. 내 공유 설정이 바뀌면 다시 불러온다.
  useEffect(() => {
    void load();
    const id = setInterval(() => document.visibilityState === 'visible' && void load(), 60_000);
    return () => clearInterval(id);
  }, [load, sync.profile?.shareEnabled, sync.lastSyncedAt]);

  // 사람마다 항목 id가 다르므로 이름이 같은 항목을 하나의 칩으로 묶는다. (이름 → 색)
  const subjectChips = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of members ?? []) for (const s of m.subjects) if (!map.has(s.name)) map.set(s.name, s.color);
    return [...map].sort((a, b) => a[0].localeCompare(b[0], 'ko'));
  }, [members]);
  // 선택한 항목이 사라지면 전체로 되돌린다.
  const activeSubject = subjectChips.some(([n]) => n === subject) ? subject : '';

  const rows: Row[] = useMemo(
    () =>
      (members ?? [])
        .map((member) => ({ member, summary: summarizeDaily(member.rows, member.subjects, today, activeSubject) }))
        .sort((a, b) => b.summary.week - a.summary.week || b.summary.total - a.summary.total),
    [members, today, activeSubject],
  );
  const maxWeek = Math.max(1, ...rows.map((r) => r.summary.week));

  if (!sync.userId) {
    return (
      <div>
        <PageHeader title="함께" />
        <EmptyState>설정 탭에서 클라우드에 로그인하면 함께 공부하는 사람들의 기록을 볼 수 있습니다.</EmptyState>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="함께"
        action={<Button size="sm" onClick={() => void load()} disabled={loading}>{loading ? '불러오는 중…' : '새로고침'}</Button>}
      />

      {error && <p role="alert" className="mb-4 text-sm text-danger">{error}</p>}

      {!sync.profile?.shareEnabled && (
        <Card className="mb-4 bg-accent-soft">
          <p className="text-sm">
            내 기록은 아직 공유되지 않습니다. <b>설정 → 클라우드 동기화 → 공부시간 공유</b>에서 닉네임을 정하고 켜면 다른 사람에게 보입니다.
          </p>
        </Card>
      )}

      {subjectChips.length > 0 && (
        <div role="group" aria-label="공부 항목 보기" className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
          {[['', ''] as const, ...subjectChips].map(([name, color]) => {
            const active = activeSubject === name;
            return (
              <button
                key={name || '__all'}
                type="button"
                aria-pressed={active}
                onClick={() => setSubject(name)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors ${
                  active ? 'border-transparent bg-accent text-accent-fg' : 'border-line bg-surface text-muted hover:text-fg'
                }`}
              >
                {name && <span className="h-2.5 w-2.5 rounded-full ring-1 ring-white/60" style={{ background: color }} />}
                {name || '전체'}
              </button>
            );
          })}
        </div>
      )}

      {members && rows.length === 0 && !error && <EmptyState>공유 중인 사람이 아직 없습니다.</EmptyState>}

      <div className="grid gap-4 md:grid-cols-2">
        {rows.map(({ member, summary }, i) => (
          <MemberCard
            key={member.profile.userId}
            rank={i + 1}
            name={member.profile.nickname}
            isMe={member.profile.userId === sync.userId}
            summary={summary}
            colors={new Map(member.subjects.map((x) => [x.id, x.color]))}
            names={new Map(member.subjects.map((x) => [x.id, x.name]))}
            today={today}
            weekRatio={summary.week / maxWeek}
          />
        ))}
      </div>
      <p className="mt-4 text-xs text-muted">순위는 이번 주(월~일) 공부시간 기준이며, 항목을 고르면 그 항목만 집계합니다. 항목 이름·색과 일별 시간만 공유되고 메모는 공유되지 않습니다.</p>
    </div>
  );
}

function Stat({ label, minutes }: { label: string; minutes: number }) {
  return (
    <div>
      <p className="text-[11px] text-muted">{label}</p>
      <p className="tabular text-sm font-semibold">{formatDuration(minutes)}</p>
    </div>
  );
}

function MemberCard({
  rank, name, isMe, summary, colors, names, today, weekRatio,
}: {
  rank: number; name: string; isMe: boolean; summary: MemberSummary;
  colors: Map<string, string>; names: Map<string, string>; today: string; weekRatio: number;
}) {
  // 마우스를 올리면 hover, 터치/클릭하면 고정(다시 누르면 해제)
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const shown = hover ?? pinned;
  const maxRecent = Math.max(1, ...summary.recent);
  return (
    <Card>
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-sm font-bold text-accent">
          {rank}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
            <span className="truncate">{name}</span>
            {isMe && <span className="shrink-0 rounded bg-accent px-1.5 py-0.5 text-[10px] font-medium text-accent-fg">나</span>}
          </p>
          <p className="tabular text-xs text-muted">
            연속 {summary.streak.current}일 · 공부한 날 {summary.studyDays}일
          </p>
        </div>
      </div>

      <div className="mt-3">
        <div className="mb-1 flex justify-between text-xs text-muted">
          <span>이번 주</span>
          <span className="tabular font-medium text-fg">{formatDuration(summary.week)}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-2">
          <div className="flex h-full overflow-hidden rounded-full" style={{ width: `${weekRatio * 100}%` }}>
            {summary.week > 0
              ? summary.parts.filter((p) => p.week > 0).map((p) => (
                  <div key={p.id} style={{ width: `${(p.week / summary.week) * 100}%`, background: colors.get(p.id) ?? 'var(--accent)' }} />
                ))
              : null}
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <Stat label="오늘" minutes={summary.today} />
        <Stat label="이번 달" minutes={summary.month} />
        <Stat label="전체 누적" minutes={summary.total} />
      </div>

      <div className="mt-4" aria-label="최근 14일">
        <div className="flex h-10 items-end gap-[3px]">
          {summary.recent.map((m, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`${formatKoreanDate(addDays(today, idx - 13))} ${formatDuration(m)}`}
              aria-pressed={pinned === idx}
              onMouseEnter={() => setHover(idx)}
              onMouseLeave={() => setHover(null)}
              onClick={() => setPinned((p) => (p === idx ? null : idx))}
              className={`flex h-full flex-1 flex-col justify-end rounded-sm ${shown === idx ? 'bg-surface-2' : ''}`}
            >
              {m > 0 ? (
                <div
                  className="flex flex-col-reverse overflow-hidden rounded-sm"
                  style={{ height: `${Math.max(12, (m / maxRecent) * 100)}%` }}
                >
                  {summary.parts.filter((p) => p.recent[idx] > 0).map((p) => (
                    <div key={p.id} style={{ height: `${(p.recent[idx] / m) * 100}%`, background: colors.get(p.id) ?? 'var(--accent)' }} />
                  ))}
                </div>
              ) : (
                <div className="h-[6%] rounded-sm bg-accent opacity-20" />
              )}
            </button>
          ))}
        </div>
        <div className="mt-1 min-h-[3.25rem] text-[11px] text-muted" aria-live="polite">
          {shown === null ? (
            <p>최근 14일 · 막대를 누르면 항목별 시간이 보입니다</p>
          ) : (
            <div>
              <p className="tabular font-medium text-fg">
                {formatKoreanDate(addDays(today, shown - 13))} · {formatDuration(summary.recent[shown])}
              </p>
              {summary.recent[shown] === 0 && <p>공부 기록 없음</p>}
              {summary.parts.filter((p) => p.recent[shown] > 0).map((p) => (
                <p key={p.id} className="flex items-center gap-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: colors.get(p.id) ?? 'var(--accent)' }} />
                  <span className="truncate">{names.get(p.id) ?? '항목'}</span>
                  <span className="tabular ml-auto text-fg">{formatDuration(p.recent[shown])}</span>
                </p>
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
