import type { SourceType, UnifiedEvent } from './events';

export interface ParserInput {
  filename: string;
  content: string;
  bytes?: Uint8Array;
}

export interface ParserResult {
  events: UnifiedEvent[];
  warnings: string[];
}

export type ParserFunction = (input: ParserInput) => ParserResult | null | Promise<ParserResult | null>;

export interface ParserAdapter {
  source: SourceType;
  name: string;
  detect: (input: ParserInput) => boolean;
  parse: ParserFunction;
}

export interface ParsedFile extends ParseFileResultLike {
  events: UnifiedEvent[];
}

export interface ParseFileResultLike {
  filename: string;
  source: SourceType | 'unknown';
  eventCount: number;
  warnings: string[];
}
