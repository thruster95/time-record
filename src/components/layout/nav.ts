import type { ComponentType, SVGProps } from 'react';
import { CalendarIcon, ChartIcon, HomeIcon, SettingsIcon } from '../ui/Icons';

export type TabId = 'home' | 'calendar' | 'stats' | 'settings';

export const TABS: { id: TabId; label: string; Icon: ComponentType<SVGProps<SVGSVGElement>> }[] = [
  { id: 'home', label: '홈', Icon: HomeIcon },
  { id: 'calendar', label: '달력', Icon: CalendarIcon },
  { id: 'stats', label: '통계', Icon: ChartIcon },
  { id: 'settings', label: '설정', Icon: SettingsIcon },
];
