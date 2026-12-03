import type { UnifiedEvent } from '../types/events';
import { makeEvent } from '../parsers/utils';

interface DemoTrack {
  artist: string;
  tracks: string[];
  weight: number;
}

const MUSIC: DemoTrack[] = [
  { artist: 'Fred again..', tracks: ['Delilah (pull me out of this)', 'adore u', 'Danielle (smile on my face)'], weight: 9 },
  { artist: 'Caribou', tracks: ['Can’t Do Without You', 'Odessa', 'Home'], weight: 7 },
  { artist: 'Jamie xx', tracks: ['Gosh', 'Loud Places', 'Kill Dem'], weight: 7 },
  { artist: 'Bonobo', tracks: ['Kerala', 'Migration', 'Break Apart'], weight: 6 },
  { artist: 'Rüfüs Du Sol', tracks: ['Innerbloom', 'On My Knees', 'Alive'], weight: 6 },
  { artist: 'Disclosure', tracks: ['Latch', 'White Noise', 'You & Me'], weight: 5 },
  { artist: 'Four Tet', tracks: ['Baby', 'Two Thousand and Seventeen', 'Lush'], weight: 5 },
  { artist: 'Flume', tracks: ['Never Be Like You', 'Rushing Back', 'Say Nothing'], weight: 4 },
  { artist: 'Bicep', tracks: ['Glue', 'Apricots', 'Atlas'], weight: 4 },
  { artist: 'Peggy Gou', tracks: ['(It Goes Like) Nanana', 'Starry Night', 'I Go'], weight: 4 },
  { artist: 'Tame Impala', tracks: ['The Less I Know the Better', 'Let It Happen', 'Borderline'], weight: 3 },
  { artist: 'The xx', tracks: ['Intro', 'Angels', 'Crystalised'], weight: 3 },
];

const CHANNELS = [
  'Fireship',
  'Theo - t3.gg',
  'Matt Wolfe',
  'Lex Fridman',
  'The Primeagen',
  'Veritasium',
  'Kurzgesagt',
  'Theo Browne',
  'Ali Abdaal',
  'Computerphile',
];

const CHATGPT_TOPICS = [
  'Refactor the parser worker',
  'Design a deterministic analytics engine',
  'Fix a TypeScript strict-mode error',
  'Postgres indexing strategy',
  'Build a streaks algorithm',
  'Write a Framer Motion page transition',
  'Explain Web Worker transferables',
  'Debug a Vite production build',
  'Plan a React 19 migration',
  'Optimize a long list render',
  'Design a local-first privacy model',
  'Review a pull request diff',
  'Write unit tests for CSV parsing',
  'Model sleep and screen-time correlations',
  'Create a shareable wrapped slide',
];

const GEMINI_TOPICS = [
  'Best time to train legs',
  'Protein before or after gym',
  'Explain the difference between RPE and RIR',
  'Weekend route around Witten',
  'How much sleep do athletes need',
  'Summarize this training plan',
  'What is zone 2 cardio',
  'Mobility routine for desk work',
  'Healthy meal prep for the week',
  'How to improve VO2 max',
];

const APPS: Array<{ name: string; bundle: string; device: 'Mac' | 'iPhone'; weight: number }> = [
  { name: 'VS Code', bundle: 'com.microsoft.VSCode', device: 'Mac', weight: 18 },
  { name: 'Terminal', bundle: 'com.apple.Terminal', device: 'Mac', weight: 12 },
  { name: 'Safari', bundle: 'com.apple.Safari', device: 'Mac', weight: 10 },
  { name: 'Slack', bundle: 'com.tinyspeck.slackmacgap', device: 'Mac', weight: 7 },
  { name: 'Spotify', bundle: 'com.spotify.client', device: 'Mac', weight: 6 },
  { name: 'Figma', bundle: 'com.figma.Desktop', device: 'Mac', weight: 4 },
  { name: 'Notion', bundle: 'com.notion.idb', device: 'Mac', weight: 4 },
  { name: 'GitHub Desktop', bundle: 'com.github.GitHubClient', device: 'Mac', weight: 4 },
  { name: 'Instagram', bundle: 'com.burbn.instagram', device: 'iPhone', weight: 6 },
  { name: 'YouTube', bundle: 'com.google.ios.youtube', device: 'iPhone', weight: 7 },
  { name: 'TikTok', bundle: 'com.zhiliaoapp.musically', device: 'iPhone', weight: 5 },
  { name: 'Reddit', bundle: 'com.reddit.Reddit', device: 'iPhone', weight: 4 },
  { name: 'WhatsApp', bundle: 'net.whatsapp.WhatsApp', device: 'iPhone', weight: 3 },
  { name: 'Messages', bundle: 'com.apple.MobileSMS', device: 'iPhone', weight: 3 },
  { name: 'X / Twitter', bundle: 'com.atebits.Tweetie2', device: 'iPhone', weight: 3 },
];

