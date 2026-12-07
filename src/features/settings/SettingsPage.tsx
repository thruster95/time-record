import { Card, PageHeader, SectionTitle } from '../../components/ui/Card';
import { Segmented } from '../../components/ui/Segmented';
import type { ThemeMode } from '../../types';
import { SubjectManager } from './SubjectManager';
import { DataManager } from './DataManager';
import { CloudSync } from './CloudSync';

export function SettingsPage({ theme, onThemeChange }: { theme: ThemeMode; onThemeChange: (t: ThemeMode) => void }) {
  return (
    <div>
      <PageHeader title="설정" />
      <div className="grid gap-5">
        <Card>
          <SectionTitle>화면 테마</SectionTitle>
          <Segmented
            label="화면 테마"
            value={theme}
            onChange={onThemeChange}
            options={[
              { value: 'light', label: '라이트' },
              { value: 'dark', label: '다크' },
              { value: 'system', label: '시스템' },
            ]}
          />
        </Card>
        <CloudSync />
        <SubjectManager />
        <DataManager />
      </div>
    </div>
  );
}
