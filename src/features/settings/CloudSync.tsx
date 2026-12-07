import { useState, type FormEvent } from 'react';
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
