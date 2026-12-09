import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { parseChatgpt } from '../src/parsers/chatgpt';
import { parseFitx } from '../src/parsers/fitx';
import { parseGemini } from '../src/parsers/gemini';
import { parseGithub } from '../src/parsers/github';
import { appNameFromBundle, parseScreentime } from '../src/parsers/screentime';
import { parseSpotify } from '../src/parsers/spotify';
import { parseYoutube } from '../src/parsers/youtube';
import { parseZepp } from '../src/parsers/zepp';
import { parseFiles } from '../src/workers/parseFiles';

function fixture(name: string): { filename: string; content: string; bytes?: Uint8Array } {
  const path = resolve(process.cwd(), 'fixtures', name);
  const buffer = readFileSync(path);
  return { filename: name, content: buffer.toString('utf8'), bytes: new Uint8Array(buffer) };
}

const FIXTURES = [
  'amazfit_sport.sample.csv',
  'amazfit_sleep.sample.csv',
  'amazfit_activity.sample.csv',
  'fitx.sample.csv',
  'screentime.sample.csv',
  'github_repositories.sample.json',
  'github_pull_requests.sample.json',
  'github_issues.sample.json',
  'github_issue_events.sample.json',
  'github_issue_comments.sample.json',
  'github_commit_comments.sample.json',
  'github_commits.sample.json',
  'youtube-history.html',
  'gemini-session.html',
];

describe('fixture ground truth', () => {
  it.each(FIXTURES)('parses %s into normalized events', async (name) => {
    const input = fixture(name);
    const result = await parseFiles([{ name, content: input.content, bytes: input.bytes }]);
    expect(result.results).toHaveLength(1);
    expect(result.results[0]?.source).not.toBe('unknown');
    expect(result.events.length).toBeGreaterThan(0);
    expect(result.events.every((event) => !Number.isNaN(Date.parse(event.timestamp)))).toBe(true);
  });

  it('normalizes every event id uniquely across all fixtures', async () => {
    const inputs = FIXTURES.map((name) => {
      const item = fixture(name);
      return { name, content: item.content, bytes: item.bytes };
    });
    const result = await parseFiles(inputs);
    expect(new Set(result.events.map((event) => event.id)).size).toBe(result.events.length);
  });
});

describe('spotify adapter', () => {
  it('supports standard and extended history and drops skips under 30 seconds', () => {
    const standard = parseSpotify({
      filename: 'StreamingHistory_music_0.json',
      content: JSON.stringify([
        { endTime: '2026-02-01 22:10:00', msPlayed: 180000, trackName: 'Nightcall', artistName: 'Kavinsky' },
        { endTime: '2026-02-01 22:12:00', msPlayed: 12000, trackName: 'Skip', artistName: 'Nobody' },
      ]),
    });
    expect(standard?.events).toHaveLength(1);
    expect(standard?.events[0]).toMatchObject({ title: 'Nightcall', subtitle: 'Kavinsky', durationSec: 180 });
    expect(standard?.warnings[0]).toContain('1 skips');

    const extended = parseSpotify({
      filename: 'Streaming_History_Audio_2026.json',
      content: JSON.stringify([
        {
          ts: '2026-02-01T07:30:00Z',
          ms_played: 240000,
          master_metadata_track_name: 'Midnight City',
          master_metadata_album_artist_name: 'M83',
          master_metadata_album_name: 'Hurry Up, We’re Dreaming',
        },
      ]),
    });
    expect(extended?.events[0]).toMatchObject({ title: 'Midnight City', subtitle: 'M83', category: 'music' });
  });
});

