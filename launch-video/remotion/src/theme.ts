import { Easing } from 'remotion';

// The app's dark UI (frontend/src/app/styles/index.css) and the brand.
export const C = {
  bg: '#0B0E13',
  surface: '#131821',
  surfaceHi: '#1A212C',
  nav: '#0E1218',
  border: '#222B38',
  borderHi: '#364252',
  text: '#E8ECF2',
  text2: '#A7B1C0',
  muted: '#7E8A9B',
  volt: '#C8F542',
  voltLight: '#DCFA7C',
  ai: '#CDBBFF',
  aiDeep: '#9B7BFF',
  gold: '#F2C94C',
  green: '#0C522E',
  logo: '#ECF6EF',
  success: '#7FDDB0',
  successBg: 'rgba(61, 170, 119, 0.16)',
  successBorder: 'rgba(127, 221, 176, 0.35)',
  club: '#E08A3C',
} as const;

export const FONT = '"Inter Variable", Inter, system-ui, sans-serif';

/** The house curve: a fast start and a long, soft landing. */
export const EASE = Easing.bezier(0.16, 1, 0.3, 1);
export const EASE_IN = Easing.bezier(0.7, 0, 0.84, 0);
export const EASE_INOUT = Easing.bezier(0.65, 0, 0.35, 1);

export const headline = (size: number): React.CSSProperties => ({
  fontFamily: FONT,
  fontWeight: 700,
  fontSize: size,
  letterSpacing: '-0.04em',
  lineHeight: 1.02,
  color: C.text,
});
