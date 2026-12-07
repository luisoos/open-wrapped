import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Moon, Sun } from 'lucide-react';
import { applyTheme, FONT_LABELS, FONT_FAMILIES, type FontId, type ThemeMode, loadPrefs, savePrefs } from '../lib/theme';

const EASE = [0.22, 1, 0.36, 1] as const;

interface ThemeSwitcherProps {
  className?: string;
  /** Where the popup opens relative to the trigger button. */
  placement?: 'top' | 'bottom';
}

export function ThemeSwitcher({ className, placement = 'bottom' }: ThemeSwitcherProps) {
  const prefs = useMemo(() => loadPrefs(), []);
  const [mode, setMode] = useState<ThemeMode>(prefs.mode);
  const [font, setFont] = useState<FontId>(prefs.font);
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  // Apply theme to the document whenever prefs change (including initial load).
  useEffect(() => {
    applyTheme({ mode, font });
    savePrefs({ mode, font });
  }, [mode, font]);

  const toggleMode = useCallback(() => setMode((current) => (current === 'light' ? 'dark' : 'light')), []);

  const selectFont = useCallback((next: FontId) => setFont(next), []);

  const togglePopup = useCallback(() => setOpen((current) => !current), []);

  // Close popup when clicking outside.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!open) return;
      if (anchorRef.current && !anchorRef.current.contains(event.target as Node)) {
        if (popupRef.current && !popupRef.current.contains(event.target as Node)) {
          setOpen(false);
        }
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (open && event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const isDark = mode === 'dark';
  const isBelow = placement === 'bottom';

  return (
    <div className="relative inline-block shrink-0" style={{ display: 'inline-flex' }}>
      <button
        ref={anchorRef}
        type="button"
        aria-label={isDark ? 'Zum Hellmodus wechseln' : 'Zum Dunkelmodus wechseln'}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={togglePopup}
        className={`relative shrink-0 items-center justify-center rounded-lg border transition-colors duration-200 active:scale-[0.97] ${className}`}
        style={{
          borderColor: 'var(--lw-border)',
          backgroundColor: 'var(--lw-surface)',
          color: 'var(--lw-text)',
        }}
      >
        {isDark ? <Sun size={14} className="text-yellow-400" /> : <Moon size={14} className="text-indigo-400" />}
        <span className="absolute -inset-px rounded-lg border border-[var(--lw-border-soft)] opacity-0 hover:opacity-100 pointer-events-none transition-opacity duration-200" />
      </button>

      {/* Popup opens where the switcher sits, anchored to the trigger button. */}
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: isBelow ? 8 : -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: isBelow ? 8 : -8 }}
            transition={{ duration: 0.22, ease: EASE }}
            onClick={(event) => event.stopPropagation()}
            ref={popupRef}
            className={`z-[50] w-[252px] rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface)] shadow-[var(--lw-shadow-strong)] p-3 text-[var(--lw-text)] ${
              isBelow
                ? 'absolute top-full left-1/2 -translate-x-1/2 mt-1.5'
                : 'absolute -bottom-full left-1/2 -translate-x-1/2 mb-1.5'
            }`}
            style={{ borderColor: 'var(--lw-border)' }}
          >
            {/* Caret pointing back at the trigger button. */}
            <div
              className={`absolute left-1/2 -translate-x-1/2 h-2.5 w-2.5 rotate-45 border-[var(--lw-border)] bg-[var(--lw-surface)] ${
                isBelow ? '-top-[9px] border-t border-l' : '-bottom-[9px] border-b border-r'
              }`}
            />

            <div className="flex items-center justify-between mb-3 px-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text-muted)]">
                Appearance
              </p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[var(--lw-border-soft)] bg-[var(--lw-bg-secondary)] text-[var(--lw-text-soft)] transition hover:bg-[var(--lw-border-soft)]"
              >
                <Check size={10} className="text-[var(--lw-text)]" />
              </button>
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
                <button
                  type="button"
                  role="switch"
                  aria-checked={isDark}
                  onClick={toggleMode}
                  className="relative inline-flex h-6 w-11 shrink-0 rounded-full border border-[var(--lw-border-soft)] transition-colors duration-300 focus-visible:outline-none"
                  style={{
                    backgroundColor: isDark ? 'var(--lw-text)' : 'var(--lw-bg-secondary)',
                  }}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transform transition-transform duration-300 ${
                      isDark ? 'translate-x-5' : 'translate-x-1'
                    }`}
                  />
                </button>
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
                        onClick={() => selectFont(id as FontId)}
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
                        <span className="text-[11px] leading-none">{label}</span>
                        {selected ? <Check size={10} className="text-[var(--lw-text)] ml-auto" /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-[var(--lw-border-soft)] pt-3 mt-2 px-1">
                <p className="text-[9px] font-medium leading-[1.5] text-[var(--lw-text-soft)]">
                  Your choice is saved in this browser and never leaves your device.
                </p>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
