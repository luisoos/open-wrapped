import { describe, expect, it } from 'vitest';
import { computeAnalytics } from '../src/analytics/engine';
import { demoEvents } from '../src/data/demoDataset';
import type { EventCategory, SourceType, UnifiedEvent } from '../src/types/events';

let counter = 0;

function event(
  source: SourceType,
  category: EventCategory,
  timestamp: string,
  title: string,
  extra: Partial<UnifiedEvent> = {},
): UnifiedEvent {
  counter += 1;
  return {
    id: `test-${counter}`,
    source,
    category,
    timestamp,
    title,
    ...extra,
  };
}

function localIso(year: number, month: number, day: number, hour = 12, minute = 0): string {
  return new Date(year, month - 1, day, hour, minute).toISOString();
}

describe('global overview', () => {
  it('aggregates hours, active days, months, hours and weekdays', () => {
    const analytics = computeAnalytics([
      event('spotify', 'music', localIso(2026, 1, 5, 8), 'A', { durationSec: 3600 }),
      event('spotify', 'music', localIso(2026, 1, 5, 9), 'B', { durationSec: 1800 }),
      event('youtube', 'video', localIso(2026, 2, 6, 20), 'C'),
      event('github', 'coding', localIso(2026, 2, 6, 23), 'D'),
      event('github', 'coding', localIso(2026, 2, 7, 12), 'E'),
    ]);
    expect(analytics.overview).toMatchObject({
      year: 2026,
      totalEvents: 5,
      totalHours: 1.5,
      activeDays: 3,
      mostActiveMonth: 'February',
    });
    expect(analytics.overview.hourHeatmap[8]).toBe(1);
    expect(analytics.overview.weekdayDistribution[0]).toBe(2); // Monday
    expect(analytics.overview.weekdayDistribution[4]).toBe(2); // Friday
  });

  it('scopes the story to the dominant year and ignores other years', () => {
    const analytics = computeAnalytics([
      event('spotify', 'music', localIso(2025, 12, 30, 10), 'Old one', { durationSec: 3600 }),
      event('spotify', 'music', localIso(2025, 12, 31, 10), 'Old two', { durationSec: 3600 }),
      event('youtube', 'video', localIso(2026, 1, 2, 10), 'New one'),
    ]);
    expect(analytics.year).toBe(2025);
    expect(analytics.overview.totalEvents).toBe(2);
    expect(analytics.sources).toEqual(['spotify']);
    expect(analytics.youtube).toBeUndefined();
  });
});

