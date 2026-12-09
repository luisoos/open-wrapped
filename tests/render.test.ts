import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { computeAnalytics } from '../src/analytics/engine';
import { DropzoneLanding } from '../src/components/DropzoneLanding';
import { SlideContent } from '../src/components/StorySlides';
import { WrappedPlayer } from '../src/components/WrappedPlayer';
import { demoEvents } from '../src/data/demoDataset';
import { buildStory } from '../src/lib/story';
import type { UnifiedEvent } from '../src/types/events';

describe('UI smoke rendering', () => {
  it('renders the private landing experience', () => {
    const html = renderToString(
      createElement(DropzoneLanding, {
        onComplete: () => undefined,
        onDemo: () => undefined,
      }),
    );
    expect(html).toContain('Your year across every app');
    expect(html).toContain('0 BYTES UPLOADED');
    expect(html).toContain('How to export your data');
    expect(html).toContain('accept=".json,.html,.htm,.csv,.txt');
    expect(html).toContain('class="hidden min-w-0 lg:sticky lg:top-8 lg:block"');
    expect(html).toContain('aria-label="Live story preview"');
  });

  it('renders the wrapped story player from the demo dataset', () => {
    const html = renderToString(
      createElement(WrappedPlayer, {
        events: demoEvents,
        onBack: () => undefined,
        onRestart: () => undefined,
      }),
    );
    expect(html).toContain('local-wrapped');
    expect(html).toContain('unwrapped');
  });

  it('renders every slide in the generated demo deck', () => {
    const analytics = computeAnalytics(demoEvents);
    const slides = buildStory(analytics);
    expect(slides.length).toBeGreaterThan(8);
    for (const slide of slides) {
      const html = renderToString(createElement(SlideContent, { slide, analytics }));
      expect(html).toContain('local-wrapped');
    }
  });

  it('shows YouTube channel watch time when the export includes explicit durations', () => {
    const analytics = computeAnalytics([
      {
        id: 'youtube-watch-time',
        source: 'youtube',
        category: 'video',
        timestamp: new Date(2026, 2, 4, 12).toISOString(),
        durationSec: 3600,
        title: 'Video',
        subtitle: 'Fireship',
        meta: { channel: 'Fireship' },
      },
    ]);
    const slide = buildStory(analytics).find((item) => item.kind === 'youtube');
    if (!slide) throw new Error('Expected a YouTube slide');
    const html = renderToString(createElement(SlideContent, { slide, analytics }));

    expect(html).toContain('watch time tracked');
    expect(html).toContain('top channels');
    expect(html).toContain('by watch time');
    expect(html).toContain('Fireship');
    expect(html).toContain('1 h');
  });

  it('renders independent YouTube and Gemini story pages with a Shorts watch-time comparison', () => {
    const analytics = computeAnalytics([
      {
        id: 'youtube-short',
        source: 'youtube',
        category: 'video',
        timestamp: new Date(2026, 2, 4, 12).toISOString(),
        durationSec: 900,
        title: 'Short',
        meta: { videoFormat: 'short' },
      },
      {
        id: 'youtube-long',
        source: 'youtube',
        category: 'video',
        timestamp: new Date(2026, 2, 4, 13).toISOString(),
        durationSec: 2700,
        title: 'Long',
        meta: { videoFormat: 'long' },
      },
      {
        id: 'gemini-prompt',
        source: 'gemini',
        category: 'ai_chat',
        timestamp: new Date(2026, 2, 4, 14).toISOString(),
        title: 'Prompt',
        meta: { promptWords: 3, responseWords: 12 },
      },
    ]);
    const slides = buildStory(analytics);
    const youtubeSlide = slides.find((item) => item.kind === 'youtube');
    const geminiSlide = slides.find((item) => item.kind === 'gemini');
    if (!youtubeSlide || !geminiSlide) throw new Error('Expected separate YouTube and Gemini slides');

    const youtubeHtml = renderToString(createElement(SlideContent, { slide: youtubeSlide, analytics }));
    const geminiHtml = renderToString(createElement(SlideContent, { slide: geminiSlide, analytics }));
    expect(youtubeHtml).toContain('Shorts vs. longform watch time');
    expect(youtubeHtml).toContain('Channel names were not included for these videos.');
    expect(youtubeHtml).not.toContain('Unknown channel');
    expect(youtubeHtml).toContain('25%');
    expect(youtubeHtml).toContain('75%');
    expect(geminiHtml).toContain('Gemini was part of your thinking');
    expect(geminiHtml).toContain('words exchanged');
  });

  it('pins slide footers below a scrollable body and falls back to total contributions', () => {
    const events: UnifiedEvent[] = [
      {
        id: 'test-github-star',
        source: 'github',
        category: 'coding',
        timestamp: new Date(2026, 0, 5, 10).toISOString(),
        title: 'Starred a repository',
        meta: { repo: 'demo-user/sample-app', commits: 0, prs: 0 },
      },
    ];
    const analytics = computeAnalytics(events);
    const slide = buildStory(analytics).find((item) => item.kind === 'github');
    if (!slide) throw new Error('Expected a GitHub slide');
    const html = renderToString(createElement(SlideContent, { slide, analytics }));
    expect(html).toContain('story-scroll');
    expect(html).toContain('Total Contributions');
    expect(html).toContain('hold to pause');
    expect(html).not.toContain('absolute inset-x-0 bottom-0');
  });
});
