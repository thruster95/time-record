import { useRef, useState } from 'react';
import { useStudy } from '../../store/StudyContext';
import { Card, SectionTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { useConfirm } from '../../components/ui/ConfirmProvider';
import { parseBackup, serializeBackup } from '../../lib/backup';
import { recordsToCsv } from '../../lib/csv';
import { downloadFile } from '../../lib/download';
import { todayKST } from '../../lib/date';

export function DataManager() {
  const { subjects, records, replaceAll, resetAll } = useStudy();
  const confirm = useConfirm();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const stamp = todayKST();

  const exportJson = () => {
    downloadFile(`study-log-backup-${stamp}.json`, serializeBackup({ version: 1, subjects, records }), 'application/json');
    setMessage({ type: 'ok', text: 'JSON 백업 파일을 저장했습니다.' });
  };
  const exportCsv = () => {
    downloadFile(`study-log-${stamp}.csv`, recordsToCsv(records, subjects), 'text/csv');
    setMessage({ type: 'ok', text: `CSV로 ${records.length}건을 내보냈습니다.` });
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = parseBackup(await file.text());
      const ok = await confirm({
        title: '백업 복원',
        message: `백업 파일에서 항목 ${data.subjects.length}개, 기록 ${data.records.length}건을 불러옵니다.\n현재 데이터는 모두 대체됩니다. 계속할까요?`,
        confirmLabel: '복원',
        danger: true,
      });
      if (!ok) return;
      replaceAll(data);
      setMessage({ type: 'ok', text: `복원 완료: 항목 ${data.subjects.length}개, 기록 ${data.records.length}건` });
    } catch (e) {
      setMessage({ type: 'error', text: e instanceof Error ? e.message : '복원에 실패했습니다.' });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const onReset = async () => {
    const ok = await confirm({
      title: '전체 초기화',
      message: '모든 공부 항목과 기록이 삭제됩니다. 클라우드에 로그인되어 있다면 클라우드 데이터도 함께 삭제되며, 이 작업은 되돌릴 수 없습니다.\n먼저 JSON 백업을 받아두는 것을 권장합니다.',
      confirmLabel: '모두 삭제',
      danger: true,
    });
    if (ok) {
      resetAll();
      setMessage({ type: 'ok', text: '모든 데이터를 삭제했습니다.' });
    }
  };

  return (
    <Card>
      <SectionTitle>데이터 관리</SectionTitle>
      <p className="mb-3 text-sm text-muted">
        데이터는 이 브라우저의 LocalStorage에 저장됩니다. 현재 항목 {subjects.length}개, 기록 {records.length}건.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={exportJson}>JSON 백업</Button>
        <Button onClick={() => fileRef.current?.click()}>JSON 복원</Button>
        <Button onClick={exportCsv} disabled={records.length === 0}>CSV 내보내기</Button>
        <Button variant="ghost" className="text-danger hover:text-danger" onClick={onReset}>전체 초기화</Button>
        <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      </div>
      {message && (
        <p role="status" className={`mt-3 text-sm ${message.type === 'error' ? 'text-danger' : 'text-accent'}`}>{message.text}</p>
      )}
    </Card>
  );
}
