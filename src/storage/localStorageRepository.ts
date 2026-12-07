import type { AppData, ThemeMode } from '../types';
import { sanitizeAppData } from '../lib/backup';
import type { SettingsRepository, StudyRepository } from './repository';

export const DATA_KEY = 'studylog.data.v1';
export const THEME_KEY = 'studylog.theme';

export class LocalStorageStudyRepository implements StudyRepository {
  constructor(private readonly key = DATA_KEY) {}

  async load(): Promise<AppData | null> {
    const raw = localStorage.getItem(this.key);
    if (!raw) return null;
    try {
      return sanitizeAppData(JSON.parse(raw));
    } catch {
      // 손상된 데이터는 덮어쓰기 전에 보존
      localStorage.setItem(`${this.key}.corrupted`, raw);
      return null;
    }
  }

  async save(data: AppData): Promise<void> {
    localStorage.setItem(this.key, JSON.stringify(data));
  }

  async clear(): Promise<void> {
    localStorage.removeItem(this.key);
  }
}

export class LocalStorageSettingsRepository implements SettingsRepository {
  getTheme(): ThemeMode {
    const v = localStorage.getItem(THEME_KEY);
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
  }
  setTheme(theme: ThemeMode): void {
    localStorage.setItem(THEME_KEY, theme);
  }
}

/** 앱 전체에서 사용하는 기본 구현체 (교체 지점) */
export const studyRepository: StudyRepository = new LocalStorageStudyRepository();
export const settingsRepository: SettingsRepository = new LocalStorageSettingsRepository();
