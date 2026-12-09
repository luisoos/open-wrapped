import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  Brain,
  Dumbbell,
  GitBranch,
  Monitor,
  MoonStar,
  Music2,
  ShieldCheck,
  Sparkles,
  Youtube,
  Zap,
} from 'lucide-react';
import type { Analytics } from '../analytics/engine';
import { formatCompact, formatHours, formatNumber, hourLabel, safePercent } from '../lib/format';
import type { StorySlide } from '../lib/story';
import { CountUp } from './CountUp';
import {
  BigMetric,
  BrandMark,
  CircadianChart,
  Pill,
  RankList,
  Reveal,
  SplitBar,
  StatTile,
  WeekBars,
  staggerContainer,
} from './story-ui';
import { ActivityHeatmap } from './ActivityHeatmap';
import { AiHeatmap } from './AiHeatmap';

const SOURCE_LABELS: Record<string, string> = {
  spotify: 'Spotify',
  youtube: 'YouTube',
  chatgpt: 'ChatGPT',
  gemini: 'Gemini',
  screentime: 'Screen Time',
  zepp: 'Zepp',
  fitx: 'FitX',
  github: 'GitHub',
};

function Brand({ slide, year }: { slide: StorySlide; year: number }) {
  return (
    <Reveal className="flex min-w-0 shrink-0 items-center justify-between gap-2">
      <div className="flex min-w-0 items-center gap-1.5 text-[9px] font-black uppercase tracking-[0.22em] text-[var(--lw-text)]/70">
        <BrandMark size={13} accent={slide.theme.accent} className="shrink-0" />
        local-wrapped
      </div>
      <span className="shrink-0 whitespace-nowrap rounded-full border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-2 py-1 text-[9px] font-black tabular-nums tracking-[0.16em] text-[var(--lw-text)]/70">
        {year}
      </span>
    </Reveal>
  );
}

/** Fixed header, independently scrollable body and pinned footer for every story card. */
function SlideFrame({
  slide,
  year,
  footer,
  children,
}: {
  slide: StorySlide;
  year: number;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <header className="shrink-0 px-5 pt-4 sm:px-6 sm:pt-5">
        <Brand slide={slide} year={year} />
      </header>
      <div className="story-scroll min-h-0 flex-1 overflow-y-auto px-5 pb-3 pt-3 sm:px-6">
        {children}
      </div>
      <footer className="shrink-0 border-t border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-5 pb-2 pt-2 sm:px-6">
        {footer}
        <div
          data-capture-hide="true"
          className="mt-1 flex items-center justify-center gap-2 text-[8px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text)]/30"
        >
          <span>hold to pause</span>
          <span aria-hidden>·</span>
          <span>tap sides to move</span>
        </div>
      </footer>
    </>
  );
}

function SlideHeading({ kicker, title, accent }: { kicker: string; title: string; accent: string }) {
  return (
    <Reveal className="mt-1">
      <p className="text-[9px] font-bold uppercase tracking-[0.2em]" style={{ color: accent }}>
        {kicker}
      </p>
      <h2 className="font-display mt-1.5 max-w-[16ch] text-[clamp(1.65rem,7vw,2.3rem)] font-black leading-[1.04] text-[var(--lw-text)]">
        {title}
      </h2>
    </Reveal>
  );
}

function IntroSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const sources = analytics.sources.length;
  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="border-t border-[var(--lw-border)] pt-2 text-[9px] font-semibold uppercase tracking-[0.17em] text-[var(--lw-text)]/35">
          No cloud · no account · no tracking
        </Reveal>
      }
    >
      <div className="flex min-h-full min-w-0 flex-col justify-center py-1">
        <Reveal>
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            <Pill accent={slide.theme.accent} compact>
              <ShieldCheck size={10} /> 0 bytes uploaded
            </Pill>
            <Pill accent="#67e8f9" compact>
              offline wrapped
            </Pill>
          </div>
        </Reveal>
        <Reveal>
          <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-[var(--lw-text)]/55">Your {analytics.year}</p>
          <h1 className="font-display mt-1.5 max-w-full text-[2.45rem] font-black leading-[1.04] tracking-[-0.035em] text-[var(--lw-text)] sm:text-[2.85rem]">
            Your year,
            <br />
            <span
              className="bg-clip-text text-transparent"
              style={{ backgroundImage: `linear-gradient(105deg, ${slide.theme.accent}, #ffffff 48%, ${slide.theme.accentSoft})` }}
            >
              unwrapped.
            </span>
          </h1>
        </Reveal>
        <Reveal className="mt-2.5 max-w-[32ch]">
          <p className="text-[11px] leading-[1.55] text-[var(--lw-text)]/60">
            {sources} data sources. One private story. Everything stayed inside your browser.
          </p>
        </Reveal>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Reveal className="rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-3 py-2.5 backdrop-blur">
            <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text)]/40">tracked events</p>
            <p className="mt-1 text-xl font-black leading-none text-[var(--lw-text)]">
              <CountUp value={analytics.overview.totalEvents} />
            </p>
          </Reveal>
          <Reveal className="rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-3 py-2.5 backdrop-blur">
            <p className="text-[8px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text)]/40">hours of life</p>
            <p className="mt-1 text-xl font-black leading-none text-[var(--lw-text)]">
              <CountUp value={analytics.overview.totalHours} decimals={1} />
            </p>
          </Reveal>
        </div>
        <Reveal className="mt-3 flex flex-wrap gap-1">
          {analytics.sources.map((source) => (
            <Pill key={source} accent={slide.theme.accent} compact>
              {SOURCE_LABELS[source] ?? source}
            </Pill>
          ))}
        </Reveal>
      </div>
    </SlideFrame>
  );
}

function OverviewSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="text-[9px] font-semibold uppercase tracking-[0.15em] text-[var(--lw-text)]/45">
          {analytics.overview.activeDays} active days · {analytics.overview.mostActiveMonth} led the way
        </Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title="You left a trail." accent={slide.theme.accent} />
      <div className="mt-4">
        <BigMetric label="hours tracked" value={analytics.overview.totalHours} decimals={1} suffix="h" accent={slide.theme.accent} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <StatTile label="events" value={formatCompact(analytics.overview.totalEvents)} />
        <StatTile label="active days" value={formatNumber(analytics.overview.activeDays)} />
        <StatTile label="peak month" value={analytics.overview.mostActiveMonth.slice(0, 3)} detail={`${analytics.overview.mostActiveMonthCount} events`} />
      </div>
      <Reveal className="mt-4 rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text)]/50">24h rhythm</span>
          <span className="text-[9px] font-semibold text-[var(--lw-text)]/35">midnight → midnight</span>
        </div>
        <CircadianChart values={analytics.overview.hourHeatmap} accent={slide.theme.accent} />
      </Reveal>
      <Reveal className="mt-4 rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text)]/50">weekday energy</span>
          <span className="text-[9px] font-semibold text-[var(--lw-text)]/35">Mon → Sun</span>
        </div>
        <WeekBars values={analytics.overview.weekdayDistribution} accent={slide.theme.accent} />
        </Reveal>
        <Reveal className="mt-4 rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text)]/50">year activity map</span>
            <span className="text-[9px] font-semibold text-[var(--lw-text)]/35">every tracked event</span>
          </div>
          <ActivityHeatmap
            hourHeatmap={analytics.overview.hourHeatmap}
            sessions={analytics.overview.totalEvents}
            accent={slide.theme.accent}
            className="max-h-44"
          />
        </Reveal>
      </SlideFrame>
  );
}

function SpotifySlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const stats = analytics.spotify;
  if (!stats) return null;
  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="flex items-center gap-2 text-[10px] text-[var(--lw-text)]/45">
          <Music2 size={12} style={{ color: slide.theme.accent }} />
          Peak hour: <span className="font-bold text-[var(--lw-text)]">{hourLabel(stats.peakHour)}</span>
        </Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title={stats.persona} accent={slide.theme.accent} />
      <div className="mt-4 flex items-end gap-4">
        <BigMetric label="listening" value={stats.hours} decimals={1} suffix="h" accent={slide.theme.accent} />
        <Reveal className="pb-1">
          <p className="text-2xl font-black text-[var(--lw-text)]">{formatNumber(stats.plays)}</p>
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/40">plays</p>
        </Reveal>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <StatTile label="longest streak" value={`${stats.longestStreak} days`} accent={slide.theme.accent} />
        <StatTile label="peak hour" value={hourLabel(stats.peakHour)} accent={slide.theme.accent} />
      </div>
      <div className="mt-4 grid min-h-0 grid-cols-2 gap-2">
        <div>
          <p className="mb-2 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">
            <Music2 size={10} /> top artists
          </p>
          <RankList items={stats.topArtists} accent={slide.theme.accent} compact />
        </div>
        <div>
          <p className="mb-2 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">
            <Zap size={10} /> top tracks
          </p>
          <RankList items={stats.topTracks} accent={slide.theme.accent} compact />
        </div>
      </div>
    </SlideFrame>
  );
}

function YoutubeSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const stats = analytics.youtube;
  if (!stats) return null;
  const channelRanking = stats.topChannelsByWatchTime.length
    ? stats.topChannelsByWatchTime
    : stats.topChannels;
  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="flex items-center gap-2 text-[10px] text-[var(--lw-text)]/45">
          <Youtube size={12} style={{ color: slide.theme.accent }} />
          Peak binge hour: <span className="font-bold text-[var(--lw-text)]">{hourLabel(stats.peakBingeHour)}</span>
        </Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title="Your watch queue had a mind of its own." accent={slide.theme.accent} />
      <div className="mt-5 flex items-end gap-4">
        <BigMetric label="videos watched" value={stats.videos} accent={slide.theme.accent} />
        <Reveal className="pb-1">
          <p className="text-xl font-black text-[var(--lw-text)]">
            {stats.watchTimeSeconds > 0
              ? stats.watchTimeSeconds >= 3600
                ? `${formatHours(stats.watchTimeSeconds / 3600)} h`
                : `${Math.max(1, Math.round(stats.watchTimeSeconds / 60))} min`
              : hourLabel(stats.peakBingeHour)}
          </p>
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/40">
            {stats.watchTimeSeconds > 0
              ? `watch time tracked · ${formatCompact(stats.watchTimeVideos)} videos`
              : 'peak binge hour'}
          </p>
        </Reveal>
      </div>
      <div className="mt-5 flex min-h-0 flex-col">
        <p className="mb-2 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">
          <Youtube size={11} /> top channels{stats.topChannelsByWatchTime.length ? ' by watch time' : ''}
        </p>
        {stats.topChannels.length ? (
          <RankList
            items={channelRanking}
            accent={slide.theme.accent}
          />
        ) : (
          <p className="rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-3 py-3 text-[10px] leading-relaxed text-[var(--lw-text)]/50">
            Channel names were not included for these videos.
          </p>
        )}
        {stats.unattributedVideos > 0 && (
          <p className="mt-2 text-[9px] text-[var(--lw-text)]/40">
            {formatCompact(stats.unattributedVideos)} videos without channel details
          </p>
        )}
      </div>
      {(stats.shortFormWatchTimeSeconds > 0 || stats.longFormWatchTimeSeconds > 0) && (
        <Reveal className="mt-4 rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--lw-text)]/55">
            <span>Shorts vs. longform watch time</span>
            <span>{formatHours((stats.shortFormWatchTimeSeconds + stats.longFormWatchTimeSeconds) / 3600)} h</span>
          </div>
          <div
            aria-label={`${stats.shortFormWatchTimeShare}% Shorts, ${stats.longFormWatchTimeShare}% longform watch time`}
            className="flex h-2 overflow-hidden rounded-full bg-[var(--lw-border)]"
            role="img"
          >
            <div className="h-full bg-rose-400" style={{ width: `${stats.shortFormWatchTimeShare}%` }} />
            <div className="h-full bg-cyan-300" style={{ width: `${stats.longFormWatchTimeShare}%` }} />
          </div>
          <div className="mt-2 flex justify-between text-[9px] font-semibold text-[var(--lw-text)]/65">
            <span>Shorts · {stats.shortFormWatchTimeShare}%</span>
            <span>Longform · {stats.longFormWatchTimeShare}%</span>
          </div>
        </Reveal>
      )}
    </SlideFrame>
  );
}

function GeminiSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const stats = analytics.gemini;
  if (!stats) return null;

  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="flex items-center gap-2 text-[10px] text-[var(--lw-text)]/45">
          <Sparkles size={12} style={{ color: slide.theme.accent }} />
          {formatCompact(stats.responseWords)} words in Gemini replies
        </Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title="Gemini was part of your thinking." accent={slide.theme.accent} />
      <div className="mt-5 grid grid-cols-2 gap-3">
        <BigMetric label="prompts" value={stats.sessions} accent={slide.theme.accent} />
        <BigMetric label="words exchanged" value={stats.totalWords} accent={slide.theme.accent} />
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <StatTile label="prompt words" value={formatCompact(stats.promptWords)} accent={slide.theme.accent} />
        <StatTile label="reply words" value={formatCompact(stats.responseWords)} accent={slide.theme.accent} />
      </div>
    </SlideFrame>
  );
}

function AiSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const stats = analytics.ai;
  if (!stats) return null;
  const hasBoth = stats.chatgptSessions > 0 && stats.geminiSessions > 0;
  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="flex items-center gap-2 text-[10px] text-[var(--lw-text)]/45">
          <Sparkles size={12} style={{ color: slide.theme.accent }} />
          {hasBoth
            ? `${stats.chatgptVsGemini.shareChatgpt}% ChatGPT · ${stats.chatgptVsGemini.shareGemini}% Gemini (nach Worten geteilt)`
            : `Peak thinking hour: ${hourLabel(stats.peakHour)}`}
        </Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title={stats.persona} accent={slide.theme.accent} />
      <div className="mt-4 flex items-end gap-5">
        <BigMetric label="prompts" value={stats.prompts} accent={slide.theme.accent} />
        <Reveal className="pb-1">
          <p className="text-2xl font-black text-[var(--lw-text)]">{formatCompact(stats.words)}</p>
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/40">words exchanged</p>
        </Reveal>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <StatTile label="sessions" value={formatNumber(stats.sessions)} />
        <StatTile label="ChatGPT" value={formatNumber(stats.chatgptSessions)} />
        <StatTile label="Gemini" value={formatNumber(stats.geminiSessions)} />
      </div>

      {hasBoth ? (
        <div className="mt-4 rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-3">
          <p className="mb-2 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">
            <Sparkles size={10} /> Wer war beliebter?
          </p>
          <SplitBar
            leftLabel={`ChatGPT ${formatNumber(stats.chatgptVsGemini.chatgptWords)} Wörter`}
            leftValue={stats.chatgptVsGemini.chatgptWords}
            rightLabel={`Gemini ${formatNumber(stats.chatgptVsGemini.geminiWords)} Wörter`}
            rightValue={stats.chatgptVsGemini.geminiWords}
            leftColor="#10a37f"
            rightColor="#6f42c1"
          />
        </div>
      ) : null}

      <div className="mt-4 grid min-h-0 grid-cols-2 gap-3">
        <div className="flex min-h-0 flex-col gap-2">
          <p className="mb-1 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">
            <Brain size={11} /> typische Länge
          </p>
          <div className="grid grid-cols-2 gap-2">
            <StatTile
              label="prompt Ø chars"
              value={formatNumber(stats.avgPromptChars)}
              detail={`${formatNumber(stats.avgPromptWords)} Wörter`}
              accent={slide.theme.accent}
            />
            <StatTile
              label="response Ø chars"
              value={formatNumber(stats.avgResponseChars)}
              detail={`${formatNumber(stats.avgResponseWords)} Wörter`}
            />
          </div>
        </div>
        <div className="flex min-h-0 flex-col">
          <p className="mb-1 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">
            <EmojiIcon size={10} className="shrink-0" /> Emoji-Nutzung
          </p>
          <div className="space-y-1.5">
            {stats.emojiTop.map((item) => {
              const top = Math.max(...stats.emojiTop.map((i) => i.value), 1);
              return (
                <Reveal key={item.label} className="flex items-center gap-2">
                  <span className="shrink-0 text-[14px]">{item.label}</span>
                  <span className="min-w-0 flex-1 truncate text-[10px] text-[var(--lw-text)]/70">
                    uses
                  </span>
                  <div className="flex h-2 w-full shrink-0 overflow-hidden rounded-full bg-[var(--lw-surface-strong)]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${safePercent((item.value / top) * 100)}%` }}
                      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                      className="h-full rounded-full"
                      style={{ backgroundColor: slide.theme.accent }}
                    />
                  </div>
                  <span className="shrink-0 text-[9px] font-semibold tabular-nums text-[var(--lw-text)]/45">
                    {item.value}
                  </span>
                </Reveal>
              );
            })}
            {stats.emojiTop.length === 0 && (
              <p className="text-[10px] text-[var(--lw-text)]/45 italic">Keine Emojis gefunden.</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 flex min-h-0 flex-col">
        <p className="mb-2 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">
          <Flame size={11} /> wann wurde gefragt?
        </p>
        <AiHeatmap
          hourHeatmap={stats.hourHeatmap}
          sessions={stats.sessions}
          accent={slide.theme.accent}
          className="max-h-48"
        />
      </div>

      <div className="mt-4 flex min-h-0 flex-col">
        <p className="mb-2 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">
          <Brain size={11} /> top questions
        </p>
        <RankList items={stats.topTopics} accent={slide.theme.accent} compact />
      </div>
    </SlideFrame>
  );
}

function EmojiIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2C6.47 2 2 6.47 2 12s4.47 10 10 10 10-4.47 10-10S17.53 2 12 2zm0 17c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9 10h.01M15 10h.01M9.5 15c.37.89 1.66 2 3.5 2s3.13-1.11 3.5-2M12 14v.01"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function Flame({ size = 11, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 2c2.21 0 4 1.79 4 4s-1.79 4-4 4-4-1.79-4-4 1.79-4 4-4zM12 18c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GithubSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const stats = analytics.github;
  if (!stats) return null;
  const hasCommits = stats.commits > 0;
  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="flex items-center gap-2 text-[10px] text-[var(--lw-text)]/45">
          <ArrowUpRight size={12} style={{ color: slide.theme.accent }} /> {formatNumber(stats.events)} coding signals captured
        </Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title="You shipped, then shipped some more." accent={slide.theme.accent} />
      <div className="mt-4 flex items-end gap-5">
        <BigMetric
          label={hasCommits ? 'commits' : 'Total Contributions'}
          value={hasCommits ? stats.commits : stats.totalContributions}
          accent={slide.theme.accent}
        />
        <Reveal className="pb-1">
          <p className="text-2xl font-black text-[var(--lw-text)]">{formatNumber(stats.pullRequests)}</p>
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/40">pull requests</p>
        </Reveal>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <StatTile label="streak" value={`${stats.longestStreak}d`} accent={slide.theme.accent} />
        <StatTile label="favorite hour" value={hourLabel(stats.favoriteHour)} />
        <StatTile label="best day" value={stats.favoriteWeekday.slice(0, 3)} />
      </div>
      <div className="mt-4 flex min-h-0 flex-col">
        <p className="mb-2 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">
          <GitBranch size={11} /> repositories
        </p>
        <RankList items={stats.topRepositories} accent={slide.theme.accent} />
      </div>
    </SlideFrame>
  );
}

function ScreentimeSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const stats = analytics.screentime;
  if (!stats) return null;
  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="text-[9px] font-semibold uppercase tracking-[0.14em] text-[var(--lw-text)]/35">
          {formatNumber(stats.sessions)} app sessions · {stats.macPercent}% desk · {stats.iphonePercent}% pocket
        </Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title="Your attention had a favourite shape." accent={slide.theme.accent} />
      <div className="mt-4 flex items-end gap-4">
        <BigMetric label="screen time" value={stats.hours} decimals={1} suffix="h" accent={slide.theme.accent} />
        <Reveal className="pb-1">
          <p className="text-xl font-black text-[var(--lw-text)]">{hourLabel(stats.peakHour)}</p>
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/40">peak hour</p>
        </Reveal>
      </div>
      <div className="mt-4 rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-3">
        <SplitBar
          leftLabel={`Mac ${formatHours(stats.macHours)}h`}
          leftValue={stats.macHours}
          rightLabel={`iPhone ${formatHours(stats.iphoneHours)}h`}
          rightValue={stats.iphoneHours}
          leftColor={slide.theme.accent}
          rightColor="#fb7185"
        />
      </div>
      <div className="mt-4 flex min-h-0 flex-col">
        <p className="mb-2 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">
          <Monitor size={11} /> top apps by hours
        </p>
        <RankList items={stats.topApps} accent={slide.theme.accent} />
      </div>
    </SlideFrame>
  );
}

function FitnessSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const stats = analytics.fitness;
  if (!stats) return null;
  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="flex items-center gap-2 text-[10px] text-[var(--lw-text)]/45">
          <MoonStar size={12} style={{ color: slide.theme.accent }} /> Sleep and training told the same story.
        </Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title="Strong body, busy calendar." accent={slide.theme.accent} />
      <div className="mt-4 flex items-end gap-4">
        <BigMetric label="gym visits" value={stats.gymVisits} accent={slide.theme.accent} />
        <Reveal className="pb-1">
          <p className="text-2xl font-black text-[var(--lw-text)]">{formatNumber(stats.workouts)}</p>
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/40">workouts</p>
        </Reveal>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <StatTile label="steps" value={formatCompact(stats.totalSteps)} detail="all those little walks" accent={slide.theme.accent} />
        <StatTile label="avg sleep" value={`${formatHours(stats.averageSleepHours)}h`} detail={`${stats.sleepNights} nights tracked`} />
        <StatTile
          label="favorite day"
          value={stats.workouts ? stats.favoriteTrainingWeekday.slice(0, 3) : '—'}
        />
        <StatTile
          label="training hour"
          value={stats.workouts ? hourLabel(stats.favoriteTrainingHour) : '—'}
        />
      </div>
      <div className="mt-4 flex min-h-0 flex-col">
        <p className="mb-2 flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">
          <Dumbbell size={11} /> how you moved
        </p>
        <RankList items={stats.workoutTypes} accent={slide.theme.accent} compact />
      </div>
    </SlideFrame>
  );
}

function GymCorrelationSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const stats = analytics.correlations.gymVsRest;
  if (!stats) return null;
  const spotifyDelta = stats.deltaSpotifyMinutes;
  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-3 py-2 text-[11px] leading-relaxed text-[var(--lw-text)]/70">
          {stats.insight}
        </Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title="Training days change the soundtrack." accent={slide.theme.accent} />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <StatTile label="spotify · gym" value={`${formatNumber(stats.spotifyMinutesGym)} min`} detail="average per workout day" accent={slide.theme.accent} />
        <StatTile label="spotify · rest" value={`${formatNumber(stats.spotifyMinutesRest)} min`} detail="average per rest day" />
        <StatTile label="screen · gym" value={`${formatNumber(stats.screenMinutesGym)} min`} detail="average per workout day" />
        <StatTile label="screen · rest" value={`${formatNumber(stats.screenMinutesRest)} min`} detail="average per rest day" />
      </div>
      <Reveal className="mt-4 rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-4">
        <div className="flex items-baseline gap-2">
          <span className="text-4xl font-black" style={{ color: slide.theme.accent }}>
            {spotifyDelta >= 0 ? '+' : ''}
            {formatNumber(spotifyDelta)}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">min Spotify</span>
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-black text-[var(--lw-text)]">
            {stats.deltaScreenMinutes >= 0 ? '+' : ''}
            {formatNumber(stats.deltaScreenMinutes)}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/45">min screens</span>
        </div>
      </Reveal>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <StatTile label="workout days" value={formatNumber(stats.workoutDays)} />
        <StatTile label="rest days" value={formatNumber(stats.restDays)} />
      </div>
    </SlideFrame>
  );
}

function SleepCorrelationSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const stats = analytics.correlations.lateNightSleep;
  if (!stats) return null;
  const less = stats.deltaMinutes < 0;
  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="text-[11px] leading-relaxed text-[var(--lw-text)]/60">{stats.insight}</Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title="The late-night tax is real." accent={slide.theme.accent} />
      <div className="mt-5 grid grid-cols-2 gap-2">
        <StatTile label="after big nights" value={`${formatHours(stats.averageSleepHoursHigh)}h`} detail={`${stats.highIntensityNights} intense nights`} accent={slide.theme.accent} />
        <StatTile label="after calm nights" value={`${formatHours(stats.averageSleepHoursCalm)}h`} detail={`${stats.calmNights} quiet nights`} />
      </div>
      <Reveal className="mt-4 rounded-3xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-5">
        <div className="flex items-baseline gap-2">
          <span className="text-[clamp(2.6rem,12vw,4rem)] font-black leading-none" style={{ color: slide.theme.accent }}>
            {less ? '−' : '+'}
            {formatNumber(Math.abs(stats.deltaMinutes))}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/50">minutes of sleep</span>
        </div>
      </Reveal>
      <Reveal className="mt-4 flex items-center gap-2 rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-3 py-3 text-[10px] leading-relaxed text-[var(--lw-text)]/50">
        <MoonStar size={14} style={{ color: slide.theme.accent }} />
        Late-night signals: GitHub, ChatGPT, Gemini and screen time between 11pm and 5am.
      </Reveal>
    </SlideFrame>
  );
}

function BuilderConsumerSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const stats = analytics.correlations.builderConsumer;
  if (!stats) return null;
  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="text-[11px] leading-relaxed text-[var(--lw-text)]/60">{stats.insight}</Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title={stats.label} accent={slide.theme.accent} />
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Reveal className="rounded-3xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-4">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text)]/45">builder</p>
          <p className="mt-1 text-4xl font-black" style={{ color: slide.theme.accent }}>
            {stats.builderShare}%
          </p>
          <p className="mt-1 text-[10px] text-[var(--lw-text)]/45">{formatNumber(stats.commits)} commits · {formatNumber(stats.aiSessions)} AI sessions</p>
        </Reveal>
        <Reveal className="rounded-3xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-4">
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text)]/45">consumer</p>
          <p className="mt-1 text-4xl font-black text-[var(--lw-text)]">{stats.consumerShare}%</p>
          <p className="mt-1 text-[10px] text-[var(--lw-text)]/45">{formatNumber(stats.youtubeVideos)} videos · {formatNumber(stats.socialHours)}h social</p>
        </Reveal>
      </div>
      <Reveal className="mt-4">
        <div className="flex h-4 overflow-hidden rounded-full bg-[var(--lw-surface-strong)]">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${stats.builderShare}%` }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            style={{ backgroundColor: slide.theme.accent }}
          />
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${stats.consumerShare}%` }}
            transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
            style={{ backgroundColor: '#fb7185' }}
          />
        </div>
      </Reveal>
      <Reveal className="mt-4 flex items-center gap-2 text-[10px] text-[var(--lw-text)]/40">
        <Zap size={12} style={{ color: slide.theme.accent }} /> Creation vs. consumption, measured from real actions.
      </Reveal>
    </SlideFrame>
  );
}

