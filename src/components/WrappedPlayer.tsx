import { CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { toPng } from 'html-to-image';
import { ChevronLeft, ChevronRight, Download, Loader2, Pause, Play, RotateCcw, Upload } from 'lucide-react';
import { computeAnalytics } from '../analytics/engine';
import { buildStory } from '../lib/story';
import { loadPrefs } from '../lib/theme';
import type { ParseFileResult, UnifiedEvent } from '../types/events';
import { SlideContent } from './StorySlides';
import { ThemeSwitcher } from './ThemeSwitcher';
import { UploadDialog } from './UploadDialog';

const SLIDE_DURATION_MS = 7000;

const MIN_CARD_WIDTH = 300;
const MAX_CARD_WIDTH = 1100;
const DESKTOP_BREAKPOINT = 640;
const DEFAULT_CARD_WIDTH = 470;

interface WrappedPlayerProps {
  events: UnifiedEvent[];
  isDemo?: boolean;
  onRestart: () => void;
  onComplete?: (events: UnifiedEvent[], results: ParseFileResult[]) => void;
}

const slideVariants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? '92%' : '-92%',
    scale: 0.96,
    opacity: 0,
  }),
  center: {
    x: 0,
    scale: 1,
    opacity: 1,
    transition: { type: 'spring' as const, stiffness: 230, damping: 28, mass: 0.9 },
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? '-52%' : '52%',
    scale: 0.965,
    opacity: 0,
    transition: { duration: 0.32 },
  }),
};

