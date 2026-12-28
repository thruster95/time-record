import type { StudyRecord } from '../../types';
import { useStudy } from '../../store/StudyContext';
import { useConfirm } from '../ui/ConfirmProvider';
import { IconButton } from '../ui/Button';
import { EditIcon, TrashIcon } from '../ui/Icons';
import { formatDuration } from '../../lib/format';
import { formatKoreanDate } from '../../lib/date';
import { useRecordEditor } from './RecordEditor';

export function SubjectDot({ color }: { color: string }) {
  return <span className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />;
}

export function RecordList({ records, showDate = false }: { records: StudyRecord[]; showDate?: boolean }) {
  const { subjectMap, deleteRecord } = useStudy();
  const { openEdit } = useRecordEditor();
  const confirm = useConfirm();

  const onDelete = async (r: StudyRecord) => {
    const ok = await confirm({
      title: '기록 삭제',
      message: `${formatKoreanDate(r.date)} ${subjectMap.get(r.subjectId)?.name ?? ''} ${formatDuration(r.minutes)} 기록을 삭제할까요?`,
      confirmLabel: '삭제',
      danger: true,
    });
    if (ok) deleteRecord(r.id);
  };

  return (
    <ul className="divide-y divide-line">
      {records.map((r) => {
        const subject = subjectMap.get(r.subjectId);
        return (
          <li key={r.id} className="flex items-start gap-2 py-2.5">
            {/* 점·이름·시간을 한 줄에 두고 아이콘 버튼 높이(32px)에 맞춰 세로 중앙 정렬 */}
            <div className="flex min-h-8 min-w-0 flex-1 flex-col justify-center">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <SubjectDot color={subject?.color ?? '#999'} />
                <span className="text-sm font-medium leading-5">{subject?.name ?? '(삭제된 항목)'}</span>
                <span className="tabular text-sm leading-5 text-accent">{formatDuration(r.minutes)}</span>
                {showDate && <span className="text-xs leading-5 text-muted">{formatKoreanDate(r.date)}</span>}
              </div>
              {r.memo && (
                <p className="mt-0.5 whitespace-pre-wrap break-words pl-[18px] text-sm text-muted">{r.memo}</p>
              )}
            </div>
            <div className="flex shrink-0">
              <IconButton label="수정" onClick={() => openEdit(r)}><EditIcon width={16} height={16} /></IconButton>
              <IconButton label="삭제" onClick={() => onDelete(r)}><TrashIcon width={16} height={16} /></IconButton>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
