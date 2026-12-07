import { useCallback, useEffect, useState } from 'react';
import type { ThemeMode } from '../types';
import { settingsRepository } from '../storage/localStorageRepository';

function applyTheme(mode: ThemeMode) {
  const dark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#191919' : '#16a34a');
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(() => settingsRepository.getTheme());

  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  const setTheme = useCallback((t: ThemeMode) => {
    settingsRepository.setTheme(t);
    setThemeState(t);
  }, []);

  return { theme, setTheme };
}
