import type { UnifiedEvent, ParseFileResult } from '../types/events';

export interface WorkerFile {
  name: string;
  content: string;
  bytes?: Uint8Array;
}

export interface ParseProgress {
  phase: 'reading' | 'extracting' | 'parsing' | 'done';
  percent: number;
  currentFile?: string;
  message?: string;
}

export type WorkerRequest = { type: 'parse'; files: WorkerFile[] };

export type WorkerResponse =
  | { type: 'progress'; progress: ParseProgress }
  | { type: 'done'; events: UnifiedEvent[]; results: ParseFileResult[] }
  | { type: 'error'; message: string };
