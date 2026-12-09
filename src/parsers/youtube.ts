import type { ParserInput, ParserResult } from '../types/parsing';
import {
  asArray,
  csvRecords,
  isRecord,
  makeEvent,
  normalizeTimestamp,
  parseJson,
  stripHtml,
} from './utils';
import {
  extractDivsByClass,
  htmlToText,
  parseGermanTakeoutTimestamp,
  takeoutTimestampMatch,
} from './googleTakeoutHtml';

const TITLE_PREFIXES = /^(?:watched(?:\s+video)?|angesehen(?::)?|gesehen(?::)?|viewed)\s+/i;
const TIME_FIELDS = [
  'timestamp',
  'datetime',
  'watchdatetime',
  'watchedat',
  'activitytime',
  'createdat',
  'time',
  'uhrzeit',
  'zeit',
];
const DATE_FIELDS = ['date', 'dateandtime', 'activitydate', 'watcheddate', 'watchdate', 'datum'];
const TITLE_FIELDS = [
  'title',
  'videotitle',
  'watchedvideotitle',
  'activity',
  'video',
  'name',
  'titel',
];
const CHANNEL_FIELDS = [
  'channelname',
  'channeltitle',
  'ownerchannelname',
  'channelhandle',
  'channelid',
  'channel',
  'creator',
  'creatorname',
  'author',
  'authorname',
  'uploader',
  'subtitle',
  'kanalname',
  'kanaltitel',
  'kanal',
];
const CHANNEL_URL_FIELDS = ['channelurl', 'ownerchannelurl', 'creatorurl', 'authorurl', 'uploaderurl'];
const URL_FIELDS = ['titleurl', 'videourl', 'watchurl', 'url', 'link'];
const WATCH_TIME_FIELDS = [
  'watchtime',
  'watchtimeseconds',
  'watchtimeinseconds',
  'watchtimemilliseconds',
  'watchtimems',
  'watchtimeminutes',
  'watchtimeinminutes',
  'watchtimehours',
  'timewatched',
  'timewatchedseconds',
  'timewatchedminutes',
  'viewtime',
  'viewtimeseconds',
  'viewtimeminutes',
  'watchduration',
  'watchdurationseconds',
  'watchdurationminutes',
  'playtime',
];
const VIDEO_DURATION_FIELDS = ['videoduration', 'videodurationseconds', 'videolength', 'contentduration'];

type WatchRow = Record<string, unknown>;

function normalizedKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]/g, '');
}

function rowField(row: WatchRow, aliases: string[]): { key: string; value: unknown } | undefined {
  const keys = new Map(Object.keys(row).map((key) => [normalizedKey(key), key]));
  for (const alias of aliases) {
    const key = keys.get(normalizedKey(alias));
    if (key !== undefined && row[key] !== '' && row[key] !== null && row[key] !== undefined) {
      return { key, value: row[key] };
    }
  }
  return undefined;
}

function plainText(value: unknown): string {
  if (typeof value === 'string') return stripHtml(value);
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (isRecord(value)) {
    for (const key of ['name', 'title', 'text', 'value']) {
      const text = plainText(value[key]);
      if (text) return text;
    }
  }
  return '';
}

