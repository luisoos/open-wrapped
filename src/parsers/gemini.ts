import type { ParserInput, ParserResult } from '../types/parsing';
import {
  asArray,
  countWords,
  csvRecords,
  extractEmojis,
  isRecord,
  makeEvent,
  normalizeTimestamp,
  parseJson,
  stripHtml,
  toStringValue,
} from './utils';

const PROMPT_PREFIXES =
  /^(?:prompt(?:\s*:)?|asked(?:\s*:)?|frage(?:\s*:)?|fragte(?:\s*:)?|chat(?:ted)? with gemini(?:\s*:)?|gemini(?:\s*:)?|conversation with gemini(?:\s*:)?|gespräch mit gemini(?:\s*:)?|search(?:ed)? for(?:\s*:)?|gesucht nach(?:\s*:)?)\s*/i;
const TIME_FIELDS = ['timestamp', 'datetime', 'activitytime', 'createdat', 'time', 'uhrzeit', 'zeit'];
const DATE_FIELDS = ['date', 'dateandtime', 'activitydate', 'datum'];
const TITLE_FIELDS = ['title', 'safehtmlitem', 'activity', 'prompt', 'query', 'search', 'titel', 'aktivitat', 'frage'];
const DETAIL_FIELDS = ['safeHtmlItem', 'details', 'description', 'activityDetails'];

type ActivityRow = Record<string, unknown>;

function normalizedKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]/g, '');
}

function rowField(row: ActivityRow, aliases: string[]): unknown {
  const keys = new Map(Object.keys(row).map((key) => [normalizedKey(key), key]));
  for (const alias of aliases) {
    const key = keys.get(normalizedKey(alias));
    if (key !== undefined && row[key] !== '' && row[key] !== null && row[key] !== undefined) {
      return row[key];
    }
  }
  return undefined;
}

function timestampFrom(row: ActivityRow): string | null {
  const time = toStringValue(rowField(row, TIME_FIELDS));
  const date = toStringValue(rowField(row, DATE_FIELDS));
  if (date && /^\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?$/i.test(time)) {
    return normalizeTimestamp(`${date} ${time}`);
  }
  return normalizeTimestamp(time) ?? normalizeTimestamp(date);
}

function csvRows(input: ParserInput): ActivityRow[] {
  return csvRecords(input.content);
}

function jsonRows(input: ParserInput): ActivityRow[] {
  return asArray(parseJson(input.content)).filter(isRecord);
}

function isCsv(input: ParserInput): boolean {
  return /\.(?:csv|tsv)$/i.test(input.filename);
}

function looksLikeGeminiCsv(rows: ActivityRow[]): boolean {
  return rows.some((row) => {
    if (!rowField(row, TIME_FIELDS) && !rowField(row, DATE_FIELDS)) return false;
    if (!rowField(row, TITLE_FIELDS)) return false;
    return (
      Boolean(rowField(row, DETAIL_FIELDS)) ||
      /gemini/i.test(toStringValue(rowField(row, ['product', 'produkt', 'service', 'source', 'app'])))
    );
  });
}

function cleanPrompt(value: string): string {
  let text = stripHtml(value).replace(PROMPT_PREFIXES, '').trim();
  text = text.replace(/^["“„']+|["”“']+$/g, '').trim();
  return text || 'Gemini prompt';
}

export function detectGemini(input: ParserInput): boolean {
  const filename = input.filename.toLowerCase();
  if (/myactivity|meine.?aktivit|gemini/.test(filename)) return true;
  if (isCsv(input)) return looksLikeGeminiCsv(csvRows(input));
  const rows = jsonRows(input);
  return rows.some(
    (row) =>
      isRecord(row) &&
      Boolean(rowField(row, TIME_FIELDS) && rowField(row, TITLE_FIELDS)) &&
      Boolean(
        rowField(row, ['safeHtmlItem']) ||
          /gemini/i.test(toStringValue(rowField(row, ['product', 'service', 'source', 'app']))),
      ),
  );
}

export function parseGemini(input: ParserInput): ParserResult | null {
  if (!detectGemini(input)) return null;
  const rows = isCsv(input) ? csvRows(input) : jsonRows(input);
  const events: ParserResult['events'] = [];
  let malformed = 0;

  rows.forEach((row, index) => {
    if (!isRecord(row)) {
      malformed += 1;
      return;
    }
    const timestamp = timestampFrom(row);
    if (!timestamp) {
      malformed += 1;
      return;
    }
    const raw =
      stripHtml(toStringValue(rowField(row, DETAIL_FIELDS))) ||
      toStringValue(rowField(row, TITLE_FIELDS));
    if (!raw) {
      malformed += 1;
      return;
    }
    const title = cleanPrompt(raw);
    const promptChars = title.length;
    const promptWords = countWords(title);
    const emojis = extractEmojis(raw);
    events.push(
      makeEvent(
        'gemini',
        'ai_chat',
        timestamp,
        {
          title,
          subtitle: 'Gemini',
          value: 1,
          meta: {
            product: 'gemini',
            url: toStringValue(rowField(row, ['titleurl', 'url', 'link'])),
            promptChars,
            promptWords,
            emojis: emojis.join(','),
          },
        },
        index,
      ),
    );
  });

  const warnings: string[] = [];
  if (malformed) warnings.push(`Skipped ${malformed} malformed Gemini activity entries.`);
  return { events, warnings };
}
