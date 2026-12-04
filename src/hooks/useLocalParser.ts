import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ParseFileResult, SourceType, UnifiedEvent } from '../types/events';
import type { ParseProgress, WorkerFile, WorkerRequest, WorkerResponse } from '../workers/messages';

export type FileState = 'queued' | 'parsing' | 'done' | 'error';

export interface FileStatus {
  id: string;
  name: string;
  status: FileState;
  events?: number;
}

export interface LocalParser {
  parsing: boolean;
  progress: ParseProgress;
  statuses: FileStatus[];
  events: UnifiedEvent[];
  results: ParseFileResult[];
  error: string | null;
  sourceCounts: Map<SourceType, number>;
  totalEvents: number;
  totalWarnings: number;
  detectedSources: number;
  canLaunch: boolean;
  handleFiles: (files: FileList | File[]) => Promise<void>;
  reset: () => void;
}

/**
 * Runs the parser worker entirely in browser memory and exposes its live state.
 * Shared by the landing dropzone and the in-player "Try yourself" dialog.
 */
export function useLocalParser(enabled = true): LocalParser {
  const [parsing, setParsing] = useState(false);
  const [progress, setProgress] = useState<ParseProgress>({ phase: 'reading', percent: 0 });
  const [statuses, setStatuses] = useState<FileStatus[]>([]);
  const [events, setEvents] = useState<UnifiedEvent[]>([]);
  const [results, setResults] = useState<ParseFileResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const worker = new Worker(new URL('../workers/parser.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (message: MessageEvent<WorkerResponse>) => {
      const response = message.data;
      if (response.type === 'progress') {
        setProgress(response.progress);
        if (response.progress.phase === 'parsing' && response.progress.currentFile) {
          const current = response.progress.currentFile;
          setStatuses((previous) =>
            previous.map((item) =>
              current === item.name || current.startsWith(`${item.name}/`)
                ? { ...item, status: item.status === 'done' ? item.status : 'parsing' }
                : item,
            ),
          );
        }
      } else if (response.type === 'done') {
        setEvents(response.events);
        setResults(response.results);
        setParsing(false);
        setProgress({ phase: 'done', percent: 100, message: `${response.events.length} events normalized` });
        setStatuses((previous) =>
          previous.map((item) => {
            const matched = response.results.filter(
              (result) => result.filename === item.name || result.filename.startsWith(`${item.name}/`),
            );
            const count = matched.reduce((total, result) => total + result.eventCount, 0);
            return {
              ...item,
              status: count > 0 ? 'done' : 'error',
              events: count,
            };
          }),
        );
      } else if (response.type === 'error') {
        setParsing(false);
        setError(response.message);
        setStatuses((previous) =>
          previous.map((item) => (item.status === 'done' ? item : { ...item, status: 'error' })),
        );
      }
    };
    worker.onerror = (event) => {
      setParsing(false);
      setError(event.message || 'The local parser worker stopped unexpectedly.');
      setStatuses((previous) =>
        previous.map((item) => (item.status === 'done' ? item : { ...item, status: 'error' })),
      );
    };
    workerRef.current = worker;
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, [enabled]);

  const reset = useCallback(() => {
    setParsing(false);
    setProgress({ phase: 'reading', percent: 0 });
    setStatuses([]);
    setEvents([]);
    setResults([]);
    setError(null);
  }, []);

  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      if (parsing) return;
      const selected = Array.from(files);
      if (!selected.length) return;
      setError(null);
      setEvents([]);
      setResults([]);
      setParsing(true);
      setStatuses(selected.map((file) => ({ id: `${file.name}-${file.lastModified}`, name: file.name, status: 'queued' })));
      setProgress({ phase: 'reading', percent: 0, message: 'Reading files into worker memory' });

      try {
        const payload: WorkerFile[] = await Promise.all(
          selected.map(async (file) => {
            const bytes = new Uint8Array(await file.arrayBuffer());
            const archive = /\.(zip|gz|tgz|pdf)$/i.test(file.name);
            return {
              name: file.name,
              content: archive ? '' : new TextDecoder('utf-8', { fatal: false }).decode(bytes),
              bytes,
            };
          }),
        );
        const request: WorkerRequest = { type: 'parse', files: payload };
        workerRef.current?.postMessage(request);
      } catch (readError) {
        setParsing(false);
        setError(readError instanceof Error ? readError.message : 'Could not read those files.');
        setStatuses((previous) =>
          previous.map((item) => (item.status === 'done' ? item : { ...item, status: 'error' })),
        );
      }
    },
    [parsing],
  );

  const sourceCounts = useMemo(() => {
    const counts = new Map<SourceType, number>();
    for (const result of results) {
      if (result.source === 'unknown') continue;
      counts.set(result.source, (counts.get(result.source) ?? 0) + result.eventCount);
    }
    return counts;
  }, [results]);

  const totalEvents = events.length;
  const totalWarnings = results.reduce((total, result) => total + result.warnings.length, 0);
  const detectedSources = sourceCounts.size;
  const canLaunch = totalEvents > 0 && !parsing;

  return {
    parsing,
    progress,
    statuses,
    events,
    results,
    error,
    sourceCounts,
    totalEvents,
    totalWarnings,
    detectedSources,
    canLaunch,
    handleFiles,
    reset,
  };
}
