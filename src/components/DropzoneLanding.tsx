import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  Brain,
  Check,
  CheckCircle2,
  ChevronLeft,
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
import { computeAnalytics } from '../analytics/engine';
import type { Analytics } from '../analytics/engine';
import { demoEvents } from '../data/demoDataset';
import { useLocalParser } from '../hooks/useLocalParser';
import type { FileState } from '../hooks/useLocalParser';
import { formatCompact, formatHours, formatNumber } from '../lib/format';
import { THEMES } from '../lib/story';
import type { StoryTheme } from '../lib/story';
import type { ParseFileResult, SourceType, UnifiedEvent } from '../types/events';
import { BrandMark } from './story-ui';
import { ThemeSwitcher } from './ThemeSwitcher';

interface DropzoneLandingProps {
  onComplete: (events: UnifiedEvent[], results: ParseFileResult[]) => void;
  onDemo: () => void;
}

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
    path: 'takeout.google.com → YouTube and YouTube Music',
    note: 'Choose history in JSON format. Upload watch-history.json or the whole Takeout archive.',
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
    path: 'takeout.google.com → My Activity → Gemini Apps',
    note: 'Export My Activity as JSON. MyActivity.json and “Meine Aktivitäten.json” are both detected.',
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

const PREVIEW_TABS: Array<{
  id: 'overview' | 'screentime' | 'insight' | 'bento';
  label: string;
  theme: StoryTheme;
}> = [
  { id: 'overview', label: 'Overview', theme: THEMES.overview },
  { id: 'screentime', label: 'Screen Time', theme: THEMES.screentime },
  { id: 'insight', label: 'Cross-Domain', theme: THEMES.sleepCorrelation },
  { id: 'bento', label: 'Year Bento', theme: THEMES.bento },
];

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

function PreviewTile({
  label,
  value,
  detail,
  accent,
}: {
  label: string;
  value: string;
  detail?: string;
  accent?: string;
}) {
  return (
    <div className="flex min-h-[3.4rem] flex-col justify-between rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-2.5 py-2">
      <p className="text-[7px] font-semibold uppercase tracking-[0.16em] text-[var(--lw-text)]/35">{label}</p>
      <p className="mt-1 text-lg font-black leading-none tabular-nums" style={accent ? { color: accent } : undefined}>
        {value}
      </p>
      {detail ? <p className="mt-1 truncate text-[8px] text-[var(--lw-text)]/35">{detail}</p> : null}
    </div>
  );
}

function OverviewPreview({ analytics, theme }: { analytics: Analytics; theme: StoryTheme }) {
  const { overview } = analytics;
  const max = Math.max(...overview.hourHeatmap, 1);
  return (
    <div>
      <p className="text-[8px] font-semibold uppercase tracking-[0.2em]" style={{ color: theme.accent }}>
        The shape of your year
      </p>
      <div className="mt-2.5 flex items-baseline gap-2">
        <span className="font-display text-[2.55rem] font-black leading-none tracking-[-0.055em] text-[var(--lw-text)]">
          {formatHours(overview.totalHours)}
        </span>
        <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--lw-text)]/40">hours tracked</span>
      </div>
      <div className="mt-3.5 grid grid-cols-2 gap-1.5">
        <PreviewTile label="events" value={formatCompact(overview.totalEvents)} />
        <PreviewTile label="active days" value={formatNumber(overview.activeDays)} />
      </div>
      <div className="mt-2.5 rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-2.5">
        <div className="flex items-center justify-between text-[7px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/35">
          <span>24h rhythm</span>
          <span>{overview.mostActiveMonth}</span>
        </div>
        <div className="mt-2 flex h-14 items-end gap-[2px]">
          {overview.hourHeatmap.map((value, hour) => (
            <motion.div
              key={hour}
              initial={{ height: 0 }}
              animate={{ height: `${Math.max(4, (value / max) * 100)}%` }}
              transition={{ duration: 0.45, delay: hour * 0.012, ease: EASE }}
              className="flex-1 rounded-t-[2px]"
              style={{
                backgroundColor: theme.accent,
                opacity: value === 0 ? 0.16 : 0.45 + (value / max) * 0.55,
              }}
            />
          ))}
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap gap-1">
        {analytics.sources.map((source) => (
          <span
            key={source}
            className="rounded-full border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-1.5 py-0.5 text-[7px] font-semibold uppercase tracking-[0.1em] text-[var(--lw-text)]/45"
          >
            {SOURCE_LABEL[source]}
          </span>
        ))}
      </div>
    </div>
  );
}

