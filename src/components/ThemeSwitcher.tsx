import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'framer-motion';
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

/** Subtle rise-in for list items. */
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 4 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, bounce: 0, duration: 0.18 } },
};

export function ThemeSwitcher({ className }: ThemeSwitcherProps) {
  const reduceMotion = useReducedMotion();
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
      const href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(googleFontFamily)}:wght@400;700&display=swap`;
      let existing = document.getElementById('lw-google-font');
      if (!existing) {
        const link = document.createElement('link');
        link.id = 'lw-google-font';
        link.rel = 'stylesheet';
        link.href = href;
        document.head.appendChild(link);
        linkRef.current = link;
      } else if (existing.getAttribute('href') !== href) {
        existing.setAttribute('href', href);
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
        className="w-[256px] rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface)] p-4 text-[var(--lw-text)] shadow-[var(--lw-shadow-strong)]"
        style={{ borderColor: 'var(--lw-border)' }}
      >
        <motion.div
          initial={reduceMotion ? 'show' : 'hidden'}
          animate="show"
          variants={reduceMotion ? undefined : popoverVariants}
          className="space-y-3"
        >
          <div className="flex items-center justify-between px-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text-muted)]">
              Appearance
            </p>
          </div>

          {/* Dark / Light toggle */}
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

          {/* Fonts */}
          <div className="border-t border-[var(--lw-border-soft)] pt-2 px-1">
            <p className="px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text-muted)] mb-2">
              Font
            </p>
            <div className="grid gap-1 px-1">
              {Object.entries(FONT_LABELS).map(([id, label]) => {
                const selected = id === font;
                const family = FONT_FAMILIES[id as FontId];
                return (
                  <motion.button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-label={label}
                    onClick={() => selectFont(id as FontId)}
                    whileHover={{ backgroundColor: 'var(--lw-surface-strong)' }}
                    whileTap={{ scale: 0.97 }}
                    variants={reduceMotion ? undefined : itemVariants}
                    initial="hidden"
                    animate="show"
                    className={`flex items-center gap-2 rounded border px-2 py-2 text-left transition-colors duration-150 ease-out ${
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
                  </motion.button>
                );
              })}
            </div>

            {/* Google Fonts — separate block, not a duplicate list entry */}
            <div className="border-t border-[var(--lw-border-soft)] pt-2 mt-2 px-1">
              <div className="flex items-center gap-2 px-1 mb-1">
                <Search size={12} className="shrink-0 opacity-50" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/60">
                  Google Fonts
                </span>
              </div>
              <div className="relative px-1 mb-2">
                <Search size={13} className="absolute left-2 top-2 text-[var(--lw-text-soft)]" />
                <input
                  type="text"
                  placeholder="Search fonts…"
                  value={googleQuery}
                  onChange={(e) => setGoogleQuery(e.target.value)}
                  className="w-full pl-7 pr-2 py-1.5 rounded border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] text-[10px] text-[var(--lw-text)] focus:border-[var(--lw-text)] focus:outline-none transition-colors duration-150 ease-out"
                />
              </div>
              <AnimatePresence>
                {filteredGoogleFonts.length > 0 ? (
                  <motion.div
                    initial={reduceMotion ? 'show' : 'hidden'}
                    animate="show"
                    exit="hidden"
                    variants={reduceMotion ? undefined : itemVariants}
                    className="max-h-32 overflow-y-auto space-y-0.5 px-1"
                  >
                    {filteredGoogleFonts.map((family) => {
                      const selected = googleFontFamily === family;
                      return (
                        <motion.button
                          key={family}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => selectFont('google-custom', family)}
                          whileHover={{ backgroundColor: 'var(--lw-surface-strong)' }}
                          whileTap={{ scale: 0.97 }}
                          variants={reduceMotion ? undefined : itemVariants}
                          initial="hidden"
                          animate="show"
                          exit="hidden"
                          className={`flex items-center justify-between rounded px-2 py-1.5 text-[9px] transition-colors duration-150 ease-out ${
                            selected
                              ? 'bg-[var(--lw-bg-secondary)] text-[var(--lw-text)]'
                              : 'hover:bg-[var(--lw-surface-strong)] text-[var(--lw-text)]/70'
                          }`}
                        >
                          <span className="font-medium">{family}</span>
                          {selected ? (
                            <span className="text-[var(--lw-text)]">{'✓'}</span>
                          ) : null}
                        </motion.button>
                      );
                    })}
                  </motion.div>
                ) : (
                  <p className="text-[9px] text-[var(--lw-text-muted)] px-2 py-1 italic">
                    {googleQuery ? 'No fonts found' : 'Type to search'}
                  </p>
                )}
              </AnimatePresence>
            </div>
          </div>

          <div className="border-t border-[var(--lw-border-soft)] pt-3 mt-1 px-1">
            <p className="text-[8px] font-medium leading-[1.5] text-[var(--lw-text-soft)]">
              Your choice is saved in this browser and never leaves your device.
              {isGoogle && (
                <span className="block mt-1 text-[7px] text-amber-200/60 italic">
                  Google Fonts are loaded from fonts.googleapis.com when applied.
                </span>
              )}
            </p>
          </div>
        </motion.div>
      </PopoverContent>
    </Popover>
  );
}
