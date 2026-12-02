# Project: local-wrapped

Build a complete, production-grade, 100% client-side, privacy-first open-source web application that transforms personal data exports from multiple platforms into an animated, Spotify-Wrapped-style year-in-review story experience.

Work **autonomously from start to finish**. Do not pause to ask questions. Make decisive, high-craft engineering and design choices, verify every step with tests and builds, and fix all errors before concluding.

---

## 1. Non-Negotiable Constraints
1. **Zero Backend & Zero Network Requests:** Pure static Single-Page Application (SPA). No server endpoints, no external API calls, no analytics/telemetry, no external font CDNs that leak IPs (use system/local modern geometric font stacks). Include `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'none';">` in `index.html`.
2. **Tech Stack:** Vite + React 19 + TypeScript (`strict: true`) + Tailwind CSS + Framer Motion + Lucide React + `jszip` + `html-to-image` + Vitest.
3. **Zero UI Freeze on Large Files:** All `.zip` extraction and file parsing must execute inside a dedicated Web Worker (`src/workers/parser.worker.ts`) with real-time progress updates sent back to the React UI.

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
  | 'calendar';

export type EventCategory =
  | 'music'
  | 'video'
  | 'ai_chat'
  | 'screentime'
  | 'fitness'
  | 'sleep'
  | 'calendar';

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

```

---

## 3. Modular Adapter Pattern (`src/parsers/`)

Build isolated, pure, resilient parser modules registered via `src/parsers/registry.ts`. Each parser must auto-detect its format from filename and content structure, gracefully skip malformed rows without crashing, and support multi-file uploads or full `.zip` archives:

1. **`spotify.ts`**:
- Support standard `StreamingHistory_music_*.json` (`endTime`, `msPlayed`, `trackName`, `artistName`) AND Extended Streaming History (`ts`, `ms_played`, `master_metadata_track_name`, `master_metadata_album_artist_name`).
- Ignore short skips (`durationSec < 30`).


2. **`youtube.ts`**:
- Google Takeout `watch-history.json` (`title`, `subtitles[0].name`, `time`). Strip `"Watched "` / `"Angesehen: "` prefixes from titles and ignore ad entries (`details` containing `"From Google Ads"`).


3. **`chatgpt.ts`**:
- OpenAI `conversations.json` (`title`, `create_time`, `mapping` tree). Traverse `mapping` nodes to count user prompts, assistant responses, and total word volume per conversation.


4. **`gemini.ts`**:
- Google Takeout Gemini `MyActivity.json` / `Meine Aktivitäten.json` (`title`, `time`, `safeHtmlItem`). Clean prompt prefixes cleanly.


5. **`screentime.ts`**:
- CSV exported from macOS/iOS `knowledgeC.db` (`start_time,end_time,duration_sec,app_bundle_id,device_id`).
- Include a comprehensive bundle-ID-to-human-name dictionary (`com.apple.Safari` -> `Safari`, `com.microsoft.VSCode` -> `VS Code`, `com.spotify.client` -> `Spotify`, `com.tinyspeck.slackmacgap` -> `Slack`, `com.apple.MobileSMS` -> `Messages`, `com.burbn.instagram` -> `Instagram`, `com.google.ios.youtube` -> `YouTube`, etc., with a clean fallback formatter for unknown bundle IDs).
- Distinguish `Mac` (empty `device_id`) vs. `iPhone` (non-empty `device_id`).


6. **`zepp.ts`**:
- Amazfit / Zepp GDPR CSV exports (`SPORT`, `SLEEP`, `ACTIVITY`). Extract workout type/duration/calories, sleep duration (in seconds), and daily step counts.


7. **`fitx.ts`**:
- FitX check-in history export (support CSV, text, or extracted PDF text lines with dates/timestamps and studio names). Default workout duration to `3600` seconds if only check-in time is present.


8. **`calendar.ts`**:
- Standard RFC 5545 `.ics` files (`BEGIN:VEVENT`, `DTSTART`, `DTEND`, `SUMMARY`). Handle both `YYYYMMDDTHHMMSSZ` and `TZID` formats cleanly.

---

## 4. Deterministic Analytics & Correlation Engine (`src/analytics/engine.ts`)

Compute rich statistics purely in TypeScript (zero LLM calls):

- **Global Overview:** Total tracked hours, total events, active days count, most active month, 24-hour circadian activity heatmap (`0..23`), and weekday distribution (`Mon..Sun`).
- **Per-Source Deep Stats:**
- *Spotify:* Total listening hours, Top 5 Artists, Top 5 Tracks, longest daily listening streak, "Audio Aura" / peak listening time persona (e.g., *Late-Night Audiophile*, *Morning Commuter*).
- *YouTube:* Total videos watched, Top 5 Channels, peak binge hour.
- *ChatGPT & Gemini:* Combined AI prompt count, total words exchanged, peak coding/research hour, AI persona badge.
- *Screen Time:* Total screen hours, Mac vs. iPhone percentage split, Top 5 Apps by hours.
- *Fitness & Sleep (FitX + Zepp):* Total gym visits / workouts, favorite training weekday & time, total steps, average nightly sleep hours.
- *Calendar:* Total scheduled hours, busiest month, meeting/event count.


- **Cross-Domain Correlations** (computed dynamically whenever matching source pairs are loaded):
- *Gym Days vs. Rest Days:* Compare average Spotify minutes and Screen Time on workout days vs. non-workout days.
- *Late-Night AI & Screen vs. Sleep:* Compare average Zepp sleep duration after nights with high late-night (23:00–04:00) AI/Screen usage vs. calm nights.
- *Deep Focus vs. Consumption Ratio:* Contrast Calendar + coding/AI hours against YouTube + social screen hours.

---

## 5. Visual Design & Framer Motion Story Experience

Design the UI with an **editorial, high-contrast Spotify Wrapped / Apple Music Replay aesthetic** (dark-mode first `#09090B`, vibrant mesh/aurora background gradients unique to each slide theme, bold tight-tracked display typography, tactile glass cards):

