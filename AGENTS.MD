# Project: local-wrapped

Build a complete, production-grade, 100% client-side, privacy-first open-source web application that transforms personal data exports from multiple platforms into an animated, Spotify-Wrapped-style year-in-review story experience.

Work **autonomously from start to finish**. Do not pause to ask questions. Make decisive, high-craft engineering and design choices, verify every step with tests and builds, and fix all errors before concluding.

---

## 1. Non-Negotiable Constraints
1. **Zero Backend & Zero Network Requests:** Pure static Single-Page Application (SPA). No server endpoints, no external API calls, no analytics/telemetry, no external font CDNs that leak IPs (use system/local modern geometric font stacks). Include `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'none';">` in `index.html`.
2. **Tech Stack:** Vite + React 19 + TypeScript (`strict: true`) + Tailwind CSS + Framer Motion + Lucide React + `jszip` + `pdfjs-dist` (for client-side PDF parsing such as FitX check-in PDFs) + `html-to-image` + Vitest.
3. **Zero UI Freeze on Large Files:** All `.zip` / `.tar.gz` extraction and file parsing must execute inside a dedicated Web Worker (`src/workers/parser.worker.ts`) with real-time progress updates sent back to the React UI.
4. **Fixtures-First Ground Truth:** Before writing any parser, inspect all existing files inside `./fixtures/` first so your column headers, delimiters, date formats, and schemas match the real user export structures 100%.

---

## 2. Core Data Model (`src/types/events.ts`)

Normalize all parsed records into a unified event stream:

```ts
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
  timestamp: string; // Valid ISO 8601 string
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
