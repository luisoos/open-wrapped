import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronRight,
  Code2,
  Cpu,
  Database,
  Dumbbell,
  FileArchive,
  FileJson,
  FileText,
  Github,
  Loader2,
  LockKeyhole,
  Monitor,
  Moon,
  Music2,
  Share2,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Wand2,
  X,
  Youtube,
} from 'lucide-react';
import { demoEvents } from '../data/demoDataset';
import { formatCompact, formatNumber } from '../lib/format';
import type { ParseFileResult, UnifiedEvent } from '../types/events';
import type { ParseProgress, WorkerFile, WorkerRequest, WorkerResponse } from '../workers/messages';

interface DropzoneLandingProps {
  onComplete: (events: UnifiedEvent[], results: ParseFileResult[]) => void;
  onDemo: () => void;
}

type FileState = 'queued' | 'parsing' | 'done' | 'error';

interface FileStatus {
  id: string;
  name: string;
  status: FileState;
  events?: number;
}

const SOURCES = [
  { name: 'Spotify', icon: Music2, color: '#4ade80' },
  { name: 'YouTube', icon: Youtube, color: '#fb7185' },
  { name: 'ChatGPT', icon: Brain, color: '#c084fc' },
  { name: 'Gemini', icon: Sparkles, color: '#67e8f9' },
  { name: 'Screen Time', icon: Monitor, color: '#fbbf24' },
  { name: 'Zepp', icon: Moon, color: '#a5b4fc' },
  { name: 'FitX', icon: Dumbbell, color: '#a3e635' },
  { name: 'GitHub', icon: Github, color: '#7dd3fc' },
];

const GUIDE = [
  {
    source: 'Spotify',
    icon: Music2,
    color: '#4ade80',
    path: 'Account → Privacy → Download your data',
    note: 'Select “Extended streaming history”. The ZIP contains Streaming_History_Audio JSON files.',
  },
  {
    source: 'YouTube',
    icon: Youtube,
    color: '#fb7185',
    path: 'takeout.google.com → YouTube and YouTube Music',
    note: 'Choose history, JSON format. Upload the watch-history.json (or the whole Takeout ZIP).',
  },
  {
    source: 'ChatGPT',
    icon: Brain,
    color: '#c084fc',
    path: 'Settings → Data controls → Export data',
    note: 'Open the email, download the ZIP, and pick conversations.json.',
  },
  {
    source: 'Gemini',
    icon: Sparkles,
    color: '#67e8f9',
    path: 'takeout.google.com → My Activity → Gemini Apps',
    note: 'Export JSON. MyActivity.json or “Meine Aktivitäten.json” works.',
  },
  {
    source: 'Screen Time',
    icon: Monitor,
    color: '#fbbf24',
    path: 'macOS / iOS knowledgeC.db → CSV',
    note: 'Required columns: start_time, end_time, duration_sec, app_bundle_id, device_id. PDF/CSV tools can export it.',
  },
  {
    source: 'Zepp / Amazfit',
    icon: Moon,
    color: '#a5b4fc',
    path: 'Profile → Settings → Privacy → Download personal data',
    note: 'Upload the SPORT, SLEEP and ACTIVITY CSV files (alone or zipped).',
  },
  {
    source: 'FitX',
    icon: Dumbbell,
    color: '#a3e635',
    path: 'FitX self-service → check-in history',
    note: 'CSV, TXT or PDF check-in exports are parsed. Duration defaults to one hour when only a check-in is recorded.',
  },
  {
    source: 'GitHub',
    icon: Github,
    color: '#7dd3fc',
    path: 'Settings → Account → Export account data',
    note: 'Upload repositories, pull requests, issues, issue events and comment JSON files — or a REST events JSON.',
  },
];

function statusIcon(status: FileState) {
  if (status === 'done') return <CheckCircle2 size={13} className="text-emerald-300" />;
  if (status === 'error') return <AlertCircle size={13} className="text-rose-300" />;
  if (status === 'parsing') return <Loader2 size={13} className="animate-spin text-cyan-300" />;
  return <FileText size={13} className="text-white/40" />;
}

function fileIcon(name: string) {
  if (/\.(zip|gz|tgz)$/i.test(name)) return FileArchive;
  if (/\.json$/i.test(name)) return FileJson;
  return FileText;
}

