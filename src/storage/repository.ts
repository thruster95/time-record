import type { AppData, ThemeMode } from '../types';

/**
 * 저장소 추상화. UI/스토어는 이 인터페이스에만 의존하므로,
 * 서버 API나 IndexedDB 등으로 교체할 때 구현체만 새로 만들면 된다.
 */
export interface StudyRepository {
  /** 저장된 데이터가 없으면 null */
  load(): Promise<AppData | null>;
  save(data: AppData): Promise<void>;
  clear(): Promise<void>;
}

export interface SettingsRepository {
  getTheme(): ThemeMode;
  setTheme(theme: ThemeMode): void;
}
