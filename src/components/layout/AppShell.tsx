import type { ReactNode } from 'react';
import { TABS, type TabId } from './nav';
import { syncConfigured } from '../../sync/supabaseClient';

// 함께 탭은 클라우드가 설정된 경우에만 보인다.
const VISIBLE_TABS = TABS.filter((t) => t.id !== 'share' || syncConfigured);

export function AppShell({
  tab, onTabChange, children,
}: { tab: TabId; onTabChange: (t: TabId) => void; children: ReactNode }) {
  return (
    <div className="min-h-dvh md:flex">
      {/* 데스크톱 사이드바 */}
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r border-line bg-bg px-3 py-5 md:flex">
        <div className="mb-6 flex items-center gap-2 px-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-fg">S</span>
          <span className="text-base font-bold tracking-tight">Study Log</span>
        </div>
        <nav className="flex flex-col gap-1" aria-label="주 메뉴">
          {VISIBLE_TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => onTabChange(id)}
              aria-current={tab === id ? 'page' : undefined}
              className={`flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                tab === id ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg'
              }`}
            >
              <Icon /> {label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 sm:px-6 md:pb-10 md:pt-8">{children}</main>

      {/* 모바일 하단 내비게이션 */}
      <nav
        aria-label="주 메뉴"
        style={{ gridTemplateColumns: `repeat(${VISIBLE_TABS.length}, minmax(0, 1fr))` }}
        className="fixed inset-x-0 bottom-0 z-40 grid border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {VISIBLE_TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => onTabChange(id)}
            aria-current={tab === id ? 'page' : undefined}
            className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              tab === id ? 'text-accent' : 'text-muted'
            }`}
          >
            <Icon width={22} height={22} /> {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
