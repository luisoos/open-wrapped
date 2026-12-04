import { useCallback, useState } from 'react';
import { DropzoneLanding } from './components/DropzoneLanding';
import { WrappedPlayer } from './components/WrappedPlayer';
import { demoEvents } from './data/demoDataset';
import type { ParseFileResult, UnifiedEvent } from './types/events';

export default function App() {
  const [events, setEvents] = useState<UnifiedEvent[] | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [runId, setRunId] = useState(0);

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

  if (events && events.length > 0) {
    return (
      <WrappedPlayer
        key={runId}
        events={events}
        isDemo={isDemo}
        onRestart={restart}
        onComplete={startStory}
      />
    );
  }

  return <DropzoneLanding onComplete={startStory} onDemo={startDemo} />;
}