describe('youtube adapter', () => {
  it('parses the Google Takeout HTML fixture including deleted videos and German timestamps', () => {
    const result = parseYoutube(fixture('youtube-history.html'));
    expect(result?.events).toHaveLength(4);
    expect(result?.events[0]).toMatchObject({
      source: 'youtube',
      title: 'Sauerteigbrot für Anfänger – Schritt für Schritt',
      subtitle: 'Backstube Nord',
      timestamp: '2026-12-08T18:25:17.000Z',
      meta: {
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        channel: 'Backstube Nord',
        channelUrl: 'https://www.youtube.com/channel/UC0000000000000000000001',
      },
    });
    expect(result?.events[1]?.title).toContain('🌱☀️🍅');
    expect(result?.events[2]).toMatchObject({
      title: "Newton's Laws & Orbital Mechanics Explained Simply",
      timestamp: '2026-12-05T18:13:59.000Z',
    });
    expect(result?.events[3]).toMatchObject({
      title: 'https://www.youtube.com/watch?v=deleted0004',
      timestamp: '2026-12-05T18:12:26.000Z',
      meta: { url: 'https://www.youtube.com/watch?v=deleted0004' },
    });
    expect(result?.events[3]?.subtitle).toBeUndefined();
    expect(result?.events[3]?.meta?.channel).toBeUndefined();
  });

  it('strips localized prefixes and ignores ads', () => {
    const result = parseYoutube({
      filename: 'watch-history.json',
      content: JSON.stringify([
        { title: 'Watched Cat videos', subtitles: [{ name: 'Cats Daily' }], time: '2026-03-04T12:00:00Z' },
        { title: 'Angesehen: Deutscher Film', subtitles: [{ name: 'Film' }], time: '2026-03-04T13:00:00Z' },
        { title: 'Watched Ad', details: [{ name: 'From Google Ads' }], time: '2026-03-04T14:00:00Z' },
      ]),
    });
    expect(result?.events.map((event) => event.title)).toEqual(['Cat videos', 'Deutscher Film']);
    expect(result?.warnings[0]).toContain('1 Google Ads');
  });

  it('reads semicolon CSV watch histories, channel names and explicit watch time', () => {
    const result = parseYoutube({
      filename: 'watch-history.csv',
      content: [
        'Date;Time;Title;Channel Name;Watch Time',
        '2026-03-04;12:00:00;Watched React Course;Fireship;00:12:34',
        '2026-03-04;13:00:00;Watched Another Video;Web Dev;PT1M30S',
      ].join('\n'),
    });

    expect(result?.events).toHaveLength(2);
    expect(result?.events[0]).toMatchObject({
      title: 'React Course',
      timestamp: new Date(2026, 2, 4, 12).toISOString(),
      subtitle: 'Fireship',
      durationSec: 754,
      meta: { channel: 'Fireship', watchTimeSec: 754 },
    });
    expect(result?.events[1]?.durationSec).toBe(90);
  });

  it('recovers channel names from JSON-converted subtitles', () => {
    const result = parseYoutube({
      filename: 'watch-history.json',
      content: JSON.stringify([
        {
          title: 'Watched Video',
          subtitles: JSON.stringify([{ name: 'Fireship' }]),
          time: '2026-03-04T12:00:00Z',
          watchtime: '2 minutes',
        },
      ]),
    });

    expect(result?.events[0]).toMatchObject({
      subtitle: 'Fireship',
      durationSec: 120,
    });
  });

  it('reads channel handles from Shorts metadata and leaves missing channels unattributed', () => {
    const result = parseYoutube({
      filename: 'watch-history.json',
      content: JSON.stringify([
        {
          title: 'Watched a quick creator tip',
          titleUrl: 'https://www.youtube.com/shorts/short123',
          subtitles: [{ name: 'Creator One', url: 'https://www.youtube.com/@creatorone' }],
          time: '2026-03-04T12:00:00Z',
        },
        {
          title: 'Watched a deleted Short',
          titleUrl: 'https://www.youtube.com/shorts/deleted123',
          time: '2026-03-04T13:00:00Z',
        },
      ]),
    });

    expect(result?.events[0]).toMatchObject({
      subtitle: 'Creator One',
      meta: {
        channel: 'Creator One',
        channelUrl: 'https://www.youtube.com/@creatorone',
        videoFormat: 'short',
      },
    });
    expect(result?.events[1]?.subtitle).toBeUndefined();
    expect(result?.events[1]?.meta?.channel).toBeUndefined();
  });
});

