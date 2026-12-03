import type { ParserInput, ParserResult } from '../types/parsing';
import { asArray, isRecord, makeEvent, normalizeTimestamp, parseJson, toStringValue } from './utils';

const TITLE_PREFIXES = /^(watched|angesehen(?::)?|gesehen(?::)?|viewed|watched video(?::)?)\s+/i;

function channelFrom(row: Record<string, unknown>): string {
  const subtitles = row.subtitles;
  if (Array.isArray(subtitles)) {
    for (const subtitle of subtitles) {
      if (isRecord(subtitle)) {
        const name = toStringValue(subtitle.name);
        if (name) return name;
      }
    }
  }
  return toStringValue(row.channel) || toStringValue(row.ownerChannelName) || 'Unknown channel';
}

export function detectYoutube(input: ParserInput): boolean {
  const filename = input.filename.toLowerCase();
  if (/watch-history|watch_history|youtube/.test(filename)) return true;
  const rows = asArray(parseJson(input.content));
  return rows.some(
    (row) =>
      isRecord(row) &&
      'time' in row &&
      'title' in row &&
      ('subtitles' in row || 'titleUrl' in row || 'details' in row),
  );
}

export function parseYoutube(input: ParserInput): ParserResult | null {
  if (!detectYoutube(input)) return null;
  const rows = asArray(parseJson(input.content));
  const events: ParserResult['events'] = [];
  let ads = 0;
  let malformed = 0;

  rows.forEach((row, index) => {
    if (!isRecord(row)) {
      malformed += 1;
      return;
    }
    const details = Array.isArray(row.details)
      ? row.details.map((detail) => (isRecord(detail) ? toStringValue(detail.name) : '')).join(' ')
      : '';
    const combinedText = `${JSON.stringify(row.details ?? '')} ${details} ${channelFrom(row)}`;
    if (/google ads|google adwords|werbung von google/i.test(combinedText)) {
      ads += 1;
      return;
    }
    const timestamp = normalizeTimestamp(row.time);
    if (!timestamp) {
      malformed += 1;
      return;
    }
    const rawTitle = toStringValue(row.title);
    if (!rawTitle) {
      malformed += 1;
      return;
    }
    const title = rawTitle.replace(TITLE_PREFIXES, '').trim() || rawTitle;
    const channel = channelFrom(row);
    events.push(
      makeEvent(
        'youtube',
        'video',
        timestamp,
        {
          title,
          subtitle: channel,
          value: 1,
          meta: {
            channel,
            url: toStringValue(row.titleUrl),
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
