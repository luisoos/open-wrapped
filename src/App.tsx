import { useCallback, useState } from 'react';
import { DropzoneLanding } from './components/DropzoneLanding';
import { WrappedPlayer } from './components/WrappedPlayer';
import { demoEvents } from './data/demoDataset';
import type { UnifiedEvent } from './types/events';

export default function App() {
  const [events, setEvents] = useState<UnifiedEvent[] | null>(null);

  const startStory = useCallback((nextEvents: UnifiedEvent[]) => {
    setEvents(nextEvents);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  const restart = useCallback(() => {
    setEvents(null);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  if (events && events.length > 0) {
    return <WrappedPlayer events={events} onRestart={restart} />;
  }

  return <DropzoneLanding onComplete={startStory} onDemo={() => startStory(demoEvents)} />;
}
