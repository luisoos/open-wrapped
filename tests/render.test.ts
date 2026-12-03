import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { computeAnalytics } from '../src/analytics/engine';
import { DropzoneLanding } from '../src/components/DropzoneLanding';
import { SlideContent } from '../src/components/StorySlides';
import { WrappedPlayer } from '../src/components/WrappedPlayer';
import { demoEvents } from '../src/data/demoDataset';
import { buildStory } from '../src/lib/story';

describe('UI smoke rendering', () => {
  it('renders the private landing experience', () => {
    const html = renderToString(
      createElement(DropzoneLanding, {
        onComplete: () => undefined,
        onDemo: () => undefined,
      }),
    );
    expect(html).toContain('Your whole year.');
    expect(html).toContain('0 bytes uploaded');
  });

  it('renders the wrapped story player from the demo dataset', () => {
    const html = renderToString(
      createElement(WrappedPlayer, {
        events: demoEvents,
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
});