describe('per-source stats', () => {
  it('computes spotify artists, tracks, streak and late-night persona', () => {
    const analytics = computeAnalytics([
      event('spotify', 'music', localIso(2026, 1, 1, 23), 'Track 1', { durationSec: 600, subtitle: 'Artist A', meta: { artist: 'Artist A' } }),
      event('spotify', 'music', localIso(2026, 1, 2, 23), 'Track 2', { durationSec: 200, subtitle: 'Artist A', meta: { artist: 'Artist A' } }),
      event('spotify', 'music', localIso(2026, 1, 2, 21), 'Track 3', { durationSec: 200, subtitle: 'Artist B', meta: { artist: 'Artist B' } }),
      event('spotify', 'music', localIso(2026, 1, 4, 21), 'Track 4', { durationSec: 200, subtitle: 'Artist B', meta: { artist: 'Artist B' } }),
    ]);
    expect(analytics.spotify?.topArtists[0]).toMatchObject({ label: 'Artist A', value: 2 });
    expect(analytics.spotify?.topTracks[0]?.label).toBe('Track 1');
    expect(analytics.spotify?.longestStreak).toBe(2);
    expect(analytics.spotify?.persona).toBe('Late-Night Audiophile');
    expect(analytics.spotify?.hours).toBe(0.3);
  });

  it('computes youtube channels and AI word/prompt volume', () => {
    const analytics = computeAnalytics([
      event('youtube', 'video', localIso(2026, 3, 1, 19), 'Video 1', { durationSec: 3600, meta: { channel: 'Fireship' } }),
      event('youtube', 'video', localIso(2026, 3, 1, 20), 'Video 2', { durationSec: 1800, meta: { channel: 'Fireship' } }),
      event('youtube', 'video', localIso(2026, 3, 2, 20), 'Video 3', { durationSec: 7200, meta: { channel: 'Veritasium' } }),
      event('chatgpt', 'ai_chat', localIso(2026, 3, 1, 10), 'Build thing', { meta: { prompts: 4, responses: 4, words: 700 } }),
      event('gemini', 'ai_chat', localIso(2026, 3, 1, 11), 'Explain closures', { value: 1 }),
    ]);
    expect(analytics.youtube?.videos).toBe(3);
    expect(analytics.youtube?.topChannels[0]).toMatchObject({ label: 'Fireship', value: 2 });
    expect(analytics.youtube?.watchTimeSeconds).toBe(12600);
    expect(analytics.youtube?.watchTimeVideos).toBe(3);
    expect(analytics.youtube?.topChannelsByWatchTime[0]).toMatchObject({
      label: 'Veritasium',
      value: 2,
      unit: 'hours',
    });
    const historyWithoutWatchTime = computeAnalytics([
      event('youtube', 'video', localIso(2026, 3, 3, 12), 'Video without duration', {
        meta: { channel: 'Fireship' },
      }),
    ]);
    expect(historyWithoutWatchTime.youtube?.watchTimeSeconds).toBe(0);
    expect(historyWithoutWatchTime.youtube?.topChannelsByWatchTime).toEqual([]);
    expect(analytics.ai?.prompts).toBe(5);
    expect(analytics.ai?.words).toBe(702);
    expect(analytics.ai?.sessions).toBe(2);
  });

  it('compares Shorts and longform by explicitly tracked watch time', () => {
    const analytics = computeAnalytics([
      event('youtube', 'video', localIso(2026, 3, 1, 19), 'Short', {
        durationSec: 600,
        meta: { videoFormat: 'short' },
      }),
      event('youtube', 'video', localIso(2026, 3, 1, 20), 'Long', {
        durationSec: 1800,
        meta: { videoFormat: 'long' },
      }),
      event('youtube', 'video', localIso(2026, 3, 1, 21), 'Unclassified', { durationSec: 900 }),
    ]);

    expect(analytics.youtube).toMatchObject({
      watchTimeSeconds: 3300,
      shortFormWatchTimeSeconds: 600,
      longFormWatchTimeSeconds: 1800,
      shortFormWatchTimeShare: 25,
      longFormWatchTimeShare: 75,
    });
  });

  it('keeps videos without channel metadata out of the channel leaderboard', () => {
    const analytics = computeAnalytics([
      event('youtube', 'video', localIso(2026, 3, 1, 19), 'Creator video', {
        subtitle: 'Creator One',
        meta: { channel: 'Creator One' },
      }),
      event('youtube', 'video', localIso(2026, 3, 1, 20), 'Unattributed Short', {
        meta: { videoFormat: 'short' },
      }),
      event('youtube', 'video', localIso(2026, 3, 1, 21), 'Legacy unknown channel', {
        subtitle: 'Unknown channel',
        meta: { channel: 'Unknown channel' },
      }),
    ]);

    expect(analytics.youtube?.videos).toBe(3);
    expect(analytics.youtube?.unattributedVideos).toBe(2);
    expect(analytics.youtube?.topChannels).toEqual([{ label: 'Creator One', value: 1, unit: 'videos' }]);
  });

  it('includes parsed Gemini replies in exchanged word counts', () => {
    const analytics = computeAnalytics([
      event('gemini', 'ai_chat', localIso(2026, 3, 1, 19), 'Explain closures', {
        meta: { promptWords: 2, responseWords: 8, promptChars: 16, responseChars: 52 },
      }),
    ]);

    expect(analytics.gemini).toEqual({
      sessions: 1,
      promptWords: 2,
      responseWords: 8,
      totalWords: 10,
    });
    expect(analytics.ai?.words).toBe(10);
  });

  it('computes extended AI stats: prompt/response lengths, emojis, heatmap and ChatGPT vs Gemini', () => {
    const analytics = computeAnalytics([
      event('chatgpt', 'ai_chat', localIso(2026, 3, 1, 10), 'Refactor the parser', {
        meta: { prompts: 3, responses: 3, words: 300, promptChars: 180, responseChars: 900, emojis: '🔥,🚀' },
      }),
      event('chatgpt', 'ai_chat', localIso(2026, 3, 1, 23), 'Late night debug', {
        meta: { prompts: 2, responses: 2, words: 200, promptChars: 120, responseChars: 600, emojis: '🐛' },
      }),
      event('gemini', 'ai_chat', localIso(2026, 3, 2, 9), 'Best time to train legs', {
        value: 1,
        meta: { product: 'gemini', promptChars: 40, promptWords: 5, emojis: '💪' },
      }),
    ]);
    const ai = analytics.ai!;
    expect(ai.prompts).toBe(6);
    expect(ai.words).toBe(505);
    expect(ai.chatgptSessions).toBe(2);
    expect(ai.geminiSessions).toBe(1);
    expect(ai.avgPromptChars).toBe(56.7);
    expect(ai.avgResponseChars).toBe(300);
    expect(ai.emojiTotal).toBe(4);
    expect(ai.emojiTop.map((i) => i.label)).toContain('🔥');
    expect(ai.emojiTop.map((i) => i.label)).toContain('🐛');
    expect(ai.hourHeatmap[10]).toBe(1);
    expect(ai.hourHeatmap[23]).toBe(1);
    expect(ai.hourHeatmap[9]).toBe(1);
    expect(ai.chatgptVsGemini.winner).toBe('chatgpt');
    expect(ai.chatgptVsGemini.shareChatgpt).toBeGreaterThan(ai.chatgptVsGemini.shareGemini);
  });

  it('computes github commits, PRs, repositories and streaks', () => {
    const analytics = computeAnalytics([
      event('github', 'coding', localIso(2026, 4, 1, 10), 'Push', { meta: { repo: 'repo-a', commits: 3, prs: 0 } }),
      event('github', 'coding', localIso(2026, 4, 2, 10), 'Push', { meta: { repo: 'repo-a', commits: 2, prs: 0 } }),
      event('github', 'coding', localIso(2026, 4, 3, 10), 'PR', { meta: { repo: 'repo-b', commits: 0, prs: 1 } }),
    ]);
    expect(analytics.github).toMatchObject({ commits: 5, pullRequests: 1, events: 3, longestStreak: 3 });
    expect(analytics.github?.topRepositories[0]?.label).toBe('repo-a');
    expect(analytics.github?.favoriteWeekday).toBe('Wednesday');
    expect(analytics.github?.favoriteHour).toBe(10);
  });

  it('falls back to total contributions when no commits are present', () => {
    const analytics = computeAnalytics([
      event('github', 'coding', localIso(2026, 4, 1, 10), 'Starred a repo', { meta: { commits: 0, prs: 0 } }),
      event('github', 'coding', localIso(2026, 4, 2, 10), 'Opened a discussion', { meta: { commits: 0, prs: 0 } }),
    ]);
    expect(analytics.github?.commits).toBe(0);
    expect(analytics.github?.totalContributions).toBe(2);
  });

  it('splits screen time between Mac and iPhone and ranks apps', () => {
    const analytics = computeAnalytics([
      event('screentime', 'screentime', localIso(2026, 5, 1, 10), 'VS Code', { durationSec: 3600, meta: { device: 'Mac', bundleId: 'com.microsoft.VSCode' } }),
      event('screentime', 'screentime', localIso(2026, 5, 1, 11), 'Instagram', { durationSec: 1800, meta: { device: 'iPhone', bundleId: 'com.burbn.instagram' } }),
      event('screentime', 'screentime', localIso(2026, 5, 1, 12), 'Safari', { durationSec: 1800, meta: { device: 'Mac', bundleId: 'com.apple.Safari' } }),
    ]);
    expect(analytics.screentime?.hours).toBe(2);
    expect(analytics.screentime?.macPercent).toBe(75);
    expect(analytics.screentime?.iphonePercent).toBe(25);
    expect(analytics.screentime?.topApps[0]?.label).toBe('VS Code');
  });

  it('combines FitX visits, Zepp workouts, steps and sleep', () => {
    const analytics = computeAnalytics([
      event('fitx', 'fitness', localIso(2026, 6, 2, 18), 'FitX Witten', { durationSec: 3600, meta: { source: 'fitx' } }),
      event('zepp', 'fitness', localIso(2026, 6, 3, 7), 'Running', { durationSec: 1800, meta: { source: 'zepp-sport' } }),
      event('zepp', 'fitness', localIso(2026, 6, 3, 23), 'Daily steps', { value: 9000, meta: { source: 'zepp-activity', steps: 9000 } }),
      event('zepp', 'sleep', localIso(2026, 6, 3, 22), 'Sleep', { durationSec: 7.5 * 3600 }),
      event('zepp', 'sleep', localIso(2026, 6, 4, 22), 'Sleep', { durationSec: 8.5 * 3600 }),
    ]);
    expect(analytics.fitness).toMatchObject({
      gymVisits: 1,
      workouts: 1,
      totalSteps: 9000,
      averageSleepHours: 8,
      sleepNights: 2,
    });
    expect(analytics.fitness?.favoriteTrainingWeekday).toBe('Wednesday');
    expect(analytics.fitness?.workoutTypes.map((item) => item.label)).toEqual(['Running']);
  });

  it('merges FitX and Zepp gym sessions on the same calendar date', () => {
    const analytics = computeAnalytics([
      event('fitx', 'fitness', localIso(2026, 7, 6, 18), 'FitX Witten', { durationSec: 3600, meta: { source: 'fitx' } }),
      event('zepp', 'fitness', localIso(2026, 7, 6, 19), 'Strength Training', {
        durationSec: 2700,
        meta: { source: 'zepp-sport', typeCode: '52' },
      }),
      event('zepp', 'fitness', localIso(2026, 7, 8, 19), 'Outdoor Running', {
        durationSec: 1800,
        meta: { source: 'zepp-sport', typeCode: '1' },
      }),
    ]);
    expect(analytics.fitness).toMatchObject({
      gymVisits: 1,
      workouts: 2,
      mergedGymSessions: 1,
    });
    expect(analytics.fitness?.workoutTypes.map((item) => item.label)).toEqual([
      'Outdoor Running',
      'Strength Training',
    ]);
  });
});

