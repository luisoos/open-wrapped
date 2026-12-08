import type { UnifiedEvent, SourceType, EventCategory } from '../types/events';

export function fnv1a(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

export function makeId(source: SourceType, parts: Array<string | number | undefined | null>, index: number): string {
  return `${source}-${fnv1a(parts.map((part) => String(part ?? '')).join('|'))}-${index}`;
}

export function makeEvent(
  source: SourceType,
  category: EventCategory,
  timestamp: string,
  fields: Partial<Omit<UnifiedEvent, 'id' | 'source' | 'category' | 'timestamp'>> & { title: string },
  index: number,
): UnifiedEvent {
  return {
    id: makeId(source, [timestamp, fields.title, fields.subtitle, index], index),
    source,
    category,
    timestamp,
    ...fields,
  };
}

/** Converts the many timestamp dialects found in platform exports into a valid ISO string. */
export function normalizeTimestamp(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;

  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(value < 1e12 ? value * 1000 : value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  if (typeof value !== 'string') return null;
  let text = value.trim();
  if (!text) return null;

  if (/^\d+$/.test(text)) {
    const numeric = Number(text);
    const date = new Date(numeric < 1e12 ? numeric * 1000 : numeric);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  // German date style: 27.11.2026 11:53
  const german = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (german) {
    const [, day, month, year, hours = '00', minutes = '00', seconds = '00'] = german;
    text = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}T${hours.padStart(2, '0')}:${minutes}:${seconds}`;
  } else {
    // Space separated takeout timestamps: 2026-12-03 00:03:17+0000
    text = text.replace(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}(?::\d{2})?)/, '$1T$2');
    // Numeric timezone offsets without colon: +0000 -> +00:00
    text = text.replace(/([+-]\d{2})(\d{2})$/, '$1:$2');
    // Date-only values are start-of-day in the user's local timezone.
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) text += 'T00:00:00';
  }

  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function parseJson(content: string): unknown {
  const start = content.indexOf('{');
  const bracket = content.indexOf('[');
  let from = 0;
  if (start >= 0 && (bracket < 0 || start < bracket)) from = start;
  else if (bracket >= 0) from = bracket;
  const text = content.slice(from).trim();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function asArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (isRecord(value)) {
    for (const key of ['events', 'data', 'items', 'conversations', 'activities']) {
      if (Array.isArray(value[key])) return value[key] as unknown[];
    }
  }
  return [];
}

export function toStringValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

export function toNumber(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(String(value).replace(/,/g, '.').replace(/[^\d.+-]/g, ''));
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/** RFC-4180-aware CSV reader: handles quoted fields, embedded commas/newlines and escaped quotes. */
function detectCsvDelimiter(content: string): string {
  const firstLine = content.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] ?? '';
  const counts = new Map([
    [',', 0],
    [';', 0],
    ['\t', 0],
  ]);
  let quoted = false;

  for (let index = 0; index < firstLine.length; index += 1) {
    const character = firstLine[index];
    if (character === '"') {
      if (quoted && firstLine[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted && counts.has(character)) {
      counts.set(character, (counts.get(character) ?? 0) + 1);
    }
  }

  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ',';
}

export function parseCsv(content: string, delimiter = ','): string[][] {
  const text = content.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (char === '"') {
      quoted = true;
    } else if (char === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field.trim());
      field = '';
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell !== '')) rows.push(row);
  return rows;
}

export function csvRecords(content: string): Array<Record<string, string>> {
  const rows = parseCsv(content, detectCsvDelimiter(content));
  if (rows.length < 2) return [];
  const headers = rows[0].map((header) => header.trim().toLowerCase());
  return rows.slice(1).map((cells) => {
    const record: Record<string, string> = {};
    headers.forEach((header, index) => {
      record[header] = cells[index] ?? '';
    });
    return record;
  });
}

export function stripHtml(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWords(value: string): number {
  const words = value.trim().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu);
  return words ? words.length : 0;
}

/** Extracts emoji-like symbols (Extended_Pictographic) from a string. */
export function extractEmojis(value: string): string[] {
  return (value.match(/\p{Extended_Pictographic}/gu) ?? []).filter(Boolean);
}

export function repoNameFromUrl(value: unknown): string {
  const text = toStringValue(value);
  if (!text) return 'unknown-repo';
  const github = text.match(/github\.com\/([^/?#]+)\/([^/?#]+)/i);
  if (github) return github[2].replace(/\.git$/, '');
  const cleaned = text.split('#')[0].replace(/\/$/, '');
  const parts = cleaned.split('/').filter(Boolean);
  const last = parts[parts.length - 1] ?? 'unknown-repo';
  return last.replace(/\.git$/, '');
}
