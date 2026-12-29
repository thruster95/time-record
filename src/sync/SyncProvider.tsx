import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AppData } from '../types';
import { useStudy } from '../store/StudyContext';
import { isPristine, itemsToPush, mergeIntoData } from '../lib/sync';
import { dailyBySubject, diffDaily } from '../lib/share';
import { totalInitialMinutes } from '../lib/stats';
import { getClient, syncConfigured } from './supabaseClient';
import { fetchAllItems, pushItems } from './remote';
import {
  deleteAllOwnDaily, fetchOwnDaily, fetchOwnProfile, isMissingShareSetup, pushDailyDiff, saveOwnProfile, syncOwnSubjects, type Profile,
} from './sharing';

const LAST_USER_KEY = 'studylog.sync.user';
const EMPTY: AppData = { version: 1, subjects: [], records: [] };

export type SyncStatus = 'disabled' | 'signedOut' | 'idle' | 'syncing' | 'error';

interface SyncContextValue {
  configured: boolean;
  status: SyncStatus;
  email: string | null;
  userId: string | null;
  /** 공유(함께 탭) 설정. 아직 설정한 적 없으면 null */
  profile: Profile | null;
  /** 공유 기능 오류(예: SQL 미실행). 기본 동기화와 별개 */
  shareError: string | null;
  saveProfile: (nickname: string, enabled: boolean) => Promise<string | null>;
  lastSyncedAt: Date | null;
  error: string | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<{ error?: string; needsConfirm?: boolean }>;
  signOut: () => Promise<void>;
  syncNow: () => void;
}

const SyncContext = createContext<SyncContextValue | null>(null);

function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return '이메일 또는 비밀번호가 올바르지 않습니다.';
  if (/email not confirmed/i.test(message)) return '이메일 인증이 아직 완료되지 않았습니다. 받은 메일의 링크를 눌러 주세요.';
  if (/already registered/i.test(message)) return '이미 가입된 이메일입니다. 로그인해 주세요.';
  if (/password should be at least/i.test(message)) return '비밀번호는 6자 이상이어야 합니다.';
  if (/rate limit/i.test(message)) return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
  if (/Failed to fetch|NetworkError/i.test(message)) return '네트워크에 연결할 수 없습니다.';
  return message;
}

