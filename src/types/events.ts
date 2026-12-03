export type SourceType =
  | 'spotify'
  | 'youtube'
  | 'chatgpt'
  | 'gemini'
  | 'screentime'
  | 'zepp'
  | 'fitx'
  | 'github';

export type EventCategory =
  | 'music'
  | 'video'
  | 'ai_chat'
  | 'screentime'
  | 'fitness'
  | 'sleep'
  | 'coding';

export interface UnifiedEvent {
  id: string;
  source: SourceType;
  timestamp: string;
  durationSec?: number;
  category: EventCategory;
  title: string;
  subtitle?: string;
  value?: number;
  meta?: Record<string, string | number | boolean>;
}

export interface ParseFileResult {
  filename: string;
  source: SourceType | 'unknown';
  eventCount: number;
  warnings: string[];
}
