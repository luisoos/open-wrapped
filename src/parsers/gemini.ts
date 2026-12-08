import type { ParserInput, ParserResult } from '../types/parsing';
import { asArray, countWords, extractEmojis, isRecord, makeEvent, normalizeTimestamp, parseJson, stripHtml, toStringValue } from './utils';

const PROMPT_PREFIXES =
  /^(?:prompt(?:\s*:)?|asked(?:\s*:)?|frage(?:\s*:)?|fragte(?:\s*:)?|chat(?:ted)? with gemini(?:\s*:)?|gemini(?:\s*:)?|conversation with gemini(?:\s*:)?|gespräch mit gemini(?:\s*:)?|search(?:ed)? for(?:\s*:)?|gesucht nach(?:\s*:)?)\s*/i;

function cleanPrompt(value: string): string {
  let text = stripHtml(value).replace(PROMPT_PREFIXES, '').trim();
  text = text.replace(/^["“„']+|["”“']+$/g, '').trim();
  return text || 'Gemini prompt';
}

export function detectGemini(input: ParserInput): boolean {
  const filename = input.filename.toLowerCase();
  if (/myactivity|meine.?aktivit|gemini/.test(filename)) return true;
  const rows = asArray(parseJson(input.content));
  return rows.some(
    (row) =>
      isRecord(row) &&
      'time' in row &&
      ('title' in row || 'safeHtmlItem' in row) &&
      ('safeHtmlItem' in row || 'titleUrl' in row || 'subtitles' in row),
  );
}

export function parseGemini(input: ParserInput): ParserResult | null {
  if (!detectGemini(input)) return null;
  const rows = asArray(parseJson(input.content));
  const events: ParserResult['events'] = [];
  let malformed = 0;

  rows.forEach((row, index) => {
    if (!isRecord(row)) {
      malformed += 1;
      return;
    }
    const timestamp = normalizeTimestamp(row.time);
    if (!timestamp) {
      malformed += 1;
      return;
    }
    const raw = toStringValue(row.title) || stripHtml(toStringValue(row.safeHtmlItem));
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
            url: toStringValue(row.titleUrl),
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
