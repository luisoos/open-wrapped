import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Sun, Search, Type } from 'lucide-react';
import { cn } from './ui/utils';
import {
  applyTheme,
  FONT_LABELS,
  FONT_FAMILIES,
  GOOGLE_FONTS,
  type FontId,
  type ThemeMode,
  loadPrefs,
  savePrefs,
} from '../lib/theme';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Switch } from './ui/switch';

interface ThemeSwitcherProps {
  className?: string;
}

export function ThemeSwitcher({ className }: ThemeSwitcherProps) {
  const prefs = useMemo(() => loadPrefs(), []);
  const [mode, setMode] = useState<ThemeMode>(prefs.mode);
  const [font, setFont] = useState<FontId>(prefs.font);
  const [googleFontFamily, setGoogleFontFamily] = useState(prefs.googleFontFamily ?? '');
  const [open, setOpen] = useState(false);
  const [googleQuery, setGoogleQuery] = useState('');
  const linkRef = useRef<HTMLLinkElement | null>(null);

  const filteredGoogleFonts = useMemo(
    () =>
      GOOGLE_FONTS.filter((f) =>
        f.toLowerCase().includes(googleQuery.toLowerCase()),
      ),
    [googleQuery],
  );

  // Apply theme + persist whenever prefs change (including initial load).
  useEffect(() => {
    applyTheme({ mode, font, googleFontFamily });
    savePrefs({ mode, font, googleFontFamily });
  }, [mode, font, googleFontFamily]);

  // Inject / remove Google Fonts stylesheet link when a custom font is active.
  useEffect(() => {
    if (font === 'google-custom' && googleFontFamily) {
      const existing = document.getElementById('lw-google-font');
      if (!existing) {
        const link = document.createElement('link');
        link.id = 'lw-google-font';
        link.rel = 'stylesheet';
        link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(googleFontFamily)}:wght@400;700&display=swap`;
        document.head.appendChild(link);
        linkRef.current = link;
      } else if (existing.getAttribute('href') !== `https://fonts.googleapis.com/css2?family=${encodeURIComponent(googleFontFamily)}:wght@400;700&display=swap`) {
        existing.setAttribute(
          'href',
          `https://fonts.googleapis.com/css2?family=${encodeURIComponent(googleFontFamily)}:wght@400;700&display=swap`,
        );
      }
    } else {
      const existing = document.getElementById('lw-google-font');
      if (existing) existing.remove();
      linkRef.current = null;
    }
    return () => {
      const existing = document.getElementById('lw-google-font');
      if (existing) existing.remove();
    };
  }, [font, googleFontFamily]);

  const isDark = mode === 'dark';
  const isGoogle = font === 'google-custom';

  const selectFont = useCallback((next: FontId, family?: string) => {
    setFont(next);
    if (family) setGoogleFontFamily(family);
  }, []);

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      modal={false}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn('rounded-full shrink-0', className)}
          aria-label={isDark ? 'Zum Hellmodus wechseln' : 'Zum Dunkelmodus wechseln'}
          aria-haspopup="true"
          aria-expanded={open}
          style={{
            borderColor: 'var(--lw-border)',
            backgroundColor: 'var(--lw-surface)',
            color: 'var(--lw-text)',
          }}
        >
          {isDark ? <Sun size={14} className="text-yellow-400" /> : <Moon size={14} className="text-indigo-400" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="w-[260px] rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface)] p-3 text-[var(--lw-text)] shadow-[var(--lw-shadow-strong)]"
        style={{ borderColor: 'var(--lw-border)' }}
      >
        <div className="flex items-center justify-between mb-3 px-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text-muted)]">
            Appearance
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between px-1 py-2">
            <div className="flex items-center gap-2">
              <div
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-[var(--lw-border-soft)]"
                style={{ backgroundColor: 'var(--lw-bg-secondary)' }}
              >
                {isDark ? <Moon size={12} className="text-indigo-400" /> : <Sun size={12} className="text-yellow-400" />}
              </div>
              <span className="text-[11px] font-medium text-[var(--lw-text)]">
                {isDark ? 'Dark mode' : 'Light mode'}
              </span>
            </div>
            <Switch
              checked={isDark}
              onCheckedChange={(checked) => setMode(checked ? 'dark' : 'light')}
            />
          </div>

          <div className="border-t border-[var(--lw-border-soft)] pt-2">
            <p className="px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text-muted)] mb-1">
              Font
            </p>
            <div className="grid gap-1 px-1">
              {Object.entries(FONT_LABELS).map(([id, label]) => {
                const selected = id === font;
                const family = FONT_FAMILIES[id as FontId];
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={label}
                    onClick={() => {
                      selectFont(id as FontId);
                      if (id === 'google-custom') setGoogleQuery('');
                    }}
                    className={`flex items-center gap-2 rounded border px-2 py-2 text-left transition-colors duration-200 active:scale-[0.98] ${
                      selected
                        ? 'border-[var(--lw-text)] bg-[var(--lw-bg-secondary)]'
                        : 'border-transparent hover:border-[var(--lw-border-soft)] hover:bg-[var(--lw-surface-strong)]'
                    }`}
                    style={{
                      borderColor: selected ? 'var(--lw-text)' : 'transparent',
                      backgroundColor: selected ? 'var(--lw-bg-secondary)' : 'var(--lw-surface)',
                      color: 'var(--lw-text)',
                      fontFamily: family,
                      fontWeight: selected ? 600 : 400,
                    }}
                  >
                    <Type size={11} className="shrink-0 opacity-50" />
                    <span className="text-[11px] leading-none">{label}</span>
                    {selected ? (
                      <span style={{ color: 'var(--lw-text)' }}>{'✓'}</span>
                    ) : null}
                  </button>
                );
              })}
              <button
                type="button"
                role="radio"
                aria-checked={isGoogle}
                aria-label="Google Fonts"
                onClick={() => {
                  selectFont('google-custom', googleFontFamily || 'Inter');
                  setGoogleQuery('');
                }}
                className={`flex items-center gap-2 rounded border px-2 py-2 text-left transition-colors duration-200 active:scale-[0.98] ${
                  isGoogle
                    ? 'border-[var(--lw-text)] bg-[var(--lw-bg-secondary)]'
                    : 'border-transparent hover:border-[var(--lw-border-soft)] hover:bg-[var(--lw-surface-strong)]'
                }`}
                style={{
                  borderColor: isGoogle ? 'var(--lw-text)' : 'transparent',
                  backgroundColor: isGoogle ? 'var(--lw-bg-secondary)' : 'var(--lw-surface)',
                  color: 'var(--lw-text)',
                  fontWeight: isGoogle ? 600 : 400,
                }}
              >
                <Search size={11} className="shrink-0 opacity-50" />
                <span className="text-[11px] leading-none">Google Fonts</span>
                {isGoogle ? <span style={{ color: 'var(--lw-text)' }}>{'✓'}</span> : null}
              </button>
            </div>
          </div>

          {isGoogle && (
            <div className="border-t border-[var(--lw-border-soft)] pt-2 px-1">
              <div className="relative mb-2">
                <Search size={13} className="absolute left-2.5 top-2.5 text-[var(--lw-text-soft)]" />
                <input
                  type="text"
                  placeholder="Search Google Fonts…"
                  value={googleQuery}
                  onChange={(e) => setGoogleQuery(e.target.value)}
                  className="w-full pl-7 pr-2 py-1.5 rounded border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] text-[10px] text-[var(--lw-text)] focus:border-[var(--lw-text)] focus:outline-none transition-colors"
                />
              </div>
              <div className="max-h-40 overflow-y-auto space-y-0.5">
                {filteredGoogleFonts.length === 0 ? (
                  <p className="text-[9px] text-[var(--lw-text-muted)] px-2 py-1 italic">No fonts found</p>
                ) : (
                  filteredGoogleFonts.map((family) => {
                    const selected = googleFontFamily === family;
                    return (
                      <button
                        key={family}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => selectFont('google-custom', family)}
                        className={`flex items-center justify-between rounded px-2 py-1.5 text-[9px] transition-colors active:scale-[0.98] ${
                          selected
                            ? 'bg-[var(--lw-bg-secondary)] text-[var(--lw-text)]'
                            : 'hover:bg-[var(--lw-surface-strong)] text-[var(--lw-text)]/70'
                        }`}
                      >
                        <span className="font-medium">{family}</span>
                        {selected ? (
                          <span className="text-[var(--lw-text)]">{'✓'}</span>
                        ) : null}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          <div className="border-t border-[var(--lw-border-soft)] pt-3 mt-2 px-1">
            <p className="text-[9px] font-medium leading-[1.5] text-[var(--lw-text-soft)]">
              Your choice is saved in this browser and never leaves your device.
              {isGoogle ? (
                <span className="block mt-1 text-[8px] text-amber-200/60 italic">
                  Google Fonts are loaded from fonts.googleapis.com when applied.
                </span>
              ) : null}
            </p>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
