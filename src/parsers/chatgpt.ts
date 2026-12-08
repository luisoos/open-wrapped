import type { ParserInput, ParserResult } from '../types/parsing';
import { asArray, countWords, extractEmojis, isRecord, makeEvent, normalizeTimestamp, parseJson, stripHtml, toStringValue } from './utils';

interface MessageCounts {
  prompts: number;
  responses: number;
  words: number;
  promptChars: number;
  responseChars: number;
  emojis: string[];
  lastTimestamp: string | null;
}

function textFromContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!isRecord(content)) return '';
  if (typeof content.text === 'string') return content.text;
  const parts = content.parts;
  if (Array.isArray(parts)) {
    return parts
      .map((part) => {
        if (typeof part === 'string') return part;
        if (isRecord(part)) return toStringValue(part.text ?? part.content);
        return '';
      })
      .filter(Boolean)
      .join(' ');
  }
  return '';
}

function countMapping(mapping: unknown): MessageCounts {
  const counts: MessageCounts = {
    prompts: 0,
    responses: 0,
    words: 0,
    promptChars: 0,
    responseChars: 0,
    emojis: [],
    lastTimestamp: null,
  };
  if (!isRecord(mapping)) return counts;
  for (const node of Object.values(mapping)) {
    if (!isRecord(node)) continue;
    const message = node.message;
    if (!isRecord(message)) continue;
    const author = isRecord(message.author) ? toStringValue(message.author.role) : '';
    if (author !== 'user' && author !== 'assistant') continue;
    const text = stripHtml(textFromContent(message.content));
    if (!text) continue;
    counts.words += countWords(text);
    const chars = text.length;
    const emojis = extractEmojis(text);
    if (author === 'user') {
      counts.prompts += 1;
      counts.promptChars += chars;
    } else {
      counts.responses += 1;
      counts.responseChars += chars;
    }
    counts.emojis.push(...emojis);
    const timestamp = normalizeTimestamp(message.create_time);
    if (timestamp && (!counts.lastTimestamp || timestamp > counts.lastTimestamp)) counts.lastTimestamp = timestamp;
  }
  return counts;
}

export function detectChatgpt(input: ParserInput): boolean {
  const filename = input.filename.toLowerCase();
  if (/conversations|chatgpt|openai/.test(filename)) return true;
  const rows = asArray(parseJson(input.content));
  return rows.some((row) => isRecord(row) && 'mapping' in row && ('create_time' in row || 'title' in row));
}

export function parseChatgpt(input: ParserInput): ParserResult | null {
  if (!detectChatgpt(input)) return null;
  const rows = asArray(parseJson(input.content));
  const events: ParserResult['events'] = [];
  let malformed = 0;

  rows.forEach((row, index) => {
    if (!isRecord(row)) {
      malformed += 1;
      return;
    }
    const counts = countMapping(row.mapping);
    const timestamp = normalizeTimestamp(row.create_time ?? counts.lastTimestamp ?? row.update_time);
    if (!timestamp || (counts.prompts === 0 && counts.responses === 0)) {
      malformed += 1;
      return;
    }
    const title = toStringValue(row.title) || 'Untitled conversation';
    const startedAt = normalizeTimestamp(row.create_time) ?? timestamp;
    const endedAt = counts.lastTimestamp ?? timestamp;
    events.push(
      makeEvent(
        'chatgpt',
        'ai_chat',
        timestamp,
        {
          title,
          subtitle: `${counts.prompts} prompts · ${counts.responses} replies`,
          durationSec: Math.max(0, (new Date(endedAt).getTime() - new Date(startedAt).getTime()) / 1000),
          value: counts.prompts,
          meta: {
            prompts: counts.prompts,
            responses: counts.responses,
            words: counts.words,
            promptChars: counts.promptChars,
            responseChars: counts.responseChars,
            emojis: counts.emojis.join(','),
            conversationId: toStringValue(row.id ?? row.conversation_id),
          },
        },
        index,
      ),
    );
  });

  const warnings: string[] = [];
  if (malformed) warnings.push(`Skipped ${malformed} empty or malformed conversations.`);
  return { events, warnings };
}
