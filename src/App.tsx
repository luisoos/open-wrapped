import { useCallback, useEffect, useMemo, useState } from 'react';
import { DropzoneLanding } from './components/DropzoneLanding';
import { ThemeSwitcher } from './components/ThemeSwitcher';
import { WrappedPlayer } from './components/WrappedPlayer';
import { demoEvents } from './data/demoDataset';
import { applyTheme, loadPrefs } from './lib/theme';
import type { ParseFileResult, UnifiedEvent } from './types/events';

export default function App() {
  const [events, setEvents] = useState<UnifiedEvent[] | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [runId, setRunId] = useState(0);
  const [themeReady, setThemeReady] = useState(false);

  const prefs = useMemo(() => loadPrefs(), []);

  useEffect(() => {
    applyTheme(prefs);
    setThemeReady(true);
  }, [prefs]);

  const startStory = useCallback((nextEvents: UnifiedEvent[], _results: ParseFileResult[]) => {
    setEvents(nextEvents);
    setIsDemo(false);
    setRunId((current) => current + 1);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const startDemo = useCallback(() => {
    setEvents(demoEvents);
    setIsDemo(true);
    setRunId((current) => current + 1);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const restart = useCallback(() => {
    setEvents(null);
    setIsDemo(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  if (!themeReady) return null;

  if (events && events.length > 0) {
    return (
      <>
        <ThemeSwitcher className="h-8 w-8" />
        <WrappedPlayer
          key={runId}
          events={events}
          isDemo={isDemo}
          onRestart={restart}
          onComplete={startStory}
        />
      </>
    );
  }

  return (
    <>
      <ThemeSwitcher className="h-8 w-8" />
      <DropzoneLanding onComplete={startStory} onDemo={startDemo} />
    </>
  );
}
