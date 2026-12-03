import type { ParserAdapter, ParserInput, ParsedFile } from '../types/parsing';
import { parseChatgpt } from './chatgpt';
import { parseFitx } from './fitx';
import { parseGemini } from './gemini';
import { parseGithub } from './github';
import { parseScreentime } from './screentime';
import { parseSpotify } from './spotify';
import { parseYoutube } from './youtube';
import { parseZepp } from './zepp';

/** Detection order matters: takeout formats are checked before generic filename rules. */
export const parserRegistry: ParserAdapter[] = [
  { source: 'fitx', name: 'FitX check-ins', detect: (input) => /fitx/i.test(input.filename) || input.bytes?.[0] === 0x25, parse: parseFitx },
  { source: 'screentime', name: 'Screen Time', detect: (input) => /screentime|screen.?time/.test(input.filename) || /start_time/i.test(input.content), parse: parseScreentime },
  { source: 'spotify', name: 'Spotify', detect: (input) => /streaminghistory|spotify/i.test(input.filename), parse: parseSpotify },
  { source: 'youtube', name: 'YouTube', detect: (input) => /watch-history|watch_history/i.test(input.filename), parse: parseYoutube },
  { source: 'chatgpt', name: 'ChatGPT', detect: (input) => /conversations\.json|chatgpt|openai/i.test(input.filename), parse: parseChatgpt },
  { source: 'gemini', name: 'Gemini', detect: (input) => /myactivity|meine.?aktivit|gemini/i.test(input.filename), parse: parseGemini },
  { source: 'zepp', name: 'Amazfit / Zepp', detect: (input) => /amazfit|zepp/i.test(input.filename), parse: parseZepp },
  { source: 'github', name: 'GitHub', detect: (input) => /github/i.test(input.filename), parse: parseGithub },
];

export function registryCandidates(input: ParserInput): ParserAdapter[] {
  const candidates = parserRegistry.filter((adapter) => adapter.detect(input));
  const contentCandidates = parserRegistry.filter((adapter) => !candidates.includes(adapter) && adapter.detect({ ...input, filename: '' }));
  return [...candidates, ...contentCandidates];
}

export async function parseInput(input: ParserInput): Promise<ParsedFile> {
  const warnings: string[] = [];
  for (const adapter of registryCandidates(input)) {
    try {
      const result = await adapter.parse(input);
      if (result) {
        return {
          filename: input.filename,
          source: adapter.source,
          eventCount: result.events.length,
          warnings: [...warnings, ...result.warnings],
          events: result.events,
        };
      }
    } catch (error) {
      warnings.push(`${adapter.name} parser failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return {
    filename: input.filename,
    source: 'unknown',
    eventCount: 0,
    warnings: [...warnings, 'No matching parser found for this file.'],
    events: [],
  };
}