describe('chatgpt adapter', () => {
  it('traverses the mapping tree and counts prompts, replies and words', () => {
    const result = parseChatgpt({
      filename: 'conversations.json',
      content: JSON.stringify([
        {
          title: 'Refactor plan',
          create_time: 1770000000,
          mapping: {
            a: { message: { author: { role: 'user' }, content: { parts: ['Please refactor the parser'] }, create_time: 1770000000 } },
            b: { message: { author: { role: 'assistant' }, content: { parts: ['Sure, here is a plan'] }, create_time: 1770000060 } },
            c: { message: null },
          },
        },
      ]),
    });
    expect(result?.events).toHaveLength(1);
    expect(result?.events[0]?.meta).toMatchObject({ prompts: 1, responses: 1, words: 9 });
  });
});

describe('gemini adapter', () => {
  it('parses the Google Takeout HTML fixture with multiline prompts and formatted replies', () => {
    const result = parseGemini(fixture('gemini-session.html'));
    expect(result?.events).toHaveLength(2);
    expect(result?.events[0]).toMatchObject({
      source: 'gemini',
      title: 'Erkläre mir kurz den Unterschied zwischen innerHTML und textContent in JavaScript.',
      timestamp: '2026-12-08T19:14:05.000Z',
      meta: {
        product: 'gemini',
        response: expect.stringContaining('textContent gibt den reinen Textinhalt'),
      },
    });
    expect(result?.events[1]).toMatchObject({
      title: 'Schreibe ein Regex für deutsche Zeitstempel wie "08.12.2026, 19:25:17 MEZ"\nund gib ein kurzes JS-Beispiel.',
      timestamp: '2026-12-08T19:18:42.000Z',
    });
    expect(result?.events[1]?.meta?.response).toContain('```');
    expect(result?.events[1]?.meta?.response).toContain('const regex');
    expect(result?.events[1]?.meta?.response).toContain('• Gruppe 1: Datum');
    expect(result?.events[1]?.meta?.response).toContain('z. B. MEZ oder MESZ');
  });

  it('keeps YouTube and Gemini HTML entries isolated and routes each file to its own parser', async () => {
    const youtube = fixture('youtube-history.html');
    const gemini = fixture('gemini-session.html');
    expect(parseYoutube(gemini)).toBeNull();
    expect(parseGemini(youtube)).toBeNull();

    const parsed = await parseFiles([
      { name: youtube.filename, content: youtube.content },
      { name: gemini.filename, content: gemini.content },
    ]);
    expect(parsed.results.map((item) => item.source)).toEqual(['youtube', 'gemini']);
    expect(parsed.events.filter((event) => event.source === 'youtube')).toHaveLength(4);
    expect(parsed.events.filter((event) => event.source === 'gemini')).toHaveLength(2);
  });

  it('cleans localized prompt prefixes', () => {
    const result = parseGemini({
      filename: 'MyActivity.json',
      content: JSON.stringify([
        { title: 'Prompt: explain closures', time: '2026-04-05T09:00:00Z', safeHtmlItem: 'Prompt: explain closures' },
        { title: 'Fragte: Wetter in Berlin', time: '2026-04-05T10:00:00Z', safeHtmlItem: 'Fragte: Wetter in Berlin' },
      ]),
    });
    expect(result?.events.map((event) => event.title)).toEqual(['explain closures', 'Wetter in Berlin']);
  });

  it('detects CSV activity exports and combines separate date and time columns', () => {
    const result = parseGemini({
      filename: 'activity.csv',
      content: [
        'Product,Date,Time,Title,Safe HTML Item',
        'Gemini Apps,2026-04-05,09:00:00,Used Gemini Apps,"<b>Prompt:</b> Explain closures"',
        'Gemini Apps,2026-04-05,10:30:00,Used Gemini Apps,"<b>Frage:</b> Wetter in Berlin"',
      ].join('\n'),
    });

    expect(result?.events).toHaveLength(2);
    expect(result?.events[0]).toMatchObject({
      timestamp: new Date(2026, 3, 5, 9).toISOString(),
      title: 'Explain closures',
      meta: { promptWords: 2 },
    });
    expect(result?.events[1]?.title).toBe('Wetter in Berlin');
  });
});