function channelName(value: unknown): string {
  if (Array.isArray(value)) {
    for (const item of value) {
      const name = channelName(item);
      if (name) return name;
    }
    return '';
  }
  if (isRecord(value)) {
    for (const key of [
      'name',
      'channelName',
      'channelTitle',
      'channelHandle',
      'handle',
      'displayName',
      'channel',
      'title',
      'ownerChannelName',
    ]) {
      const name = channelName(value[key]);
      if (name) return name;
    }
    return '';
  }
  if (typeof value !== 'string') return '';

  const text = stripHtml(value);
  if (!text) return '';
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      return channelName(JSON.parse(text) as unknown);
    } catch {
      return text;
    }
  }
  const youtubeUrl = text.match(
    /(?:youtube\.com\/(?:@([^/?#]+)|channel\/([^/?#]+)|c\/([^/?#]+)|user\/([^/?#]+)))/i,
  );
  if (youtubeUrl) {
    const channel = youtubeUrl.slice(1).find(Boolean);
    if (!channel) return '';
    try {
      return decodeURIComponent(channel);
    } catch {
      return channel;
    }
  }
  return text;
}

function extractChannelUrl(value: unknown): string {
  if (Array.isArray(value)) {
    for (const item of value) {
      const url = extractChannelUrl(item);
      if (url) return url;
    }
    return '';
  }
  if (isRecord(value)) {
    for (const key of ['channelUrl', 'url', 'href', 'link']) {
      const url = extractChannelUrl(value[key]);
      if (url) return url;
    }
    return '';
  }
  if (typeof value !== 'string') return '';
  const text = stripHtml(value);
  if (text.startsWith('[') || text.startsWith('{')) {
    try {
      return extractChannelUrl(JSON.parse(text) as unknown);
    } catch {
      return '';
    }
  }
  return /(?:youtube\.com\/(?:@|channel\/|c\/|user\/))/i.test(text) ? text : '';
}

function channelUrlFromRow(row: WatchRow): string {
  const explicit = rowField(row, CHANNEL_URL_FIELDS)?.value;
  return (
    extractChannelUrl(explicit) ||
    extractChannelUrl(rowField(row, ['subtitles'])?.value) ||
    extractChannelUrl(rowField(row, ['channel'])?.value)
  );
}

function isKnownChannel(value: string): boolean {
  return Boolean(value.trim()) && !/^(?:unknown(?: channel)?|n\/a|none|null)$/i.test(value.trim());
}

function channelFrom(row: WatchRow): string | undefined {
  for (const field of CHANNEL_FIELDS) {
    const name = channelName(rowField(row, [field])?.value);
    if (isKnownChannel(name)) return name;
  }

  const subtitles = channelName(rowField(row, ['subtitles'])?.value);
  if (isKnownChannel(subtitles)) return subtitles;

  const url =
    rowField(row, CHANNEL_URL_FIELDS)?.value ??
    rowField(row, ['subtitles'])?.value ??
    rowField(row, ['channel'])?.value;
  const nameFromUrl = channelName(extractChannelUrl(url));
  return isKnownChannel(nameFromUrl) ? nameFromUrl : undefined;
}

function timestampFrom(row: WatchRow): string | null {
  const timeField = rowField(row, TIME_FIELDS);
  const dateField = rowField(row, DATE_FIELDS);
  const timeText = plainText(timeField?.value);
  const dateText = plainText(dateField?.value);
  const isClockOnly = /^\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?$/i.test(timeText);

  if (dateText && isClockOnly) return normalizeTimestamp(`${dateText} ${timeText}`);
  return normalizeTimestamp(timeField?.value) ?? normalizeTimestamp(dateField?.value);
}

function durationSeconds(row: WatchRow, fields = WATCH_TIME_FIELDS): number | undefined {
  const field = rowField(row, fields);
  if (!field) return undefined;

  const text = plainText(field.value).trim();
  if (!text) return undefined;

  const iso = text.match(/^PT(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?$/i);
  if (iso) {
    const seconds =
      Number(iso[1] ?? 0) * 3600 + Number(iso[2] ?? 0) * 60 + Number(iso[3] ?? 0);
    return Number.isFinite(seconds) ? seconds : undefined;
  }

  const clock = text.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (clock) {
    const seconds = clock[3]
      ? Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3])
      : Number(clock[1]) * 60 + Number(clock[2]);
    return Number.isFinite(seconds) ? seconds : undefined;
  }

  const unitParts = [...text.matchAll(/(\d+(?:[.,]\d+)?)\s*(milliseconds?|ms|hours?|hrs?|h|minutes?|mins?|m|seconds?|secs?|s)/gi)];
  if (unitParts.length) {
    const seconds = unitParts.reduce((total, match) => {
      const amount = Number((match[1] ?? '').replace(',', '.'));
      const unit = (match[2] ?? '').toLowerCase();
      const multiplier = /^(?:milliseconds?|ms)$/.test(unit)
        ? 0.001
        : /^(?:hours?|hrs?|h)$/.test(unit)
          ? 3600
          : /^(?:minutes?|mins?|m)$/.test(unit)
            ? 60
            : 1;
      return total + amount * multiplier;
    }, 0);
    return Number.isFinite(seconds) ? seconds : undefined;
  }

  const numeric = Number(text.replace(',', '.'));
  if (!Number.isFinite(numeric) || numeric < 0) return undefined;
  const key = normalizedKey(field.key);
  if (key.includes('millisecond') || key.endsWith('ms')) return numeric / 1000;
  if (key.includes('minute')) return numeric * 60;
  if (key.includes('hour')) return numeric * 3600;
  return numeric;
}

function videoFormat(row: WatchRow, url: string): 'short' | 'long' | undefined {
  const field = rowField(row, ['videoformat', 'videotype', 'contentformat', 'contenttype', 'isshort', 'shorts']);
  if (field) {
    const value = typeof field.value === 'boolean' ? String(field.value) : plainText(field.value).toLowerCase();
    if (['true', 'short', 'shorts', 'short-form', 'shortform'].includes(value)) return 'short';
    if (['false', 'long', 'long-form', 'longform'].includes(value)) return 'long';
  }
  const videoDuration = durationSeconds(
    { videoDuration: rowField(row, VIDEO_DURATION_FIELDS)?.value },
    VIDEO_DURATION_FIELDS,
  );
  if (videoDuration !== undefined) return videoDuration < 60 ? 'short' : 'long';
  if (/youtube\.com\/shorts\//i.test(url)) return 'short';
  if (/youtube\.com\/watch\?v=/i.test(url) || /youtu\.be\//i.test(url)) return 'long';
  return undefined;
}

function isCsv(input: ParserInput): boolean {
  return /\.(?:csv|tsv)$/i.test(input.filename);
}

function isHtml(input: ParserInput): boolean {
  return /\.html?$/i.test(input.filename) || /^\s*<!doctype html|^\s*<html\b/i.test(input.content);
}

function isYoutubeVideoUrl(value: string): boolean {
  return /(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)/i.test(value);
}

function htmlAnchors(content: string): Array<{ href: string; text: string }> {
  const anchors: Array<{ href: string; text: string }> = [];
  for (const match of content.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi)) {
    const href = match[1]?.match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2] ?? '';
    anchors.push({ href, text: htmlToText(match[2] ?? '') });
  }
  return anchors;
}

function parseYoutubeHtml(input: ParserInput): ParserResult {
  const events: ParserResult['events'] = [];
  let malformed = 0;
  const entries = extractDivsByClass(input.content, 'outer-cell');

  entries.forEach((entry, index) => {
    const header = extractDivsByClass(entry.html, 'header-cell')
      .map((cell) => htmlToText(cell.html))
      .join(' ');
    if (!/youtube/i.test(header)) return;

    const body = extractDivsByClass(entry.html, 'content-cell').find((cell) =>
      takeoutTimestampMatch(cell.html),
    );
    if (!body) {
      malformed += 1;
      return;
    }

    const timestampMatch = takeoutTimestampMatch(body.html);
    const timestamp = timestampMatch ? parseGermanTakeoutTimestamp(timestampMatch.text) : null;
    const anchors = htmlAnchors(body.html);
    const video = anchors.find((anchor) => isYoutubeVideoUrl(anchor.href));
    if (!timestamp || !video?.href) {
      malformed += 1;
      return;
    }

    const channel = anchors.find(
      (anchor) =>
        /youtube\.com\/(?:channel\/|@|c\/|user\/)/i.test(anchor.href) && Boolean(anchor.text),
    );
    const title = video.text || video.href;
    const format = videoFormat({}, video.href);
    events.push(
      makeEvent(
        'youtube',
        'video',
        timestamp,
        {
          title,
          ...(channel ? { subtitle: channel.text } : {}),
          value: 1,
          meta: {
            url: video.href,
            ...(channel ? { channel: channel.text, channelUrl: channel.href } : {}),
            ...(format ? { videoFormat: format } : {}),
          },
        },
        index,
      ),
    );
  });

  return {
    events,
    warnings: malformed ? [`Skipped ${malformed} malformed YouTube HTML entries.`] : [],
  };
}

function looksLikeYoutubeHtml(content: string): boolean {
  return (
    extractDivsByClass(content, 'outer-cell').some((entry) => {
      const header = extractDivsByClass(entry.html, 'header-cell')
        .map((cell) => htmlToText(cell.html))
        .join(' ');
      return /youtube/i.test(header) && htmlAnchors(entry.html).some((anchor) => isYoutubeVideoUrl(anchor.href));
    })
  );
}

function csvRows(input: ParserInput): WatchRow[] {
  return csvRecords(input.content);
}

function csvLooksLikeYoutube(rows: WatchRow[]): boolean {
  return rows.some((row) => {
    if (!rowField(row, TIME_FIELDS) && !rowField(row, DATE_FIELDS)) return false;
    if (!rowField(row, TITLE_FIELDS)) return false;
    return (
      Boolean(rowField(row, CHANNEL_FIELDS)) ||
      Boolean(rowField(row, ['subtitles'])) ||
      Boolean(rowField(row, ['titleurl', 'videourl', 'watchurl'])) ||
      /youtube/i.test(plainText(rowField(row, ['product', 'service', 'source'])?.value))
    );
  });
}

function jsonLooksLikeYoutube(rows: unknown[]): boolean {
  return rows.some((row) => {
    if (!isRecord(row)) return false;
    return (
      Boolean(rowField(row, TIME_FIELDS) && rowField(row, TITLE_FIELDS)) &&
      Boolean(
        rowField(row, ['subtitles', 'titleurl', ...CHANNEL_FIELDS]) ||
          /youtube/i.test(plainText(rowField(row, ['product', 'service', 'source'])?.value)),
      )
    );
  });
}

export function detectYoutube(input: ParserInput): boolean {
  const filename = input.filename.toLowerCase();
  if (isHtml(input)) return looksLikeYoutubeHtml(input.content);
  if (/watch[-_ ]?history|youtube/.test(filename)) return true;

  if (isCsv(input)) return csvLooksLikeYoutube(csvRows(input));
  return jsonLooksLikeYoutube(asArray(parseJson(input.content)));
}

function rowsForInput(input: ParserInput): WatchRow[] {
  if (isCsv(input)) return csvRows(input);
  return asArray(parseJson(input.content)).filter(isRecord);
}

export function parseYoutube(input: ParserInput): ParserResult | null {
  if (!detectYoutube(input)) return null;
  if (isHtml(input)) return parseYoutubeHtml(input);
  const rows = rowsForInput(input);
  const events: ParserResult['events'] = [];
  let ads = 0;
  let malformed = 0;

  rows.forEach((row, index) => {
    if (!isRecord(row)) {
      malformed += 1;
      return;
    }

    const combinedText = JSON.stringify(row);
    if (/google ads|google adwords|werbung von google/i.test(combinedText)) {
      ads += 1;
      return;
    }

    const timestamp = timestampFrom(row);
    const rawTitle = plainText(rowField(row, TITLE_FIELDS)?.value);
    if (!timestamp || !rawTitle) {
      malformed += 1;
      return;
    }

    const title = rawTitle.replace(TITLE_PREFIXES, '').trim() || rawTitle;
    const channel = channelFrom(row);
    const channelUrlValue = channelUrlFromRow(row);
    const watchTimeSec = durationSeconds(row);
    const url = plainText(rowField(row, URL_FIELDS)?.value);
    const format = videoFormat(row, url);
    events.push(
      makeEvent(
        'youtube',
        'video',
        timestamp,
        {
          title,
          ...(channel ? { subtitle: channel } : {}),
          value: 1,
          ...(watchTimeSec === undefined ? {} : { durationSec: watchTimeSec }),
          meta: {
            url,
            ...(channel ? { channel } : {}),
            ...(channelUrlValue ? { channelUrl: channelUrlValue } : {}),
            ...(format ? { videoFormat: format } : {}),
            ...(watchTimeSec === undefined ? {} : { watchTimeSec }),
          },
        },
        index,
      ),
    );
  });

  const warnings: string[] = [];
  if (ads) warnings.push(`Ignored ${ads} Google Ads entries.`);
  if (malformed) warnings.push(`Skipped ${malformed} malformed watch-history entries.`);
  return { events, warnings };
}
