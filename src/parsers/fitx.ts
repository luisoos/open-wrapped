import type { ParserInput, ParserResult } from '../types/parsing';
import { csvRecords, makeEvent, normalizeTimestamp, toStringValue } from './utils';

const DATE_PATTERN = /(\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{4})/;
const DATE_AT_LINE_START = /^\s*(?:(?:check.?in|visit|besuch)\s*(?:am|on)?\s*:?\s*)?(\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{4})\b/i;
const TIME_PATTERN = /\b(\d{1,2}:\d{2}(?::\d{2})?)\b/g;

function looksLikePdf(bytes: Uint8Array | undefined): boolean {
  if (!bytes || bytes.length < 5) return false;
  return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
}

async function extractPdfText(bytes: Uint8Array): Promise<string> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const document = await pdfjs.getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: true,
    isEvalSupported: false,
  }).promise;
  const pages: string[] = [];
  try {
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(
        content.items
          .map((item) => ('str' in item && typeof item.str === 'string' ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim(),
      );
    }
  } finally {
    await document.destroy();
  }
  return pages.join('\n');
}

function studioFromRemainder(remainder: string): string {
  const cleaned = remainder
    .replace(/[|;,]/g, ' ')
    .replace(/^(check.?in|besuch|visit|training|workout|uhr)\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'FitX Studio';
  if (/^fitx\b/i.test(cleaned)) return cleaned.slice(0, 80);
  return `FitX ${cleaned.slice(0, 70)}`;
}

function eventFromParts(
  dateText: string,
  times: string[],
  studio: string,
  index: number,
): ParserResult['events'][number] | null {
  const startText = times[0] ?? '00:00';
  const endText = times[1];
  const timestamp = normalizeTimestamp(`${dateText} ${startText}`);
  if (!timestamp) return null;
  let durationSec = 3600;
  if (endText) {
    const start = normalizeTimestamp(`${dateText} ${startText}`);
    const end = normalizeTimestamp(`${dateText} ${endText}`);
    if (start && end) {
      const diff = (new Date(end).getTime() - new Date(start).getTime()) / 1000;
      if (diff > 0) durationSec = diff;
    }
  }
  return makeEvent(
    'fitx',
    'fitness',
    timestamp,
    {
      title: studio || 'FitX Studio',
      subtitle: `${Math.round(durationSec / 60)} min workout`,
      durationSec,
      value: 1,
      meta: {
        studio: studio || 'FitX Studio',
        checkIn: true,
        source: 'fitx',
      },
    },
    index,
  );
}

function parseStructuredRows(content: string): ParserResult['events'] | null {
  const records = csvRecords(content);
  if (!records.length) return null;
  const keys = Object.keys(records[0]);
  const hasDate = keys.some((key) => /^(datum|date|check.?in|zeit|time)$/.test(key));
  const hasStudio = keys.some((key) => /studio|standort|location|fitness/.test(key));
  if (!hasDate || !hasStudio) return null;
  const events: ParserResult['events'] = [];
  records.forEach((record, index) => {
    const entry = Object.entries(record).find(([key]) => /^(datum|date|check.?in|zeit|time)$/.test(key));
    const dateText = entry ? entry[1] : '';
    const rawDate = dateText.match(DATE_PATTERN)?.[1];
    if (!rawDate) return;
    const values = Object.values(record);
    const timeValues = values.flatMap((value) => value.match(TIME_PATTERN) ?? []);
    const studioKey = Object.keys(record).find((key) => /studio|standort|location|fitness/.test(key));
    const studio = studioKey ? toStringValue(record[studioKey]).trim() : '';
    if (!studio || /[<>{}]/.test(studio)) return;
    const event = eventFromParts(rawDate, timeValues, studio || 'FitX Studio', index);
    if (event) events.push(event);
  });
  return events;
}

function parseFreeText(content: string, allowEmbeddedDates = false): ParserResult['events'] {
  const events: ParserResult['events'] = [];
  content.split(/\r?\n/).forEach((line, index) => {
    if (/[<>{}]/.test(line)) return;
    const rawDate = (allowEmbeddedDates ? line.match(DATE_PATTERN) : line.match(DATE_AT_LINE_START))?.[1];
    if (!rawDate) return;
    const times = line.match(TIME_PATTERN) ?? [];
    if (!times.length) return;
    const remainder = line.replace(DATE_PATTERN, ' ').replace(TIME_PATTERN, ' ');
    const event = eventFromParts(rawDate, times, studioFromRemainder(remainder), index);
    if (event) events.push(event);
  });
  return events;
}

export function detectFitx(input: ParserInput): boolean {
  const filename = input.filename.toLowerCase();
  if (looksLikePdf(input.bytes) || /fitx/.test(filename)) return true;

  const records = csvRecords(input.content);
  const headers = Object.keys(records[0] ?? {});
  const hasFitxSchema =
    headers.some((key) => /^(datum|date|check.?in|zeit|time)$/.test(key)) &&
    headers.some((key) => /studio|standort|location|fitness/.test(key));
  if (hasFitxSchema) return true;

  if (/\.html?$/i.test(filename) || /^\s*<!doctype html|^\s*<html\b/i.test(input.content)) return false;
  if (/^\s*[\[{]/.test(input.content)) return false;
  return (
    /\bfitx\b/i.test(input.content) &&
    input.content
      .split(/\r?\n/)
      .some((line) => DATE_AT_LINE_START.test(line) && /\b\d{1,2}:\d{2}(?::\d{2})?\b/.test(line))
  );
}

export async function parseFitx(input: ParserInput): Promise<ParserResult | null> {
  if (!detectFitx(input)) return null;
  let content = input.content;
  const isPdf = looksLikePdf(input.bytes);
  if (isPdf && input.bytes) {
    content = await extractPdfText(input.bytes);
    if (!/fitx|check.?in|studio/i.test(content)) return null;
  }
  const events = parseStructuredRows(content) ?? parseFreeText(content, isPdf);
  const warnings: string[] = [];
  if (!events.length) warnings.push('No FitX check-in dates or times were found in this file.');
  return { events, warnings };
}