export function SyncProvider({ children }: { children: ReactNode }) {
  const { ready, data, applySync } = useStudy();
  const [user, setUser] = useState<{ id: string; email: string } | null>(null);
  const [authChecked, setAuthChecked] = useState(!syncConfigured);
  const [status, setStatus] = useState<SyncStatus>(syncConfigured ? 'signedOut' : 'disabled');
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const lastShareSig = useRef<string | null>(null);

  const dataRef = useRef(data);
  dataRef.current = data;
  const userRef = useRef(user);
  userRef.current = user;
  const running = useRef(false);
  const pending = useRef(false);

  // 로그인 상태 구독
  useEffect(() => {
    if (!syncConfigured) return;
    let unsub: (() => void) | undefined;
    let cancelled = false;
    getClient().then(async (client) => {
      const { data: s } = await client.auth.getSession();
      if (cancelled) return;
      setUser(s.session ? { id: s.session.user.id, email: s.session.user.email ?? '' } : null);
      setAuthChecked(true);
      const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
        setUser(session ? { id: session.user.id, email: session.user.email ?? '' } : null);
      });
      unsub = () => sub.subscription.unsubscribe();
    }).catch(() => setAuthChecked(true));
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, []);

  /** 내 일별 공부시간을 공유 테이블에 맞춘다(공유를 켠 경우만). 실패해도 기본 동기화에는 영향 없음. */
  const syncShared = useCallback(async (client: Awaited<ReturnType<typeof getClient>>, userId: string, data: AppData) => {
    try {
      const own = await fetchOwnProfile(client, userId);
      setProfile(own);
      setShareError(null);
      if (!own?.shareEnabled) {
        lastShareSig.current = null;
        return;
      }
      const local = dailyBySubject(data.records);
      const initial = totalInitialMinutes(data.subjects);
      const subjects = data.subjects.map((s) => ({ id: s.id, name: s.name, color: s.color, initialMinutes: s.initialMinutes ?? 0 }));
      const sig = `${JSON.stringify(subjects)}|${[...local].sort().join(';')}`;
      if (sig === lastShareSig.current) return;
      await syncOwnSubjects(client, userId, subjects);
      const diff = diffDaily(local, await fetchOwnDaily(client, userId));
      await pushDailyDiff(client, userId, diff.upserts, diff.deletes);
      if (own.initialMinutes !== initial) {
        const next = { ...own, initialMinutes: initial };
        await saveOwnProfile(client, next);
        setProfile(next);
      }
      lastShareSig.current = sig;
    } catch (e) {
      setShareError(isMissingShareSetup(e) ? '공유 기능용 테이블이 없습니다. README의 "공부시간 공유" 설정(supabase/share.sql)을 실행해 주세요.' : friendly((e as Error)?.message ?? String(e)));
    }
  }, []);

  const runSync = useCallback(async () => {
    const u = userRef.current;
    if (!u) return;
    if (running.current) {
      pending.current = true;
      return;
    }
    running.current = true;
    setStatus('syncing');
    try {
      const client = await getClient();
      const remote = await fetchAllItems(client);

      // 계정이 바뀌었거나, 설치 직후 기본 데이터뿐이면 로컬을 비우고 클라우드 데이터를 받는다.
      const last = localStorage.getItem(LAST_USER_KEY);
      let base: AppData | undefined;
      if (last && last !== u.id) base = EMPTY;
      else if (!last && remote.length > 0 && isPristine(dataRef.current)) base = EMPTY;

      const merged = mergeIntoData(base ?? dataRef.current, remote, Date.now());
      applySync(remote, base);
      const push = itemsToPush(merged, remote);
      if (push.length) await pushItems(client, u.id, push);

      localStorage.setItem(LAST_USER_KEY, u.id);
      await syncShared(client, u.id, merged);
      setLastSyncedAt(new Date());
      setError(null);
      setStatus('idle');
    } catch (e) {
      const msg = e instanceof Error ? e.message : (e as { message?: string })?.message ?? String(e);
      setError(friendly(msg));
      setStatus('error');
    } finally {
      running.current = false;
      if (pending.current) {
        pending.current = false;
        void runSync();
      }
    }
  }, [applySync, syncShared]);

  // 로그인 직후 즉시 동기화, 로그아웃 시 상태 초기화
  useEffect(() => {
    if (!syncConfigured || !authChecked || !ready) return;
    if (user) void runSync();
    else {
      setStatus('signedOut');
      setError(null);
      setProfile(null);
      setShareError(null);
      lastShareSig.current = null;
    }
  }, [user?.id, authChecked, ready, runSync]); // eslint-disable-line react-hooks/exhaustive-deps

  // 로컬 변경 → 잠시 뒤 동기화
  useEffect(() => {
    if (!user || !ready) return;
    const t = setTimeout(() => void runSync(), 1500);
    return () => clearTimeout(t);
  }, [data, user?.id, ready, runSync]); // eslint-disable-line react-hooks/exhaustive-deps

  // 주기적/포커스/온라인 복귀 시 동기화
  useEffect(() => {
    if (!user) return;
    const trigger = () => document.visibilityState === 'visible' && void runSync();
    const id = setInterval(trigger, 60_000);
    document.addEventListener('visibilitychange', trigger);
    window.addEventListener('online', trigger);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', trigger);
      window.removeEventListener('online', trigger);
    };
  }, [user?.id, runSync]); // eslint-disable-line react-hooks/exhaustive-deps

  const signIn = useCallback(async (email: string, password: string) => {
    const client = await getClient();
    const { error: err } = await client.auth.signInWithPassword({ email, password });
    return err ? friendly(err.message) : null;
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const client = await getClient();
    const { data: res, error: err } = await client.auth.signUp({ email, password });
    if (err) return { error: friendly(err.message) };
    return { needsConfirm: !res.session };
  }, []);

  const saveProfile = useCallback(async (nickname: string, enabled: boolean) => {
    const u = userRef.current;
    if (!u) return '로그인이 필요합니다.';
    const name = nickname.trim();
    if (enabled && (name.length < 1 || name.length > 20)) return '닉네임은 1~20자로 입력해 주세요.';
    try {
      const client = await getClient();
      const next: Profile = {
        userId: u.id,
        nickname: name || profile?.nickname || '익명',
        shareEnabled: enabled,
        initialMinutes: totalInitialMinutes(dataRef.current.subjects),
      };
      await saveOwnProfile(client, next);
      // 공유를 끄면 올려 둔 일별 데이터를 즉시 삭제한다.
      if (!enabled) await deleteAllOwnDaily(client, u.id);
      lastShareSig.current = null;
      setProfile(next);
      setShareError(null);
      void runSync();
      return null;
    } catch (e) {
      return isMissingShareSetup(e)
        ? '공유 기능용 테이블이 없습니다. README의 "공부시간 공유" 설정(supabase/share.sql)을 먼저 실행해 주세요.'
        : friendly((e as Error)?.message ?? String(e));
    }
  }, [profile, runSync]);

  const signOut = useCallback(async () => {
    const client = await getClient();
    await client.auth.signOut();
  }, []);

  const value = useMemo<SyncContextValue>(
    () => ({
      configured: syncConfigured,
      status,
      email: user?.email ?? null,
      userId: user?.id ?? null,
      profile,
      shareError,
      saveProfile,
      lastSyncedAt,
      error,
      signIn,
      signUp,
      signOut,
      syncNow: () => void runSync(),
    }),
    [status, user, lastSyncedAt, error, profile, shareError, saveProfile, signIn, signUp, signOut, runSync],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used within SyncProvider');
  return ctx;
}
