import { parseFiles } from './parseFiles';
import type { WorkerRequest, WorkerResponse } from './messages';

const context = self as unknown as {
  onmessage: ((event: MessageEvent<WorkerRequest>) => void) | null;
  postMessage: (message: WorkerResponse) => void;
};

context.onmessage = (event) => {
  const request = event.data;
  if (request?.type !== 'parse') return;
  void parseFiles(request.files, (progress) => context.postMessage({ type: 'progress', progress }))
    .then(({ events, results }) => context.postMessage({ type: 'done', events, results }))
    .catch((error: unknown) => {
      context.postMessage({ type: 'error', message: error instanceof Error ? error.message : String(error) });
    });
};
