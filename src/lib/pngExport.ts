import { toBlob } from 'html-to-image';
import { setCaptureMode } from './captureMode';
import bricolageLatin from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2?inline';
import bricolageLatinExt from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-ext-wght-normal.woff2?inline';
import bricolageVietnamese from '@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-vietnamese-wght-normal.woff2?inline';

const CAPTURE_BACKGROUND = '#09090B';
const FONT_EMBED_CSS = [
  {
    font: bricolageLatin,
    unicodeRange:
      'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  },
  {
    font: bricolageLatinExt,
    unicodeRange:
      'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  },
  {
    font: bricolageVietnamese,
    unicodeRange:
      'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
  },
]
  .map(
    ({ font, unicodeRange }) => `
      @font-face {
        font-family: 'Bricolage Grotesque Variable';
        font-style: normal;
        font-weight: 200 800;
        src: url('${font}') format('woff2');
        unicode-range: ${unicodeRange};
      }
    `,
  )
  .join('\n');

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  dispose: () => void;
}

function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    let completed = false;
    const finish = () => {
      if (completed) return;
      completed = true;
      clearTimeout(fallback);
      resolve();
    };
    const fallback = setTimeout(finish, 100);
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(finish);
  });
}

async function decodeImage(blob: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(blob);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      dispose: () => bitmap.close(),
    };
  }

  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      dispose: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function assertVisiblePng(blob: Blob): Promise<void> {
  if (blob.type !== 'image/png' || blob.size === 0) {
    throw new Error('PNG rendering returned an empty or invalid image.');
  }

  const image = await decodeImage(blob);
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;

  try {
    if (image.width === 0 || image.height === 0) {
      throw new Error('PNG rendering returned an image with no dimensions.');
    }

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('Could not inspect the generated PNG.');

    context.drawImage(image.source, 0, 0, canvas.width, canvas.height);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const firstColor = [data[0], data[1], data[2], data[3]];
    let distinctPixels = 0;

    for (let offset = 4; offset < data.length; offset += 4) {
      const colorDistance =
        Math.abs(data[offset] - firstColor[0]) +
        Math.abs(data[offset + 1] - firstColor[1]) +
        Math.abs(data[offset + 2] - firstColor[2]) +
        Math.abs(data[offset + 3] - firstColor[3]);
      if (colorDistance > 24) distinctPixels += 1;
    }

    if (distinctPixels < 3) {
      throw new Error('The rendered PNG appears blank. Nothing was downloaded.');
    }
  } finally {
    image.dispose();
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function createSlidePng(node: HTMLElement): Promise<Blob> {
  setCaptureMode(true);
  let animatedSlide: HTMLElement | null = null;
  let previousStyle: string | null = null;

  try {
    animatedSlide = node.querySelector<HTMLElement>('[data-capture-motion]');
    previousStyle = animatedSlide?.getAttribute('style') ?? null;
    if (animatedSlide) {
      animatedSlide.style.setProperty('transition', 'none', 'important');
      animatedSlide.style.setProperty('transform', 'none', 'important');
      animatedSlide.style.setProperty('opacity', '1', 'important');
    }

    await document.fonts?.ready;

    const images = Array.from(node.querySelectorAll('img'));
    await Promise.all(images.map((image) => image.decode()));
    const countups = Array.from(node.querySelectorAll<HTMLElement>('[data-capture-count]'));
    let countsSettled = countups.length === 0;
    for (let attempt = 0; attempt < 10 && !countsSettled; attempt += 1) {
      await nextPaint();
      countsSettled = countups.every(
        (countup) => countup.textContent === countup.dataset.captureCount,
      );
    }
    if (!countsSettled) {
      throw new Error('Animated metrics did not settle before PNG capture.');
    }
    await nextPaint();

    const { width, height } = node.getBoundingClientRect();
    if (width <= 0 || height <= 0) {
      throw new Error('Could not determine the slide dimensions for export.');
    }

    const blob = await toBlob(node, {
      width,
      height,
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: CAPTURE_BACKGROUND,
      fontEmbedCSS: FONT_EMBED_CSS,
      filter: (element) =>
        !(element instanceof HTMLElement && element.dataset.captureHide === 'true'),
    });

    if (!blob) throw new Error('PNG rendering returned no image.');
    await assertVisiblePng(blob);
    return blob;
  } finally {
    if (animatedSlide) {
      if (previousStyle === null) animatedSlide.removeAttribute('style');
      else animatedSlide.setAttribute('style', previousStyle);
    }
    setCaptureMode(false);
  }
}

export function downloadPng(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.append(link);

  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
