import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  ChevronRight,
  Dumbbell,
  FileArchive,
  FileJson,
  FileText,
  Gem,
  Github,
  Loader2,
  LockKeyhole,
  Monitor,
  Moon,
  Music2,
  Upload,
  X,
  Youtube,
} from 'lucide-react';
import { useLocalParser } from '../hooks/useLocalParser';
import { formatCompact, formatNumber } from '../lib/format';
import type { ParseFileResult, SourceType, UnifiedEvent } from '../types/events';

const EASE = [0.22, 1, 0.36, 1] as const;

const SOURCE_LABEL: Record<SourceType, string> = {
  spotify: 'Spotify',
  youtube: 'YouTube',
  chatgpt: 'ChatGPT',
  gemini: 'Gemini',
  screentime: 'Screen Time',
  zepp: 'Amazfit',
  fitx: 'FitX',
  github: 'GitHub',
};

const SOURCES: Array<{ id: SourceType; icon: typeof Music2; color: string }> = [
  { id: 'spotify', icon: Music2, color: '#4ADE80' },
  { id: 'youtube', icon: Youtube, color: '#FB7185' },
  { id: 'chatgpt', icon: Brain, color: '#C084FC' },
  { id: 'gemini', icon: Gem, color: '#67E8F9' },
  { id: 'screentime', icon: Monitor, color: '#FBBF24' },
  { id: 'zepp', icon: Moon, color: '#A5B4FC' },
  { id: 'fitx', icon: Dumbbell, color: '#A3E635' },
  { id: 'github', icon: Github, color: '#7DD3FC' },
];

function fileIcon(name: string) {
  if (/\.(zip|gz|tgz)$/i.test(name)) return FileArchive;
  if (/\.json$/i.test(name)) return FileJson;
  return FileText;
}

function statusIcon(status: 'queued' | 'parsing' | 'done' | 'error') {
  if (status === 'done') return <CheckCircle2 size={12} className="text-emerald-400" />;
  if (status === 'error') return <AlertCircle size={12} className="text-rose-400" />;
  if (status === 'parsing') return <Loader2 size={12} className="animate-spin text-cyan-300" />;
  return <FileText size={12} className="text-[var(--lw-text)]/25" />;
}

interface UploadDialogProps {
  open: boolean;
  onClose: () => void;
  onComplete: (events: UnifiedEvent[], results: ParseFileResult[]) => void;
}

