import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion';
import { Check, Loader2, Moon, Search, Sun, Type } from 'lucide-react';
import { cn } from './ui/utils';
import {
  applyTheme,
  FONT_LABELS,
  FONT_FAMILIES,
  GOOGLE_FONTS,
  GOOGLE_FONT_CSS_FAMILIES,
  type FontId,
  type ThemeMode,
  loadPrefs,
  savePrefs,
} from '../lib/theme';
import { loadGoogleFont } from '../lib/fontCatalog';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { Switch } from './ui/switch';

interface ThemeSwitcherProps {
  className?: string;
}

/** Critically damped spring (Apple default): no overshoot, snappy settle. */
const popoverVariants: Variants = {
  hidden: { opacity: 0, scale: 0.96, y: 6 },
  show: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: { type: 'spring' as const, bounce: 0, duration: 0.28 },
  },
};

export function ThemeSwitcher({ className }: ThemeSwitcherProps) {
  const reduceMotion = useReducedMotion();
  const prefs = useMemo(() => loadPrefs(), []);
  const [mode, setMode] = useState<ThemeMode>(prefs.mode);
  const [font, setFont] = useState<FontId>(prefs.font);
  const [googleFontFamily, setGoogleFontFamily] = useState(prefs.googleFontFamily ?? '');
  const [open, setOpen] = useState(false);
  const [googleQuery, setGoogleQuery] = useState('');
  const [fontLoading, setFontLoading] = useState(false);
  const [fontError, setFontError] = useState<string | null>(null);

  const searchQuery = googleQuery.trim().toLowerCase();
  const filteredGoogleFonts = useMemo(() => {
    if (!searchQuery) return [];
    return GOOGLE_FONTS.filter((family) => family.toLowerCase().includes(searchQuery));
  }, [searchQuery]);

  const cssGoogleFontFamily = googleFontFamily
    ? GOOGLE_FONT_CSS_FAMILIES[googleFontFamily as keyof typeof GOOGLE_FONT_CSS_FAMILIES]
    : undefined;

  useEffect(() => {
    applyTheme({ mode, font, googleFontFamily });
    savePrefs({ mode, font, googleFontFamily });
  }, [mode, font, googleFontFamily]);

  useEffect(() => {
    if (font !== 'google-custom' || !googleFontFamily) {
      setFontLoading(false);
      setFontError(null);
      return;
    }

    let active = true;
    setFontLoading(true);
    setFontError(null);
    void loadGoogleFont(googleFontFamily).then(
      () => {
        if (active) setFontLoading(false);
      },
      (error: unknown) => {
        if (!active) return;
        setFontLoading(false);
        setFontError(error instanceof Error ? error.message : `Could not load ${googleFontFamily}.`);
      },
    );

    return () => {
      active = false;
    };
  }, [font, googleFontFamily]);

  const isDark = mode === 'dark';
  const isGoogle = font === 'google-custom';

  const selectFont = useCallback((next: FontId, family?: string) => {
    setFont(next);
    if (family) setGoogleFontFamily(family);
  }, []);

  return (
    <Popover open={open} onOpenChange={setOpen} modal={false}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={cn('shrink-0 rounded-full', className)}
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
        className="w-[min(22rem,calc(100vw-2rem))] max-h-[min(80vh,42rem)] overflow-y-auto rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface)] p-4 text-[var(--lw-text)] shadow-[var(--lw-shadow-strong)]"
        style={{ borderColor: 'var(--lw-border)' }}
      >
        <motion.div
          initial={reduceMotion ? 'show' : 'hidden'}
          animate="show"
          variants={reduceMotion ? undefined : popoverVariants}
          className="flex flex-col gap-4"
        >
          <div className="flex items-center justify-between px-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text-muted)]">
              Appearance
            </p>
          </div>

          <div className="flex items-center justify-between px-1 py-2">
            <div className="flex items-center gap-2">
              <div
                className="flex size-6 shrink-0 items-center justify-center rounded border border-[var(--lw-border-soft)]"
                style={{ backgroundColor: 'var(--lw-bg-secondary)' }}
              >
                {isDark ? <Moon size={13} className="text-indigo-400" /> : <Sun size={13} className="text-yellow-400" />}
              </div>
              <span className="text-[13px] font-medium text-[var(--lw-text)]">
                {isDark ? 'Dark mode' : 'Light mode'}
              </span>
            </div>
            <Switch
              checked={isDark}
              onCheckedChange={(checked) => setMode(checked ? 'dark' : 'light')}
            />
          </div>

          <div className="border-t border-[var(--lw-border-soft)] px-1 pt-3">
            <p className="mb-2.5 px-1 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text-muted)]">
              Font
            </p>
            <div className="flex flex-col gap-2" role="group" aria-label="Available fonts">
              {Object.entries(FONT_LABELS).map(([id, label]) => {
                const selected = id === font;
                const family = FONT_FAMILIES[id as FontId];
                return (
                  <Button
                    key={id}
                    type="button"
                    variant="outline"
                    size="lg"
                    aria-pressed={selected}
                    onClick={() => selectFont(id as FontId)}
                    className="h-12 w-full justify-start rounded-lg border px-3 text-left text-[13px] transition-colors"
                    style={{
                      borderWidth: '1px',
                      borderColor: selected ? 'var(--lw-text)' : 'var(--lw-border)',
                      backgroundColor: selected ? 'var(--lw-bg-secondary)' : 'var(--lw-surface)',
                      color: 'var(--lw-text)',
                      fontFamily: family,
                      fontWeight: selected ? 600 : 400,
                    }}
                  >
                    <Type data-icon="inline-start" />
                    <span>{label}</span>
                    {selected ? <Check data-icon="inline-end" className="ml-auto" /> : null}
                  </Button>
                );
              })}
            </div>

            <div className="mt-4 border-t border-[var(--lw-border-soft)] pt-4">
              <div className="mb-2.5 flex items-center gap-2 px-1">
                <Search size={15} className="shrink-0 opacity-60" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/70">
                  Google Fonts · local
                </span>
              </div>
              <label className="relative block">
                <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--lw-text-soft)]" />
                <input
                  type="search"
                  aria-label="Search available Google Fonts"
                  placeholder="Search fonts…"
                  value={googleQuery}
                  onChange={(event) => setGoogleQuery(event.target.value)}
                  className="h-12 w-full rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] pl-10 pr-3 text-[14px] text-[var(--lw-text)] outline-none transition-colors placeholder:text-[var(--lw-text-soft)] focus-visible:border-[var(--lw-text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--lw-text)]/20"
                  style={{ borderWidth: '1px' }}
                />
              </label>

              <AnimatePresence mode="wait" initial={false}>
                {searchQuery ? (
                  <motion.div
                    key="font-results"
                    initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="mt-2.5 flex max-h-60 flex-col gap-2 overflow-y-auto pr-1"
                  >
                    {filteredGoogleFonts.length ? (
                      filteredGoogleFonts.map((family) => {
                        const selected = isGoogle && googleFontFamily === family;
                        const familyName =
                          GOOGLE_FONT_CSS_FAMILIES[family as keyof typeof GOOGLE_FONT_CSS_FAMILIES];
                        return (
                          <Button
                            key={family}
                            type="button"
                            variant="outline"
                            size="lg"
                            aria-pressed={selected}
                            onClick={() => selectFont('google-custom', family)}
                            className={`h-12 w-full justify-between rounded-lg border px-3 text-left text-[14px] transition-colors ${
                              selected
                                ? 'bg-[var(--lw-bg-secondary)]'
                                : 'bg-[var(--lw-surface)] hover:bg-[var(--lw-surface-strong)]'
                            }`}
                            style={{
                              borderWidth: '1px',
                              borderColor: selected ? 'var(--lw-text)' : 'var(--lw-border)',
                              color: 'var(--lw-text)',
                              fontFamily: `"${familyName}", sans-serif`,
                            }}
                          >
                            <span>{family}</span>
                            {selected ? <Check data-icon="inline-end" /> : null}
                          </Button>
                        );
                      })
                    ) : (
                      <p className="rounded-lg border border-[var(--lw-border)] px-3 py-3 text-[13px] text-[var(--lw-text-muted)]">
                        No matching local fonts.
                      </p>
                    )}
                  </motion.div>
                ) : (
                  <p className="mt-2.5 px-1 text-[12px] leading-relaxed text-[var(--lw-text-muted)]">
                    Type to search the fonts available offline.
                  </p>
                )}
              </AnimatePresence>

              {isGoogle && googleFontFamily ? (
                <p
                  className="mt-2.5 min-h-5 text-[12px] leading-relaxed text-[var(--lw-text-muted)]"
                  role={fontError ? 'alert' : 'status'}
                >
                  {fontLoading ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="animate-spin" data-icon="inline-start" />
                      Loading {googleFontFamily} locally…
                    </span>
                  ) : fontError ? (
                    fontError
                  ) : (
                    `${googleFontFamily} is ready offline.`
                  )}
                </p>
              ) : null}
            </div>
          </div>

          <div className="border-t border-[var(--lw-border-soft)] px-1 pt-3">
            <p className="text-[11px] font-medium leading-[1.5] text-[var(--lw-text-soft)]">
              Your choice is saved in this browser. Font files are bundled locally; no external request is made.
              {isGoogle && cssGoogleFontFamily ? (
                <span className="mt-1 block" style={{ fontFamily: `"${cssGoogleFontFamily}", sans-serif` }}>
                  Preview: {googleFontFamily}
                </span>
              ) : null}
            </p>
          </div>
        </motion.div>
      </PopoverContent>
    </Popover>
  );
}