1. **Landing & Dropzone View (`src/components/DropzoneLanding.tsx`):**
- Hero headline, live **Privacy Guarantee Badge** (`0 Bytes Uploaded • Offline Web Worker • CSP Locked`), interactive multi-file / `.zip` drag-and-drop zone with file-by-file parsing status pills, and a prominent **"Try Demo Wrapped"** button.
- **Synthetic Demo Dataset (`src/data/demoDataset.ts`):** Generate a realistic, coherent full-year dataset spanning all 8 sources (plus parse any real sample files present in `fixtures/`) so clicking **"Try Demo Wrapped"** immediately launches the complete story experience with rich cross-domain insights.
- Collapsible "How to export your data" quick-guide modal/drawer listing export paths for all 8 platforms.


2. **Wrapped Story Player (`src/components/WrappedPlayer.tsx`):**
- Full-viewport (`100dvh`) responsive story container (centered `9:16` / `4:5` mobile-story card frame on desktop with ambient blurred background glow, full-bleed on mobile).
- **Top Segmented Story Progress Bars** with smooth `requestAnimationFrame` auto-advance (7s per slide), pause while holding pointer/mouse down (`onPointerDown` / `onPointerUp`) or toggling Pause, and left/right tap zones + `ArrowLeft` / `ArrowRight` / `Space` keyboard controls.
- **Framer Motion Choreography:**
- `AnimatePresence` directional slide transitions (`x` + scale + opacity).
- Staggered spring entrances (`staggerChildren`) for headlines, badges, and ranked Top-5 lists.
- Smooth animated count-up numbers (`useMotionValue` + `useTransform` / `animate`) for big hero metrics (hours, tracks, prompts, gym visits).
- Animated custom SVG/CSS bar charts and 24-hour circadian activity rings/bars.


- **Dynamic Slide Deck:** Only include slides for uploaded sources, followed by Cross-Domain Correlation slides (if at least 2 compatible sources exist), and ending with a dense, shareable **"2026 Year in Review Bento Summary Card"**.
- **1-Click PNG Export:** Every slide includes a "Save PNG" button using `html-to-image` (`toPng` at `2x` pixel ratio) that cleanly hides interactive navigation buttons during capture.

---

## 6. Autonomous Execution & Verification Checklist

1. Initialize the Vite + React + TypeScript project cleanly in the current directory (preserving `README.md`, `AGENTS.md`, `.gitignore`, and any existing files in `fixtures/`).
2. Implement `src/types/events.ts`, all 8 parsers in `src/parsers/`, `src/workers/parser.worker.ts`, `src/analytics/engine.ts`, and `src/data/demoDataset.ts`.
3. Write comprehensive Vitest unit tests in `tests/parsers.test.ts` and `tests/analytics.test.ts` testing every parser (including any files in `fixtures/`), ZIP extraction logic, and cross-domain correlation math.
4. Build `DropzoneLanding.tsx` and `WrappedPlayer.tsx` with polished Framer Motion animations and PNG export.
5. Run `npx tsc --noEmit`, `npm test -- --run`, and `npm run build`. Fix any TypeScript, lint, test, or bundler issues until all three exit with code `0`.
