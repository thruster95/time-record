import type { SupabaseClient } from '@supabase/supabase-js';
import type { DateStr } from '../types';
import type { DailyRow } from '../lib/share';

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

async function fetchAllDaily(client: SupabaseClient, userId?: string) {
  const out: { user_id: string; date: DateStr; minutes: number }[] = [];
  for (let from = 0; ; from += PAGE) {
    let q = client.from('shared_daily').select('user_id,date,minutes');
    if (userId) q = q.eq('user_id', userId);
    const { data, error } = await q.order('user_id').order('date').range(from, from + PAGE - 1);
    if (error) throw error;
    const rows = (data ?? []) as typeof out;
    out.push(...rows);
    if (rows.length < PAGE) break;
  }
  return out;
}

export async function fetchOwnDaily(client: SupabaseClient, userId: string): Promise<Map<DateStr, number>> {
  const rows = await fetchAllDaily(client, userId);
  return new Map(rows.map((r) => [r.date, r.minutes]));
}

export async function pushDailyDiff(
  client: SupabaseClient,
  userId: string,
  upserts: DailyRow[],
  deletes: DateStr[],
): Promise<void> {
  for (let i = 0; i < upserts.length; i += CHUNK) {
    const rows = upserts.slice(i, i + CHUNK).map((r) => ({ user_id: userId, date: r.date, minutes: r.minutes }));
    const { error } = await client.from('shared_daily').upsert(rows, { onConflict: 'user_id,date' });
    if (error) throw error;
  }
  for (let i = 0; i < deletes.length; i += CHUNK) {
    const { error } = await client
      .from('shared_daily').delete().eq('user_id', userId).in('date', deletes.slice(i, i + CHUNK));
    if (error) throw error;
  }
}

export async function deleteAllOwnDaily(client: SupabaseClient, userId: string): Promise<void> {
  const { error } = await client.from('shared_daily').delete().eq('user_id', userId);
  if (error) throw error;
}

export interface Member {
  profile: Profile;
  rows: DailyRow[];
}

/** 공유를 켠 모든 가입자(나 포함)와 그들의 일별 공부시간 */
export async function fetchMembers(client: SupabaseClient): Promise<Member[]> {
  const { data, error } = await client.from('profiles').select('*').eq('share_enabled', true);
  if (error) throw error;
  const profiles = ((data ?? []) as ProfileRow[]).map(toProfile);
  if (profiles.length === 0) return [];
  const daily = await fetchAllDaily(client);
  const byUser = new Map<string, DailyRow[]>();
  for (const r of daily) {
    const list = byUser.get(r.user_id) ?? [];
    list.push({ date: r.date, minutes: r.minutes });
    byUser.set(r.user_id, list);
  }
  return profiles.map((profile) => ({ profile, rows: byUser.get(profile.userId) ?? [] }));
}
