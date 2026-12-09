# local-wrapped

**Your year across every app, computed locally — a private, Spotify-Wrapped-style story built from your own data exports.**

[![Live Demo](https://img.shields.io/badge/live_demo-open_wrapped-4ADE80?style=flat-square)](https://luisoos.github.io/open-wrapped/)
[![Deploy](https://github.com/luisoos/open-wrapped/actions/workflows/deploy.yml/badge.svg)](https://github.com/luisoos/open-wrapped/actions/workflows/deploy.yml)
[![Privacy](https://img.shields.io/badge/privacy-100%25_client--side-67E8F9?style=flat-square)](#privacy-architecture)
[![Tests](https://img.shields.io/badge/tests-vitest-6DA55F?style=flat-square)](#local-development)
[![License](https://img.shields.io/badge/license-MIT-A1A1AA?style=flat-square)](#license)

Drop raw exports from Spotify, YouTube, ChatGPT, Gemini, Screen Time, Zepp/Amazfit, FitX and GitHub. `local-wrapped` normalizes them into one event stream, computes deterministic analytics and cross-domain correlations, then plays the result as an animated story you can export as PNG.

No account. No backend. No upload. No network requests.

---

## Preview

| Wrapped story | Source analytics | Cross-domain insights | Year in review |
| :---: | :---: | :---: | :---: |
| <img src="public/screenshots/preview-01.png" width="260" alt="local-wrapped story slide" /> | <img src="public/screenshots/preview-02.png" width="260" alt="local-wrapped source analytics slide" /> | <img src="public/screenshots/preview-04.png" width="260" alt="local-wrapped cross-domain insights slide" /> | <img src="public/screenshots/preview-03.png" width="260" alt="local-wrapped year in review card" /> |

All previews are standardized to a 9:16 aspect ratio at 900 × 1600 px.

---

## Supported Sources & Export Formats

| Source | Expected export | Extracted metrics |
| :--- | :--- | :--- |
| **Spotify** | `StreamingHistory_music_*.json` or Extended Streaming History JSON | Listening hours, top artists and tracks, longest streak, peak hour, listening persona |
| **YouTube** | Google Takeout `watch-history.json` / `watch-history.html` or compatible CSV | Videos watched, top channels, peak binge hour, ad filtering; watch time and Shorts-vs-longform split appear only when explicit watch-time and format data are present |
| **ChatGPT** | OpenAI `conversations.json` | Prompt and response counts, words exchanged, sessions, peak thinking hour, top topics |
| **Gemini** | Google Takeout `MyActivity.json` / `MyActivity.html` / `Meine Aktivitäten.json` or compatible CSV | Prompt and response extraction, sessions, timing, a dedicated Gemini story page and combined AI persona with ChatGPT |
| **Screen Time** | macOS / iOS `knowledgeC.db` CSV export | Screen hours, Mac vs. iPhone split, top apps by hours, peak hour |
| **Zepp / Amazfit** | Profile → Settings → About → Exercise data rights / Export data (ZIP, `SPORT.csv`, `SLEEP.csv`, `ACTIVITY.csv` — names vary by language/version) | Workouts, calories, step counts, sleep duration and phases |
| **FitX** | Self-Service (App or Web) check-in history (`.csv`, `.txt`, `.pdf`; DSGVO export may differ) | Gym visits, studio names, training weekday and hour; one-hour default duration for check-ins |
| **GitHub** | Settings → Account → Export account data (`.json` / `.tar.gz` archive, e.g. `repositories_000001.json`, `issues_000001.json`) | Commits, pull requests, repositories, coding streak, favorite hour and weekday |

Upload files individually or drop a complete `.zip` / `.tar.gz`. The parser registry auto-detects formats from filenames and content structure.

### Cross-domain correlations

When compatible sources are present, the analytics engine also surfaces:

- **Gym days vs. rest days** — average Spotify listening and screen time on training days compared with rest days.
- **Late-night tax** — average sleep duration after late-night GitHub, AI and screen activity compared with calm nights.
- **Builder vs. consumer** — active creation (commits, PRs, AI sessions) contrasted with passive consumption (YouTube and social screen time).

All insights are plain TypeScript. No LLM touches your data.

---

## Privacy Architecture

`local-wrapped` is a static single-page app. There is no server component and no telemetry.

- **Zero network requests** — the Content Security Policy includes `connect-src 'none';`, so the app cannot call an API even by accident. Searchable Google Fonts are bundled from Fontsource and loaded locally; no external font stylesheet or CDN is used.
- **Web Worker RAM execution** — ZIP/TAR extraction (`jszip` + `DecompressionStream`), PDF parsing (`pdfjs-dist`), CSV/JSON parsing and analytics all run inside a dedicated worker. The UI thread stays responsive on large exports.
- **Local-only files** — selected files are read into the current tab, parsed in worker memory, and discarded when you leave. Nothing is persisted or transmitted, except your theme/font choice which is stored in `localStorage` on your device.
- **Themes & fonts** — a theme switcher (light/dark mode), Bricolage Grotesque, Schibsted Grotesk, system UI, and a searchable catalog of 15 locally bundled Google Fonts live above the launcher and story player. Your choice persists in `localStorage` and is applied with normal font weight for body text (95%), reserving bold weights for display headlines.

The CSP in [`index.html`](./index.html):

```html
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
worker-src 'self' blob:;
connect-src 'none';
```

---

## Local Development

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

The production build is emitted to `dist/` as static files and can be hosted anywhere.

---

## Adding a Parser

Parsers are isolated adapters in [`src/parsers/`](./src/parsers). Adding a platform does not require changing the UI or analytics core.

1. **Add a synthetic fixture** — place a small anonymized export sample in [`fixtures/`](./fixtures). Never commit real personal data.
2. **Create the adapter** — add `src/parsers/<platform>.ts` with `detect()` and `parse()` functions returning `UnifiedEvent[]`.
3. **Register it** — add the adapter to [`src/parsers/registry.ts`](./src/parsers/registry.ts) and extend the relevant `SourceType` / `EventCategory` unions.
4. **Test it** — cover detection, malformed rows and real fixture parsing in [`tests/parsers.test.ts`](./tests/parsers.test.ts); add analytics coverage when introducing new metrics.
5. **Verify** — run typecheck, tests and build, then open a PR describing where users can download the export.

New correlation cards, story themes and accessibility improvements are equally welcome.

---

## Tech Stack

- **Framework:** Vite + React 19 + TypeScript (strict)
- **Styling & motion:** Tailwind CSS + Framer Motion + Lucide React
- **In-browser processing:** Web Workers + `jszip` + `DecompressionStream` + `pdfjs-dist`
- **Image export:** `html-to-image` at 2× pixel ratio
- **Testing:** Vitest

---

## License

MIT
