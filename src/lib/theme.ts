export type ThemeMode = 'light' | 'dark';
export type FontId = 'bricolage' | 'schibsted' | 'system' | 'google-custom';

export interface ThemePrefs {
  mode: ThemeMode;
  font: FontId;
  googleFontFamily?: string;
}

const STORAGE_KEY = 'local-wrapped-theme';
const FONT_STORAGE_KEY = 'local-wrapped-font';
const GOOGLE_FONT_STORAGE_KEY = 'local-wrapped-google-font';

const DEFAULTS: ThemePrefs = { mode: 'dark', font: 'system' };


export function loadPrefs(): ThemePrefs {
  if (typeof window === 'undefined') return DEFAULTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const fontRaw = localStorage.getItem(FONT_STORAGE_KEY);
    const googleFontRaw = localStorage.getItem(GOOGLE_FONT_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as { mode?: string; font?: string; googleFontFamily?: string }) : {};
    const mode = parsed.mode === 'light' || parsed.mode === 'dark' ? parsed.mode : DEFAULTS.mode;
    const font =
      fontRaw === 'bricolage' || fontRaw === 'schibsted' || fontRaw === 'system' || fontRaw === 'google-custom'
        ? (fontRaw as FontId)
        : DEFAULTS.font;
    return {
      mode,
      font,
      googleFontFamily: parsed.googleFontFamily ?? googleFontRaw ?? undefined,
    };
  } catch {
    return DEFAULTS;
  }
}

export function savePrefs(prefs: ThemePrefs): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: prefs.mode, font: prefs.font, googleFontFamily: prefs.googleFontFamily }));
    localStorage.setItem(FONT_STORAGE_KEY, prefs.font);
    if (prefs.googleFontFamily) {
      localStorage.setItem(GOOGLE_FONT_STORAGE_KEY, prefs.googleFontFamily);
    }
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
  if (prefs.font === 'google-custom' && prefs.googleFontFamily) {
    root.style.setProperty('--lw-google-font-family', `"${prefs.googleFontFamily}", ui-sans-serif, system-ui, sans-serif`);
  } else {
    root.style.removeProperty('--lw-google-font-family');
  }
}

export const FONT_LABELS: Record<FontId, string> = {
  bricolage: 'Bricolage Grotesque',
  schibsted: 'Schibsted Grotesk',
  system: 'System UI',
  'google-custom': 'Google Fonts',
};

export const FONT_FAMILIES: Record<FontId, string> = {
  bricolage:
    '"Hiragino Maru Gothic ProN", "Segoe UI Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  schibsted:
    '"Helvetica Neue", Helvetica, "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif',
  system: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  'google-custom': 'var(--lw-google-font-family, ui-sans-serif, system-ui, sans-serif)',
};

export const GOOGLE_FONTS: string[] = [
  'Inter',
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Poppins',
  'Raleway',
  'Source Sans Pro',
  'Ubuntu',
  'Manrope',
  'Space Grotesk',
  'Outfit',
  'Plus Jakarta Sans',
  'DM Sans',
  'Urbanist',
];

export const THEME_STORAGE_KEY = STORAGE_KEY;
