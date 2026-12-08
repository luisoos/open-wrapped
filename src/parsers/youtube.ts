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
  'channel',
  'creator',
  'author',
  'uploader',
  'subtitle',
  'kanalname',
  'kanaltitel',
  'kanal',
];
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
    for (const key of ['name', 'channelName', 'channel', 'title', 'ownerChannelName']) {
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
  return text;
}

function channelFrom(row: WatchRow): string {
  for (const field of CHANNEL_FIELDS) {
    const name = channelName(rowField(row, [field])?.value);
    if (name) return name;
  }

  const subtitles = channelName(rowField(row, ['subtitles'])?.value);
  return subtitles || 'Unknown channel';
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

function durationSeconds(row: WatchRow): number | undefined {
  const field = rowField(row, WATCH_TIME_FIELDS);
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

function isCsv(input: ParserInput): boolean {
  return /\.(?:csv|tsv)$/i.test(input.filename);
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
    const watchTimeSec = durationSeconds(row);
    const url = plainText(rowField(row, URL_FIELDS)?.value);
    events.push(
      makeEvent(
        'youtube',
        'video',
        timestamp,
        {
          title,
          subtitle: channel,
          value: 1,
          ...(watchTimeSec === undefined ? {} : { durationSec: watchTimeSec }),
          meta: {
            channel,
            url,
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
