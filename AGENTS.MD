# Project: local-wrapped

Build a complete, production-grade, 100% client-side, privacy-first open-source web application that transforms personal data exports from multiple platforms into an animated, Spotify-Wrapped-style year-in-review story experience.

Work **autonomously from start to finish**. Do not pause to ask questions. Make decisive, high-craft engineering and design choices, verify every step with tests and builds, and fix all errors before concluding.

---## 1. Non-Negotiable Constraints1. **Zero Backend & Zero Network Requests:** Pure static Single-Page Application (SPA). No server endpoints, no external API calls, no analytics/telemetry, no external font CDNs that leak IPs (use system/local modern geometric font stacks). Include `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'none';">` in `index.html`.2. **Tech Stack:** Vite + React 19 + TypeScript (`strict: true`) + Tailwind CSS + Framer Motion + Lucide React + `jszip` + `pdfjs-dist` (for client-side PDF parsing such as FitX check-in PDFs) + `html-to-image` + Vitest.3. **Zero UI Freeze on Large Files:** All `.zip` / `.tar.gz` extraction and file parsing must execute inside a dedicated Web Worker (`src/workers/parser.worker.ts`) with real-time progress updates sent back to the React UI.4. **Fixtures-First Ground Truth:** Before writing any parser, inspect all existing files inside `./fixtures/` first so your column headers, delimiters, date formats, and schemas match the real user export structures 100%.

---## 2. Core Data Model (`src/types/events.ts`)

