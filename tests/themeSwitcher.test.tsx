/** @vitest-environment jsdom */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeSwitcher } from '../src/components/ThemeSwitcher';

const { loadGoogleFontMock } = vi.hoisted(() => ({
  loadGoogleFontMock: vi.fn(),
}));

vi.mock('../src/lib/fontCatalog', () => ({
  loadGoogleFont: loadGoogleFontMock,
}));

describe('ThemeSwitcher local font search', () => {
  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      get length() {
        return values.size;
      },
      clear: () => values.clear(),
      getItem: (key: string) => values.get(key) ?? null,
      key: (index: number) => [...values.keys()][index] ?? null,
      removeItem: (key: string) => values.delete(key),
      setItem: (key: string, value: string) => values.set(key, value),
    } satisfies Storage);
    loadGoogleFontMock.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('hides results until searched, then applies and locally loads the selected font', async () => {
    render(<ThemeSwitcher />);
    fireEvent.click(screen.getByRole('button', { name: 'Zum Hellmodus wechseln' }));

    const search = await screen.findByRole('searchbox', { name: 'Search available Google Fonts' });
    expect(screen.queryByRole('button', { name: 'Inter' })).toBeNull();

    fireEvent.change(search, { target: { value: 'space' } });
    const result = await screen.findByRole('button', { name: 'Space Grotesk' });
    expect(result.style.borderWidth).toBe('1px');
    expect(result.style.borderColor).toBe('var(--lw-border)');

    fireEvent.click(result);
    await waitFor(() => {
      expect(loadGoogleFontMock).toHaveBeenCalledWith('Space Grotesk');
      expect(result.getAttribute('aria-pressed')).toBe('true');
      expect(result.style.borderWidth).toBe('1px');
      expect(result.style.borderColor).toBe('var(--lw-text)');
      expect(document.documentElement.style.getPropertyValue('--lw-google-font-family')).toContain(
        'Space Grotesk Variable',
      );
    });
  });
});