export function UploadDialog({ open, onClose, onComplete }: UploadDialogProps) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const {
    parsing,
    progress,
    statuses,
    events,
    results,
    error,
    sourceCounts,
    totalEvents,
    totalWarnings,
    detectedSources,
    canLaunch,
    handleFiles,
    reset,
  } = useLocalParser(open);

  useEffect(() => {
    if (!open) reset();
  }, [open, reset]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  const launch = () => {
    if (!canLaunch) return;
    onComplete(events, results);
  };

  return (
    <AnimatePresence>
      {open ? (
      <motion.div
        className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
      >
        <button
          type="button"
          aria-label="Close upload dialog"
          onClick={onClose}
          className="absolute inset-0 h-full w-full cursor-default bg-black/75 backdrop-blur-sm"
        />
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Upload your own data"
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.98 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="relative flex max-h-[min(92dvh,44rem)] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface)] shadow-[0_40px_120px_-30px_rgba(0,0,0,0.9)]"
        >
          <div className="flex items-start justify-between gap-4 border-b border-[var(--lw-border-soft)] px-5 py-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)]">
                <Upload size={16} className="text-[var(--lw-text)]/60" />
              </span>
              <div>
                <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-[var(--lw-text)]/30">Try yourself</p>
                <h2 className="mt-1 text-[15px] font-semibold tracking-[-0.02em] text-[var(--lw-text)]">Upload your own exports</h2>
                <p className="mt-1 max-w-[34ch] text-[10px] leading-[1.55] text-[var(--lw-text)]/40">
                  Drop a ZIP or individual files. Everything is parsed in this tab — nothing is uploaded.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] text-[var(--lw-text)]/50 transition hover:border-[var(--lw-border)] hover:text-[var(--lw-text)] active:scale-[0.99]"
            >
              <X size={14} />
            </button>
          </div>

          <div className="story-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <div
              onDragEnter={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={(event) => {
                event.preventDefault();
                setDragging(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                void handleFiles(event.dataTransfer.files);
              }}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') inputRef.current?.click();
              }}
              className={`flex min-h-[150px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-[background-color,border-color,transform] duration-200 active:scale-[0.995] ${
                dragging
                  ? 'border-emerald-300/50 bg-emerald-400/[0.06]'
                  : 'border-[var(--lw-border)] bg-[var(--lw-surface-strong)] hover:border-[var(--lw-border)] hover:bg-[var(--lw-surface-strong)]'
              }`}
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface)]">
                {parsing ? <Loader2 size={18} className="animate-spin text-cyan-300" /> : <Upload size={18} className="text-[var(--lw-text)]/55" />}
              </span>
              <p className="mt-3 text-[12px] font-semibold text-[var(--lw-text)]/85">
                {parsing ? 'Parsing locally…' : dragging ? 'Drop to parse locally' : 'Drop a ZIP or export files'}
              </p>
              <p className="mt-1 max-w-[34ch] text-[10px] leading-[1.55] text-[var(--lw-text)]/35">
                {parsing
                  ? progress.currentFile?.split('/').pop() || progress.message || 'Working in this tab'
                  : '.zip · .tar.gz · .json · .html · .csv · .txt · .pdf'}
              </p>
              <span className="mt-3 rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface)] px-2.5 py-1.5 text-[9px] font-medium text-[var(--lw-text)]/55 transition hover:text-[var(--lw-text)]">
                Choose files
              </span>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept=".json,.html,.htm,.csv,.txt,.zip,.gz,.tgz,.pdf,application/json,text/html,text/csv,application/zip,application/pdf"
                className="hidden"
                onChange={(event) => {
                  if (event.target.files) void handleFiles(event.target.files);
                  event.target.value = '';
                }}
              />
            </div>

            {statuses.length ? (
              <div className="mt-3 max-h-32 space-y-1 overflow-y-auto pr-0.5">
                {statuses.map((status) => {
                  const Icon = fileIcon(status.name);
                  return (
                    <div
                      key={status.id}
                      className="flex items-center gap-2 rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-2.5 py-1.5"
                    >
                      <Icon size={12} className="shrink-0 text-[var(--lw-text)]/30" />
                      <span className="min-w-0 flex-1 truncate text-[10px] font-medium text-[var(--lw-text)]/60">{status.name}</span>
                      <span className="flex shrink-0 items-center gap-1.5 font-mono text-[8px] tabular-nums text-[var(--lw-text)]/30">
                        {status.events ? `${formatCompact(status.events)} events` : null}
                        {statusIcon(status.status)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : null}

            {parsing || progress.phase === 'done' ? (
              <div className="mt-3">
                <div className="h-1 overflow-hidden rounded-full bg-[var(--lw-surface-strong)]">
                  <div
                    className="h-full rounded-full bg-emerald-400 transition-[width] duration-300"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[9px] text-[var(--lw-text)]/30">
                  <span className="truncate">{progress.message ?? 'Local parsing'}</span>
                  <span className="tabular-nums">{progress.percent}%</span>
                </div>
              </div>
            ) : null}

            {canLaunch ? (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-2.5 text-[10px]">
                <CheckCircle2 size={13} className="shrink-0 text-emerald-300" />
                <p className="min-w-0 text-emerald-200/80">
                  <span className="font-semibold text-emerald-300">{formatNumber(totalEvents)} events</span> from{' '}
                  {detectedSources} {detectedSources === 1 ? 'source' : 'sources'}
                  {totalWarnings ? ` · ${totalWarnings} notes` : ''} ready to unwrap.
                </p>
              </div>
            ) : null}

            {results.some((result) => result.source === 'unknown') ? (
              <p className="mt-2.5 text-[9px] leading-[1.5] text-amber-200/60">
                Some files were skipped. Keep the original folder names inside the ZIP so formats can be detected.
              </p>
            ) : null}

            {error ? (
              <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-500/[0.08] px-2.5 py-2 text-[10px] leading-[1.5] text-rose-200">
                <AlertCircle size={12} className="mt-0.5 shrink-0" />
                {error}
              </div>
            ) : null}

            <div className="mt-4 border-t border-[var(--lw-border-soft)] pt-3">
              <div className="flex items-center justify-between">
                <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-[var(--lw-text)]/30">Sources</p>
                <p className="font-mono text-[8px] tabular-nums text-[var(--lw-text)]/25">{detectedSources} / 8 detected</p>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5">
                {SOURCES.map((source) => {
                  const Icon = source.icon;
                  const count = sourceCounts.get(source.id) ?? 0;
                  const active = count > 0;
                  return (
                    <div key={source.id} className="flex min-w-0 items-center gap-1.5">
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{ backgroundColor: active ? source.color : 'var(--lw-text-soft)' }}
                      />
                      <Icon size={10} className="shrink-0" style={{ color: active ? source.color : 'var(--lw-text-soft)' }} />
                      <span className={`min-w-0 truncate text-[9px] ${active ? 'font-medium text-[var(--lw-text)]/70' : 'text-[var(--lw-text)]/30'}`}>
                        {SOURCE_LABEL[source.id]}
                      </span>
                      {active ? (
                        <span className="ml-auto font-mono text-[7px] tabular-nums text-[var(--lw-text)]/25">{formatCompact(count)}</span>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[var(--lw-border-soft)] px-5 py-3.5">
            <span className="flex min-w-0 items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.12em] text-[var(--lw-text)]/25">
              <LockKeyhole size={9} /> Worker RAM only
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-3 py-2 text-[10px] font-medium text-[var(--lw-text)]/55 transition hover:border-[var(--lw-border)] hover:text-[var(--lw-text)] active:scale-[0.99]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={launch}
                disabled={!canLaunch}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--lw-bg-secondary)] px-3 py-2 text-[10px] font-semibold text-[var(--lw-inverse)] transition hover:bg-[var(--lw-surface-strong)] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-[var(--lw-surface-strong)] disabled:text-[var(--lw-text)]/35"
              >
                Launch my wrapped
                <ChevronRight size={12} />
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
