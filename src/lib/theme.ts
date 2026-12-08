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

export const GOOGLE_FONTS = [
  'Inter',
  'Roboto',
  'Open Sans',
  'Lato',
  'Montserrat',
  'Poppins',
  'Raleway',
  'Source Sans 3',
  'Ubuntu',
  'Manrope',
  'Space Grotesk',
  'Outfit',
  'Plus Jakarta Sans',
  'DM Sans',
  'Urbanist',
] as const;

export const GOOGLE_FONT_CSS_FAMILIES: Record<(typeof GOOGLE_FONTS)[number], string> = {
  Inter: 'Inter Variable',
  Roboto: 'Roboto Variable',
  'Open Sans': 'Open Sans Variable',
  Lato: 'Lato',
  Montserrat: 'Montserrat Variable',
  Poppins: 'Poppins',
  Raleway: 'Raleway Variable',
  'Source Sans 3': 'Source Sans 3',
  Ubuntu: 'Ubuntu',
  Manrope: 'Manrope Variable',
  'Space Grotesk': 'Space Grotesk Variable',
  Outfit: 'Outfit Variable',
  'Plus Jakarta Sans': 'Plus Jakarta Sans Variable',
  'DM Sans': 'DM Sans Variable',
  Urbanist: 'Urbanist Variable',
};


export function loadPrefs(): ThemePrefs {
  if (typeof window === 'undefined') return DEFAULTS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const fontRaw = localStorage.getItem(FONT_STORAGE_KEY);
    const googleFontRaw = localStorage.getItem(GOOGLE_FONT_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as { mode?: string; font?: string; googleFontFamily?: string }) : {};
    const mode = parsed.mode === 'light' || parsed.mode === 'dark' ? parsed.mode : DEFAULTS.mode;
    const storedGoogleFont = parsed.googleFontFamily ?? googleFontRaw ?? undefined;
    const googleFontFamily =
      storedGoogleFont === 'Source Sans Pro' ? 'Source Sans 3' : storedGoogleFont;
    const supportedGoogleFont =
      googleFontFamily && googleFontFamily in GOOGLE_FONT_CSS_FAMILIES
        ? googleFontFamily
        : undefined;
    const storedFont =
      fontRaw === 'google-custom' && !supportedGoogleFont ? DEFAULTS.font : fontRaw;
    const font =
      storedFont === 'bricolage' || storedFont === 'schibsted' || storedFont === 'system' || storedFont === 'google-custom'
        ? (storedFont as FontId)
        : DEFAULTS.font;
    return {
      mode,
      font,
      googleFontFamily: supportedGoogleFont,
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
    } else {
      localStorage.removeItem(GOOGLE_FONT_STORAGE_KEY);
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
  const googleFont = prefs.googleFontFamily
    ? GOOGLE_FONT_CSS_FAMILIES[prefs.googleFontFamily as keyof typeof GOOGLE_FONT_CSS_FAMILIES]
    : undefined;
  if (prefs.font === 'google-custom' && googleFont) {
    root.style.setProperty('--lw-google-font-family', `"${googleFont}", ui-sans-serif, system-ui, sans-serif`);
  } else {
    root.style.removeProperty('--lw-google-font-family');
  }
}

export const FONT_LABELS: Record<Exclude<FontId, 'google-custom'>, string> = {
  bricolage: 'Bricolage Grotesque',
  schibsted: 'Schibsted Grotesk',
  system: 'System UI',
};

export const FONT_FAMILIES: Record<FontId, string> = {
  bricolage:
    '"Bricolage Grotesque Variable", "Segoe UI Variable", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  schibsted:
    '"Helvetica Neue", Helvetica, "Segoe UI", -apple-system, BlinkMacSystemFont, sans-serif',
  system: 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  'google-custom': 'var(--lw-google-font-family, ui-sans-serif, system-ui, sans-serif)',
};

export const THEME_STORAGE_KEY = STORAGE_KEY;
