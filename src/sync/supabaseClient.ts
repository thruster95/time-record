import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** 환경변수가 없으면 동기화 기능은 꺼지고 앱은 로컬 전용으로 동작한다. */
export const syncConfigured = Boolean(url && anonKey);

let clientPromise: Promise<SupabaseClient> | null = null;

/** supabase-js는 동기화를 쓸 때만 불러온다(번들 분리). */
export function getClient(): Promise<SupabaseClient> {
  if (!syncConfigured) return Promise.reject(new Error('클라우드 동기화가 설정되지 않았습니다.'));
  clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    }),
  );
  return clientPromise;
}
