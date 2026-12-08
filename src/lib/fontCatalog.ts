import { GOOGLE_FONT_CSS_FAMILIES, GOOGLE_FONTS } from './theme';

const fontLoaders: Record<(typeof GOOGLE_FONTS)[number], () => Promise<unknown>> = {
  Inter: () => import('@fontsource-variable/inter'),
  Roboto: () => import('@fontsource-variable/roboto'),
  'Open Sans': () => import('@fontsource-variable/open-sans'),
  Lato: () => import('@fontsource/lato'),
  Montserrat: () => import('@fontsource-variable/montserrat'),
  Poppins: () => import('@fontsource/poppins'),
  Raleway: () => import('@fontsource-variable/raleway'),
  'Source Sans 3': () => import('@fontsource/source-sans-3'),
  Ubuntu: () => import('@fontsource/ubuntu'),
  Manrope: () => import('@fontsource-variable/manrope'),
  'Space Grotesk': () => import('@fontsource-variable/space-grotesk'),
  Outfit: () => import('@fontsource-variable/outfit'),
  'Plus Jakarta Sans': () => import('@fontsource-variable/plus-jakarta-sans'),
  'DM Sans': () => import('@fontsource-variable/dm-sans'),
  Urbanist: () => import('@fontsource-variable/urbanist'),
};

export async function loadGoogleFont(name: string): Promise<void> {
  if (!GOOGLE_FONTS.includes(name as (typeof GOOGLE_FONTS)[number])) {
    throw new Error(`Font "${name}" is not available in the local font library.`);
  }

  const fontName = name as (typeof GOOGLE_FONTS)[number];
  await fontLoaders[fontName]();

  const cssFamily = GOOGLE_FONT_CSS_FAMILIES[fontName];
  if (!document.fonts) throw new Error(`This browser cannot load ${name}.`);

  const loadedFaces = await document.fonts.load(`400 16px "${cssFamily}"`, 'Aa');
  if (loadedFaces.length === 0) {
    throw new Error(`The local font file for ${name} did not load.`);
  }
}
