// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { WrappedPlayer } from '../src/components/WrappedPlayer';
import type { UnifiedEvent } from '../src/types/events';

const { toBlob } = vi.hoisted(() => ({ toBlob: vi.fn() }));

vi.mock('html-to-image', () => ({ toBlob }));

const events: UnifiedEvent[] = [
  {
    id: 'spotify-1',
    source: 'spotify',
    category: 'music',
    timestamp: '2026-01-05T08:00:00.000Z',
    durationSec: 3600,
    title: 'Track',
    meta: { artist: 'Artist' },
  },
  {
    id: 'ai-1',
    source: 'chatgpt',
    category: 'ai_chat',
    timestamp: '2026-01-05T10:00:00.000Z',
    title: 'Prompt',
    meta: { prompts: 3, responses: 3, words: 300 },
  },
];

const pngBlob = new Blob(['png-data'], { type: 'image/png' });
const getImageData = vi.fn((_x: number, _y: number, width: number, height: number) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let offset = 0; offset < data.length; offset += 4) {
    const lightPixel = offset % 8 === 0;
    data[offset] = lightPixel ? 255 : 9;
    data[offset + 1] = lightPixel ? 255 : 9;
    data[offset + 2] = lightPixel ? 255 : 11;
    data[offset + 3] = 255;
  }
  return { data };
});

const canvasContext = {
  drawImage: vi.fn(),
  getImageData,
} as unknown as CanvasRenderingContext2D;

beforeEach(() => {
  toBlob.mockReset();
  toBlob.mockResolvedValue(pngBlob);
  getImageData.mockClear();
  vi.stubGlobal(
    'createImageBitmap',
    vi.fn(async () => ({
      width: 468,
      height: 525,
      close: vi.fn(),
    })),
  );
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(canvasContext);
  vi.stubGlobal('requestAnimationFrame', vi.fn(() => 1));
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn(() => 'blob:wrapped-slide'),
    revokeObjectURL: vi.fn(),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function renderPlayer() {
  render(<WrappedPlayer events={events} onBack={vi.fn()} onRestart={vi.fn()} />);
  const root = document.querySelector<HTMLElement>('[data-capture-root="true"]');
  if (!root) throw new Error('Expected the active slide export root.');
  vi.spyOn(root, 'getBoundingClientRect').mockReturnValue({
    width: 468,
    height: 525,
  } as DOMRect);
}

describe('PNG export', () => {
  it('creates a measured 2x PNG and downloads the validated Blob', async () => {
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toMatch(/^local-wrapped-2026-/);
        expect(this.href).toBe('blob:wrapped-slide');
      });
    renderPlayer();

    fireEvent.click(screen.getByRole('button', { name: /save slide as png/i }));

    await waitFor(() => expect(click).toHaveBeenCalledOnce());
    expect(toBlob).toHaveBeenCalledOnce();
    const [root, options] = toBlob.mock.calls[0];
    expect(root.dataset.captureRoot).toBe('true');
    expect(options).toMatchObject({
      width: 468,
      height: 525,
      pixelRatio: 2,
      backgroundColor: '#09090B',
    });
    expect(options.fontEmbedCSS).toContain('data:font/woff2;base64,');
    expect(options.skipFonts).not.toBe(true);
    expect(getImageData).toHaveBeenCalledOnce();
  });

  it('settles animated metrics to their final values before PNG rendering', async () => {
    toBlob.mockImplementation(async (node: HTMLElement) => {
      const countups = Array.from(node.querySelectorAll<HTMLElement>('[data-capture-count]'));
      expect(countups.length).toBeGreaterThan(0);
      expect(countups.every((countup) => countup.textContent === countup.dataset.captureCount)).toBe(true);
      return pngBlob;
    });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    renderPlayer();

    fireEvent.click(screen.getByRole('button', { name: /save slide as png/i }));

    await waitFor(() => expect(click).toHaveBeenCalledOnce());
    expect(toBlob).toHaveBeenCalledOnce();
  });

  it('does not download an empty-looking capture and reports the failure', async () => {
    getImageData.mockImplementation((_x, _y, width, height) => ({
      data: new Uint8ClampedArray(width * height * 4).fill(9),
    }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click');
    renderPlayer();

    fireEvent.click(screen.getByRole('button', { name: /save slide as png/i }));

    expect(
      await screen.findByText('The rendered PNG appears blank. Nothing was downloaded.'),
    ).toBeTruthy();
    expect(click).not.toHaveBeenCalled();
  });

  it('rejects a missing PNG blob instead of creating an empty download', async () => {
    toBlob.mockResolvedValue(null);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click');
    renderPlayer();

    fireEvent.click(screen.getByRole('button', { name: /save slide as png/i }));

    expect(await screen.findByText('PNG rendering returned no image.')).toBeTruthy();
    expect(click).not.toHaveBeenCalled();
  });
});
