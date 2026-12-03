# local-wrapped

**Your entire digital year, unwrapped — 100% locally in your browser.**

[![Status: Work in Progress](https://img.shields.io/badge/status-work%20in%20progress-yellow.svg)](#roadmap)
[![Privacy: 100% Client-Side](https://img.shields.io/badge/privacy-100%25%20client--side-brightgreen.svg)](#privacy--architecture)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-blueviolet.svg)](#contributing--pull-requests)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](#license)

> **🚧 Early Development:** This repository is currently being scaffolded. Core architecture, data schemas, and initial parsers are actively under construction.

---

## Overview

Most platforms give you isolated year-in-review summaries—or none at all. **local-wrapped** brings your personal data exports together into a single, interactive, Spotify-Wrapped-style story experience without ever uploading a single byte to a server.

Drop your raw GDPR/platform export `.zip`, `.json`, or `.csv` files into the browser, and `local-wrapped` parses, normalizes, and correlates your year across music, video, AI usage, screen time, fitness, and coding activity.

---

## Privacy & Architecture

Personal logs (chat histories, health metrics, screen time, gym check-ins) are deeply sensitive. `local-wrapped` is built as a pure static web app so you never have to trust a third-party backend or connect OAuth tokens:

* **Zero Backend & Zero Network Requests:** Hosted purely as static files. All ZIP extraction (`jszip`), parsing, and aggregation run inside local Web Workers in your browser's RAM—enforced via a strict Content Security Policy (`connect-src 'none'`). Works even if you turn off your Wi-Fi after loading the page.
* **No AI Required on Your Data:** Insights, streaks, heatmaps, and cross-domain correlations are computed deterministically in TypeScript—no LLM reads your private prompts or health logs.
* **Unified Event Schema + Adapter Pattern:** Every platform export is mapped to a single normalized `UnifiedEvent` interface via isolated, stateless parser modules (`src/parsers/`).

---

## Planned Data Sources (V1)

| Source | Expected Export File | Extracted Signals |
| :--- | :--- | :--- |
| **Spotify** | `StreamingHistory_music_*.json` / Extended History | Listening hours, top tracks & artists, peak hours, streaks |
| **YouTube** | Google Takeout `watch-history.json` | Watch volume, top channels, binge sessions |
| **ChatGPT** | OpenAI `conversations.json` | Prompt count, word volume, peak coding/research hours |
| **Gemini** | Google Takeout `MyActivity.json` (`Meine Aktivitäten`) | AI interaction frequency and temporal patterns |
| **Screen Time** | macOS / iOS `knowledgeC.db` CSV export | App usage duration, Mac vs. iPhone split, daily pickups |
| **Amazfit / Zepp** | Zepp GDPR export CSVs | Sleep duration, daily steps, workout sessions |
| **FitX** | Self-service check-in history export | Gym visit count, favorite training days & times |
| **GitHub** | Account export JSON / REST events JSON | Commits, pull requests, repositories, coding streaks, favorite hours |

---

## Cross-Domain Insights

When two or more data sources are loaded, the analytics engine surfaces patterns single-app recaps cannot see:

* **Gym Days vs. Rest Days:** Compare your average Spotify listening time and Screen Time on workout days versus non-workout days.
* **Late-Night AI & Sleep Index:** See how late-night (23:00–04:00) ChatGPT/Gemini and screen sessions correlate with next-day sleep duration.
* **Builder vs. Consumer Ratio:** Contrast active creation (GitHub commits/PRs + AI sessions) against passive consumption (YouTube + social screen time).

---

## Tech Stack

* **Framework:** Vite + React + TypeScript (strict mode)
* **Styling & Motion:** Tailwind CSS + Framer Motion
* **In-Browser Processing:** Web Workers + `jszip`
* **Export:** `html-to-image` (1-click PNG slide export)
* **Testing:** Vitest (with anonymized sample fixtures)

---

## Roadmap

- [ ] Scaffold Vite + React + TypeScript + Tailwind + Framer Motion + Vitest project
- [ ] Define `UnifiedEvent` schema and Web Worker `.zip` / multi-file router
- [ ] Implement V1 parsers (`spotify`, `youtube`, `chatgpt`, `gemini`, `screentime`, `zepp`, `fitx`, `github`) with unit tests
- [ ] Build deterministic analytics & cross-domain correlation engine
- [ ] Build animated Wrapped story player with keyboard/tap/hold navigation and 1-click PNG export
- [ ] Add one-click **"Try Demo Wrapped"** mode with rich synthetic multi-source data

---

## Contributing & Pull Requests

**Extensions and new platform parsers are warmly welcomed as Pull Requests!**

Because `local-wrapped` uses a strict adapter pattern, adding support for a new service (such as **Apple Health**, **Strava**, **Steam**, **Letterboxd**, **WhatsApp**, **Netflix**, or **Goodreads**) requires zero changes to the UI or analytics core.

### How to Add a New Platform Adapter

1. **Add an anonymized fixture:** Place a small, synthetic 5–10 line sample export file in `fixtures/` (never commit real personal data).
2. **Create a parser module:** Add `src/parsers/<platform>.ts` exporting a pure function `(content: string, filename: string) => UnifiedEvent[]` and register its file-signature matcher in `src/parsers/registry.ts`.
3. **Add unit tests:** Verify parsing and edge cases in `tests/parsers.test.ts` and make sure `npm test` and `npm run build` pass.
4. **Open a PR:** Briefly describe the export format and how users can download it from the platform.

Ideas for PRs beyond new parsers—such as new cross-domain correlation cards, custom slide themes, or accessibility improvements—are equally welcome.

---

## License

MIT
