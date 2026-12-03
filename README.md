# local-wrapped

**Your entire digital year, unwrapped — 100% locally in your browser.**

[![Privacy: 100% Client-Side](https://img.shields.io/badge/privacy-100%25%20client--side-brightgreen.svg)](#privacy--architecture)
[![Tests: Vitest](https://img.shields.io/badge/tests-vitest-6da55f.svg)](#development)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-blueviolet.svg)](#contributing--pull-requests)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](#license)

---

## Overview

Most platforms give you isolated year-in-review summaries—or none at all. **local-wrapped** brings your personal data exports together into a single, interactive, Spotify-Wrapped-style story experience without ever uploading a single byte to a server.

Drop your raw GDPR/platform export `.zip`, `.tar.gz`, `.json`, `.csv`, `.txt`, or `.pdf` files into the browser, and `local-wrapped` parses, normalizes, and correlates your year across music, video, AI usage, screen time, fitness, sleep, and coding activity.

No account. No backend. No analytics. No AI calls on your private data.

---

## Privacy & Architecture

Personal logs (chat histories, health metrics, screen time, gym check-ins) are deeply sensitive. `local-wrapped` is built as a pure static web app so you never have to trust a third-party backend or connect OAuth tokens:

* **Zero Backend & Zero Network Requests:** Hosted purely as static files. All archive extraction (`jszip` + `DecompressionStream`), PDF parsing (`pdfjs-dist`), normalization, and aggregation run inside a dedicated Web Worker in browser RAM. A strict Content Security Policy includes `connect-src 'none'`.
* **No AI Required on Your Data:** Insights, streaks, heatmaps, and cross-domain correlations are computed deterministically in TypeScript—no LLM reads your private prompts or health logs.
* **Never Blocks the UI:** Large ZIP/TAR.GZ files are expanded and parsed off the main thread, with file-by-file progress streamed back to the React interface.
* **Unified Event Schema + Adapter Pattern:** Every platform export is mapped to a single normalized `UnifiedEvent` interface via isolated, stateless parser modules in `src/parsers/`.

The CSP in `index.html` locks the app down:

```html
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
worker-src 'self' blob:;
connect-src 'none';
```

---

## Supported Data Sources

| Source | Expected Export File | Extracted Signals |
| :--- | :--- | :--- |
| **Spotify** | `StreamingHistory_music_*.json` / Extended Streaming History | Listening hours, top tracks & artists, peak hours, streaks, listening persona |
| **YouTube** | Google Takeout `watch-history.json` | Watch volume, top channels, peak binge hour, ad filtering |
| **ChatGPT** | OpenAI `conversations.json` | Prompt/response counts, word volume, conversation timing, top topics |
| **Gemini** | Google Takeout `MyActivity.json` (`Meine Aktivitäten`) | Prompt frequency, topics, temporal patterns |
| **Screen Time** | macOS / iOS `knowledgeC.db` CSV export | App usage, Mac vs. iPhone split, top apps, peak attention hour |
| **Amazfit / Zepp** | Zepp GDPR export CSV files (`SPORT`, `SLEEP`, `ACTIVITY`) | Workouts, calories, daily steps, sleep duration and phases |
| **FitX** | Self-service check-in history (`.csv`, `.txt`, `.pdf`) | Gym visit timestamps, studios, workout duration |
| **GitHub** | Account export JSON / REST events JSON | Commits, pull requests, repositories, coding streaks, favorite hours |

Parser fixtures live in [`fixtures/`](./fixtures) and are covered by the Vitest suite.

---

## The Wrapped Experience

The story player runs at `100dvh` with a centered mobile-story card on desktop and a full-bleed layout on phones.

* **Dynamic deck:** Only slides for sources you actually loaded are included, followed by applicable cross-domain correlations and a shareable bento summary card.
* **Directional transitions:** Framer Motion spring choreography, staggered entrances, animated count-ups, and custom CSS bar/circadian charts.
* **Story controls:** Seven-second requestAnimationFrame auto-advance, segmented progress bars, hold-to-pause, pause/play, left/right tap zones, and `ArrowLeft` / `ArrowRight` / `Space` keyboard controls.
* **1-click PNG export:** Every slide can be saved at 2× pixel ratio through `html-to-image`, with navigation controls hidden during capture.
* **Demo mode:** “Try Demo Wrapped” instantly launches a deterministic, full-year 2026 dataset spanning all eight sources—no files required.

---

## Cross-Domain Insights

When compatible sources are loaded, the deterministic analytics engine surfaces patterns single-app recaps cannot see:

* **Gym Days vs. Rest Days:** Compare average Spotify listening time and screen time on FitX/Zepp training days versus rest days.
* **Late-Night AI & Sleep Index:** Compare sleep duration after high-intensity late-night (23:00–05:00) GitHub, AI, and screen activity with calm nights.
* **Builder vs. Consumer Ratio:** Contrast active creation (GitHub commits/PRs + AI sessions) against passive consumption (YouTube + social screen time). Both sides must be present.

---

## Tech Stack

* **Framework:** Vite + React 19 + TypeScript (strict mode)
* **Styling & Motion:** Tailwind CSS + Framer Motion + Lucide React
* **In-Browser Processing:** Web Workers + `jszip` + `DecompressionStream` + `pdfjs-dist`
* **Export:** `html-to-image` (2× PNG slide export)
* **Testing:** Vitest (parser, archive, analytics, correlation, and demo-dataset coverage)

---

## Development

Requires Node.js 20+ and pnpm.

```bash
pnpm install
pnpm dev
```

Verification:

```bash
pnpm exec tsc --noEmit
pnpm test -- --run
pnpm build
```

The production build is emitted to `dist/` and contains only static assets.

---

## Contributing & Pull Requests

**Extensions and new platform parsers are warmly welcomed as Pull Requests!**

Because `local-wrapped` uses a strict adapter pattern, adding support for a new service (such as **Apple Health**, **Strava**, **Steam**, **Letterboxd**, **WhatsApp**, **Netflix**, or **Goodreads**) requires zero changes to the UI or analytics core.

### How to Add a New Platform Adapter

1. **Add an anonymized fixture:** Place a small, synthetic 5–10 line sample export file in `fixtures/` (never commit real personal data).
2. **Create a parser module:** Add `src/parsers/<platform>.ts` exporting a `detect` function plus a `parse` function, then register the adapter in `src/parsers/registry.ts`.
3. **Add unit tests:** Verify parsing and edge cases in `tests/parsers.test.ts`, and make sure all three verification commands pass.
4. **Open a PR:** Briefly describe the export format and how users can download it from the platform.

Ideas for PRs beyond new parsers—such as new correlation cards, custom slide themes, or accessibility improvements—are equally welcome.

---

## License

MIT
