export type ThemeMode = 'light' | 'dark';
export type FontId = 'bricolage' | 'schibsted' | 'system';

export interface ThemePrefs {
  mode: ThemeMode;
  font: FontId;
}

const STORAGE_KEY = 'local-wrapped-theme';
const FONT_STORAGE_KEY = 'local-wrapped-font';

const DEFAULTS: ThemePrefs = { mode: 'dark', font: 'schibsted' };

const FONT_FACE_URL =
  'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;600&family=Schibsted+Grotesk:wght@400;600&display=swap';

let fontStyleElement: HTMLStyleElement | null = null;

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
  root.style.colorScheme = prefs.mode;
  loadGoogleFonts();
}

/**
 * Injects the Google Fonts stylesheet once. Fonts are served from Google Fonts
 * and selected by the user; the CSP in index.html allows fonts.googleapis.com
 * (styles) and fonts.gstatic.com (font files) only.
 */
function loadGoogleFonts(): void {
  if (typeof document === 'undefined' || fontStyleElement) return;
  const existing = document.querySelector('link[data-lw-fonts]');
  if (existing) {
    fontStyleElement = existing as unknown as HTMLStyleElement;
    return;
  }
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = FONT_FACE_URL;
  link.setAttribute('data-lw-fonts', 'true');
  link.crossOrigin = 'anonymous';
  document.head.appendChild(link);
  fontStyleElement = link as unknown as HTMLStyleElement;
}

export const FONT_LABELS: Record<FontId, string> = {
  bricolage: 'Bricolage Grotesque',
  schibsted: 'Schibsted Grotesk',
  system: 'System UI',
};

export const FONT_FAMILIES: Record<FontId, string> = {
  bricolage: '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif',
  schibsted: '"Schibsted Grotesk", ui-sans-serif, system-ui, sans-serif',
  system: 'ui-sans-serif, system-ui, sans-serif',
};

export const THEME_STORAGE_KEY = STORAGE_KEY;
