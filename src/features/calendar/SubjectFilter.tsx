import type { Subject } from '../../types';

/** 전체 + 공부 항목 칩. 선택값 ''은 전체. */
export function SubjectFilter({
  subjects, value, onChange,
}: { subjects: Subject[]; value: string; onChange: (id: string) => void }) {
  const chip = (active: boolean) =>
    `inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors ${
      active ? 'border-transparent bg-accent text-accent-fg' : 'border-line bg-surface text-muted hover:text-fg'
    }`;
  return (
    <div role="group" aria-label="공부 항목 필터" className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
      <button type="button" aria-pressed={value === ''} onClick={() => onChange('')} className={chip(value === '')}>
        전체
      </button>
      {subjects.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-pressed={value === s.id}
          onClick={() => onChange(s.id)}
          className={chip(value === s.id)}
        >
          <span className="h-2.5 w-2.5 rounded-full ring-1 ring-white/60" style={{ background: s.color }} />
          {s.name}
        </button>
      ))}
    </div>
  );
}