const REPOS = ['local-wrapped', 'portfolio', 'logger', 'confighub', 'fitx-cli', 'open-wrapped', 'luisoos'];
const STUDIOS = ['FitX Witten-Mitte', 'FitX Witten-Mitte', 'FitX Dortmund'];

function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function rounded(value: number, digits = 1): number {
  return Math.round(value * 10 ** digits) / 10 ** digits;
}

export function createDemoDataset(): UnifiedEvent[] {
  const random = mulberry32(0x2026c0de);
  const events: UnifiedEvent[] = [];
  let index = 0;

  const chance = (probability: number): boolean => random() < probability;
  const int = (min: number, max: number): number => Math.floor(random() * (max - min + 1)) + min;
  const pick = <T,>(items: T[]): T => items[Math.min(items.length - 1, Math.floor(random() * items.length))];
  const at = (date: Date, hour: number, minute = 0): string =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, minute, int(0, 59)).toISOString();

  const push = (
    source: UnifiedEvent['source'],
    category: UnifiedEvent['category'],
    timestamp: string,
    title: string,
    subtitle: string,
    extra: Partial<Pick<UnifiedEvent, 'durationSec' | 'value' | 'meta'>> = {},
  ): void => {
    events.push(
      makeEvent(
        source,
        category,
        timestamp,
        {
          title,
          subtitle,
          durationSec: extra.durationSec,
          value: extra.value,
          meta: extra.meta,
        },
        index,
      ),
    );
    index += 1;
  };

  const weightPick = <T extends { weight: number }>(items: T[]): T => {
    const total = items.reduce((sum, item) => sum + item.weight, 0);
    let target = random() * total;
    for (const item of items) {
      target -= item.weight;
      if (target <= 0) return item;
    }
    return items[items.length - 1];
  };

  const yearStart = new Date(2026, 0, 1);
  const fullYear = new Date(2027, 0, 1);

  for (let cursor = new Date(yearStart); cursor < fullYear; cursor.setDate(cursor.getDate() + 1)) {
    const date = new Date(cursor);
    const day = date.getDay();
    const month = date.getMonth();
    const isWeekend = day === 0 || day === 6;
    const summer = month >= 4 && month <= 8;
    const workoutDay = day === 2 || day === 4 || day === 6 || (summer && day === 1 && chance(0.3));
    const lateNight = chance(isWeekend ? 0.45 : 0.27);

    // Spotify: commutes, deep-work loops, and weekend evenings.
    if (chance(0.9)) {
      const sessions = isWeekend ? int(3, 7) : int(4, 8);
      for (let session = 0; session < sessions; session += 1) {
        const isExtraWorkoutTrack = workoutDay && chance(0.4);
        const demo = weightPick(MUSIC);
        const hour = isWeekend ? int(10, 23) : pick([7, 8, 9, 12, 13, 17, 18, 20, 21, 22]);
        const durationSec = int(110, 380);
        push(
          'spotify',
          'music',
          at(date, hour, int(0, 59)),
          pick(demo.tracks),
          demo.artist,
          {
            durationSec,
            meta: { artist: demo.artist, album: 'Demo rotation', demo: true },
          },
        );
        if (isExtraWorkoutTrack) {
          push('spotify', 'music', at(date, 18, int(0, 59)), pick(demo.tracks), demo.artist, {
            durationSec: int(120, 240),
            meta: { artist: demo.artist, album: 'Gym boost', demo: true },
          });
        }
      }
    }

    // YouTube.
    if (chance(isWeekend ? 0.78 : 0.58)) {
      const videos = isWeekend ? int(1, 4) : int(1, 2);
      for (let video = 0; video < videos; video += 1) {
        const channel = pick(CHANNELS);
        const hour = isWeekend ? int(11, 22) : pick([12, 13, 19, 20, 21, 22]);
        push('youtube', 'video', at(date, hour, int(0, 59)), `${pick(['Why', 'How', 'I built', 'The truth about', 'What nobody tells you about'])} ${pick(['TypeScript', 'React 19', 'Web Workers', 'sleep', 'the gym', 'local-first apps', 'AI coding', 'Vite'])}`, channel, {
          value: 1,
          meta: { channel, demo: true },
        });
      }
    }

    // ChatGPT and Gemini: weekday creation, weekend curiosity.
    if (chance(isWeekend ? 0.4 : 0.62)) {
      const sessions = chance(0.22) ? 2 : 1;
      for (let session = 0; session < sessions; session += 1) {
        const topic = pick(CHATGPT_TOPICS);
        const prompts = int(1, 8);
        const hour = lateNight && chance(0.5) ? pick([23, 0, 1]) : pick([9, 10, 11, 14, 15, 16, 20, 21, 22]);
        push('chatgpt', 'ai_chat', at(date, hour, int(0, 59)), topic, `${prompts} prompts · ${int(2, 9)} replies`, {
          value: prompts,
          durationSec: int(180, 2600),
          meta: { prompts, responses: int(1, 7), words: int(180, 1600), demo: true },
        });
      }
    }

    if (chance(isWeekend ? 0.34 : 0.44)) {
      const topic = pick(GEMINI_TOPICS);
      push('gemini', 'ai_chat', at(date, pick([7, 8, 13, 18, 21, 23]), int(0, 59)), topic, 'Gemini', {
        value: 1,
        meta: { product: 'gemini', demo: true },
      });
    }

    // Screen time: long Mac focus blocks and short iPhone check-ins.
    if (chance(0.94)) {
      const sessions = isWeekend ? int(5, 8) : int(6, 10);
      for (let session = 0; session < sessions; session += 1) {
        let app = weightPick(APPS);
        if (workoutDay && app.device === 'iPhone' && chance(0.35)) app = weightPick(APPS.filter((item) => item.device === 'Mac'));
        const workHours = app.device === 'Mac' ? [9, 10, 11, 14, 15, 16, 17] : [7, 8, 12, 18, 19, 20, 21, 22, 23];
        const hour = lateNight && app.device === 'iPhone' && chance(0.35) ? pick([23, 0, 1]) : pick(workHours);
        let durationSec = app.device === 'Mac' ? int(240, 3400) : int(40, 1500);
        if (workoutDay && app.device === 'iPhone') durationSec = Math.round(durationSec * 0.55);
        push('screentime', 'screentime', at(date, hour, int(0, 59)), app.name, `${app.device} session`, {
          durationSec,
          meta: { bundleId: app.bundle, device: app.device, app: app.name, demo: true },
        });
      }
    }

    // Sleep, steps and workouts from the watch.
    if (chance(0.92)) {
      const highIntensity = lateNight && chance(0.62);
      const hours = highIntensity ? 6.2 + random() * 1.2 : 7.1 + random() * 1.6;
      const start = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 22, int(30, 59));
      const durationSec = Math.round(hours * 3600);
      push('zepp', 'sleep', start.toISOString(), 'Sleep', `${rounded(hours)} h`, {
        durationSec,
        value: durationSec,
        meta: {
          date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
          deepMinutes: Math.round(hours * 18),
          shallowMinutes: Math.round(hours * 33),
          remMinutes: Math.round(hours * 9),
          wakeMinutes: highIntensity ? 18 : 9,
          source: 'zepp-sleep',
          demo: true,
        },
      });
    }

    if (chance(0.95)) {
      const steps = workoutDay ? int(9000, 17000) : int(2800, 9500);
      push('zepp', 'fitness', at(date, 23, 50), 'Daily steps', `${steps.toLocaleString('en-US')} steps`, {
        value: steps,
        meta: { steps, distance: Math.round(steps * 0.73), calories: Math.round(steps * 0.04), source: 'zepp-activity', demo: true },
      });
    }

    if (workoutDay && chance(0.72)) {
      const workout = pick(['Running', 'Strength training', 'Cycling', 'HIIT']);
      const durationSec = workout === 'Running' ? int(1800, 3900) : int(2400, 4800);
      push('zepp', 'fitness', at(date, pick([6, 7, 17, 18]), int(0, 59)), workout, `${Math.round(durationSec / 60)} min workout`, {
        durationSec,
        value: durationSec,
        meta: { workout, calories: int(220, 720), source: 'zepp-sport', demo: true },
      });
    }

    if ((day === 2 || day === 4 || day === 6) && chance(0.62)) {
      const studio = pick(STUDIOS);
      const durationSec = int(55, 95) * 60;
      const startHour = pick([10, 11, 16, 17, 18, 19]);
      const timestamp = at(date, startHour, int(0, 45));
      push('fitx', 'fitness', timestamp, studio, `${Math.round(durationSec / 60)} min workout`, {
        durationSec,
        value: 1,
        meta: { studio, checkIn: true, source: 'fitx', demo: true },
      });
    }

    // GitHub: weekday build sessions with occasional late-night pushes.
    const codingDay = day >= 1 && day <= 5 ? chance(0.86) : chance(0.28);
    if (codingDay) {
      const repo = pick(REPOS);
      const commits = int(1, 9);
      const hour = lateNight && chance(0.72) ? pick([23, 0, 1, 2]) : pick([9, 10, 11, 14, 15, 16, 20, 21]);
      push('github', 'coding', at(date, hour, int(0, 59)), `Pushed ${commits} commit${commits === 1 ? '' : 's'} to ${repo}`, repo, {
        value: commits,
        meta: { repo, eventType: 'push', commits, prs: 0, demo: true },
      });
      if (chance(0.16)) {
        push('github', 'coding', at(date, Math.min(23, hour + 1), int(0, 59)), `Pull request: ${pick(['Ship wrapped player', 'Add Sleep correlation', 'Fix worker progress', 'Tune bento card', 'Polish export'])}`, repo, {
          value: 1,
          meta: { repo, eventType: 'pull_request', commits: 0, prs: 1, demo: true },
        });
      }
    }
  }

  return events.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

export const demoEvents: UnifiedEvent[] = createDemoDataset();
