import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly STORAGE_KEY = 'cuartech_theme';
  readonly isDark = signal<boolean>(false);

  constructor() {
    const saved = localStorage.getItem(this.STORAGE_KEY);
    const prefersDark =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;

    const initialDark = saved ? saved === 'dark' : prefersDark;
    this.applyTheme(initialDark, false);
  }

  toggleTheme(): void {
    this.applyTheme(!this.isDark(), true);
  }

  private applyTheme(dark: boolean, persist: boolean): void {
    this.isDark.set(dark);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', dark);
    }
    if (persist) {
      localStorage.setItem(this.STORAGE_KEY, dark ? 'dark' : 'light');
    }
  }
}