function ScreentimePreview({ analytics, theme }: { analytics: Analytics; theme: StoryTheme }) {
  const stats = analytics.screentime;
  if (!stats) {
    return <p className="text-[12px] leading-relaxed text-[var(--lw-text)]/45">Add a Screen Time export to see this card.</p>;
  }
  const top = Math.max(...stats.topApps.map((app) => app.value), 1);
  return (
    <div>
      <p className="text-[8px] font-semibold uppercase tracking-[0.2em]" style={{ color: theme.accent }}>
        Your attention
      </p>
      <div className="mt-2.5 flex items-baseline gap-1.5">
        <span className="font-display text-[2.55rem] font-black leading-none tracking-[-0.055em] text-[var(--lw-text)]">
          {formatHours(stats.hours)}
        </span>
        <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--lw-text)]/40">hours on screen</span>
      </div>
      <div className="mt-3.5 rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-2.5">
        <div className="flex items-center justify-between text-[8px] font-semibold uppercase tracking-[0.12em]">
          <span style={{ color: theme.accent }}>Mac {stats.macPercent}%</span>
          <span className="text-rose-300">iPhone {stats.iphonePercent}%</span>
        </div>
        <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-[var(--lw-surface-strong)]">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${stats.macPercent}%` }}
            transition={{ duration: 0.6, ease: EASE }}
            style={{ backgroundColor: theme.accent }}
          />
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${stats.iphonePercent}%` }}
            transition={{ duration: 0.6, ease: EASE }}
            className="bg-rose-400"
          />
        </div>
      </div>
      <div className="mt-3.5">
        <p className="text-[7px] font-semibold uppercase tracking-[0.16em] text-[var(--lw-text)]/35">Top apps by hours</p>
        <div className="mt-2 space-y-1.5">
          {stats.topApps.slice(0, 3).map((app, index) => (
            <div key={app.label} className="flex items-center gap-2">
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] bg-[var(--lw-surface-strong)] text-[7px] font-black tabular-nums text-[var(--lw-text)]/45">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-[10px] font-semibold text-[var(--lw-text)]/80">{app.label}</p>
                  <span className="shrink-0 text-[8px] tabular-nums text-[var(--lw-text)]/35">{formatHours(app.value)}h</span>
                </div>
                <div className="mt-1 h-0.5 overflow-hidden rounded-full bg-[var(--lw-surface-strong)]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${(app.value / top) * 100}%` }}
                    transition={{ duration: 0.5, delay: 0.08 + index * 0.05, ease: EASE }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: theme.accent }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function InsightPreview({ analytics, theme }: { analytics: Analytics; theme: StoryTheme }) {
  const sleep = analytics.correlations.lateNightSleep;
  if (sleep) {
    return (
      <div>
        <p className="text-[8px] font-semibold uppercase tracking-[0.2em]" style={{ color: theme.accent }}>
          Late-night tax
        </p>
        <p className="mt-2.5 text-[12px] font-semibold leading-[1.45] text-[var(--lw-text)]/80">
          Nights that ran past 11pm changed how long you slept.
        </p>
        <div className="mt-3.5 grid grid-cols-2 gap-1.5">
          <PreviewTile label="after big nights" value={`${formatHours(sleep.averageSleepHoursHigh)}h`} detail={`${sleep.highIntensityNights} nights`} accent={theme.accent} />
          <PreviewTile label="after calm nights" value={`${formatHours(sleep.averageSleepHoursCalm)}h`} detail={`${sleep.calmNights} nights`} />
        </div>
        <div className="mt-2.5 rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-3">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black leading-none tabular-nums" style={{ color: theme.accent }}>
              {sleep.deltaMinutes < 0 ? '−' : '+'}
              {formatNumber(Math.abs(sleep.deltaMinutes))}
            </span>
            <span className="text-[8px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/40">min of sleep</span>
          </div>
          <p className="mt-2 text-[9px] leading-[1.55] text-[var(--lw-text)]/40">{sleep.insight}</p>
        </div>
        <p className="mt-2.5 text-[7px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/25">
          GitHub · AI · Screen Time · Zepp
        </p>
      </div>
    );
  }

  const gym = analytics.correlations.gymVsRest;
  if (gym) {
    return (
      <div>
        <p className="text-[8px] font-semibold uppercase tracking-[0.2em]" style={{ color: theme.accent }}>
          Training days
        </p>
        <p className="mt-2.5 text-[12px] font-semibold leading-[1.45] text-[var(--lw-text)]/80">
          Your soundtrack and your screen time shift on workout days.
        </p>
        <div className="mt-3.5 grid grid-cols-2 gap-1.5">
          <PreviewTile label="spotify · gym" value={`${formatNumber(gym.spotifyMinutesGym)} min`} detail="per workout day" accent={theme.accent} />
          <PreviewTile label="spotify · rest" value={`${formatNumber(gym.spotifyMinutesRest)} min`} detail="per rest day" />
        </div>
        <div className="mt-2.5 rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-3">
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black leading-none tabular-nums" style={{ color: theme.accent }}>
              {gym.deltaSpotifyMinutes >= 0 ? '+' : ''}
              {formatNumber(gym.deltaSpotifyMinutes)}
            </span>
            <span className="text-[8px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/40">min Spotify</span>
          </div>
          <p className="mt-2 text-[9px] leading-[1.55] text-[var(--lw-text)]/40">{gym.insight}</p>
        </div>
        <p className="mt-2.5 text-[7px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/25">
          FitX · Zepp · Spotify · Screen Time
        </p>
      </div>
    );
  }

  const builder = analytics.correlations.builderConsumer;
  if (builder) {
    return (
      <div>
        <p className="text-[8px] font-semibold uppercase tracking-[0.2em]" style={{ color: theme.accent }}>
          Builder vs. consumer
        </p>
        <p className="mt-2.5 text-[12px] font-semibold leading-[1.45] text-[var(--lw-text)]/80">{builder.label}</p>
        <div className="mt-3.5 grid grid-cols-2 gap-1.5">
          <PreviewTile label="builder" value={`${builder.builderShare}%`} detail={`${formatNumber(builder.commits)} commits`} accent={theme.accent} />
          <PreviewTile label="consumer" value={`${builder.consumerShare}%`} detail={`${formatNumber(builder.youtubeVideos)} videos`} />
        </div>
        <div className="mt-2.5 rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-3">
          <p className="text-[9px] leading-[1.55] text-[var(--lw-text)]/40">{builder.insight}</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="text-[8px] font-semibold uppercase tracking-[0.2em]" style={{ color: theme.accent }}>
        Cross-domain
      </p>
      <p className="mt-3 text-[12px] leading-[1.55] text-[var(--lw-text)]/55">
        Load at least two compatible sources to surface correlations between training, sleep, screens, music and code.
      </p>
    </div>
  );
}

function BentoPreview({ analytics, theme }: { analytics: Analytics; theme: StoryTheme }) {
  const { overview } = analytics;
  const tiles = [
    { label: 'hours', value: formatHours(overview.totalHours), detail: `${overview.activeDays} active days` },
    { label: 'screen time', value: analytics.screentime ? `${formatHours(analytics.screentime.hours)}h` : '—', detail: analytics.screentime ? `${analytics.screentime.macPercent}% Mac` : 'not loaded' },
    { label: 'listening', value: analytics.spotify ? `${formatHours(analytics.spotify.hours)}h` : '—', detail: analytics.spotify?.topArtists[0]?.label ?? 'not loaded' },
    { label: 'AI prompts', value: analytics.ai ? formatCompact(analytics.ai.prompts) : '—', detail: analytics.ai?.persona ?? 'not loaded' },
    {
      label: 'commits',
      value: analytics.github ? formatNumber(analytics.github.commits || analytics.github.totalContributions) : '—',
      detail: analytics.github ? `${analytics.github.longestStreak}-day streak` : 'not loaded',
    },
    { label: 'gym visits', value: analytics.fitness ? formatNumber(analytics.fitness.gymVisits) : '—', detail: analytics.fitness ? `${formatCompact(analytics.fitness.totalSteps)} steps` : 'not loaded' },
  ];
  return (
    <div>
      <p className="text-[8px] font-semibold uppercase tracking-[0.2em]" style={{ color: theme.accent }}>
        Your year in one card
      </p>
      <div className="mt-3 flex items-center justify-between">
        <span className="text-[8px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/40">
          {overview.mostActiveMonth} led the way
        </span>
        <span className="rounded-full px-1.5 py-0.5 text-[8px] font-black tabular-nums" style={{ backgroundColor: `${theme.accent}1f`, color: theme.accent }}>
          {analytics.year}
        </span>
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        {tiles.map((tile) => (
          <PreviewTile key={tile.label} label={tile.label} value={tile.value} detail={tile.detail} accent={tile.label === 'hours' ? theme.accent : undefined} />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between border-t border-[var(--lw-border)] pt-2.5">
        <div className="flex items-center gap-1.5 text-[7px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/30">
          <LockKeyhole size={9} /> 100% local
        </div>
        <span className="text-[7px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/30">0 bytes uploaded</span>
      </div>
    </div>
  );
}

function MiniWrappedPreview({ analytics, onLaunch }: { analytics: Analytics; onLaunch: () => void }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const tab = PREVIEW_TABS[activeIndex];
  const theme = tab.theme;

  const selectTab = (index: number) => {
    setDirection(index >= activeIndex ? 1 : -1);
    setActiveIndex(index);
  };

  const stepTab = (delta: number) => {
    setDirection(delta);
    setActiveIndex((current) => (current + delta + PREVIEW_TABS.length) % PREVIEW_TABS.length);
  };

  return (
    <div className="min-w-0">
      <div className="relative mx-auto w-full max-w-[22rem]">
        <div className="dark story-surface overflow-hidden rounded-[1.7rem] border border-[var(--lw-border)] bg-[var(--lw-surface)] p-1.5 shadow-[var(--lw-shadow)]">
          <div className="relative aspect-[9/16] overflow-hidden rounded-[1.3rem]" style={{ background: theme.background }}>
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.055]"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(255,255,255,.7) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.7) 1px, transparent 1px)',
                backgroundSize: '34px 34px',
              }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -right-16 top-10 h-36 w-36 rounded-full blur-[58px]"
              style={{ backgroundColor: theme.glowA }}
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -left-16 bottom-12 h-36 w-36 rounded-full blur-[58px]"
              style={{ backgroundColor: theme.glowB }}
            />

            <div className="relative flex h-full flex-col p-4">
              <div className="flex items-center justify-between gap-1.5">
                <div className="min-w-0 flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-[0.2em] text-[var(--lw-text)]/60">
                  <BrandMark size={12} accent={theme.accent} />
                  local-wrapped
                </div>
                <div className="min-w-0 flex items-center gap-1.5">
                  <span className="font-mono text-[8px] tabular-nums truncate text-[var(--lw-text)]/40">{analytics.year}</span>
                  <span className="rounded-full border border-emerald-400/30 bg-emerald-400/[0.08] px-1 py-0 text-[7px] font-bold uppercase tracking-[0.08em] text-emerald-300">
                    Demo
                  </span>
                </div>
              </div>

              <div className="mt-3 flex gap-1">
                {PREVIEW_TABS.map((item, index) => (
                  <span key={item.id} className="h-0.5 flex-1 overflow-hidden rounded-full bg-[var(--lw-surface-strong)]">
                    <span
                      className="block h-full rounded-full transition-[width] duration-500"
                      style={{
                        width: index < activeIndex ? '100%' : index === activeIndex ? '100%' : '0%',
                        backgroundColor: theme.accent,
                        opacity: index <= activeIndex ? 1 : 0,
                      }}
                    />
                  </span>
                ))}
              </div>

              <div className="relative mt-4 min-h-0 flex-1">
                <AnimatePresence initial={false} mode="wait" custom={direction}>
                  <motion.div
                    key={tab.id}
                    custom={direction}
                    initial={{ opacity: 0, x: direction * 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: direction * -14 }}
                    transition={{ duration: 0.3, ease: EASE }}
                    className="h-full"
                  >
                    {tab.id === 'overview' ? <OverviewPreview analytics={analytics} theme={theme} /> : null}
                    {tab.id === 'screentime' ? <ScreentimePreview analytics={analytics} theme={theme} /> : null}
                    {tab.id === 'insight' ? <InsightPreview analytics={analytics} theme={theme} /> : null}
                    {tab.id === 'bento' ? <BentoPreview analytics={analytics} theme={theme} /> : null}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--lw-border)] pt-2 text-[7px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/30">
                <span>Sample data · no upload</span>
                <span className="tabular-nums">
                  {String(activeIndex + 1).padStart(2, '0')} / {String(PREVIEW_TABS.length).padStart(2, '0')}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-3 flex w-full max-w-[22rem] items-center gap-1.5">
        <button
          type="button"
          onClick={() => stepTab(-1)}
          aria-label="Previous preview card"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] text-[var(--lw-text)]/45 transition hover:border-[var(--lw-border)] hover:text-[var(--lw-text)] active:scale-[0.99]"
        >
          <ChevronLeft size={14} />
        </button>
        <div
          role="tablist"
          aria-label="Sample wrapped cards"
          className="flex min-w-0 flex-1 gap-0.5 rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface)] p-1"
        >
          {PREVIEW_TABS.map((item, index) => {
            const active = index === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => selectTab(index)}
                className={`relative min-w-0 flex-1 rounded-lg px-1.5 py-1.5 text-[9px] font-semibold tracking-[-0.01em] transition-colors duration-200 active:scale-[0.99] ${
                  active ? 'text-[var(--lw-text)]' : 'text-[var(--lw-text)]/40 hover:text-[var(--lw-text)]/70'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="preview-tab-indicator"
                    className="absolute inset-0 rounded-lg bg-[var(--lw-surface-strong)]"
                    transition={{ duration: 0.35, ease: EASE }}
                  />
                ) : null}
                <span className="relative z-10 block truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => stepTab(1)}
          aria-label="Next preview card"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] text-[var(--lw-text)]/45 transition hover:border-[var(--lw-border)] hover:text-[var(--lw-text)] active:scale-[0.99]"
        >
          <ChevronRight size={14} />
        </button>
      </div>

      <button
        type="button"
        onClick={onLaunch}
        className="mx-auto mt-3 flex w-full max-w-[22rem] items-center justify-center gap-2 rounded-xl bg-[var(--lw-bg-secondary)] px-4 py-3 text-[12px] font-semibold tracking-[-0.01em] text-[var(--lw-inverse)] transition hover:bg-[var(--lw-surface-strong)] active:scale-[0.99]"
      >
        Launch Full Story
        <ArrowUpRight size={14} />
      </button>
    </div>
  );
}

export function DropzoneLanding({ onComplete, onDemo }: DropzoneLandingProps) {
  const [dragging, setDragging] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedGuide, setCopiedGuide] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const demoAnalytics = useMemo(() => computeAnalytics(demoEvents), []);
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

        <section className="grid items-start gap-10 pb-10 pt-10 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)] lg:gap-14 lg:pt-14">
          <div className="min-w-0">
            <h1 className="max-w-[13ch] text-[clamp(2.6rem,5.4vw,4.15rem)] font-semibold leading-[1.03] tracking-[-0.045em] text-[var(--lw-text)]">
              Your year across every app, computed locally.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[14px] leading-[1.65] text-[var(--lw-text-muted)]">
              Drop the raw exports from music, video, AI, screen time, fitness, sleep and code. local-wrapped parses
              them in a Web Worker and turns them into a private, animated year-in-review story — no account and no
              upload.
            </p>

            <div className="mt-8 rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface)] p-4 sm:p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-[var(--lw-text)]/35">Local parser</p>
                  <p className="mt-1 text-[13px] font-semibold tracking-[-0.01em] text-[var(--lw-text)]/90">Add your exports</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-2 py-1 text-[8px] font-medium uppercase tracking-[0.12em] text-[var(--lw-text)]/40">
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
                className={`mt-3 flex min-h-[172px] cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-[background-color,border-color,transform] duration-200 active:scale-[0.995] ${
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
                    : '.zip · .tar.gz · .json · .csv · .txt · .pdf'}
                </p>
                <span className="mt-3 rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface)] px-2.5 py-1.5 text-[9px] font-medium text-[var(--lw-text)]/55 transition hover:text-[var(--lw-text)]">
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

              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onDemo}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--lw-bg-secondary)] px-3 py-2.5 text-[11px] font-semibold text-[var(--lw-inverse)] transition hover:bg-[var(--lw-surface-strong)] active:scale-[0.99]"
                >
                  Try Demo Wrapped
                  <ChevronRight size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-3 py-2.5 text-[11px] font-medium text-[var(--lw-text)]/60 transition hover:border-[var(--lw-border)] hover:text-[var(--lw-text)] active:scale-[0.99]"
                >
                  <FileText size={13} /> Export Guide
                </button>
              </div>

              {statuses.length ? (
                <div className="mt-3 max-h-36 space-y-1 overflow-y-auto pr-0.5">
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
                <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-3 py-2.5">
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
                <p className="mt-2.5 text-[9px] leading-[1.5] text-amber-200/60">
                  Some files were skipped. Check the export guide or keep the original folder names inside the ZIP.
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
                <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
                  {SOURCES.map((source) => {
                    const Icon = source.icon;
                    const count = sourceCounts.get(source.id) ?? 0;
                    const active = count > 0;
                    return (
                      <div key={source.id} className="flex min-w-0 items-center gap-1.5" title={`${SOURCE_LABEL[source.id]}${active ? ` · ${formatNumber(count)} events` : ''}`}>
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full transition-colors duration-300"
                          style={{
                            backgroundColor: active ? source.color : 'var(--lw-text-soft)',
                            boxShadow: active ? `0 0 0 3px ${source.color}18` : undefined,
                          }}
                        />
                        <Icon size={10} className="shrink-0" style={{ color: active ? source.color : 'var(--lw-text-soft)' }} />
                        <span className={`min-w-0 truncate text-[9px] ${active ? 'font-medium text-[var(--lw-text)]/70' : 'text-[var(--lw-text)]/30'}`}>
                          {SOURCE_LABEL[source.id]}
                        </span>
                        {active ? <span className="ml-auto font-mono text-[7px] tabular-nums text-[var(--lw-text)]/25">{formatCompact(count)}</span> : null}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.12em] text-[var(--lw-text)]/20">
                <LockKeyhole size={9} /> Files never leave this tab · worker RAM only
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:pt-1">
            <div className="mb-3 flex items-center justify-between">
              <p className="font-mono text-[8px] uppercase tracking-[0.16em] text-[var(--lw-text)]/35">Live story preview</p>
              <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-[var(--lw-text)]/25">Interactive</span>
            </div>
            <MiniWrappedPreview analytics={demoAnalytics} onLaunch={onDemo} />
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
