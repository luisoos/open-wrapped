let active = false;
const listeners = new Set<() => void>();

export function getCaptureMode(): boolean {
  return active;
}

export function subscribeToCaptureMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setCaptureMode(value: boolean): void {
  if (active === value) return;
  active = value;
  listeners.forEach((listener) => listener());
}
