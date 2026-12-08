import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { toPng } from 'html-to-image';
import { computeAnalytics } from '../analytics/engine';
import { buildStory } from '../lib/story';
import type { ParseFileResult, UnifiedEvent } from '../types/events';
import { CardContent } from './CardContent';
import { UploadDialog } from './UploadDialog';

const SLIDE_DURATION_MS = 7000;

const MIN_CARD_WIDTH = 300;
const MAX_CARD_WIDTH = 1100;
const DESKTOP_BREAKPOINT = 768;
const DEFAULT_CARD_WIDTH = 470;
const MAX_STAGE_WIDTH = 1180;

type ResizeSide = 'left' | 'right';

function SymmetricResizeHandle({
  side,
  cardWidth,
  minWidth,
  maxWidth,
  onResize,
}: {
  side: ResizeSide;
  cardWidth: number;
  minWidth: number;
  maxWidth: number;
  onResize: (width: number) => void;
}) {
  const startRef = useRef<{ x: number; width: number } | null>(null);

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    startRef.current = { x: event.clientX, width: cardWidth };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const start = startRef.current;
    if (!start || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const direction = side === 'left' ? -1 : 1;
    const width = start.width + (event.clientX - start.x) * direction * 2;
    onResize(Math.max(minWidth, Math.min(width, maxWidth)));
  };

  const handlePointerEnd = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    startRef.current = null;
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    onResize(Math.max(minWidth, Math.min(cardWidth + direction * 20, maxWidth)));
  };

  return (
    <button
      type="button"
      role="separator"
      aria-orientation="vertical"
      aria-label={`Resize story card from ${side} edge`}
      aria-valuemin={minWidth}
      aria-valuemax={maxWidth}
      aria-valuenow={Math.round(cardWidth)}
      data-capture-hide="true"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
      className="absolute inset-y-0 z-30 w-6 touch-none cursor-ew-resize bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-400/50"
      style={{
        left:
          side === 'left'
            ? `calc(50% - ${cardWidth / 2}px - 12px)`
            : `calc(50% + ${cardWidth / 2}px - 12px)`,
      }}
    />
  );
}

interface WrappedPlayerProps {
  events: UnifiedEvent[];
  isDemo?: boolean;
  onBack: () => void;
  onRestart: () => void;
  onComplete?: (events: UnifiedEvent[], results: ParseFileResult[]) => void;
}

export function WrappedPlayer({ events, isDemo = false, onBack, onRestart, onComplete }: WrappedPlayerProps) {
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
  const layoutWidth = Math.min(stageWidth, MAX_STAGE_WIDTH);
  const maxCardWidth = Math.min(MAX_CARD_WIDTH, layoutWidth - 24);
  const minCardWidth = Math.min(MIN_CARD_WIDTH, maxCardWidth);
  const [cardWidth, setCardWidth] = useState(() =>
    Math.min(DEFAULT_CARD_WIDTH, Math.max(MIN_CARD_WIDTH, layoutWidth - 24)),
  );

  useEffect(() => {
    const onResize = () => {
      const width = window.innerWidth;
      const nextLayoutWidth = Math.min(width, MAX_STAGE_WIDTH);
      const nextMaxCardWidth = Math.min(MAX_CARD_WIDTH, nextLayoutWidth - 24);
      setStageWidth(width);
      setCardWidth((current) =>
        Math.min(current, Math.max(MIN_CARD_WIDTH, nextMaxCardWidth)),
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

  const exportPng = useCallback(async () => {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    setExportError(null);
    try {
      const card = cardRef.current;

      // Collect all overflow-constrained containers so we can temporarily flatten
      // them. html-to-image only captures the visible viewport unless overflow
      // is removed and the element is sized to its full content height.
      const flattened: Array<{
        el: HTMLElement;
        overflow: string;
        overflowY: string;
        height: string;
        maxHeight: string;
      }> = [];

      const collect = (el: HTMLElement) => {
        const cs = window.getComputedStyle(el);
        if (
          cs.overflow === 'auto' ||
          cs.overflow === 'scroll' ||
          cs.overflowY === 'auto' ||
          cs.overflowY === 'scroll'
        ) {
          flattened.push({
            el,
            overflow: el.style.overflow,
            overflowY: el.style.overflowY,
            height: el.style.height,
            maxHeight: el.style.maxHeight,
          });
          el.style.overflow = 'visible';
          el.style.overflowY = 'visible';
          el.style.height = 'auto';
          el.style.maxHeight = 'none';
        }
        Array.from(el.children).forEach((child) => collect(child as HTMLElement));
      };

      collect(card);

      // Size the card to its full content so the PNG isn't clipped.
      card.style.overflow = 'visible';
      card.style.overflowY = 'visible';
      card.style.height = 'auto';
      card.style.maxHeight = 'none';
      void card.offsetHeight; // force reflow before capture

      const dataUrl = await toPng(card, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#09090B',
        skipFonts: true,
        filter: (node) => !(node instanceof HTMLElement && node.dataset.captureHide === 'true'),
      });

      // Restore every style immediately after capture.
      flattened.forEach(({ el, overflow, overflowY, height, maxHeight }) => {
        el.style.overflow = overflow;
        el.style.overflowY = overflowY;
        el.style.height = height;
        el.style.maxHeight = maxHeight;
      });
      card.style.overflow = '';
      card.style.overflowY = '';
      card.style.height = '';
      card.style.maxHeight = '';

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

  const cardContentProps = {
    analytics,
    slides,
    index,
    direction,
    progress,
    isDemo,
    paused,
    cardRef,
    goNext,
    goPrev,
    goTo,
    togglePause,
    onRestart,
    onComplete,
    exporting,
    exportPng,
    exportError,
    slide,
    onBack,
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
          <div className="relative mx-auto flex h-full w-full max-w-[1180px] justify-center">
            <div className="flex h-full min-w-0 flex-col" style={{ width: `${cardWidth}px` }}>
              <CardContent {...cardContentProps} />
            </div>
            <SymmetricResizeHandle
              side="left"
              cardWidth={cardWidth}
              minWidth={minCardWidth}
              maxWidth={maxCardWidth}
              onResize={setCardWidth}
            />
            <SymmetricResizeHandle
              side="right"
              cardWidth={cardWidth}
              minWidth={minCardWidth}
              maxWidth={maxCardWidth}
              onResize={setCardWidth}
            />
          </div>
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
