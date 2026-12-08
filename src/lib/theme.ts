export type ThemeMode = 'light' | 'dark';
export type FontId = 'bricolage' | 'schibsted' | 'system';

export interface ThemePrefs {
  mode: ThemeMode;
  font: FontId;
}

const STORAGE_KEY = 'local-wrapped-theme';
const FONT_STORAGE_KEY = 'local-wrapped-font';

const DEFAULTS: ThemePrefs = { mode: 'dark', font: 'schibsted' };


export function loadPrefs(): ThemePrefs {
  if (typeof window === 'undefined') return DEFAULTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const fontRaw = localStorage.getItem(FONT_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as { mode?: string }) : {};
    const mode = parsed.mode === 'light' || parsed.mode === 'dark' ? parsed.mode : DEFAULTS.mode;
    const font =
      fontRaw === 'bricolage' || fontRaw === 'schibsted' || fontRaw === 'system' ? fontRaw : DEFAULTS.font;
    return { mode, font };
  } catch {
    return DEFAULTS;
  }
}

export function savePrefs(prefs: ThemePrefs): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: prefs.mode }));
    localStorage.setItem(FONT_STORAGE_KEY, prefs.font);
  } catch {
    // localStorage may be unavailable or quota-limited in private browsing.
  }
}

export function applyTheme(prefs: ThemePrefs): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', prefs.mode);
  root.setAttribute('data-font', prefs.font);
  root.classList.toggle('dark', prefs.mode === 'dark');
  root.style.colorScheme = prefs.mode;
}

export const FONT_LABELS: Record<FontId, string> = {
  bricolage: 'Bricolage Grotesque',
  schibsted: 'Schibsted Grotesk',
  system: 'System UI',
};

export const FONT_FAMILIES: Record<FontId, string> = {
  bricolage:
    '"Hiragino Maru Gothic ProN", "Segoe UI Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  schibsted:
    '"Helvetica Neue", Helvetica, "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif',
  system: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
};

export const THEME_STORAGE_KEY = STORAGE_KEY;
