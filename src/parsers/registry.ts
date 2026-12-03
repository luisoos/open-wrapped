import type { ParserAdapter, ParserInput, ParsedFile } from '../types/parsing';
import { detectChatgpt, parseChatgpt } from './chatgpt';
import { detectFitx, parseFitx } from './fitx';
import { detectGemini, parseGemini } from './gemini';
import { detectGithub, parseGithub } from './github';
import { detectScreentime, parseScreentime } from './screentime';
import { detectSpotify, parseSpotify } from './spotify';
import { detectYoutube, parseYoutube } from './youtube';
import { detectZepp, parseZepp } from './zepp';

/** Detection order matters: takeout formats are checked before generic filename rules. */
export const parserRegistry: ParserAdapter[] = [
  { source: 'fitx', name: 'FitX check-ins', detect: detectFitx, parse: parseFitx },
  { source: 'screentime', name: 'Screen Time', detect: detectScreentime, parse: parseScreentime },
  { source: 'spotify', name: 'Spotify', detect: detectSpotify, parse: parseSpotify },
  { source: 'youtube', name: 'YouTube', detect: detectYoutube, parse: parseYoutube },
  { source: 'chatgpt', name: 'ChatGPT', detect: detectChatgpt, parse: parseChatgpt },
  { source: 'gemini', name: 'Gemini', detect: detectGemini, parse: parseGemini },
  { source: 'zepp', name: 'Amazfit / Zepp', detect: detectZepp, parse: parseZepp },
  { source: 'github', name: 'GitHub', detect: detectGithub, parse: parseGithub },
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
