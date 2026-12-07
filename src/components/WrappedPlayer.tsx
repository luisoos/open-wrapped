import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { toPng } from 'html-to-image';
import { computeAnalytics } from '../analytics/engine';
import { buildStory } from '../lib/story';
import type { ParseFileResult, UnifiedEvent } from '../types/events';
import { CardContent } from './CardContent';
import { UploadDialog } from './UploadDialog';
import {
  ResizablePanel,
  ResizablePanelGroup,
  ResizableHandle,
} from './ui/resizable';

const SLIDE_DURATION_MS = 7000;

const MIN_CARD_WIDTH = 300;
const MAX_CARD_WIDTH = 1100;
const DESKTOP_BREAKPOINT = 768;
const DEFAULT_CARD_WIDTH = 470;
const MAX_STAGE_WIDTH = 1180;

interface WrappedPlayerProps {
  events: UnifiedEvent[];
  isDemo?: boolean;
  onRestart: () => void;
  onComplete?: (events: UnifiedEvent[], results: ParseFileResult[]) => void;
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
  const layoutWidth = Math.min(stageWidth, MAX_STAGE_WIDTH);
  const defaultCardSize =
    (Math.min(DEFAULT_CARD_WIDTH, layoutWidth - 24) / layoutWidth) * 100;
  const minimumCardSize = Math.min(MIN_CARD_WIDTH / layoutWidth * 100, 100);
  const spacerSize = (100 - defaultCardSize) / 2;

  useEffect(() => {
    const onResize = () => {
      setStageWidth(window.innerWidth);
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
          <ResizablePanelGroup
            direction="horizontal"
            className="mx-auto flex h-full w-full max-w-[1180px]"
          >
            <ResizablePanel
              defaultSize={spacerSize}
              minSize={0}
            />
            <ResizableHandle
              aria-label="Resize story card"
              className="bg-transparent transition-colors after:bg-transparent hover:after:bg-border/70 data-[resize-handle-active]:after:bg-foreground/60"
            />
            <ResizablePanel
              defaultSize={defaultCardSize}
              minSize={minimumCardSize}
              maxSize={Math.min(MAX_CARD_WIDTH / layoutWidth * 100, 100)}
              className="min-w-0"
            >
              <div className="flex h-full min-w-0 flex-col">
                <CardContent {...cardContentProps} />
              </div>
            </ResizablePanel>
            <ResizableHandle
              aria-label="Resize story card"
              className="bg-transparent transition-colors after:bg-transparent hover:after:bg-border/70 data-[resize-handle-active]:after:bg-foreground/60"
            />
            <ResizablePanel defaultSize={spacerSize} minSize={0} />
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