describe('screentime adapter', () => {
  it('maps bundle ids, devices and durations', () => {
    const result = parseScreentime(fixture('screentime.sample.csv'));
    expect(result?.events).toHaveLength(2);
    expect(result?.events[0]).toMatchObject({
      title: 'VS Code',
      durationSec: 2700,
      meta: { device: 'Mac', bundleId: 'com.microsoft.VSCode' },
    });
    expect(result?.events[1]).toMatchObject({
      title: 'Safari',
      durationSec: 900,
      meta: { device: 'iPhone', bundleId: 'com.apple.Safari' },
    });
  });

  it('formats known and unknown bundle ids cleanly', () => {
    expect(appNameFromBundle('com.microsoft.VSCode')).toBe('VS Code');
    expect(appNameFromBundle('com.burbn.instagram')).toBe('Instagram');
    expect(appNameFromBundle('com.example.myFancyApp')).toBe('My Fancy App');
  });
});

describe('zepp adapter', () => {
  it('extracts workout type, calories and duration', () => {
    const result = parseZepp(fixture('amazfit_sport.sample.csv'));
    expect(result?.events).toHaveLength(2);
    expect(result?.events[0]).toMatchObject({ title: 'Strength Training', durationSec: 3600 });
    expect(result?.events[0]?.meta?.calories).toBe(340);
    expect(result?.events[1]).toMatchObject({ title: 'Running', durationSec: 1800, meta: { calories: 310 } });
  });

  it('converts sleep phase minutes into seconds', () => {
    const result = parseZepp(fixture('amazfit_sleep.sample.csv'));
    const sleep = result?.events.find((event) => event.category === 'sleep');
    expect(sleep?.durationSec).toBe((95 + 280 + 12 + 85) * 60);
  });

  it('extracts daily steps', () => {
    const result = parseZepp(fixture('amazfit_activity.sample.csv'));
    expect(result?.events[0]).toMatchObject({ title: 'Daily steps', value: 8420 });
  });

  it('maps numeric sport ids to readable workouts with a clean fallback', () => {
    const content = [
      'sporttime(s),type,calories(kcal),starttime',
      '1800,223,400,2026-05-01 18:00:00',
      '1800,1,400,2026-05-02 18:00:00',
      '1800,6,400,2026-05-03 18:00:00',
      '1800,7,400,2026-05-04 18:00:00',
      '1800,8,400,2026-05-05 18:00:00',
      '1800,9,400,2026-05-06 18:00:00',
      '1800,10,400,2026-05-07 18:00:00',
      '1800,16,400,2026-05-08 18:00:00',
      '1800,52,400,2026-05-09 18:00:00',
      '1800,999,400,2026-05-10 18:00:00',
    ].join('\n');
    const result = parseZepp({ filename: 'sport.csv', content });
    expect(result?.events.map((event) => event.title)).toEqual([
      'Gym / Indoor Training',
      'Outdoor Running',
      'Running',
      'Walking',
      'Indoor Walking',
      'Outdoor Cycling',
      'Indoor Cycling',
      'Freestyle Training',
      'Strength Training',
      'General Workout',
    ]);
  });
});

