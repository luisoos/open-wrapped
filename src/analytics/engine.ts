import type { SourceType, UnifiedEvent } from '../types/events';

export interface RankedItem {
  label: string;
  value: number;
  unit?: string;
}

export interface OverviewStats {
  year: number;
  totalEvents: number;
  totalHours: number;
  activeDays: number;
  mostActiveMonth: string;
  mostActiveMonthCount: number;
  hourHeatmap: number[];
  weekdayDistribution: number[];
}

export interface SpotifyStats {
  hours: number;
  plays: number;
  topArtists: RankedItem[];
  topTracks: RankedItem[];
  longestStreak: number;
  persona: string;
  peakHour: number;
}

export interface YoutubeStats {
  videos: number;
  unattributedVideos: number;
  watchTimeSeconds: number;
  watchTimeVideos: number;
  shortFormWatchTimeSeconds: number;
  longFormWatchTimeSeconds: number;
  shortFormWatchTimeShare: number;
  longFormWatchTimeShare: number;
  topChannels: RankedItem[];
  topChannelsByWatchTime: RankedItem[];
  peakBingeHour: number;
}

export interface GeminiStats {
  sessions: number;
  promptWords: number;
  responseWords: number;
  totalWords: number;
}

export interface AiStats {
  prompts: number;
  words: number;
  sessions: number;
  chatgptSessions: number;
  geminiSessions: number;
  avgPromptChars: number;
  avgPromptWords: number;
  avgResponseChars: number;
  avgResponseWords: number;
  emojiTotal: number;
  emojiTop: RankedItem[];
  peakHour: number;
  persona: string;
  topTopics: RankedItem[];
  hourHeatmap: number[];
  chatgptVsGemini: {
    chats: number;
    gemini: number;
    chatgptWords: number;
    geminiWords: number;
    winner: 'chatgpt' | 'gemini' | 'tie';
    shareChatgpt: number;
    shareGemini: number;
  };
}

export interface GithubStats {
  commits: number;
  totalContributions: number;
  pullRequests: number;
  events: number;
  topRepositories: RankedItem[];
  longestStreak: number;
  favoriteHour: number;
  favoriteWeekday: string;
}

export interface ScreentimeStats {
  hours: number;
  sessions: number;
  macHours: number;
  iphoneHours: number;
  macPercent: number;
  iphonePercent: number;
  topApps: RankedItem[];
  peakHour: number;
}

export interface FitnessStats {
  gymVisits: number;
  workouts: number;
  mergedGymSessions: number;
  totalSteps: number;
  averageSleepHours: number;
  sleepNights: number;
  favoriteTrainingWeekday: string;
  favoriteTrainingHour: number;
  workoutTypes: RankedItem[];
}

export interface GymRestCorrelation {
  workoutDays: number;
  restDays: number;
  spotifyMinutesGym: number;
  spotifyMinutesRest: number;
  screenMinutesGym: number;
  screenMinutesRest: number;
  deltaSpotifyMinutes: number;
  deltaScreenMinutes: number;
  insight: string;
}

export interface LateNightSleepCorrelation {
  highIntensityNights: number;
  calmNights: number;
  averageSleepHoursHigh: number;
  averageSleepHoursCalm: number;
  deltaMinutes: number;
  insight: string;
}

export interface BuilderConsumerCorrelation {
  builderScore: number;
  consumerScore: number;
  builderShare: number;
  consumerShare: number;
  commits: number;
  aiSessions: number;
  youtubeVideos: number;
  socialHours: number;
  label: string;
  insight: string;
}

export interface Correlations {
  gymVsRest: GymRestCorrelation | null;
  lateNightSleep: LateNightSleepCorrelation | null;
  builderConsumer: BuilderConsumerCorrelation | null;
}

