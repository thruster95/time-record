import { lazy, Suspense, useState } from 'react';
import { StudyProvider, useStudy } from './store/StudyContext';
import { ConfirmProvider } from './components/ui/ConfirmProvider';
import { RecordEditorProvider } from './components/records/RecordEditor';
import { AppShell } from './components/layout/AppShell';
import type { TabId } from './components/layout/nav';
import { HomePage } from './features/home/HomePage';
import { CalendarPage } from './features/calendar/CalendarPage';
const StatsPage = lazy(() => import('./features/stats/StatsPage').then((m) => ({ default: m.StatsPage })));
import { SettingsPage } from './features/settings/SettingsPage';
import { SharePage } from './features/share/SharePage';
import { useTheme } from './hooks/useTheme';
import { SyncProvider } from './sync/SyncProvider';

function Content() {
  const { ready } = useStudy();
  const [tab, setTab] = useState<TabId>('home');
  const themeApi = useTheme();
  if (!ready) return null;
  return (
    <AppShell tab={tab} onTabChange={setTab}>
      {tab === 'home' && <HomePage />}
      {tab === 'calendar' && <CalendarPage />}
      {tab === 'stats' && (
        <Suspense fallback={<p className="text-sm text-muted">불러오는 중…</p>}>
          <StatsPage />
        </Suspense>
      )}
      {tab === 'share' && <SharePage />}
      {tab === 'settings' && <SettingsPage theme={themeApi.theme} onThemeChange={themeApi.setTheme} />}
    </AppShell>
  );
}

export default function App() {
  return (
    <StudyProvider>
      <ConfirmProvider>
        <SyncProvider>
          <RecordEditorProvider>
            <Content />
          </RecordEditorProvider>
        </SyncProvider>
      </ConfirmProvider>
    </StudyProvider>
  );
}
