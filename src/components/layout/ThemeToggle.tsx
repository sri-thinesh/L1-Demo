'use client';

import * as React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { Button } from '../ui/Button';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'l1:v1:ui';
const THEME_ORDER: readonly ThemePreference[] = ['light', 'dark', 'system'];
const listeners = new Set<() => void>();

function readStoredTheme(): ThemePreference {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return 'system';
    const parsed = JSON.parse(raw) as { theme?: unknown };
    if (
      parsed.theme === 'light' ||
      parsed.theme === 'dark' ||
      parsed.theme === 'system'
    ) {
      return parsed.theme;
    }
    return 'system';
  } catch {
    return 'system';
  }
}

function writeStoredTheme(theme: ThemePreference): void {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const prev = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...prev, version: 1, theme }),
    );
  } catch {
    // Ignore storage failures in restricted browsing contexts.
  }
}

function applyTheme(theme: ThemePreference): void {
  const prefersDark =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const resolved =
    theme === 'dark' || (theme === 'system' && prefersDark) ? 'dark' : 'light';
  document.documentElement.dataset.theme = resolved;
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      applyTheme(readStoredTheme());
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('storage', onStorage);
  };
}

function emitChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function ThemeToggle() {
  const theme = React.useSyncExternalStore<ThemePreference>(
    subscribe,
    readStoredTheme,
    () => 'system',
  );

  React.useEffect(() => {
    applyTheme(theme);
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      if (readStoredTheme() === 'system') applyTheme('system');
    };
    mq.addEventListener('change', onSystemChange);
    return () => mq.removeEventListener('change', onSystemChange);
  }, [theme]);

  function cycleTheme() {
    const nextIdx = (THEME_ORDER.indexOf(theme) + 1) % THEME_ORDER.length;
    const next = THEME_ORDER[nextIdx] ?? 'system';
    writeStoredTheme(next);
    applyTheme(next);
    emitChange();
  }

  const label =
    theme === 'light'
      ? 'Theme: Light (switch to dark)'
      : theme === 'dark'
        ? 'Theme: Dark (switch to system)'
        : 'Theme: System (switch to light)';

  return (
    <Button
      variant="ghost"
      size="icon"
      data-testid="theme-toggle"
      aria-label={label}
      title={label}
      onClick={cycleTheme}
    >
      {theme === 'light' ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : theme === 'dark' ? (
        <Moon className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Monitor className="h-4 w-4" aria-hidden="true" />
      )}
    </Button>
  );
}