function ResizeHandle({
  side,
  cardWidth,
  style,
  onResize,
}: {
  side: 'left' | 'right';
  cardWidth: number;
  style?: CSSProperties;
  onResize: (width: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isResizingRef = useRef(false);
  const [active, setActive] = useState(false);
  const startX = useRef(0);
  const startWidth = useRef(0);

  const onPointerMove = useCallback(
    (event: PointerEvent) => {
      if (!isResizingRef.current) return;
      event.preventDefault();
      const delta =
        side === 'right' ? event.clientX - startX.current : startX.current - event.clientX;
      onResize(startWidth.current + delta);
    },
    [side, onResize],
  );

  const onPointerUp = useCallback(
    (event: PointerEvent) => {
      if (!isResizingRef.current) return;
      const el = ref.current;
      if (el) el.releasePointerCapture(event.pointerId);
      isResizingRef.current = false;
      setActive(false);
    },
    [],
  );

  useEffect(() => {
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [onPointerMove, onPointerUp]);

  return (
    <div
      ref={ref}
      data-capture-hide="true"
      role="separator"
      aria-orientation="vertical"
      aria-label={
        side === 'left'
          ? 'Resize story card — left border'
          : 'Resize story card — right border'
      }
      style={style}
      onPointerDown={(event) => {
        event.preventDefault();
        event.stopPropagation();
        const el = ref.current;
        if (!el) return;
        el.setPointerCapture(event.pointerId);
        isResizingRef.current = true;
        setActive(true);
        startX.current = event.clientX;
        startWidth.current = cardWidth;
      }}
      className={`pointer-events-auto absolute inset-y-0 z-[60] flex items-center justify-center select-none touch-none w-3 transition-all duration-200 cursor-ew-resize ${
        active
          ? 'bg-[var(--lw-text)] hover:w-5'
          : 'bg-[var(--lw-border-soft)] hover:bg-[var(--lw-border)] hover:w-5'
      }`}
    >
      <div className="h-[45%] w-[1px] rounded-full mx-auto bg-[var(--lw-border-soft)]" />
    </div>
  );
}

export function WrappedPlayer({ events, isDemo = false, onRestart, onComplete }: WrappedPlayerProps) {
  const analytics = useMemo(() => computeAnalytics(events), [events]);
  const slides = useMemo(() => buildStory(analytics), [analytics]);
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const holdRef = useRef(false);
  const progressRef = useRef(0);

  const slide = slides[Math.min(index, slides.length - 1)];

  const [stageWidth, setStageWidth] = useState(() => {
    if (typeof window === 'undefined') return DESKTOP_BREAKPOINT;
    return window.innerWidth;
  });
  const [cardWidth, setCardWidth] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_CARD_WIDTH;
    return Math.min(
      DEFAULT_CARD_WIDTH,
      Math.max(MIN_CARD_WIDTH, window.innerWidth - 24),
    );
  });

  const stageWidthRef = useRef(stageWidth);
  stageWidthRef.current = stageWidth;

  const clampCardWidth = (value: number, limit: number) =>
    Math.min(Math.max(value, MIN_CARD_WIDTH), limit);

  useEffect(() => {
    const onResize = () => {
      const width = window.innerWidth;
      setStageWidth(width);
      setCardWidth((current) =>
        clampCardWidth(current, Math.min(width - 24, MAX_CARD_WIDTH)),
      );
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    progressRef.current = 0;
    setProgress(0);
  }, [index]);

  const goNext = useCallback(() => {
    setDirection(1);
    setIndex((current) => Math.min(current + 1, slides.length - 1));
  }, [slides.length]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setIndex((current) => Math.max(current - 1, 0));
  }, []);

  const goTo = useCallback(
    (target: number) => {
      setDirection(target >= index ? 1 : -1);
      setIndex(Math.max(0, Math.min(target, slides.length - 1)));
    },
    [index, slides.length],
  );

  const togglePause = useCallback(() => setPaused((value) => !value), []);

  useEffect(() => {
    let frame = 0;
    let start = performance.now();
    const tick = (now: number) => {
      if (!pausedRef.current && !holdRef.current) {
        const nextProgress = Math.min(1, (now - start) / SLIDE_DURATION_MS);
        progressRef.current = nextProgress;
        setProgress(nextProgress);
        if (nextProgress >= 1) {
          if (index < slides.length - 1) {
            setDirection(1);
            setIndex((current) => current + 1);
          } else {
            setPaused(true);
          }
          return;
        }
      } else {
        start = now - progressRef.current * SLIDE_DURATION_MS;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [index, slides.length]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrev();
      } else if (event.code === 'Space') {
        event.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev, togglePause]);

  const exportPng = async () => {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: loadPrefs().mode === 'light' ? '#ffffff' : '#09090B',
        skipFonts: true,
        filter: (node) => !(node instanceof HTMLElement && node.dataset.captureHide === 'true'),
      });
      const link = document.createElement('a');
      link.download = `local-wrapped-${analytics.year}-${slide.kind}.png`;
      link.href = dataUrl;
      link.click();
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Could not create this image.');
    } finally {
      setExporting(false);
    }
  };

  const releaseHold = () => {
    holdRef.current = false;
  };

  const cardMargin = Math.max(12, (stageWidth - cardWidth) / 2);

  return (
    <main className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--lw-bg)] text-[var(--lw-text)]">
      <div
        className="pointer-events-none absolute inset-0 opacity-70 transition-[background] duration-700"
        style={{
          background: `radial-gradient(55% 42% at 18% 12%, ${slide.theme.glowA} 0%, transparent 70%), radial-gradient(55% 42% at 86% 88%, ${slide.theme.glowB} 0%, transparent 70%)`,
        }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[70vmin] w-[70vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[110px]"
        animate={{ opacity: [0.16, 0.28, 0.16], scale: [0.96, 1.03, 0.96] }}
        transition={{ duration: 9, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }}
        style={{ backgroundColor: slide.theme.accent }}
      />

      <div className="relative z-10 flex h-full w-full sm:px-0">
        {stageWidth >= DESKTOP_BREAKPOINT ? (
          <ResizeHandle
            side="left"
            cardWidth={cardWidth}
            style={{ left: `${cardMargin}px` }}
            onResize={(width) =>
              setCardWidth(clampCardWidth(width, Math.min(stageWidthRef.current - 24, MAX_CARD_WIDTH)))
            }
          />
        ) : null}
        <div
          className={`flex h-full flex-col px-3 pb-2 pt-3 sm:px-0 sm:py-4 ${
            stageWidth >= DESKTOP_BREAKPOINT ? 'shrink-0' : 'flex-1 min-w-0'
          }`}
          style={
            stageWidth >= DESKTOP_BREAKPOINT
              ? {
                  width: `${cardWidth}px`,
                  marginLeft: `${cardMargin}px`,
                  marginRight: `${cardMargin}px`,
                }
              : undefined
          }
        >
        <div className="flex shrink-0 gap-1.5 px-0.5">
          {slides.map((item, barIndex) => {
            const width = barIndex < index ? 100 : barIndex === index ? progress * 100 : 0;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={`Go to slide ${barIndex + 1}`}
                onClick={() => goTo(barIndex)}
                className="group relative h-1 flex-1 overflow-hidden rounded-full bg-[var(--lw-surface-strong)]"
              >
                <span
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{ width: `${width}%`, backgroundColor: barIndex <= index ? slide.theme.accent : 'transparent' }}
                />
              </button>
            );
          })}
        </div>

        {isDemo ? (
          <div className="mt-2 flex shrink-0 items-center justify-between gap-2 rounded-full border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-2.5 py-1.5">
            <p className="min-w-0 truncate text-[9px] font-medium tracking-[-0.01em] text-[var(--lw-text)]/55">
              <span className="font-bold uppercase tracking-[0.14em] text-amber-200/80">Demo</span>
              <span className="mx-1.5 text-[var(--lw-text)]/20">·</span>
              Synthetic sample year — no files uploaded
            </p>
            {onComplete ? (
              <button
                type="button"
                onClick={() => setUploadOpen(true)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--lw-bg-secondary)] px-2.5 py-1 text-[9px] font-semibold text-[var(--lw-inverse)] transition hover:bg-white active:scale-[0.99]"
              >
                <Upload size={11} />
                Try yourself
              </button>
            ) : null}
          </div>
        ) : null}

        <div
          className="relative mt-2.5 min-h-0 flex-1 select-none overflow-hidden border border-[var(--lw-border)] shadow-[var(--lw-shadow-strong)] sm:rounded-[2rem]"
          onPointerDown={() => {
            holdRef.current = true;
          }}
          onPointerUp={releaseHold}
          onPointerLeave={releaseHold}
          onPointerCancel={releaseHold}
        >
          <div
            ref={cardRef}
            className="relative h-full w-full overflow-hidden bg-[var(--lw-surface)] sm:rounded-[2rem]"
            style={{ background: slide.theme.background }}
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full blur-[80px]"
              style={{ backgroundColor: slide.theme.glowA }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-24 -right-16 h-72 w-72 rounded-full blur-[90px]"
              style={{ backgroundColor: slide.theme.glowB }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.05]"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(255,255,255,.6) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.6) 1px, transparent 1px)',
                backgroundSize: '38px 38px',
              }}
            />

            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.div
                key={slide.id}
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="absolute inset-0 z-10"
              >
                <SlideContent slide={slide} analytics={analytics} />
              </motion.div>
            </AnimatePresence>

            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous slide"
              className="absolute inset-y-0 left-0 z-20 w-[18%] cursor-w-resize bg-transparent focus:outline-none focus-visible:bg-[var(--lw-surface-strong)]"
            />
            <button
              type="button"
              onClick={goNext}
              aria-label="Next slide"
              className="absolute inset-y-0 right-0 z-20 w-[18%] cursor-e-resize bg-transparent focus:outline-none focus-visible:bg-[var(--lw-surface-strong)]"
            />

          </div>
        </div>

        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={exportPng}
            disabled={exporting}
            aria-label="Save slide as PNG"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--lw-text)]/60 transition hover:bg-[var(--lw-surface-strong)] hover:text-[var(--lw-text)] disabled:opacity-50 active:scale-[0.99]"
          >
            {exporting ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
            <span className="hidden sm:inline">Save PNG</span>
          </button>
        </div>

        <div className="relative z-20 mt-2 flex shrink-0 items-center justify-between gap-2 px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={goPrev}
              disabled={index === 0}
              aria-label="Previous slide"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] text-[var(--lw-text)]/65 transition hover:bg-[var(--lw-surface-strong)] hover:text-[var(--lw-text)] disabled:opacity-30"
            >
              <ChevronLeft size={17} />
            </button>
            <button
              type="button"
              onClick={togglePause}
              aria-label={paused ? 'Resume story' : 'Pause story'}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] text-[var(--lw-text)]/65 transition hover:bg-[var(--lw-surface-strong)] hover:text-[var(--lw-text)]"
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
            <button
              type="button"
              onClick={goNext}
              disabled={index === slides.length - 1}
              aria-label="Next slide"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] text-[var(--lw-text)]/65 transition hover:bg-[var(--lw-surface-strong)] hover:text-[var(--lw-text)] disabled:opacity-30"
            >
              <ChevronRight size={17} />
            </button>
          </div>
          <ThemeSwitcher className="h-8 w-8" placement="top" />
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="hidden text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text)]/35 tabular-nums sm:inline">
              {String(index + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
            </span>
            <button
              type="button"
              onClick={onRestart}
              className="flex h-9 items-center gap-1.5 rounded-full border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-3 text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--lw-text)]/60 transition hover:bg-[var(--lw-surface-strong)] hover:text-[var(--lw-text)]"
            >
              <RotateCcw size={12} />
              <span className="hidden sm:inline">Start over</span>
            </button>
          </div>
        </div>
        {exportError ? (
          <p className="absolute bottom-14 left-1/2 z-30 -translate-x-1/2 rounded-full border border-rose-400/30 bg-rose-500/15 px-3 py-1.5 text-[10px] text-rose-200">
            {exportError}
          </p>
        ) : null}
        </div>

        {stageWidth >= DESKTOP_BREAKPOINT ? (
          <ResizeHandle
            side="right"
            cardWidth={cardWidth}
            style={{ right: `${cardMargin}px` }}
            onResize={(width) =>
              setCardWidth(clampCardWidth(width, Math.min(stageWidthRef.current - 24, MAX_CARD_WIDTH)))
            }
          />
        ) : null}
      </div>

      {onComplete ? (
        <UploadDialog
          open={uploadOpen}
          onClose={() => setUploadOpen(false)}
          onComplete={(nextEvents, nextResults) => {
            setUploadOpen(false);
            onComplete(nextEvents, nextResults);
          }}
        />
      ) : null}
    </main>
  );
}
