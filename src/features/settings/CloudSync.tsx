import { useEffect, useState, type FormEvent } from 'react';
import { useSync } from '../../sync/SyncProvider';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { inputClass, labelClass } from '../../components/ui/form';

const STATUS_TEXT = {
  disabled: '',
  signedOut: '로그아웃 상태',
  idle: '동기화됨',
  syncing: '동기화 중…',
  error: '동기화 실패',
} as const;

function ShareSettings() {
  const sync = useSync();
  const [nickname, setNickname] = useState(sync.profile?.nickname ?? '');
  const [msg, setMsg] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const enabled = sync.profile?.shareEnabled ?? false;

  // 프로필이 늦게 도착하면 닉네임 칸을 채운다.
  useEffect(() => {
    if (sync.profile?.nickname) setNickname((cur) => cur || sync.profile!.nickname);
  }, [sync.profile?.nickname]);

  const apply = async (next: boolean) => {
    setBusy(true);
    setMsg(null);
    const err = await sync.saveProfile(nickname, next);
    setBusy(false);
    setMsg(err ? { type: 'error', text: err } : { type: 'ok', text: next ? '공유를 켰습니다. 함께 탭에서 확인하세요.' : '공유를 껐습니다. 올려 둔 일별 기록도 삭제했습니다.' });
  };

  return (
    <div className="mt-5 border-t border-line pt-4">
      <h3 className="text-sm font-semibold">공부시간 공유</h3>
      <p className="mt-1 text-xs text-muted">
        켜면 다른 가입자가 <b>함께</b> 탭에서 내 <b>공부 항목 이름과 항목별 일별 공부시간</b>을 볼 수 있습니다. 메모와 개별 기록은 공유되지 않습니다. 끄면 올려 둔 데이터가 삭제됩니다.
      </p>
      <div className="mt-3 flex max-w-sm items-end gap-2">
        <div className="flex-1">
          <label className={labelClass} htmlFor="cs-nick">닉네임 (1~20자)</label>
          <input id="cs-nick" className={inputClass} maxLength={20} value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="다른 사람에게 보이는 이름" />
        </div>
        {enabled ? (
          <>
            <Button disabled={busy} onClick={() => apply(true)}>이름 저장</Button>
            <Button variant="ghost" disabled={busy} onClick={() => apply(false)}>공유 끄기</Button>
          </>
        ) : (
          <Button variant="primary" disabled={busy || !nickname.trim()} onClick={() => apply(true)}>공유 켜기</Button>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">현재: {enabled ? '공유 중' : '공유 안 함'}</p>
      {(msg || sync.shareError) && (
        <p role="status" className={`mt-2 text-sm ${msg?.type === 'ok' && !sync.shareError ? 'text-accent' : 'text-danger'}`}>
          {sync.shareError ?? msg?.text}
        </p>
      )}
    </div>
  );
}

export function CloudSync() {
  const sync = useSync();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  if (!sync.configured) {
    return (
      <Card>
        <SectionTitle>클라우드 동기화</SectionTitle>
        <p className="text-sm text-muted">
          이 빌드에는 클라우드 설정이 없어 기기 간 동기화를 사용할 수 없습니다. 설정 방법은 README의 “클라우드 동기화”를 참고하세요.
        </p>
      </Card>
    );
  }

  const submit = async (e: FormEvent, mode: 'in' | 'up') => {
    e.preventDefault();
    setMessage(null);
    if (!email || password.length < 6) return setMessage({ type: 'error', text: '이메일과 6자 이상의 비밀번호를 입력해 주세요.' });
    setBusy(true);
    try {
      if (mode === 'in') {
        const err = await sync.signIn(email.trim(), password);
        if (err) setMessage({ type: 'error', text: err });
      } else {
        const res = await sync.signUp(email.trim(), password);
        if (res.error) setMessage({ type: 'error', text: res.error });
        else if (res.needsConfirm) setMessage({ type: 'ok', text: '확인 메일을 보냈습니다. 메일의 링크를 누른 뒤 로그인해 주세요.' });
      }
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : '요청에 실패했습니다.' });
    } finally {
      setBusy(false);
      setPassword('');
    }
  };

  if (sync.email) {
    return (
      <Card>
        <SectionTitle>클라우드 동기화</SectionTitle>
        <p className="text-sm">
          <span className="text-muted">계정</span> {sync.email}
        </p>
        <p className={`mt-1 text-sm ${sync.status === 'error' ? 'text-danger' : 'text-muted'}`}>
          {STATUS_TEXT[sync.status]}
          {sync.lastSyncedAt && sync.status !== 'error' && ` · 마지막 ${sync.lastSyncedAt.toLocaleTimeString('ko-KR')}`}
        </p>
        {sync.error && <p role="alert" className="mt-1 text-sm text-danger">{sync.error}</p>}
        <p className="mt-2 text-xs text-muted">
          변경 내용은 자동으로 올라가고, 다른 기기의 변경은 앱을 다시 열거나 1분 이내에 반영됩니다.
        </p>
        <div className="mt-3 flex gap-2">
          <Button onClick={sync.syncNow} disabled={sync.status === 'syncing'}>지금 동기화</Button>
          <Button variant="ghost" onClick={() => void sync.signOut()}>로그아웃</Button>
        </div>
        <ShareSettings />
      </Card>
    );
  }

  return (
    <Card>
      <SectionTitle>클라우드 동기화</SectionTitle>
      <p className="mb-3 text-sm text-muted">
        로그인하면 이 기기의 데이터가 계정에 올라가고, 같은 계정으로 로그인한 다른 기기와 자동으로 합쳐집니다.
      </p>
      <form onSubmit={(e) => submit(e, 'in')} className="grid max-w-sm gap-3">
        <div>
          <label className={labelClass} htmlFor="cs-email">이메일</label>
          <input id="cs-email" type="email" autoComplete="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className={labelClass} htmlFor="cs-pw">비밀번호 (6자 이상)</label>
          <input id="cs-pw" type="password" autoComplete="current-password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" disabled={busy}>로그인</Button>
          <Button disabled={busy} onClick={(e) => submit(e, 'up')}>회원가입</Button>
        </div>
        {message && <p role="status" className={`text-sm ${message.type === 'error' ? 'text-danger' : 'text-accent'}`}>{message.text}</p>}
      </form>
    </Card>
  );
}