export function DropzoneLanding({ onComplete, onDemo }: DropzoneLandingProps) {
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [progress, setProgress] = useState<ParseProgress>({ phase: 'reading', percent: 0 });
  const [statuses, setStatuses] = useState<FileStatus[]>([]);
  const [events, setEvents] = useState<UnifiedEvent[]>([]);
  const [results, setResults] = useState<ParseFileResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const workerRef = useRef<Worker | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const worker = new Worker(new URL('../workers/parser.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (message: MessageEvent<WorkerResponse>) => {
      const response = message.data;
      if (response.type === 'progress') {
        setProgress(response.progress);
        if (response.progress.phase === 'parsing' && response.progress.currentFile) {
          const current = response.progress.currentFile;
          setStatuses((previous) =>
            previous.map((item) =>
              current === item.name || current.startsWith(`${item.name}/`)
                ? { ...item, status: item.status === 'done' ? item.status : 'parsing' }
                : item,
            ),
          );
        }
      } else if (response.type === 'done') {
        setEvents(response.events);
        setResults(response.results);
        setParsing(false);
        setProgress({ phase: 'done', percent: 100, message: `${response.events.length} events normalized` });
        setStatuses((previous) =>
          previous.map((item) => {
            const matched = response.results.filter(
              (result) => result.filename === item.name || result.filename.startsWith(`${item.name}/`),
            );
            const count = matched.reduce((total, result) => total + result.eventCount, 0);
            return {
              ...item,
              status: count > 0 ? 'done' : 'error',
              events: count,
            };
          }),
        );
      } else if (response.type === 'error') {
        setParsing(false);
        setError(response.message);
        setStatuses((previous) =>
          previous.map((item) => (item.status === 'done' ? item : { ...item, status: 'error' })),
        );
      }
    };
    worker.onerror = (event) => {
      setParsing(false);
      setError(event.message || 'The local parser worker stopped unexpectedly.');
      setStatuses((previous) =>
        previous.map((item) => (item.status === 'done' ? item : { ...item, status: 'error' })),
      );
    };
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const handleFiles = async (files: FileList | File[]) => {
    if (parsing) return;
    const selected = Array.from(files);
    if (!selected.length) return;
    setError(null);
    setEvents([]);
    setResults([]);
    setParsing(true);
    setStatuses(selected.map((file) => ({ id: `${file.name}-${file.lastModified}`, name: file.name, status: 'queued' })));
    setProgress({ phase: 'reading', percent: 0, message: 'Reading files into worker memory' });

    try {
      const payload: WorkerFile[] = await Promise.all(
        selected.map(async (file) => {
          const bytes = new Uint8Array(await file.arrayBuffer());
          const archive = /\.(zip|gz|tgz|pdf)$/i.test(file.name);
          return {
            name: file.name,
            content: archive ? '' : new TextDecoder('utf-8', { fatal: false }).decode(bytes),
            bytes,
          };
        }),
      );
      const request: WorkerRequest = { type: 'parse', files: payload };
      workerRef.current?.postMessage(request);
    } catch (readError) {
      setParsing(false);
      setError(readError instanceof Error ? readError.message : 'Could not read those files.');
      setStatuses((previous) =>
        previous.map((item) => (item.status === 'done' ? item : { ...item, status: 'error' })),
      );
    }
  };

  const totalEvents = events.length;
  const totalWarnings = results.reduce((total, result) => total + result.warnings.length, 0);
  const detectedSources = new Set(results.map((result) => result.source).filter((source) => source !== 'unknown')).size;
  const canLaunch = totalEvents > 0 && !parsing;

  return (
    <main className="relative min-h-[100dvh] overflow-hidden bg-[#09090B] text-white">
      <div className="pointer-events-none absolute -left-56 -top-56 h-[44rem] w-[44rem] rounded-full bg-fuchsia-600/20 blur-[130px]" />
      <div className="pointer-events-none absolute -right-64 top-1/3 h-[42rem] w-[42rem] rounded-full bg-cyan-500/15 blur-[130px]" />
      <div className="pointer-events-none absolute bottom-[-24rem] left-1/3 h-[40rem] w-[40rem] rounded-full bg-emerald-500/10 blur-[130px]" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,.8) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.8) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
        }}
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-10 pt-5 sm:px-8 sm:pt-7">
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-fuchsia-400 to-cyan-300 text-[#09090B] shadow-lg shadow-fuchsia-500/20">
              <Sparkles size={17} strokeWidth={2.4} />
            </span>
            <span className="font-display text-sm font-black tracking-[-0.04em]">local-wrapped</span>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-emerald-300 sm:flex">
            <ShieldCheck size={11} /> 0 bytes uploaded · offline worker · CSP locked
          </div>
          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white/60 transition hover:bg-white/10 hover:text-white sm:hidden"
          >
            How to export
          </button>
        </header>

        <section className="mt-12 grid items-start gap-10 lg:mt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-14">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-fuchsia-300/20 bg-fuchsia-300/[0.08] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.18em] text-fuchsia-200">
              <LockKeyhole size={11} /> Private year in review
            </div>
            <h1 className="font-display mt-5 max-w-[12ch] text-[clamp(3.2rem,9vw,5.9rem)] font-black leading-[0.84] tracking-[-0.065em]">
              Your whole year.
              <br />
              <span className="bg-gradient-to-r from-fuchsia-300 via-violet-200 to-cyan-200 bg-clip-text text-transparent">
                One private story.
              </span>
            </h1>
            <p className="mt-6 max-w-[48ch] text-[15px] leading-relaxed text-white/60">
              Drop the raw exports from your music, video, AI, screen-time, fitness and coding life. local-wrapped turns
              them into an animated Spotify-Wrapped-style story — computed entirely inside your browser.
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {SOURCES.map((source) => {
                const Icon = source.icon;
                return (
                  <span
                    key={source.name}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.035] px-2.5 py-1.5 text-[10px] font-semibold text-white/60"
                  >
                    <Icon size={11} style={{ color: source.color }} />
                    {source.name}
                  </span>
                );
              })}
            </div>

            <div className="mt-8 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={onDemo}
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-white px-6 py-3.5 text-[12px] font-black uppercase tracking-[0.12em] text-[#09090B] transition hover:bg-fuchsia-100"
              >
                Try Demo Wrapped
                <ArrowRight size={15} className="transition group-hover:translate-x-0.5" />
              </button>
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                <FileText size={14} /> How to export your data
              </button>
            </div>
            <p className="mt-3 text-[10px] text-white/35">
              Demo uses {formatNumber(demoEvents.length)} synthetic events from all 8 sources. No files, no upload.
            </p>

            <div className="mt-9 grid max-w-lg grid-cols-3 gap-2">
              {[
                { icon: Cpu, label: 'Web Worker', detail: 'never freezes' },
                { icon: Database, label: 'Local only', detail: 'zero network' },
                { icon: Share2, label: 'Share-ready', detail: 'PNG slides' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
                    <Icon size={15} className="text-white/55" />
                    <p className="mt-2 text-[11px] font-bold text-white/80">{item.label}</p>
                    <p className="text-[9px] text-white/35">{item.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="glass-panel relative overflow-hidden rounded-[2rem] p-4 shadow-2xl shadow-black/50 sm:p-5">
            <div className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-fuchsia-500/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -left-20 h-56 w-56 rounded-full bg-cyan-500/15 blur-3xl" />
            <div className="relative">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-white/40">Local parser</p>
                  <p className="mt-1 text-sm font-black">Drop your exports</p>
                </div>
                <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-1 text-[8px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                  offline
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
                className={`group relative flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-[1.4rem] border-2 border-dashed px-5 py-8 text-center transition ${
                  dragging
                    ? 'border-fuchsia-300/60 bg-fuchsia-400/[0.09]'
                    : 'border-white/15 bg-black/20 hover:border-white/30 hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] shadow-inner">
                  {parsing ? <Loader2 size={24} className="animate-spin text-fuchsia-300" /> : <UploadCloud size={25} className="text-fuchsia-200" />}
                </div>
                <p className="mt-4 text-sm font-black">{parsing ? 'Unwrapping your files…' : dragging ? 'Drop it here' : 'Drop a ZIP or export files'}</p>
                <p className="mt-1.5 max-w-[28ch] text-[10px] leading-relaxed text-white/40">
                  {parsing
                    ? progress.currentFile?.split('/').pop() || progress.message || 'Working locally'
                    : '.zip, .json, .csv, .txt, .pdf · multi-file welcome · max privacy'}
                </p>
                <span className="mt-4 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-white/55 transition group-hover:bg-white/10">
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

              {statuses.length ? (
                <div className="mt-3 max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {statuses.map((status) => {
                    const Icon = fileIcon(status.name);
                    return (
                      <div key={status.id} className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.035] px-2.5 py-2">
                        <Icon size={13} className="shrink-0 text-white/40" />
                        <span className="min-w-0 flex-1 truncate text-[10px] font-semibold text-white/65">{status.name}</span>
                        <span className="flex items-center gap-1 text-[8px] font-bold uppercase tracking-[0.12em] text-white/35">
                          {status.events ? `${formatCompact(status.events)} ev` : null}
                          {statusIcon(status.status)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : null}

              {parsing || progress.phase === 'done' ? (
                <div className="mt-3">
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-fuchsia-400 to-cyan-300 transition-[width] duration-300"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                  <p className="mt-1.5 flex items-center justify-between text-[9px] text-white/35">
                    <span>{progress.message ?? 'Local parsing'}</span>
                    <span className="tabular-nums">{progress.percent}%</span>
                  </p>
                </div>
              ) : null}

              {canLaunch ? (
                <div className="mt-4 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.07] p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                        <CheckCircle2 size={12} /> Ready to unwrap
                      </p>
                      <p className="mt-1 text-[10px] text-white/50">
                        {formatNumber(totalEvents)} events · {detectedSources} sources{totalWarnings ? ` · ${totalWarnings} notes` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onComplete(events, results)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-300 px-4 py-2.5 text-[10px] font-black uppercase tracking-[0.12em] text-[#07120b] transition hover:bg-emerald-200"
                    >
                      Launch <ChevronRight size={13} />
                    </button>
                  </div>
                  {results.some((result) => result.source === 'unknown') ? (
                    <p className="mt-2 text-[9px] leading-relaxed text-amber-200/70">
                      Some files were skipped. Check the export guide or try a ZIP with the original folder names.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {error ? (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2.5 text-[10px] leading-relaxed text-rose-200">
                  <AlertCircle size={13} className="mt-0.5 shrink-0" />
                  {error}
                </div>
              ) : null}

              <div className="mt-4 flex items-center justify-center gap-1.5 text-[8px] font-bold uppercase tracking-[0.16em] text-white/30">
                <LockKeyhole size={10} /> files never leave this tab · worker RAM only
              </div>
            </div>
          </div>
        </section>

        <section className="mt-16 grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: ShieldCheck,
              title: 'Privacy is the architecture',
              body: 'No backend, no analytics, no font CDNs. A strict CSP and a local-only worker keep every byte on your device.',
            },
            {
              icon: BarChart3,
              title: 'Insights, not hallucinations',
              body: 'Top artists, streaks, circadian heatmaps and cross-domain correlations are deterministic TypeScript — zero LLM calls.',
            },
            {
              icon: Wand2,
              title: 'A story worth sharing',
              body: 'Framer Motion choreography, tactile glass cards and 1-click 2× PNG export for every slide in the deck.',
            },
          ].map((feature) => {
            const Icon = feature.icon;
            return (
              <div key={feature.title} className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
                <Icon size={18} className="text-fuchsia-200" />
                <h3 className="mt-4 text-sm font-black">{feature.title}</h3>
                <p className="mt-2 text-[11px] leading-relaxed text-white/45">{feature.body}</p>
              </div>
            );
          })}
        </section>

        <footer className="mt-12 flex flex-col gap-3 border-t border-white/10 pt-5 text-[9px] font-semibold uppercase tracking-[0.14em] text-white/25 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-1.5">
            <Code2 size={11} /> Open source · MIT · no account
          </span>
          <span className="flex items-center gap-1.5">
            <LockKeyhole size={10} /> 0 bytes uploaded · CSP locked · local worker
          </span>
        </footer>
      </div>

      {guideOpen ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
          onClick={() => setGuideOpen(false)}
          role="presentation"
        >
          <aside
            className="relative h-full w-full max-w-lg overflow-y-auto border-l border-white/10 bg-[#0d0d10] p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="How to export your data"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-fuchsia-300">Export guide</p>
                <h2 className="font-display mt-2 text-2xl font-black leading-tight">How to get your data</h2>
                <p className="mt-2 text-[11px] leading-relaxed text-white/45">
                  Download the raw export from each platform. You can upload them one by one or bundle everything into a ZIP.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-white/60 transition hover:bg-white/10 hover:text-white"
                aria-label="Close export guide"
              >
                <X size={16} />
              </button>
            </div>
            <div className="mt-6 space-y-2.5">
              {GUIDE.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.source} className="rounded-2xl border border-white/10 bg-white/[0.035] p-4">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/[0.06]">
                        <Icon size={14} style={{ color: item.color }} />
                      </span>
                      <p className="text-[12px] font-black">{item.source}</p>
                    </div>
                    <p className="mt-2 text-[10px] font-semibold text-white/60">{item.path}</p>
                    <p className="mt-1 text-[10px] leading-relaxed text-white/40">{item.note}</p>
                  </div>
                );
              })}
            </div>
            <div className="mt-5 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.07] p-4 text-[10px] leading-relaxed text-emerald-100/65">
              <ShieldCheck size={14} className="mb-1 text-emerald-300" />
              Nothing is uploaded. The files you choose are read into this tab, processed by a Web Worker, and discarded when you leave.
            </div>
          </aside>
        </div>
      ) : null}
    </main>
  );
}
