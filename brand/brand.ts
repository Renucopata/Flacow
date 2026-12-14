/**
 * The whole look of the app lives in this folder:
 *
 *   brand.ts    name, colours, fonts, corner radius   (this file)
 *   fonts.css   which font files are loaded
 *   logo.svg    the logo mark (square, transparent background)
 *
 * Nothing outside /brand contains a colour, a font name or the app name.
 * App icons, the browser bar colour and the install screen are generated from here too.
 */
export const brand = {
  name: 'Flacow',
  // \n starts a new line
  tagline: 'Cada serie.\nCada comida.',
  description: 'Registra tus entrenamientos y tu comida.',

  colors: {
    /** Page background */
    background: '#EAF1ED',
    /** Cards, sheets and inputs that sit on the background */
    surface: '#FFFFFF',
    /** Quiet fills: chips, input wells, pressed states */
    muted: '#DCE7E1',
    /** Hairlines and input borders */
    line: '#C5D4CC',

    /** Main text */
    ink: '#10302A',
    /** Secondary text */
    inkSoft: '#4A665E',

    /** The big dark blocks (screen headers, sign in) */
    hero: '#10302A',
    onHero: '#F3F8F5',
    onHeroSoft: '#A9C4BA',
    /** Empty track on top of a hero block */
    heroTrack: '#2A5147',

    /** The one main action on a screen */
    primary: '#FFC91F',
    onPrimary: '#10302A',

    /** A finished set, a saved thing */
    success: '#16855A',
    successSoft: '#D3EEDF',
    onSuccess: '#FFFFFF',

    /** Delete, errors */
    danger: '#B93226',
    dangerSoft: '#FBE4E0',

    /** Nutrition. Same colours as the 25, 20 and 15 kg competition plates. */
    protein: '#D1453B',
    carbs: '#2F6FDE',
    fat: '#E0A100',
  },

  fonts: {
    /** Headings and big numbers */
    display: "'Archivo Variable', system-ui, sans-serif",
    /** Set to '100%' if the display font has no width axis */
    displayStretch: '118%',
    displayWeight: '800',
    /** Everything else */
    body: "'Archivo Variable', system-ui, sans-serif",
  },

  radius: {
    small: '10px',
    medium: '16px',
    large: '26px',
  },

  logo: {
    /** Tile behind the logo mark, in the app and on the home screen icon */
    background: '#FFC91F',
  },
} as const;

const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

/** Turns the values above into the CSS variables that src/styles.css reads. */
export function brandCss(): string {
  const vars = [
    ...Object.entries(brand.colors).map(([k, v]) => `--brand-${kebab(k)}:${v}`),
    ...Object.entries(brand.radius).map(([k, v]) => `--brand-radius-${k}:${v}`),
    `--brand-font-display:${brand.fonts.display}`,
    `--brand-font-body:${brand.fonts.body}`,
    `--brand-display-stretch:${brand.fonts.displayStretch}`,
    `--brand-display-weight:${brand.fonts.displayWeight}`,
    `--brand-logo-background:${brand.logo.background}`,
  ];
  return `:root{${vars.join(';')}}`;
}
