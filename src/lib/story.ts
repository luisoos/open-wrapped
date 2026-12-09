import type { Analytics } from '../analytics/engine';

export type SlideKind =
  | 'intro'
  | 'overview'
  | 'spotify'
  | 'youtube'
  | 'gemini'
  | 'ai'
  | 'github'
  | 'screentime'
  | 'fitness'
  | 'gymCorrelation'
  | 'sleepCorrelation'
  | 'builderConsumer'
  | 'bento';

export interface StoryTheme {
  accent: string;
  accentSoft: string;
  glowA: string;
  glowB: string;
  background: string;
}

export interface StorySlide {
  id: string;
  kind: SlideKind;
  kicker: string;
  theme: StoryTheme;
}

function theme(accent: string, accentSoft: string, glowA: string, glowB: string): StoryTheme {
  return {
    accent,
    accentSoft,
    glowA,
    glowB,
    background: `radial-gradient(115% 85% at 12% 4%, ${glowA} 0%, transparent 55%), radial-gradient(85% 75% at 94% 100%, ${glowB} 0%, transparent 55%), linear-gradient(155deg, #141418 0%, #0b0b0e 52%, #050506 100%)`,
  };
}

export const THEMES: Record<SlideKind, StoryTheme> = {
  intro: theme('#f0abfc', '#fdf4ff', 'rgba(217,70,239,0.38)', 'rgba(34,211,238,0.26)'),
  overview: theme('#67e8f9', '#ecfeff', 'rgba(6,182,212,0.3)', 'rgba(59,130,246,0.28)'),
  spotify: theme('#4ade80', '#f0fdf4', 'rgba(34,197,94,0.32)', 'rgba(163,230,53,0.2)'),
  youtube: theme('#fb7185', '#fff1f2', 'rgba(239,68,68,0.32)', 'rgba(249,115,22,0.24)'),
  gemini: theme('#67e8f9', '#ecfeff', 'rgba(6,182,212,0.32)', 'rgba(99,102,241,0.24)'),
  ai: theme('#c084fc', '#faf5ff', 'rgba(168,85,247,0.34)', 'rgba(236,72,153,0.22)'),
  github: theme('#7dd3fc', '#f0f9ff', 'rgba(14,165,233,0.3)', 'rgba(99,102,241,0.26)'),
  screentime: theme('#fbbf24', '#fffbeb', 'rgba(245,158,11,0.3)', 'rgba(244,63,94,0.2)'),
  fitness: theme('#a3e635', '#f7fee7', 'rgba(132,204,22,0.3)', 'rgba(16,185,129,0.24)'),
  gymCorrelation: theme('#86efac', '#f0fdf4', 'rgba(34,197,94,0.28)', 'rgba(6,182,212,0.22)'),
  sleepCorrelation: theme('#a5b4fc', '#eef2ff', 'rgba(99,102,241,0.32)', 'rgba(14,165,233,0.22)'),
  builderConsumer: theme('#f9a8d4', '#fdf2f8', 'rgba(236,72,153,0.28)', 'rgba(34,211,238,0.26)'),
  bento: theme('#f5d0fe', '#fdf4ff', 'rgba(217,70,239,0.26)', 'rgba(34,211,238,0.2)'),
};

export function buildStory(analytics: Analytics): StorySlide[] {
  const slides: StorySlide[] = [
    { id: 'intro', kind: 'intro', kicker: 'Your year, unwrapped', theme: THEMES.intro },
  ];
  if (analytics.overview.totalEvents > 0) {
    slides.push({ id: 'overview', kind: 'overview', kicker: 'The shape of your year', theme: THEMES.overview });
  }
  if (analytics.spotify) {
    slides.push({ id: 'spotify', kind: 'spotify', kicker: 'Your listening', theme: THEMES.spotify });
  }
  if (analytics.youtube) {
    slides.push({ id: 'youtube', kind: 'youtube', kicker: 'Your watch queue', theme: THEMES.youtube });
  }
  if (analytics.gemini) {
    slides.push({ id: 'gemini', kind: 'gemini', kicker: 'Your Gemini year', theme: THEMES.gemini });
  }
  if (analytics.ai) {
    slides.push({ id: 'ai', kind: 'ai', kicker: 'Your AI co-pilot', theme: THEMES.ai });
  }
  if (analytics.github) {
    slides.push({ id: 'github', kind: 'github', kicker: 'Your build log', theme: THEMES.github });
  }
  if (analytics.screentime) {
    slides.push({ id: 'screentime', kind: 'screentime', kicker: 'Your attention', theme: THEMES.screentime });
  }
  if (analytics.fitness) {
    slides.push({ id: 'fitness', kind: 'fitness', kicker: 'Your body', theme: THEMES.fitness });
  }
  if (analytics.correlations.gymVsRest) {
    slides.push({ id: 'gym-correlation', kind: 'gymCorrelation', kicker: 'Connection discovered', theme: THEMES.gymCorrelation });
  }
  if (analytics.correlations.lateNightSleep) {
    slides.push({ id: 'sleep-correlation', kind: 'sleepCorrelation', kicker: 'Connection discovered', theme: THEMES.sleepCorrelation });
  }
  if (analytics.correlations.builderConsumer) {
    slides.push({ id: 'builder-consumer', kind: 'builderConsumer', kicker: 'Connection discovered', theme: THEMES.builderConsumer });
  }
  slides.push({ id: 'bento', kind: 'bento', kicker: 'Your year in one card', theme: THEMES.bento });
  return slides;
}