export interface Analytics {
  year: number;
  overview: OverviewStats;
  spotify?: SpotifyStats;
  youtube?: YoutubeStats;
  gemini?: GeminiStats;
  ai?: AiStats;
  github?: GithubStats;
  screentime?: ScreentimeStats;
  fitness?: FitnessStats;
  correlations: Correlations;
  sourceCounts: Record<SourceType, number>;
  sources: SourceType[];
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SOCIAL_APPS = /instagram|facebook|tiktok|snapchat|twitter|x \/ twitter|reddit|whatsapp|messenger|pinterest|linkedin/i;

function isDate(value: string): Date | null {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function keyFromIso(value: string): string | null {
  const date = isDate(value);
  return date ? dateKey(date) : null;
}

function dayNumber(key: string): number {
  const [year, month, day] = key.split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86400000;
}

function longestStreak(keys: string[]): number {
  if (!keys.length) return 0;
  const days = [...new Set(keys)].map(dayNumber).sort((a, b) => a - b);
  let best = 1;
  let current = 1;
  for (let index = 1; index < days.length; index += 1) {
    if (days[index] === days[index - 1] + 1) current += 1;
    else current = 1;
    best = Math.max(best, current);
  }
  return best;
}

function daysBetween(startKey: string, endKey: string): string[] {
  const start = dayNumber(startKey);
  const end = dayNumber(endKey);
  const days: string[] = [];
  for (let day = start; day <= end; day += 1) {
    const date = new Date(day * 86400000);
    days.push(dateKey(new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())));
  }
  return days;
}

function addToMap(map: Map<string, number>, key: string, value: number): void {
  if (!key) return;
  map.set(key, (map.get(key) ?? 0) + value);
}

function topRanked(map: Map<string, number>, limit = 5, unit?: string): RankedItem[] {
  return [...map.entries()]
    .filter(([label, value]) => label && value > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([label, value]) => ({ label, value: Math.round(value * 100) / 100, unit }));
}

function peakHourOf(events: UnifiedEvent[], weighted = false): number {
  const buckets = Array.from({ length: 24 }, () => 0);
  for (const event of events) {
    const date = isDate(event.timestamp);
    if (!date) continue;
    buckets[date.getHours()] += weighted ? Math.max(event.durationSec ?? 0, 1) : 1;
  }
  const max = Math.max(...buckets);
  return max <= 0 ? 0 : buckets.indexOf(max);
}

function weekdayOf(events: UnifiedEvent[]): string {
  const counts = Array.from({ length: 7 }, () => 0);
  for (const event of events) {
    const date = isDate(event.timestamp);
    if (date) counts[(date.getDay() + 6) % 7] += 1;
  }
  const max = Math.max(...counts);
  return max <= 0 ? WEEKDAYS[0] : WEEKDAYS[counts.indexOf(max)];
}

function durationMinutes(event: UnifiedEvent): number {
  return Math.max(0, event.durationSec ?? 0) / 60;
}

function metaString(event: UnifiedEvent, key: string): string {
  const value = event.meta?.[key];
  return typeof value === 'string' ? value : '';
}

function metaNumber(event: UnifiedEvent, key: string): number {
  const value = event.meta?.[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

function average(values: number[]): number {
  return values.length ? values.reduce((total, value) => total + value, 0) / values.length : 0;
}

function rounded(value: number, digits = 1): number {
  return Math.round(value * 10 ** digits) / 10 ** digits;
}

function isLateNight(date: Date): boolean {
  return date.getHours() >= 23 || date.getHours() < 5;
}

const GYM_WORKOUT_TITLE = /^(strength training|gym \/ indoor training)$/i;

function isGymWorkout(event: UnifiedEvent): boolean {
  return metaString(event, 'source') === 'zepp-sport' && GYM_WORKOUT_TITLE.test(event.title.trim());
}

/**
 * A FitX check-in and a Zepp strength/gym workout on the same calendar date
 * describe one visit to the gym. Merge them so the story never double-counts
 * the session, while keeping the most descriptive label for the rankings.
 */
function mergeGymSessions(
  fitxEvents: UnifiedEvent[],
  zeppWorkouts: UnifiedEvent[],
): { sessions: UnifiedEvent[]; mergedCount: number } {
  const gymWorkouts = zeppWorkouts.filter(isGymWorkout);
  const byDate = new Map<string, UnifiedEvent[]>();
  for (const workout of gymWorkouts) {
    const key = keyFromIso(workout.timestamp);
    if (key) byDate.set(key, [...(byDate.get(key) ?? []), workout]);
  }

  const claimed = new Set<string>();
  const sessions: UnifiedEvent[] = [];
  for (const visit of fitxEvents) {
    const key = keyFromIso(visit.timestamp);
    const match = key ? (byDate.get(key) ?? []).find((workout) => !claimed.has(workout.id)) : undefined;
    if (!match) {
      sessions.push(visit);
      continue;
    }
    claimed.add(match.id);
    sessions.push({
      ...visit,
      id: `${visit.id}-combined-${match.id}`,
      title: `FitX + ${match.title}`,
      subtitle: `${visit.subtitle ?? 'FitX visit'} · ${match.subtitle ?? match.title}`,
      durationSec: (visit.durationSec ?? 0) + (match.durationSec ?? 0),
      value: (visit.value ?? 0) + (match.value ?? 0),
      meta: { ...visit.meta, ...match.meta, source: 'fitx+zepp', merged: true },
    });
  }
  for (const workout of zeppWorkouts) {
    if (!claimed.has(workout.id)) sessions.push(workout);
  }
  return { sessions, mergedCount: claimed.size };
}

export function computeAnalytics(input: UnifiedEvent[]): Analytics {
  const validEvents = input.filter((event) => isDate(event.timestamp));
  const years = new Map<number, number>();
  for (const event of validEvents) {
    const date = isDate(event.timestamp);
    if (date) years.set(date.getFullYear(), (years.get(date.getFullYear()) ?? 0) + 1);
  }
  const year = [...years.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? new Date().getFullYear();
  const events = validEvents.filter((event) => isDate(event.timestamp)?.getFullYear() === year);
  const sourceCounts = {
    spotify: 0,
    youtube: 0,
    chatgpt: 0,
    gemini: 0,
    screentime: 0,
    zepp: 0,
    fitx: 0,
    github: 0,
  } satisfies Record<SourceType, number>;

  const months = new Map<number, number>();
  const hours = Array.from({ length: 24 }, () => 0);
  const weekdays = Array.from({ length: 7 }, () => 0);
  const activeDays = new Set<string>();

  for (const event of events) {
    const date = isDate(event.timestamp);
    if (!date) continue;
    sourceCounts[event.source] += 1;
    months.set(date.getMonth(), (months.get(date.getMonth()) ?? 0) + 1);
    hours[date.getHours()] += 1;
    weekdays[(date.getDay() + 6) % 7] += 1;
    activeDays.add(dateKey(date));
  }

  const monthEntry = [...months.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  const totalHours = events.reduce((total, event) => total + (event.durationSec ?? 0), 0) / 3600;
  const overview: OverviewStats = {
    year,
    totalEvents: events.length,
    totalHours: rounded(totalHours),
    activeDays: activeDays.size,
    mostActiveMonth: monthEntry ? MONTHS[monthEntry[0]] : MONTHS[0],
    mostActiveMonthCount: monthEntry?.[1] ?? 0,
    hourHeatmap: hours,
    weekdayDistribution: weekdays,
  };

  const sources = (Object.keys(sourceCounts) as SourceType[]).filter((source) => sourceCounts[source] > 0);
  const bySource = (source: SourceType): UnifiedEvent[] => events.filter((event) => event.source === source);

  const spotifyEvents = bySource('spotify');
  const artistMap = new Map<string, number>();
  const trackMap = new Map<string, number>();
  for (const event of spotifyEvents) {
    addToMap(artistMap, metaString(event, 'artist') || event.subtitle || 'Unknown artist', 1);
    addToMap(trackMap, event.title, 1);
  }
  const spotifyPeak = peakHourOf(spotifyEvents, true);
  const spotify: SpotifyStats | undefined = spotifyEvents.length
    ? {
        hours: rounded(spotifyEvents.reduce((total, event) => total + durationMinutes(event), 0) / 60),
        plays: spotifyEvents.length,
        topArtists: topRanked(artistMap, 5, 'plays'),
        topTracks: topRanked(trackMap, 5, 'plays'),
        longestStreak: longestStreak(spotifyEvents.map((event) => keyFromIso(event.timestamp) ?? '')),
        persona:
          spotifyPeak < 5 || spotifyPeak >= 23
            ? 'Late-Night Audiophile'
            : spotifyPeak < 10
              ? 'Morning Commuter'
              : spotifyPeak < 17
                ? 'Daytime Soundtrack'
                : spotifyPeak < 22
                  ? 'Golden-Hour Listener'
                  : 'Evening Wind-Down',
        peakHour: spotifyPeak,
      }
    : undefined;

  const youtubeEvents = bySource('youtube');
  const channelMap = new Map<string, number>();
  const channelWatchTimeMap = new Map<string, number>();
  let unattributedVideos = 0;
  let shortFormWatchTimeSeconds = 0;
  let longFormWatchTimeSeconds = 0;
  for (const event of youtubeEvents) {
    const channel = metaString(event, 'channel') || event.subtitle || '';
    const knownChannel = Boolean(channel.trim()) && !/^(?:unknown(?: channel)?|n\/a|none|null)$/i.test(channel.trim());
    if (knownChannel) addToMap(channelMap, channel.trim(), 1);
    else unattributedVideos += 1;
    if (Number.isFinite(event.durationSec) && (event.durationSec ?? 0) > 0) {
      if (knownChannel) addToMap(channelWatchTimeMap, channel.trim(), (event.durationSec ?? 0) / 3600);
      const videoFormat = metaString(event, 'videoFormat').toLowerCase();
      if (['short', 'shorts', 'shortform', 'short-form'].includes(videoFormat)) {
        shortFormWatchTimeSeconds += event.durationSec ?? 0;
      } else if (['long', 'longform', 'long-form'].includes(videoFormat)) {
        longFormWatchTimeSeconds += event.durationSec ?? 0;
      }
    }
  }
  const classifiedWatchTimeSeconds = shortFormWatchTimeSeconds + longFormWatchTimeSeconds;
  const watchTimeEvents = youtubeEvents.filter(
    (event) => Number.isFinite(event.durationSec) && (event.durationSec ?? 0) > 0,
  );
  const youtube: YoutubeStats | undefined = youtubeEvents.length
    ? {
        videos: youtubeEvents.length,
        unattributedVideos,
        watchTimeSeconds: watchTimeEvents.reduce((total, event) => total + (event.durationSec ?? 0), 0),
        watchTimeVideos: watchTimeEvents.length,
        shortFormWatchTimeSeconds,
        longFormWatchTimeSeconds,
        shortFormWatchTimeShare: classifiedWatchTimeSeconds
          ? Math.round((shortFormWatchTimeSeconds / classifiedWatchTimeSeconds) * 100)
          : 0,
        longFormWatchTimeShare: classifiedWatchTimeSeconds
          ? Math.round((longFormWatchTimeSeconds / classifiedWatchTimeSeconds) * 100)
          : 0,
        topChannels: topRanked(channelMap, 5, 'videos'),
        topChannelsByWatchTime: topRanked(channelWatchTimeMap, 5, 'hours'),
        peakBingeHour: peakHourOf(youtubeEvents),
      }
    : undefined;

  const aiEvents = events.filter((event) => event.source === 'chatgpt' || event.source === 'gemini');
  const topicMap = new Map<string, number>();
  const emojiMap = new Map<string, number>();
  const hourHeatmap = Array.from({ length: 24 }, () => 0);
  let promptCount = 0;
  let responseCount = 0;
  let wordCount = 0;
  let promptChars = 0;
  let responseChars = 0;
  let chatgptWords = 0;
  let geminiWords = 0;
  let geminiPromptWords = 0;
  let geminiResponseWords = 0;

  for (const event of aiEvents) {
    const date = isDate(event.timestamp);
    if (date) hourHeatmap[date.getHours()] += 1;

    if (event.source === 'chatgpt') {
      const p = metaNumber(event, 'prompts');
      const r = metaNumber(event, 'responses');
      const w = metaNumber(event, 'words');
      const pc = metaNumber(event, 'promptChars');
      const rc = metaNumber(event, 'responseChars');
      promptCount += p;
      responseCount += r;
      wordCount += w;
      promptChars += pc;
      responseChars += rc;
      chatgptWords += w;
      const emojis = metaString(event, 'emojis').split(',').filter(Boolean);
      for (const emoji of emojis) addToMap(emojiMap, emoji, 1);
    } else {
      const p = metaNumber(event, 'promptWords') || event.title.trim().split(/\s+/).filter(Boolean).length;
      const pc = metaNumber(event, 'promptChars') || event.title.length;
      const responseWordCount = metaNumber(event, 'responseWords');
      const responseCharCount = metaNumber(event, 'responseChars');
      promptCount += 1;
      responseCount += responseWordCount > 0 ? 1 : 0;
      wordCount += p + responseWordCount;
      promptChars += pc;
      responseChars += responseCharCount;
      geminiPromptWords += p;
      geminiResponseWords += responseWordCount;
      geminiWords += p + responseWordCount;
      const emojis = metaString(event, 'emojis').split(',').filter(Boolean);
      for (const emoji of emojis) addToMap(emojiMap, emoji, 1);
    }

    const topic = event.title.replace(/[?!.:,;]+$/g, '').trim();
    if (topic && topic.length > 2) addToMap(topicMap, topic, 1);
  }

  const emojiTotal = [...emojiMap.values()].reduce((sum, v) => sum + v, 0);
  const emojiTop = topRanked(emojiMap, 6, 'uses');
  const aiPeak = peakHourOf(aiEvents);
  const totalAiSessions = aiEvents.length;
  const winner: 'chatgpt' | 'gemini' | 'tie' =
    chatgptWords === geminiWords
      ? 'tie'
      : chatgptWords > geminiWords
        ? 'chatgpt'
        : 'gemini';
  const aiShareTotal = chatgptWords + geminiWords;
  const geminiEvents = bySource('gemini');
  const gemini: GeminiStats | undefined = geminiEvents.length
    ? {
        sessions: geminiEvents.length,
        promptWords: geminiPromptWords,
        responseWords: geminiResponseWords,
        totalWords: geminiPromptWords + geminiResponseWords,
      }
    : undefined;
  const ai: AiStats | undefined = aiEvents.length
    ? {
        prompts: promptCount,
        words: wordCount,
        sessions: totalAiSessions,
        chatgptSessions: bySource('chatgpt').length,
        geminiSessions: bySource('gemini').length,
        avgPromptChars: promptCount ? rounded(promptChars / promptCount) : 0,
        avgPromptWords: promptCount ? rounded(promptChars / promptCount / 6) : 0,
        avgResponseChars: responseCount ? rounded(responseChars / responseCount) : 0,
        avgResponseWords: responseCount ? rounded(responseChars / responseCount / 6) : 0,
        emojiTotal,
        emojiTop,
        peakHour: aiPeak,
        persona:
          aiPeak < 5
            ? 'Midnight Prompt Engineer'
            : aiPeak < 10
              ? 'Early-Bird Thinker'
              : aiPeak < 17
                ? 'Daylight Builder'
                : aiPeak < 22
                  ? 'Evening Brainstormer'
                  : 'Late-Night Ideator',
        topTopics: topRanked(topicMap, 5, 'mentions'),
        hourHeatmap,
        chatgptVsGemini: {
          chats: bySource('chatgpt').length,
          gemini: bySource('gemini').length,
          chatgptWords,
          geminiWords,
          winner,
          shareChatgpt: aiShareTotal ? Math.round((chatgptWords / aiShareTotal) * 100) : 0,
          shareGemini: aiShareTotal ? Math.round((geminiWords / aiShareTotal) * 100) : 0,
        },
      }
    : undefined;

  const githubEvents = bySource('github');
  const repoMap = new Map<string, number>();
  let commits = 0;
  let pullRequests = 0;
  for (const event of githubEvents) {
    addToMap(repoMap, metaString(event, 'repo') || event.subtitle || 'unknown-repo', 1);
    commits += metaNumber(event, 'commits');
    pullRequests += metaNumber(event, 'prs');
  }
  const github: GithubStats | undefined = githubEvents.length
    ? {
        commits,
        totalContributions: githubEvents.length,
        pullRequests,
        events: githubEvents.length,
        topRepositories: topRanked(repoMap, 5, 'events'),
        longestStreak: longestStreak(githubEvents.map((event) => keyFromIso(event.timestamp) ?? '')),
        favoriteHour: peakHourOf(githubEvents),
        favoriteWeekday: weekdayOf(githubEvents),
      }
    : undefined;

  const screenEvents = bySource('screentime');
  const appMap = new Map<string, number>();
  let macSeconds = 0;
  let iphoneSeconds = 0;
  for (const event of screenEvents) {
    addToMap(appMap, event.title, durationMinutes(event) / 60);
    if (metaString(event, 'device') === 'iPhone') iphoneSeconds += event.durationSec ?? 0;
    else macSeconds += event.durationSec ?? 0;
  }
  const screenTotal = macSeconds + iphoneSeconds;
  const screentime: ScreentimeStats | undefined = screenEvents.length
    ? {
        hours: rounded(screenTotal / 3600),
        sessions: screenEvents.length,
        macHours: rounded(macSeconds / 3600),
        iphoneHours: rounded(iphoneSeconds / 3600),
        macPercent: screenTotal ? Math.round((macSeconds / screenTotal) * 100) : 0,
        iphonePercent: screenTotal ? Math.round((iphoneSeconds / screenTotal) * 100) : 0,
        topApps: topRanked(appMap, 5, 'hours'),
        peakHour: peakHourOf(screenEvents, true),
      }
    : undefined;

  const fitxEvents = bySource('fitx');
  const zeppEvents = bySource('zepp');
  const zeppWorkouts = zeppEvents.filter((event) => metaString(event, 'source') === 'zepp-sport');
  const { sessions: trainingEvents, mergedCount: mergedGymSessions } = mergeGymSessions(fitxEvents, zeppWorkouts);
  const sleepEvents = zeppEvents.filter((event) => event.category === 'sleep' && (event.durationSec ?? 0) > 0);
  const stepEvents = zeppEvents.filter((event) => metaString(event, 'source') === 'zepp-activity');
  const workoutTypeMap = new Map<string, number>();
  for (const event of zeppWorkouts) addToMap(workoutTypeMap, event.title, 1);
  const fitness: FitnessStats | undefined =
    fitxEvents.length || zeppWorkouts.length || sleepEvents.length || stepEvents.length
      ? {
          gymVisits: fitxEvents.length,
          workouts: zeppWorkouts.length,
          mergedGymSessions,
          totalSteps: Math.round(stepEvents.reduce((total, event) => total + (event.value ?? metaNumber(event, 'steps')), 0)),
          averageSleepHours: rounded(average(sleepEvents.map((event) => (event.durationSec ?? 0) / 3600))),
          sleepNights: sleepEvents.length,
          favoriteTrainingWeekday: zeppWorkouts.length ? weekdayOf(zeppWorkouts) : '—',
          favoriteTrainingHour: zeppWorkouts.length ? peakHourOf(zeppWorkouts) : 0,
          workoutTypes: topRanked(workoutTypeMap, 5, 'sessions'),
        }
      : undefined;

  const workoutDays = new Set<string>();
  for (const event of trainingEvents) {
    const key = keyFromIso(event.timestamp);
    if (key) workoutDays.add(key);
  }

  const gymVsRest = computeGymVsRest(events, workoutDays, Boolean(spotifyEvents.length), Boolean(screenEvents.length));
  const lateNightSleep = computeLateNightSleep(events, sleepEvents);
  const builderConsumer = computeBuilderConsumer(github, ai, youtube, screenEvents);

  return {
    year,
    overview,
    spotify,
    youtube,
    gemini,
    ai,
    github,
    screentime,
    fitness,
    correlations: { gymVsRest, lateNightSleep, builderConsumer },
    sourceCounts,
    sources,
  };
}

function computeGymVsRest(
  events: UnifiedEvent[],
  workoutDays: Set<string>,
  hasSpotify: boolean,
  hasScreen: boolean,
): GymRestCorrelation | null {
  if (!workoutDays.size || (!hasSpotify && !hasScreen)) return null;
  const allDays = events.map((event) => keyFromIso(event.timestamp)).filter((key): key is string => Boolean(key));
  if (!allDays.length) return null;
  const sorted = [...new Set(allDays)].sort();
  const start = sorted[0];
  const end = sorted[sorted.length - 1];
  const range = daysBetween(start, end);
  const days = range.length <= 800 ? range : [...new Set(allDays)];

  const spotifyMinutes = new Map<string, number>();
  const screenMinutes = new Map<string, number>();
  for (const event of events) {
    const key = keyFromIso(event.timestamp);
    if (!key) continue;
    if (event.source === 'spotify') addToMap(spotifyMinutes, key, durationMinutes(event));
    if (event.source === 'screentime') addToMap(screenMinutes, key, durationMinutes(event));
  }

  const workout = days.filter((day) => workoutDays.has(day));
  const rest = days.filter((day) => !workoutDays.has(day));
  if (!workout.length || !rest.length) return null;

  const avgSpotifyGym = average(workout.map((day) => spotifyMinutes.get(day) ?? 0));
  const avgSpotifyRest = average(rest.map((day) => spotifyMinutes.get(day) ?? 0));
  const avgScreenGym = average(workout.map((day) => screenMinutes.get(day) ?? 0));
  const avgScreenRest = average(rest.map((day) => screenMinutes.get(day) ?? 0));
  const deltaSpotify = rounded(avgSpotifyGym - avgSpotifyRest);
  const deltaScreen = rounded(avgScreenGym - avgScreenRest);

  const parts: string[] = [];
  if (hasSpotify) {
    parts.push(
      `${deltaSpotify >= 0 ? '+' : ''}${deltaSpotify} min Spotify ${
        deltaSpotify >= 0 ? 'more' : 'less'
      } on workout days`,
    );
  }
  if (hasScreen) {
    parts.push(
      `${Math.abs(deltaScreen)} min ${deltaScreen >= 0 ? 'more' : 'fewer'} on screens`,
    );
  }

  return {
    workoutDays: workout.length,
    restDays: rest.length,
    spotifyMinutesGym: rounded(avgSpotifyGym),
    spotifyMinutesRest: rounded(avgSpotifyRest),
    screenMinutesGym: rounded(avgScreenGym),
    screenMinutesRest: rounded(avgScreenRest),
    deltaSpotifyMinutes: deltaSpotify,
    deltaScreenMinutes: deltaScreen,
    insight: `${parts.join(' · ')}. Training days ${deltaScreen <= 0 ? 'pull you away from' : 'still leave room for'} the screen.`,
  };
}

function computeLateNightSleep(
  events: UnifiedEvent[],
  sleepEvents: UnifiedEvent[],
): LateNightSleepCorrelation | null {
  if (!sleepEvents.length) return null;
  const intensity = new Map<string, number>();
  for (const event of events) {
    if (!['github', 'chatgpt', 'gemini', 'screentime'].includes(event.source)) continue;
    const date = isDate(event.timestamp);
    if (!date || !isLateNight(date)) continue;
    const key = dateKey(date);
    intensity.set(key, (intensity.get(key) ?? 0) + 1);
  }
  if (!intensity.size) return null;

  const sleepByDate = new Map<string, number>();
  for (const event of sleepEvents) {
    const key = keyFromIso(event.timestamp);
    if (!key) continue;
    sleepByDate.set(key, (event.durationSec ?? 0) / 3600);
  }

  const high: number[] = [];
  const calm: number[] = [];
  for (const [key, hours] of sleepByDate.entries()) {
    if ((intensity.get(key) ?? 0) >= 3) high.push(hours);
    else calm.push(hours);
  }
  if (!high.length || !calm.length) return null;

  const highAverage = average(high);
  const calmAverage = average(calm);
  const deltaMinutes = rounded((highAverage - calmAverage) * 60);
  return {
    highIntensityNights: high.length,
    calmNights: calm.length,
    averageSleepHoursHigh: rounded(highAverage),
    averageSleepHoursCalm: rounded(calmAverage),
    deltaMinutes,
    insight:
      Math.abs(deltaMinutes) < 5
        ? 'Your sleep held steady, even after the loudest late-night sessions.'
        : `After intense late-night sessions you slept ${Math.abs(deltaMinutes)} min ${
            deltaMinutes < 0 ? 'less' : 'more'
          } on average.`,
  };
}

function computeBuilderConsumer(
  github: GithubStats | undefined,
  ai: AiStats | undefined,
  youtube: YoutubeStats | undefined,
  screenEvents: UnifiedEvent[],
): BuilderConsumerCorrelation | null {
  const commits = github?.commits ?? 0;
  const aiSessions = ai?.sessions ?? 0;
  const youtubeVideos = youtube?.videos ?? 0;
  const socialSeconds = screenEvents
    .filter((event) => SOCIAL_APPS.test(`${event.title} ${metaString(event, 'bundleId')}`))
    .reduce((total, event) => total + (event.durationSec ?? 0), 0);
  const socialHours = rounded(socialSeconds / 3600);
  const builderScore = commits + aiSessions;
  const consumerScore = youtubeVideos + socialHours * 12;
  // A ratio only makes sense when both sides of the equation are present.
  // This also guarantees the deck only adds the correlation after at least
  // two compatible sources have been loaded.
  if (builderScore <= 0 || consumerScore <= 0) return null;
  const total = builderScore + consumerScore;
  const builderShare = Math.round((builderScore / total) * 100);
  const consumerShare = 100 - builderShare;
  return {
    builderScore: Math.round(builderScore),
    consumerScore: Math.round(consumerScore),
    builderShare,
    consumerShare,
    commits,
    aiSessions,
    youtubeVideos,
    socialHours,
    label: builderShare >= 60 ? 'The Builder' : builderShare >= 45 ? 'The Balanced Creator' : 'The Culture Consumer',
    insight: `You created ${builderShare}% of your tracked attention and consumed ${consumerShare}%. ${
      builderShare >= 50 ? 'The year leaned toward making things.' : 'The year leaned toward taking culture in.'
    }`,
  };
}