describe('cross-domain correlations', () => {
  it('compares Spotify and screen time on workout days versus rest days', () => {
    const events: UnifiedEvent[] = [
      event('fitx', 'fitness', localIso(2026, 7, 1, 18), 'FitX', { durationSec: 3600 }),
      event('spotify', 'music', localIso(2026, 7, 1, 9), 'Gym track', { durationSec: 3600 }),
      event('screentime', 'screentime', localIso(2026, 7, 1, 10), 'Instagram', { durationSec: 1800, meta: { device: 'iPhone' } }),
      event('spotify', 'music', localIso(2026, 7, 2, 9), 'Rest track', { durationSec: 1200 }),
      event('screentime', 'screentime', localIso(2026, 7, 2, 10), 'Instagram', { durationSec: 3600, meta: { device: 'iPhone' } }),
      event('spotify', 'music', localIso(2026, 7, 3, 9), 'Rest track', { durationSec: 2400 }),
      event('screentime', 'screentime', localIso(2026, 7, 3, 10), 'Instagram', { durationSec: 5400, meta: { device: 'iPhone' } }),
    ];
    const correlation = computeAnalytics(events).correlations.gymVsRest;
    expect(correlation).toMatchObject({
      workoutDays: 1,
      restDays: 2,
      spotifyMinutesGym: 60,
      spotifyMinutesRest: 30,
      screenMinutesGym: 30,
      screenMinutesRest: 75,
      deltaSpotifyMinutes: 30,
      deltaScreenMinutes: -45,
    });
    expect(correlation?.insight).toContain('+30 min Spotify more');
  });

  it('compares sleep after intense late-night activity with calm nights', () => {
    const highNight = localIso(2026, 8, 1, 23, 30);
    const calmNight = localIso(2026, 8, 2, 23, 30);
    const events: UnifiedEvent[] = [
      event('github', 'coding', highNight, 'late push', { meta: { commits: 1 } }),
      event('chatgpt', 'ai_chat', highNight, 'late prompt', { meta: { prompts: 1 } }),
      event('screentime', 'screentime', highNight, 'YouTube', { durationSec: 600 }),
      event('zepp', 'sleep', highNight, 'Sleep', { durationSec: 6 * 3600 }),
      event('zepp', 'sleep', calmNight, 'Sleep', { durationSec: 8 * 3600 }),
    ];
    const correlation = computeAnalytics(events).correlations.lateNightSleep;
    expect(correlation).toMatchObject({
      highIntensityNights: 1,
      calmNights: 1,
      averageSleepHoursHigh: 6,
      averageSleepHoursCalm: 8,
      deltaMinutes: -120,
    });
    expect(correlation?.insight).toContain('120 min less');
  });

  it('computes the builder versus consumer balance', () => {
    const events: UnifiedEvent[] = [
      event('github', 'coding', localIso(2026, 9, 1, 10), 'Push', { meta: { commits: 10, prs: 0 } }),
      event('chatgpt', 'ai_chat', localIso(2026, 9, 1, 11), 'Build', { meta: { prompts: 2 } }),
      event('youtube', 'video', localIso(2026, 9, 1, 20), 'Video', { meta: { channel: 'X' } }),
      event('screentime', 'screentime', localIso(2026, 9, 1, 21), 'Instagram', { durationSec: 3600, meta: { device: 'iPhone', bundleId: 'com.burbn.instagram' } }),
    ];
    const correlation = computeAnalytics(events).correlations.builderConsumer;
    expect(correlation?.commits).toBe(10);
    expect(correlation?.aiSessions).toBe(1);
    expect(correlation?.youtubeVideos).toBe(1);
    expect(correlation?.socialHours).toBe(1);
    expect(correlation?.builderScore).toBe(11);
    expect(correlation?.consumerScore).toBe(13);
    expect(correlation?.builderShare).toBe(46);
  });

  it('requires both builder and consumer sources for the ratio', () => {
    const builderOnly = computeAnalytics([
      event('github', 'coding', localIso(2026, 9, 1, 10), 'Push', { meta: { commits: 4 } }),
      event('chatgpt', 'ai_chat', localIso(2026, 9, 1, 11), 'Build', { meta: { prompts: 2 } }),
    ]);
    const consumerOnly = computeAnalytics([
      event('youtube', 'video', localIso(2026, 9, 1, 20), 'Video', { meta: { channel: 'X' } }),
    ]);
    expect(builderOnly.correlations.builderConsumer).toBeNull();
    expect(consumerOnly.correlations.builderConsumer).toBeNull();
  });
});

