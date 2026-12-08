import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { Analytics } from '../analytics/engine';
import type { StorySlide } from '../lib/story';
import type { ParseFileResult, UnifiedEvent } from '../types/events';
import { SlideContent } from './StorySlides';
import { ThemeSwitcher } from './ThemeSwitcher';
import { Button } from './ui/button';

interface CardContentProps {
  analytics: Analytics;
  slides: StorySlide[];
  index: number;
  direction: number;
  progress: number;
  isDemo: boolean;
  paused: boolean;
  cardRef: React.Ref<HTMLDivElement>;
  exportSlideRef: React.Ref<HTMLDivElement>;
  goNext: () => void;
  goPrev: () => void;
  goTo: (target: number) => void;
  togglePause: () => void;
  onBack: () => void;
  onRestart: () => void;
  onComplete?: (events: UnifiedEvent[], results: ParseFileResult[]) => void;
  exporting: boolean;
  exportPng: () => void;
  exportError: string | null;
  slide: StorySlide;
}

export function CardContent({
  analytics,
  slides,
  index,
  direction,
  progress,
  isDemo,
  paused,
  cardRef,
  exportSlideRef,
  goNext,
  goPrev,
  goTo,
  togglePause,
  onBack,
  onRestart,
  onComplete,
  exporting,
  exportPng,
  exportError,
  slide,
}: CardContentProps) {
  return (
    <>
      <div className="absolute top-5 left-5 z-30">
        <Button
          variant="ghost"
          size="icon"
          onClick={onBack}
          className="rounded-full p-1.5 text-[var(--lw-text)]/50 hover:text-[var(--lw-text)] hover:bg-[var(--lw-surface-strong)] transition-colors"
          aria-label="Back to landing"
        >
          <LogOut size={15} />
        </Button>
      </div>

      <div className="flex shrink-0 gap-1.5 px-0.5">
        {slides.map((item, barIndex) => {
          const width =
            barIndex < index
              ? 100
              : barIndex === index
              ? progress * 100
              : 0;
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
                style={{
                  width: `${width}%`,
                  backgroundColor:
                    barIndex <= index
                      ? slide.theme.accent
                      : 'transparent',
                }}
              />
            </button>
          );
        })}
      </div>

      {isDemo ? (
        <div
          className="mt-2 flex shrink-0 items-center justify-between gap-2 rounded-full border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-2.5 py-1.5"
        >
          <p className="min-w-0 truncate text-[9px] font-medium tracking-[-0.01em]">
            <span className="font-bold uppercase tracking-[0.14em] text-amber-700 dark:text-amber-200/90">
              Demo
            </span>
            <span className="mx-1.5 text-muted-foreground/60">
              ·
            </span>
            Synthetic sample year — no files uploaded
          </p>
          {onComplete ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => onComplete([], [])}
              className="gap-1.5 px-2 py-1 text-[9px] font-semibold"
            >
              <Upload size={11} />
              Try yourself
            </Button>
          ) : null}
        </div>
      ) : null}

      <div
        className="relative mt-2.5 min-h-0 flex-1 select-none overflow-hidden border border-[var(--lw-border)] shadow-[var(--lw-shadow-strong)] sm:rounded-[2rem]"
      >
        <div
          ref={cardRef}
          className="dark story-surface relative h-full w-full overflow-hidden bg-[var(--lw-surface)] sm:rounded-[2rem]"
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

          <div ref={exportSlideRef} data-capture-root="true" className="relative w-full h-full">
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.div
                key={slide.id}
                data-capture-motion="true"
                custom={direction}
                initial={{ x: direction >= 0 ? '92%' : '-92%', scale: 0.96, opacity: 0 }}
                animate={{ x: 0, scale: 1, opacity: 1 }}
                exit={{ x: direction >= 0 ? '-52%' : '52%', scale: 0.965, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 230, damping: 28, mass: 0.9 }}
                className="absolute inset-0 z-10"
              >
                <SlideContent slide={slide} analytics={analytics} />
              </motion.div>
            </AnimatePresence>
          </div>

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
            className="absolute inset-y-0 right-0 z-20 w-[18%] cursor-e-resize bg-transparent focus-visible:bg-[var(--lw-surface-strong)]"
          />
        </div>
      </div>

      <div className="mt-3 flex justify-center">
        <Button
          variant="outline"
          size="sm"
          onClick={exportPng}
          disabled={exporting}
          aria-label="Save slide as PNG"
          className="gap-1.5 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em]"
        >
          {exporting ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <Download size={13} />
          )}
          <span className="hidden sm:inline">Save PNG</span>
        </Button>
      </div>

      <div className="relative z-20 mt-2 flex shrink-0 items-center justify-between gap-2 px-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            onClick={goPrev}
            disabled={index === 0}
            aria-label="Previous slide"
            className="rounded-full"
          >
            <ChevronLeft size={17} />
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={togglePause}
            aria-label={paused ? 'Resume story' : 'Pause story'}
            className="rounded-full"
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </Button>
          <Button
            variant="outline"
            size="icon"
            onClick={goNext}
            disabled={index === slides.length - 1}
            aria-label="Next slide"
            className="rounded-full"
          >
            <ChevronRight size={17} />
          </Button>
        </div>
        <ThemeSwitcher className="size-8" />
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="hidden text-[9px] font-bold uppercase tracking-[0.18em] text-foreground/70 tabular-nums sm:inline">
            {String(index + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={onRestart}
            className="rounded-full px-3 text-[9px] font-bold uppercase tracking-[0.14em]"
          >
            <RotateCcw size={12} />
            <span className="hidden sm:inline">Start over</span>
          </Button>
        </div>
      </div>
      {exportError ? (
        <p className="absolute bottom-14 left-1/2 z-30 -translate-x-1/2 rounded-full border border-rose-400/30 bg-rose-500/15 px-3 py-1.5 text-[10px] text-rose-200">
          {exportError}
        </p>
      ) : null}
    </>
  );
}
