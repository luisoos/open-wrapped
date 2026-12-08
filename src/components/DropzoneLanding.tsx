import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  Brain,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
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
  ShieldCheck,
  Upload,
  X,
  Youtube,
} from 'lucide-react';
import type { FileState } from '../hooks/useLocalParser';
import { useLocalParser } from '../hooks/useLocalParser';
import { formatCompact, formatNumber } from '../lib/format';
import type { ParseFileResult, UnifiedEvent } from '../types/events';
import { BrandMark } from './story-ui';
import { ThemeSwitcher } from './ThemeSwitcher';

interface DropzoneLandingProps {
  onComplete: (events: UnifiedEvent[], results: ParseFileResult[]) => void;
  onDemo: () => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;


const GUIDE = [
  {
    id: 'spotify',
    source: 'Spotify',
    icon: Music2,
    color: '#4ADE80',
    format: 'JSON / ZIP',
    path: 'Account → Privacy → Download your data',
    note: 'Select “Extended streaming history”. Upload the Streaming_History_Audio JSON files or the complete ZIP.',
  },
  {
    id: 'youtube',
    source: 'YouTube',
    icon: Youtube,
    color: '#FB7185',
    format: 'JSON / ZIP',
    path: 'takeout.google.com → YouTube and YouTube Music → History only',
    note: 'Switch History format from HTML to JSON. Drop watch-history.json or the ZIP.',
  },
  {
    id: 'chatgpt',
    source: 'ChatGPT',
    icon: Brain,
    color: '#C084FC',
    format: 'JSON / ZIP',
    path: 'Settings → Data controls → Export data',
    note: 'Open the export email, download the ZIP and upload conversations.json. Nothing is sent to OpenAI.',
  },
  {
    id: 'gemini',
    source: 'Gemini',
    icon: Gem,
    color: '#67E8F9',
    format: 'JSON',
    path: 'takeout.google.com → My Activity → Select only "Gemini Apps"',
    note: 'Set activity format to JSON (not HTML). Drop MyActivity.json or "Meine Aktivitäten.json".',
  },
  {
    id: 'screentime',
    source: 'Screen Time',
    icon: Monitor,
    color: '#FBBF24',
    format: 'CSV',
    path: 'macOS / iOS knowledgeC.db → CSV',
    note: 'Required columns: start_time, end_time, duration_sec, app_bundle_id, device_id. Mac and iPhone rows are split automatically.',
  },
  {
    id: 'zepp',
    source: 'Amazfit / Zepp',
    icon: Moon,
    color: '#A5B4FC',
    format: 'CSV / ZIP',
    path: 'Profile → Settings → About → Exercise data rights / Export data',
    note: 'The ZIP may contain SPORT.csv, SLEEP.csv and ACTIVITY.csv (names vary by language/version, sometimes in subfolders like HEARTRATE). Upload the whole ZIP or the CSV files individually.',
  },
  {
    id: 'fitx',
    source: 'FitX',
    icon: Dumbbell,
    color: '#A3E635',
    format: 'CSV / TXT / PDF',
    path: 'FitX Self-Service (App or Web)',
    note: 'Retrieve your check-in history there. If only a view or PDF/DSGVO export exists, the exact format depends on whether you use the Self-Service download or the DSGVO data export. PDF check-ins default to a one-hour duration when only a check-in time is recorded.',
  },
  {
    id: 'github',
    source: 'GitHub',
    icon: Github,
    color: '#7DD3FC',
    format: 'JSON / TAR.GZ',
    path: 'Settings → Account → Export account data',
    note: 'The archive contains .json or .tar.gz resources (repositories_000001.json, issues_000001.json etc.). You can also use the GitHub Migration API. Upload the JSON files or the whole archive.',
  },
] as const;

function statusIcon(status: FileState) {
  if (status === 'done') return <CheckCircle2 size={12} className="text-emerald-400" />;
  if (status === 'error') return <AlertCircle size={12} className="text-rose-400" />;
  if (status === 'parsing') return <Loader2 size={12} className="animate-spin text-cyan-300" />;
  return <FileText size={12} className="text-[var(--lw-text)]/25" />;
}

function fileIcon(name: string) {
  if (/\.(zip|gz|tgz)$/i.test(name)) return FileArchive;
  if (/\.json$/i.test(name)) return FileJson;
  return FileText;
}

export function DropzoneLanding({ onComplete, onDemo }: DropzoneLandingProps) {
  const [dragging, setDragging] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedGuide, setCopiedGuide] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    parsing,
    progress,
    statuses,
    events,
    results,
    error,
    totalEvents,
    totalWarnings,
    detectedSources,
    canLaunch,
    handleFiles,
  } = useLocalParser();

  useEffect(() => {
    if (!guideOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setGuideOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen]);

  const copyGuide = async (item: (typeof GUIDE)[number]) => {
    if (!navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(`${item.source} · ${item.path}\n${item.note}`);
      setCopiedGuide(item.id);
      window.setTimeout(() => {
        setCopiedGuide((current) => (current === item.id ? null : current));
      }, 1600);
    } catch {
      setCopiedGuide(null);
    }
  };

  return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-[var(--lw-bg)] text-[var(--lw-text)]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(60%_100%_at_50%_0%,rgba(255,255,255,0.035),transparent_72%)]"
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 sm:px-8">
        <header className="flex h-16 items-center justify-between gap-3 border-b border-[var(--lw-border-soft)]">
          <div className="flex items-center gap-2.5">
            <BrandMark size={18} accent="#4ADE80" className="text-[var(--lw-text)]/80" />
            <span className="text-[13px] font-semibold tracking-[-0.02em] text-[var(--lw-text)]">local-wrapped</span>
          </div>
          <div className="hidden items-center gap-1.5 rounded-full border border-[var(--lw-border)] bg-[var(--lw-surface)] px-2.5 py-1 font-mono text-[8px] tracking-[0.14em] text-[var(--lw-text)]/40 sm:flex">
            <span className="h-1 w-1 rounded-full bg-emerald-400" />
            0 BYTES UPLOADED · CSP LOCKED
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="rounded-lg px-2 py-1.5 text-[10px] font-medium text-[var(--lw-text)]/45 transition hover:text-[var(--lw-text)]/80 active:scale-[0.99] sm:hidden"
            >
              Export guide
            </button>
            <ThemeSwitcher className="size-8" />
            <a
              href="https://github.com/luisoos/open-wrapped"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface)] px-2.5 py-1.5 text-[10px] font-medium text-[var(--lw-text)]/55 transition hover:border-[var(--lw-border)] hover:text-[var(--lw-text)] active:scale-[0.99]"
            >
              <Github size={12} />
              GitHub
              <ArrowUpRight size={11} className="text-[var(--lw-text)]/30" />
            </a>
          </div>
        </header>

        <section className="pb-20 lg:pb-28">
          <div className="min-w-0">
            <div className="mb-8">
              <h1 className="max-w-[14ch] text-[clamp(3.2rem,8vw,5.5rem)] font-semibold leading-[1.02] tracking-[-0.05em] text-[var(--lw-text)]">
                Your year across every app,
                <br />
                <span className="bg-clip-text text-transparent" style={{ backgroundImage: 'linear-gradient(105deg, var(--lw-text), #ffffff 50%, var(--lw-text))' }}>
                  computed locally.
                </span>
              </h1>
              <p className="mt-6 max-w-[56ch] text-[16px] leading-[1.75] text-[var(--lw-text-muted)]">
                Drop the raw exports from music, video, AI, screen time, fitness, sleep and code. local-wrapped
                parses them in a Web Worker and turns them into a private, animated year-in-review story — no
                account and no upload.
              </p>
            </div>

            <div className="mt-12 rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface)] p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-[var(--lw-text)]/35">Local parser</p>
                  <p className="mt-1 text-[15px] font-semibold tracking-[-0.01em] text-[var(--lw-text)]/90">Add your exports</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-2.5 py-1 text-[8px] font-medium uppercase tracking-[0.12em] text-[var(--lw-text)]/40">
                  <span className={`h-1 w-1 rounded-full ${parsing ? 'bg-cyan-300' : 'bg-emerald-400'}`} />
                  {parsing ? 'Working' : 'Offline'}
                </span>
              </div>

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
                className={`mt-5 flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-8 py-8 text-center transition-[background-color,border-color,transform] duration-200 active:scale-[0.99] ${
                  dragging
                    ? 'border-emerald-300/50 bg-emerald-400/[0.06]'
                    : 'border-[var(--lw-border)] bg-[var(--lw-surface-strong)] hover:border-[var(--lw-border)] hover:bg-[var(--lw-surface-strong)]'
                }`}
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface)]">
                  {parsing ? <Loader2 size={22} className="animate-spin text-cyan-300" /> : <Upload size={22} className="text-[var(--lw-text)]/55" />}
                </span>
                <p className="mt-5 text-[14px] font-semibold text-[var(--lw-text)]/85">
                  {parsing ? 'Parsing locally…' : dragging ? 'Drop to parse locally' : 'Drop a ZIP or export files'}
                </p>
                <p className="mt-2 max-w-[48ch] text-[11px] leading-[1.6] text-[var(--lw-text)]/35">
                  {parsing ? progress.currentFile?.split('/').pop() || progress.message || 'Working in this tab' : '.zip · .tar.gz · .json · .csv · .txt · .pdf'}
                </p>
                <span className="mt-5 rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface)] px-4 py-2 text-[10px] font-medium text-[var(--lw-text)]/55 transition hover:text-[var(--lw-text)]">
                  Choose files
                </span>
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  accept=".json,.csv,.txt,.zip,.gz,.tgz,.pdf,application/json,text/csv,application/zip,application/pdf"
                  className="hidden"
                  onChange={(event) => {
                    if (event.target.files) void handleFiles(event.target.files);
                    event.target.value = '';
                  }}
                />
              </div>

              <div className="mt-6 flex items-center gap-3">
                <button
                  type="button"
                  onClick={onDemo}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--lw-bg-secondary)] px-5 py-3.5 text-[11px] font-semibold text-[var(--lw-inverse)] transition hover:bg-[var(--lw-surface-strong)] active:scale-[0.99]"
                >
                  Try Demo Wrapped
                  <ChevronRight size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-5 py-3.5 text-[11px] font-medium text-[var(--lw-text)]/60 transition hover:border-[var(--lw-border)] hover:text-[var(--lw-text)] active:scale-[0.99]"
                >
                  <FileText size={13} /> Export Guide
                </button>
              </div>

              {statuses.length ? (
                <div className="mt-5 max-h-44 space-y-1 overflow-y-auto pr-0.5">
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
                <div className="mt-5">
                  <div className="h-1 overflow-hidden rounded-full bg-[var(--lw-surface-strong)]">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-[width] duration-300"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[9px] text-[var(--lw-text)]/30">
                    <span className="truncate">{progress.message ?? 'Local parsing'}</span>
                    <span className="tabular-nums">{progress.percent}%</span>
                  </div>
                </div>
              ) : null}

              {canLaunch ? (
                <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300">
                      <CheckCircle2 size={12} /> Ready to unwrap
                    </p>
                    <p className="mt-0.5 truncate text-[9px] text-[var(--lw-text)]/40">
                      {formatNumber(totalEvents)} events · {detectedSources} sources
                      {totalWarnings ? ` · ${totalWarnings} notes` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onComplete(events, results)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-300 px-3 py-2 text-[10px] font-semibold text-[#07120b] transition hover:bg-emerald-200 active:scale-[0.99]"
                  >
                    Launch story
                    <ChevronRight size={12} />
                  </button>
                </div>
              ) : null}

              {results.some((result) => result.source === 'unknown') ? (
                <p className="mt-4 text-[9px] leading-[1.5] text-amber-200/60">
                  Some files were skipped. Check the export guide or keep the original folder names inside the ZIP.
                </p>
              ) : null}

              {error ? (
                <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-400/20 bg-rose-500/[0.08] px-3 py-2 text-[10px] leading-[1.5] text-rose-200">
                  <AlertCircle size={12} className="mt-0.5 shrink-0" />
                  {error}
                </div>
              ) : null}

              <div className="mt-5 border-t border-[var(--lw-border-soft)] pt-5">
                <div className="flex items-center justify-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.12em] text-[var(--lw-text)]/20">
                  <LockKeyhole size={9} /> Files never leave this tab · worker RAM only
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="pb-12 lg:pb-16">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-[var(--lw-text)]/35">Export guide</p>
              <h2 className="mt-1 text-[clamp(1.25rem,3vw,1.5rem)] font-semibold tracking-[-0.02em] text-[var(--lw-text)]">
                How to export your data
              </h2>
              <p className="mt-2 max-w-[46ch] text-[12px] leading-[1.6] text-[var(--lw-text-muted)]">
                Request your archive from each platform (usually a link by email with a ZIP), then drop the files
                here. Nothing is uploaded — everything stays in this tab.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {GUIDE.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface)] p-4 hover:border-[var(--lw-border-soft)]/60 hover:bg-[var(--lw-surface-strong)] transition-colors duration-200"
                >
                  <div className="flex items-center gap-2.5 mb-3">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--lw-border-soft)] bg-[var(--lw-surface-strong)]">
                      <Icon size={13} style={{ color: item.color }} />
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/70">
                      {item.source}
                    </span>
                  </div>
                  <p className="mt-0.5 mb-2.5 text-[9px] leading-[1.5] text-[var(--lw-text)]/45">{item.path}</p>
                  <p className="text-[8px] leading-[1.5] text-[var(--lw-text)]/35">{item.note}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-4 py-3">
            <ShieldCheck size={12} className="shrink-0 text-emerald-400" />
            <p className="text-[9px] leading-[1.5] text-[var(--lw-text)]/40">
              Files are read into this tab, parsed in a Web Worker, and discarded when you leave. Zero bytes uploaded.
            </p>
          </div>
        </section>

        <footer className="flex flex-col gap-3 border-t border-[var(--lw-border-soft)] py-5 text-[9px] text-[var(--lw-text)]/30 sm:flex-row sm:items-center sm:justify-between">
          <span className="font-mono uppercase tracking-[0.14em]">Open source · MIT · no account</span>
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck size={11} className="text-[var(--lw-text)]/35" /> Deterministic insights, no LLM calls
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono uppercase tracking-[0.12em]">
              <LockKeyhole size={10} /> 0 bytes uploaded · CSP locked
            </span>
          </div>
        </footer>
      </div>

      <AnimatePresence>
        {guideOpen ? (
          <motion.div
            className="fixed inset-0 z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
          >
            <button
              type="button"
              aria-label="Close export guide"
              onClick={() => setGuideOpen(false)}
              className="absolute inset-0 h-full w-full cursor-default bg-black/70 backdrop-blur-sm"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="How to export your data"
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.35, ease: EASE }}
              className="absolute right-0 top-0 flex h-full w-full max-w-lg flex-col border-l border-[var(--lw-border)] bg-[var(--lw-surface)] shadow-[-24px_0_80px_rgba(0,0,0,0.55)]"
            >
              <div className="flex items-start justify-between gap-4 border-b border-[var(--lw-border-soft)] px-5 py-4">
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-[var(--lw-text)]/30">Export guide</p>
                  <h2 className="mt-1 text-lg font-semibold tracking-[-0.02em] text-[var(--lw-text)]">Get your raw data</h2>
                  <p className="mt-1 text-[10px] leading-[1.5] text-[var(--lw-text)]/40">
                    Download each export, then drop the files here. Copy any step below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  aria-label="Close"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] text-[var(--lw-text)]/50 transition hover:border-[var(--lw-border)] hover:text-[var(--lw-text)] active:scale-[0.99]"
                >
                  <X size={14} />
                </button>
              </div>

              <div className="story-scroll min-h-0 flex-1 space-y-2 overflow-y-auto px-5 py-4">
                {GUIDE.map((item) => {
                  const Icon = item.icon;
                  const copied = copiedGuide === item.id;
                  return (
                    <div key={item.id} className="rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-3.5">
                      <div className="flex items-start gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--lw-border-soft)] bg-[var(--lw-surface)]">
                          <Icon size={13} style={{ color: item.color }} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-[11px] font-semibold text-[var(--lw-text)]/90">{item.source}</p>
                            <span className="rounded border border-[var(--lw-border)] px-1 py-0.5 font-mono text-[7px] uppercase tracking-[0.08em] text-[var(--lw-text)]/30">
                              {item.format}
                            </span>
                          </div>
                          <p className="mt-1 text-[10px] font-medium leading-[1.45] text-[var(--lw-text)]/55">{item.path}</p>
                          <p className="mt-1 text-[10px] leading-[1.55] text-[var(--lw-text)]/35">{item.note}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void copyGuide(item)}
                          aria-label={`Copy ${item.source} export steps`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface)] text-[var(--lw-text)]/35 transition hover:border-[var(--lw-border)] hover:text-[var(--lw-text)] active:scale-[0.99]"
                        >
                          {copied ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        </button>
                      </div>
                    </div>
                  );
                })}

                <div className="flex items-start gap-2 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.05] p-3 text-[10px] leading-[1.55] text-emerald-100/60">
                  <ShieldCheck size={13} className="mt-0.5 shrink-0 text-emerald-400" />
                  Nothing is uploaded. Files are read into this tab, parsed in a Web Worker, and discarded when you
                  leave.
                </div>
              </div>
            </motion.aside>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </main>
  );
}
