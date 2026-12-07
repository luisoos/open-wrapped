import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { toPng } from 'html-to-image';
import { computeAnalytics } from '../analytics/engine';
import { buildStory } from '../lib/story';
import { loadPrefs } from '../lib/theme';
import type { ParseFileResult, UnifiedEvent } from '../types/events';
import { CardContent } from './CardContent';
import { UploadDialog } from './UploadDialog';
import {
  ResizablePanel,
  ResizablePanelGroup,
  ResizableHandle,
} from './ui/resizable-panel';

const SLIDE_DURATION_MS = 7000;

const MIN_CARD_WIDTH = 300;
const MAX_CARD_WIDTH = 1100;
const DESKTOP_BREAKPOINT = 640;
const DEFAULT_CARD_WIDTH = 470;
const DEFAULT_SPACER = 100;

interface WrappedPlayerProps {
  events: UnifiedEvent[];
  isDemo?: boolean;
  onRestart: () => void;
  onComplete?: (events: UnifiedEvent[], results: ParseFileResult[]) => void;
}

export function WrappedPlayer({ events, isDemo = false, onRestart, onComplete }: WrappedPlayerProps) {
  const prefs = loadPrefs();
  const isDark = prefs.mode === 'dark';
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
  const [leftSpacerWidth, setLeftSpacerWidth] = useState(DEFAULT_SPACER);
  const [cardWidth, setCardWidth] = useState(() => {
    if (typeof window === 'undefined') return DEFAULT_CARD_WIDTH;
    return Math.min(
      DEFAULT_CARD_WIDTH,
      Math.max(MIN_CARD_WIDTH, window.innerWidth - 24),
    );
  });

  const stageWidthRef = useRef(stageWidth);
  stageWidthRef.current = stageWidth;

  const rightSpacerWidth = Math.max(
    0,
    stageWidth - leftSpacerWidth - cardWidth,
  );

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

  const toggleTheme = useCallback(() => {
    const next = isDark ? 'light' : 'dark';
    const root = document.documentElement;
    root.setAttribute('data-theme', next);
    root.style.colorScheme = next;
  }, [isDark]);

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

  const exportPng = useCallback(async () => {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#09090B',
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
  }, [cardRef, exporting, analytics.year, slide.kind]);

  const maxCardWidth = Math.min(stageWidth - 24, MAX_CARD_WIDTH);

  const cardContentProps = {
    analytics,
    slides,
    index,
    direction,
    progress,
    isDemo,
    paused,
    cardRef,
    isDark,
    goNext,
    goPrev,
    goTo,
    togglePause,
    toggleTheme,
    onRestart,
    onComplete,
    exporting,
    exportPng,
    exportError,
    slide,
  };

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
          <ResizablePanelGroup className="flex h-full w-full">
            <ResizablePanel
              className="absolute left-0 top-0 bottom-0"
              style={{ left: 0, width: leftSpacerWidth }}
            >
              <ResizableHandle
                className="w-1.5 hover:bg-[var(--lw-border)] active:bg-[var(--lw-text)]"
                onResizeMove={(deltaX) => {
                  const nextLeft = leftSpacerWidth + deltaX;
                  const nextCard = cardWidth - deltaX;
                  const available = stageWidth - nextLeft - DEFAULT_SPACER;
                  if (
                    nextCard < MIN_CARD_WIDTH ||
                    available < MIN_CARD_WIDTH + DEFAULT_SPACER
                  )
                    return;
                  setLeftSpacerWidth(nextLeft);
                  setCardWidth(clampCardWidth(nextCard, maxCardWidth));
                }}
              />
            </ResizablePanel>

            <ResizablePanel className="shrink-0">
              <div
                className="flex h-full flex-col"
                style={{
                  width: `${cardWidth}px`,
                  marginLeft: `${leftSpacerWidth}px`,
                  marginRight: `${rightSpacerWidth}px`,
                }}
              >
                <CardContent {...cardContentProps} />
              </div>
            </ResizablePanel>

            <ResizablePanel
              className="absolute right-0 top-0 bottom-0"
              style={{ right: 0, width: rightSpacerWidth }}
            >
              <ResizableHandle
                className="w-1.5 hover:bg-[var(--lw-border)] active:bg-[var(--lw-text)]"
                onResizeMove={(deltaX) => {
                  const nextRight = rightSpacerWidth - deltaX;
                  const nextCard = cardWidth + deltaX;
                  const available =
                    stageWidth - DEFAULT_SPACER - nextRight;
                  if (
                    nextCard < MIN_CARD_WIDTH ||
                    available < MIN_CARD_WIDTH + DEFAULT_SPACER
                  )
                    return;
                  setCardWidth(clampCardWidth(nextCard, maxCardWidth));
                }}
              />
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : null}

        {stageWidth < DESKTOP_BREAKPOINT && (
          <div className="flex h-full w-full flex-1 min-w-0 items-center justify-center px-3 pb-2 pt-3">
            <div className="flex h-full flex-col w-full max-w-xs sm:w-[470px]">
              <CardContent {...cardContentProps} />
            </div>
          </div>
        )}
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