describe('fitx adapter', () => {
  it('parses the German Datum/Start/Ende/Studio schema', async () => {
    const result = await parseFitx(fixture('fitx.sample.csv'));
    expect(result?.events).toHaveLength(2);
    expect(result?.events[0]).toMatchObject({ title: 'FitX Musterstadt-Nord', durationSec: 85 * 60 });
  });

  it('defaults check-in-only text exports to one hour', async () => {
    const result = await parseFitx({
      filename: 'checkins.txt',
      content: '27.11.2026 11:53 FitX Witten-Mitte\n26.11.2026 18:30, FitX Dortmund',
    });
    expect(result?.events).toHaveLength(2);
    expect(result?.events[0]?.durationSec).toBe(3600);
    expect(result?.events[0]?.title).toContain('Witten-Mitte');
  });

  it('does not turn timestamped Google Takeout HTML or JSON into FitX visits', async () => {
    const html = await parseFitx({
      filename: 'fitx-history.html',
      content: '<div>FitX<br></div><div>08.12.2026, 19:25:17 MEZ</div>',
    });
    const json = await parseFitx({
      filename: 'fitx-export.json',
      content: JSON.stringify({ title: 'Gemini prompt about FitX', time: '2026-12-08T19:25:17Z' }),
    });
    expect(html?.events).toEqual([]);
    expect(json?.events).toEqual([]);
  });
});

describe('github adapter', () => {
  it('parses account export files from the fixtures', () => {
    const prs = parseGithub(fixture('github_pull_requests.sample.json'));
    expect(prs?.events[0]?.meta).toMatchObject({ prs: 1, repo: 'sample-app' });
    expect(prs?.events[0]?.title).toContain('feat: add initial parser');

    const comments = parseGithub(fixture('github_commit_comments.sample.json'));
    expect(comments?.events[0]?.meta?.repo).toBe('sample-app');
    expect(comments?.events[0]?.title).toContain('Nice cleanup.');
  });

  it('parses extracted commit exports with accurate repo and commit metadata', () => {
    const result = parseGithub(fixture('github_commits.sample.json'));
    expect(result?.events).toHaveLength(1);
    expect(result?.events[0]).toMatchObject({
      title: 'Commit: feat: initial commit',
      subtitle: 'demo-user/sample-app',
      meta: {
        kind: 'commit',
        repo: 'demo-user/sample-app',
        commits: 1,
        sha: '1111111111111111111111111111111111111111',
        author: 'Demo User',
      },
    });
    expect(result?.events[0]?.timestamp).toBe('2026-03-12T13:00:00.000Z');
  });

  it('parses release and discussion split exports', () => {
    const releases = parseGithub({
      filename: 'releases_2026.json',
      content: JSON.stringify([
        { type: 'release', repository: 'https://github.com/acme/app', tag_name: 'v2.0.0', created_at: '2026-02-01T10:00:00Z' },
      ]),
    });
    const discussions = parseGithub({
      filename: 'discussions_2026.json',
      content: JSON.stringify([
        { type: 'discussion', url: 'https://github.com/acme/app/discussions/12', title: 'Roadmap', created_at: '2026-02-02T10:00:00Z' },
      ]),
    });
    expect(releases?.events[0]).toMatchObject({ subtitle: 'app', meta: { eventType: 'release' } });
    expect(releases?.events[0]?.title).toContain('v2.0.0');
    expect(discussions?.events[0]).toMatchObject({ subtitle: 'app', meta: { eventType: 'discussion' } });
    expect(discussions?.events[0]?.title).toContain('Roadmap');
  });

  it('extracts commit counts from REST push events', () => {
    const result = parseGithub({
      filename: 'github_events.json',
      content: JSON.stringify([
        {
          type: 'PushEvent',
          created_at: '2026-06-01T12:00:00Z',
          repo: { name: 'luisoos/local-wrapped' },
          payload: { commits: [{ message: 'a' }, { message: 'b' }, { message: 'c' }] },
        },
        {
          type: 'PullRequestEvent',
          created_at: '2026-06-01T13:00:00Z',
          repo: { name: 'luisoos/local-wrapped' },
          payload: { action: 'opened' },
        },
      ]),
    });
    expect(result?.events[0]?.meta?.commits).toBe(3);
    expect(result?.events[1]?.meta?.prs).toBe(1);
  });
});