function BentoSlide({ analytics, slide }: { analytics: Analytics; slide: StorySlide }) {
  const { overview } = analytics;
  const tiles: Array<{ label: string; value: string; detail?: string; accent?: string }> = [
    { label: 'hours tracked', value: formatHours(overview.totalHours), detail: 'across every source', accent: slide.theme.accent },
    { label: 'events', value: formatCompact(overview.totalEvents), detail: `${overview.activeDays} active days` },
  ];
  if (analytics.spotify) tiles.push({ label: 'listening', value: `${formatHours(analytics.spotify.hours)}h`, detail: analytics.spotify.topArtists[0]?.label });
  if (analytics.youtube) tiles.push({ label: 'videos', value: formatNumber(analytics.youtube.videos), detail: analytics.youtube.topChannels[0]?.label });
  if (analytics.ai) tiles.push({ label: 'AI prompts', value: formatCompact(analytics.ai.prompts), detail: analytics.ai.persona });
  if (analytics.github) {
    const hasCommits = analytics.github.commits > 0;
    tiles.push({
      label: hasCommits ? 'commits' : 'Total Contributions',
      value: formatNumber(hasCommits ? analytics.github.commits : analytics.github.totalContributions),
      detail: `${analytics.github.longestStreak}-day streak`,
    });
  }
  if (analytics.screentime) tiles.push({ label: 'screen time', value: `${formatHours(analytics.screentime.hours)}h`, detail: `${analytics.screentime.macPercent}% Mac` });
  if (analytics.fitness) tiles.push({ label: 'gym visits', value: formatNumber(analytics.fitness.gymVisits), detail: `${formatCompact(analytics.fitness.totalSteps)} steps` });
  if (analytics.correlations.builderConsumer) tiles.push({ label: 'builder energy', value: `${analytics.correlations.builderConsumer.builderShare}%`, detail: analytics.correlations.builderConsumer.label });

  return (
    <SlideFrame
      slide={slide}
      year={analytics.year}
      footer={
        <Reveal className="flex items-center justify-between border-t border-[var(--lw-border)] pt-2">
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--lw-text)]/75">local-wrapped</p>
            <p className="mt-0.5 text-[8px] text-[var(--lw-text)]/35">100% local · 0 bytes uploaded</p>
          </div>
          <Pill accent={slide.theme.accent}>
            <ShieldCheck size={9} /> private by design
          </Pill>
        </Reveal>
      }
    >
      <SlideHeading kicker={slide.kicker} title="Your year, in one card." accent={slide.theme.accent} />
      <Reveal className="mt-4 flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text)]/45">{overview.mostActiveMonth} was your loudest month</span>
        <span className="rounded-full px-2 py-1 text-[9px] font-black uppercase tracking-[0.14em]" style={{ backgroundColor: `${slide.theme.accent}20`, color: slide.theme.accent }}>
          {analytics.year}
        </span>
      </Reveal>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {tiles.slice(0, 8).map((tile) => (
          <Reveal key={tile.label} className="flex min-h-24 flex-col justify-between rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] p-3">
            <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-[var(--lw-text)]/40">{tile.label}</p>
            <p className="mt-1 text-xl font-black leading-none" style={tile.accent ? { color: tile.accent } : undefined}>
              {tile.value}
            </p>
            {tile.detail ? <p className="mt-1 truncate text-[9px] text-[var(--lw-text)]/40">{tile.detail}</p> : null}
          </Reveal>
        ))}
      </div>
    </SlideFrame>
  );
}

function renderSlide(slide: StorySlide, analytics: Analytics) {
  switch (slide.kind) {
    case 'intro':
      return <IntroSlide analytics={analytics} slide={slide} />;
    case 'overview':
      return <OverviewSlide analytics={analytics} slide={slide} />;
    case 'spotify':
      return <SpotifySlide analytics={analytics} slide={slide} />;
    case 'youtube':
      return <YoutubeSlide analytics={analytics} slide={slide} />;
    case 'gemini':
      return <GeminiSlide analytics={analytics} slide={slide} />;
    case 'ai':
      return <AiSlide analytics={analytics} slide={slide} />;
    case 'github':
      return <GithubSlide analytics={analytics} slide={slide} />;
    case 'screentime':
      return <ScreentimeSlide analytics={analytics} slide={slide} />;
    case 'fitness':
      return <FitnessSlide analytics={analytics} slide={slide} />;
    case 'gymCorrelation':
      return <GymCorrelationSlide analytics={analytics} slide={slide} />;
    case 'sleepCorrelation':
      return <SleepCorrelationSlide analytics={analytics} slide={slide} />;
    case 'builderConsumer':
      return <BuilderConsumerSlide analytics={analytics} slide={slide} />;
    case 'bento':
      return <BentoSlide analytics={analytics} slide={slide} />;
  }
}

export function SlideContent({ slide, analytics }: { slide: StorySlide; analytics: Analytics }) {
  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className="flex h-full min-h-0 flex-col"
    >
      {renderSlide(slide, analytics)}
    </motion.div>
  );
}
