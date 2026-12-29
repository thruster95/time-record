import type { SupabaseClient } from '@supabase/supabase-js';
import type { DateStr } from '../types';
import type { DailyRow, SharedSubject } from '../lib/share';
import { dailyKey } from '../lib/share';

const PAGE = 1000;
const CHUNK = 500;

export interface Profile {
  userId: string;
  nickname: string;
  shareEnabled: boolean;
  initialMinutes: number;
}

interface ProfileRow {
  user_id: string;
  nickname: string;
  share_enabled: boolean;
  initial_minutes: number;
}

const toProfile = (r: ProfileRow): Profile => ({
  userId: r.user_id,
  nickname: r.nickname,
  shareEnabled: r.share_enabled,
  initialMinutes: r.initial_minutes,
});

/** 테이블이 아직 없을 때(SQL 미실행)의 오류인지 */
export function isMissingShareSetup(e: unknown): boolean {
  const err = e as { code?: string; message?: string } | null;
  return !!err && (err.code === '42P01' || err.code === 'PGRST205' || /permission denied|does not exist|schema cache/i.test(err.message ?? ''));
}

export async function fetchOwnProfile(client: SupabaseClient, userId: string): Promise<Profile | null> {
  const { data, error } = await client.from('profiles').select('*').eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return data ? toProfile(data as ProfileRow) : null;
}

export async function saveOwnProfile(client: SupabaseClient, p: Profile): Promise<void> {
  const { error } = await client.from('profiles').upsert(
    {
      user_id: p.userId,
      nickname: p.nickname,
      share_enabled: p.shareEnabled,
      initial_minutes: Math.max(0, Math.round(p.initialMinutes)),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) throw error;
}

interface DailyDbRow {
  user_id: string;
  date: DateStr;
  subject_id: string;
  minutes: number;
}

async function fetchAllDaily(client: SupabaseClient, userId?: string) {
  const out: DailyDbRow[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = client.from('shared_daily').select('user_id,date,subject_id,minutes');
    if (userId) q = q.eq('user_id', userId);
    const { data, error } = await q.order('user_id').order('date').order('subject_id').range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as DailyDbRow[];
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

/** 내 공유 행 (키: 날짜|항목) */
export async function fetchOwnDaily(client: SupabaseClient, userId: string): Promise<Map<string, number>> {
  const rows = await fetchAllDaily(client, userId);
  return new Map(rows.map((r) => [dailyKey(r.date, r.subject_id), r.minutes]));
}

export async function pushDailyDiff(
  client: SupabaseClient,
  userId: string,
  upserts: DailyRow[],
  deletes: { date: DateStr; subjectId: string }[],
): Promise<void> {
  for (let i = 0; i < upserts.length; i += CHUNK) {
    const rows = upserts
      .slice(i, i + CHUNK)
      .map((r) => ({ user_id: userId, date: r.date, subject_id: r.subjectId, minutes: r.minutes }));
    const { error } = await client.from('shared_daily').upsert(rows, { onConflict: 'user_id,date,subject_id' });
    if (error) throw error;
  }
  // 항목별로 묶어서 날짜 목록으로 지운다.
  const bySubject = new Map<string, DateStr[]>();
  for (const d of deletes) bySubject.set(d.subjectId, [...(bySubject.get(d.subjectId) ?? []), d.date]);
  for (const [subjectId, dates] of bySubject) {
    for (let i = 0; i < dates.length; i += CHUNK) {
      const { error } = await client
        .from('shared_daily').delete().eq('user_id', userId).eq('subject_id', subjectId).in('date', dates.slice(i, i + CHUNK));
      if (error) throw error;
    }
  }
}

/** 내 공유 항목 목록을 현재 항목들과 맞춘다(없어진 항목은 삭제). */
export async function syncOwnSubjects(client: SupabaseClient, userId: string, subjects: SharedSubject[]): Promise<void> {
  const { data, error } = await client.from('shared_subjects').select('subject_id').eq('user_id', userId);
  if (error) throw error;
  const keep = new Set(subjects.map((s) => s.id));
  const gone = ((data ?? []) as { subject_id: string }[]).map((r) => r.subject_id).filter((id) => !keep.has(id));
  if (subjects.length > 0) {
    const { error: e2 } = await client.from('shared_subjects').upsert(
      subjects.map((s) => ({
        user_id: userId,
        subject_id: s.id,
        name: s.name.slice(0, 40) || '항목',
        color: s.color,
        initial_minutes: Math.max(0, Math.round(s.initialMinutes)),
      })),
      { onConflict: 'user_id,subject_id' },
    );
    if (e2) throw e2;
  }
  if (gone.length > 0) {
    const { error: e3 } = await client.from('shared_subjects').delete().eq('user_id', userId).in('subject_id', gone);
    if (e3) throw e3;
  }
}

export async function deleteAllOwnDaily(client: SupabaseClient, userId: string): Promise<void> {
  const { error } = await client.from('shared_daily').delete().eq('user_id', userId);
  if (error) throw error;
  const { error: e2 } = await client.from('shared_subjects').delete().eq('user_id', userId);
  if (e2) throw e2;
}

export interface Member {
  profile: Profile;
  subjects: SharedSubject[];
  rows: DailyRow[];
}

/** 공유를 켠 모든 가입자(나 포함)와 그들의 항목·일별 공부시간 */
export async function fetchMembers(client: SupabaseClient): Promise<Member[]> {
  const { data, error } = await client.from('profiles').select('*').eq('share_enabled', true);
  if (error) throw error;
  const profiles = ((data ?? []) as ProfileRow[]).map(toProfile);
  if (profiles.length === 0) return [];
  const daily = await fetchAllDaily(client);
  const { data: subs, error: e2 } = await client
    .from('shared_subjects').select('user_id,subject_id,name,color,initial_minutes');
  if (e2) throw e2;
  const rowsBy = new Map<string, DailyRow[]>();
  for (const r of daily) {
    const list = rowsBy.get(r.user_id) ?? [];
    list.push({ date: r.date, subjectId: r.subject_id, minutes: r.minutes });
    rowsBy.set(r.user_id, list);
  }
  const subsBy = new Map<string, SharedSubject[]>();
  for (const r of (subs ?? []) as { user_id: string; subject_id: string; name: string; color: string; initial_minutes: number }[]) {
    const list = subsBy.get(r.user_id) ?? [];
    list.push({ id: r.subject_id, name: r.name, color: r.color, initialMinutes: r.initial_minutes });
    subsBy.set(r.user_id, list);
  }
  return profiles.map((profile) => ({
    profile,
    subjects: subsBy.get(profile.userId) ?? [],
    rows: rowsBy.get(profile.userId) ?? [],
  }));
}