describe('worker archive handling', () => {
  it('extracts and parses nested files from a ZIP', async () => {
    const zip = new JSZip();
    zip.file(
      'spotify.json',
      JSON.stringify([
        { endTime: '2026-01-02 20:00:00', msPlayed: 120000, trackName: 'Song', artistName: 'Artist' },
      ]),
    );
    zip.file('fitx.csv', 'Datum,Start,Ende,Studio\n2026-01-03,10:00,11:00,FitX Test\n');
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const result = await parseFiles([{ name: 'export.zip', content: '', bytes }]);
    expect(result.results.map((item) => item.source).sort()).toEqual(['fitx', 'spotify']);
    expect(result.events).toHaveLength(2);
  });

  it('extracts and parses a TAR.GZ archive', async () => {
    const content = 'start_time,end_time,duration_sec,app_bundle_id,device_id\n"2026-01-02 09:00:00","2026-01-02 09:01:00",60,com.apple.Safari,\n';
    const header = Buffer.alloc(512);
    const name = 'screentime.csv';
    header.write(name, 0, name.length, 'utf8');
    header.write('0000644\0', 100, 8, 'utf8');
    header.write('0000000\0', 108, 8, 'utf8');
    header.write('0000000\0', 116, 8, 'utf8');
    header.write(`${content.length.toString(8).padStart(11, '0')}\0`, 124, 12, 'utf8');
    header.write('00000000000\0', 136, 12, 'utf8');
    header.fill(0x20, 148, 156);
    header.write('0', 156, 1, 'utf8');
    header.write('ustar\0', 257, 6, 'utf8');
    header.write('00', 263, 2, 'utf8');
    let checksum = 0;
    for (const byte of header) checksum += byte;
    header.write(`${checksum.toString(8).padStart(6, '0')}\0 `, 148, 8, 'utf8');
    const padding = Buffer.alloc((512 - (content.length % 512)) % 512);
    const tar = Buffer.concat([header, Buffer.from(content), padding, Buffer.alloc(1024)]);
    const result = await parseFiles([{ name: 'export.tar.gz', content: '', bytes: new Uint8Array(gzipSync(tar)) }]);
    expect(result.results[0]?.source).toBe('screentime');
    expect(result.events[0]?.title).toBe('Safari');
  });

  it('reports unknown files without throwing', async () => {
    const result = await parseFiles([{ name: 'mystery.bin', content: 'not a supported export', bytes: undefined }]);
    expect(result.results[0]).toMatchObject({ source: 'unknown', eventCount: 0 });
    expect(result.results[0]?.warnings.join(' ')).toContain('No matching parser');
  });

  it('keeps event ids unique when the same export is parsed twice', async () => {
    const content = JSON.stringify([
      { endTime: '2026-01-02 20:00:00', msPlayed: 120000, trackName: 'Song', artistName: 'Artist' },
    ]);
    const result = await parseFiles([
      { name: 'spotify-one.json', content },
      { name: 'spotify-two.json', content },
    ]);
    expect(result.events).toHaveLength(2);
    expect(new Set(result.events.map((event) => event.id)).size).toBe(2);
  });

  it('routes YouTube and Gemini CSV uploads to their adapters', async () => {
    const result = await parseFiles([
      {
        name: 'watch-history.csv',
        content: 'time,title,channel\n2026-03-04T12:00:00Z,Watched Video,Fireship',
      },
      {
        name: 'myactivity.csv',
        content: 'product,date,time,title\nGemini Apps,2026-04-05,09:00:00,Prompt: Explain closures',
      },
    ]);

    expect(result.results.map((file) => file.source)).toEqual(['youtube', 'gemini']);
    expect(result.events.map((event) => event.source)).toEqual(['youtube', 'gemini']);
  });
});