describe('demo dataset', () => {
  const analytics = computeAnalytics(demoEvents);

  it('spans every source across a full 2026', () => {
    expect(demoEvents.length).toBeGreaterThan(4000);
    expect(analytics.sources.sort()).toEqual(['chatgpt', 'fitx', 'gemini', 'github', 'screentime', 'spotify', 'youtube', 'zepp']);
    expect(analytics.year).toBe(2026);
    expect(analytics.overview.activeDays).toBeGreaterThan(360);
    expect(analytics.overview.totalHours).toBeGreaterThan(1000);
  });

  it('produces rich source-specific leaderboards', () => {
    expect(analytics.spotify?.topArtists.length).toBe(5);
    expect(analytics.spotify?.topTracks.length).toBe(5);
    expect(analytics.youtube?.topChannels.length).toBe(5);
    expect(analytics.ai?.prompts).toBeGreaterThan(500);
    expect(analytics.github?.commits).toBeGreaterThan(500);
    expect(analytics.screentime?.topApps.length).toBe(5);
    expect(analytics.fitness?.gymVisits).toBeGreaterThan(30);
    expect(analytics.fitness?.totalSteps).toBeGreaterThan(1_000_000);
  });

  it('produces all three cross-domain correlations', () => {
    expect(analytics.correlations.gymVsRest).not.toBeNull();
    expect(analytics.correlations.lateNightSleep).not.toBeNull();
    expect(analytics.correlations.builderConsumer).not.toBeNull();
  });
});