Normalize all parsed records into a unified event stream:```ts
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
3. Modular Adapter Pattern (src/parsers/)
Build isolated, pure, resilient parser modules registered via src/parsers/registry.ts. Each parser must auto-detect its format from filename and content structure, gracefully skip malformed rows without crashing, and support multi-file uploads or full .zip archives:

1. spotify.ts:
  - Support standard StreamingHistory_music_*.json (endTime, msPlayed, trackName, artistName) AND Extended Streaming History (ts, ms_played, master_metadata_track_name, master_metadata_album_artist_name).
  - Ignore short skips (durationSec < 30).
2. youtube.ts:
  - Google Takeout watch-history.json (title, subtitles[0].name, time). Strip "Watched " / "Angesehen: " prefixes from titles and ignore ad entries (details containing "From Google Ads").
3. chatgpt.ts:
  - OpenAI conversations.json (title, create_time, mapping tree). Traverse mapping nodes to count user prompts, assistant responses, and total word volume per conversation.
4. gemini.ts:
  - Google Takeout Gemini MyActivity.json / Meine Aktivitäten.json (title, time, safeHtmlItem). Clean prompt prefixes cleanly.
5. screentime.ts:
  - Match the exact CSV schema in ./fixtures/screentime* (start_time,end_time,duration_sec,app_bundle_id,device_id).
  - Include a comprehensive bundle-ID-to-human-name dictionary (com.apple.Safari -> Safari, com.microsoft.VSCode -> VS Code, com.spotify.client -> Spotify, com.tinyspeck.slackmacgap -> Slack, com.apple.MobileSMS -> Messages, com.burbn.instagram -> Instagram, com.google.ios.youtube -> YouTube, etc., with a clean fallback formatter for unknown bundle IDs).
  - Distinguish Mac (empty device_id) vs. iPhone (non-empty device_id).
6. zepp.ts:
  - Amazfit / Zepp GDPR CSV exports (SPORT, SLEEP, ACTIVITY). Extract workout type/duration/calories, sleep duration (in seconds), and daily step counts.
7. fitx.ts:
  - Match any schema in ./fixtures/fitx* AND support raw FitX self-service check-in history exports (both .csv/.txt and extracted text from .pdf files via pdfjs-dist). Extract gym visit timestamps and studio names; default workout duration to 3600 seconds when only check-in time is recorded.
8. github.ts:
  - Support both GitHub Account Export JSONs (repositories_*.json, pull_requests_*.json, issue_events_*.json, commit_comments_*.json) AND GitHub REST Events JSON (PushEvent, PullRequestEvent, CreateEvent, IssuesEvent with created_at, repo.name, commit counts). Extract repositories worked on, commit/PR counts, and coding timestamps.
4. Deterministic Analytics & Correlation Engine (src/analytics/engine.ts)
Compute rich statistics purely in TypeScript (zero LLM calls):

- Global Overview: Total tracked hours, total events, active days count, most active month, 24-hour circadian activity heatmap (0..23), and weekday distribution (Mon..Sun).
- Per-Source Deep Stats:
  - Spotify: Total listening hours, Top 5 Artists, Top 5 Tracks, longest daily listening streak, listening time persona (e.g., Late-Night Audiophile, Morning Commuter).
  - YouTube: Total videos watched, Top 5 Channels, peak binge hour.
  - ChatGPT & Gemini: Combined AI prompt count, total words exchanged, peak coding/research hour, AI persona badge.
  - GitHub: Total commits/PRs/events, Top 5 Repositories, longest daily coding streak, favorite coding hour & weekday.
  - Screen Time: Total screen hours, Mac vs. iPhone percentage split, Top 5 Apps by hours.
  - Fitness & Sleep (FitX + Zepp): Total gym visits / workouts, favorite training weekday & time, total steps, average nightly sleep hours.
- Cross-Domain Correlations (computed dynamically whenever matching source pairs are loaded):
  - Gym Days vs. Rest Days: Compare average Spotify listening minutes and Screen Time on FitX/Zepp workout days vs. rest days.
  - Late-Night Coding & AI vs. Sleep: Compare average Zepp sleep duration after nights with high late-night (23:00–04:00) GitHub commits + ChatGPT/Gemini + Screen Time vs. calm nights.
  - Builder vs. Consumer Ratio: Contrast active creation (GitHub commits/PRs + ChatGPT/Gemini sessions) against passive consumption (YouTube + social Screen Time).
5. Visual Design & Framer Motion Story Experience
Design the UI with an editorial, high-contrast Spotify Wrapped / Apple Music Replay aesthetic (dark-mode first #09090B, vibrant mesh/aurora background gradients unique to each slide theme, bold tight-tracked display typography, tactile glass cards):

1. Landing & Dropzone View (src/components/DropzoneLanding.tsx):
  - Hero headline, live Privacy Guarantee Badge (0 Bytes Uploaded • Offline Web Worker • CSP Locked), interactive multi-file / .zip drag-and-drop zone with file-by-file parsing status pills, and a prominent "Try Demo Wrapped" button.
  - Synthetic Demo Dataset (src/data/demoDataset.ts): Generate a realistic, coherent full-year dataset spanning all 8 sources (spotify, youtube, chatgpt, gemini, screentime, zepp, fitx, github) so clicking "Try Demo Wrapped" immediately launches the complete story experience with rich cross-domain insights.
  - Collapsible "How to export your data" quick-guide modal/drawer listing export paths for all 8 platforms.
2. Wrapped Story Player (src/components/WrappedPlayer.tsx):
  - Full-viewport (100dvh) responsive story container (centered 9:16 / 4:5 mobile-story card frame on desktop with ambient blurred background glow, full-bleed on mobile).
  - Top Segmented Story Progress Bars with smooth requestAnimationFrame auto-advance (7s per slide), pause while holding pointer/mouse down (onPointerDown / onPointerUp) or toggling Pause, and left/right tap zones + ArrowLeft / ArrowRight / Space keyboard controls.
  - Framer Motion Choreography:
    - AnimatePresence directional slide transitions (x + scale + opacity).
    - Staggered spring entrances (staggerChildren) for headlines, badges, and ranked Top-5 lists.
    - Smooth animated count-up numbers (useMotionValue + useTransform / animate) for big hero metrics (hours, tracks, prompts, commits, gym visits).
    - Animated custom SVG/CSS bar charts and 24-hour circadian activity bars.
  - Dynamic Slide Deck: Only include slides for uploaded sources, followed by Cross-Domain Correlation slides (if at least 2 compatible sources exist), and ending with a dense, shareable "2026 Year in Review Bento Summary Card".
  - 1-Click PNG Export: Every slide includes a "Save PNG" button using html-to-image (toPng at 2x pixel ratio) that cleanly hides interactive navigation buttons during capture.
6. Strict Privacy Sandbox & Git Checkpoints
- Workspace Boundary: NEVER read, list, or access any files or directories outside the current repository root (./). Do NOT inspect ~/Downloads, ~/Desktop, ~/Documents, ~/screentime-export, or ~/private-exports. Only use files inside ./fixtures/ as sample data.
- Automated Git Checkpoints: Initialize a git repository (git init) if none exists. After completing each major milestone (1. Project Scaffold, 2. Parsers + Passing Parser Tests, 3. Analytics Engine + Tests, 4. WrappedPlayer UI + Animations, 5. Final Green Production Build), create a clean git commit (git add -A && git commit -m "chore: checkpoint <milestone>") so progress is safely persisted at every stage.
- Feature Git Workflow: After each completed feature, run `pnpm test -- --run` before committing. Commit only the tested feature changes, then push the commit to the configured SSH remote. A pre-commit hook in `.githooks/` enforces the test run.
7. Autonomous Execution & Verification Checklist
1. Inspect ./fixtures/* first to see all real sample schemas already placed in the repo.
2. Initialize the Vite + React + TypeScript project cleanly in the current directory (preserving README.md, AGENTS.md, .gitignore, and fixtures/). Commit checkpoint 1.
3. Implement src/types/events.ts, all 8 parsers in src/parsers/ (spotify, youtube, chatgpt, gemini, screentime, zepp, fitx, github), src/workers/parser.worker.ts, src/analytics/engine.ts, and src/data/demoDataset.ts.
4. Write comprehensive Vitest unit tests in tests/parsers.test.ts and tests/analytics.test.ts testing every parser (including every file in ./fixtures/), ZIP extraction, and cross-domain correlation math. Commit checkpoint 2 & 3.
5. Build DropzoneLanding.tsx and WrappedPlayer.tsx with polished Framer Motion animations and PNG export. Commit checkpoint 4.
6. Run pnpm exec tsc --noEmit, pnpm test -- --run, and pnpm build. Fix any TypeScript, lint, test, or bundler issues until all three exit with code 0, then commit checkpoint 5.

*(Vergiss nicht, in deiner `README.md` in der Tabelle noch `Calendar` durch `GitHub` zu ersetzen, damit Doku und Code zusammenpassen.)*

---

### 3. Der Kickoff-Prompt für OpenCode (für heute Nacht)

Starte `opencode` in `~/projects/local-wrapped` und füge genau diesen Prompt ein:

```text
Read AGENTS.md completely and inspect all files currently in `./fixtures/` first. Then build the entire `local-wrapped` project from start to finish in one continuous autonomous run.

CRITICAL EXECUTION RULES:
- Strictly obey the Workspace Boundary in Section 6: NEVER access any path outside `./`.
- DO NOT stop between phases, DO NOT ask for confirmation, and DO NOT summarize partial progress while tasks remain unfinished.
- DO NOT leave `TODO` comments, stub functions, or placeholder UI components anywhere. Every parser (spotify, youtube, chatgpt, gemini, screentime, zepp, fitx, github), correlation metric, Framer Motion animation, and PNG export must be fully implemented and working.
- Create git checkpoint commits after each milestone as specified in Section 6.
- Run `pnpm exec tsc --noEmit`, `pnpm test -- --run`, and `pnpm build`. Inspect every warning or error, fix the root cause, and re-run all three commands until every single one exits with code 0.

Begin immediately by reading `AGENTS.md` and listing `./fixtures/`.
