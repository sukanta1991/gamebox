import type { Palette } from '../../engine/Sprites';
import type { ThemeInfo } from '../../engine/Theme';

/** Single letters are sprite pixels: `f` ink, `a` accent, `n` background, `g`/`o`/`v` the bugs, `r`/`w` breakpoints. */
export interface DebugDashPalette extends Palette {
  readonly background: string;
  readonly ink: string;
  readonly accent: string;
}

export interface DebugDashColors {
  readonly sprites: DebugDashPalette;
  /** Opacity of the circuit traces, so they stay behind the action. */
  readonly traceAlpha: number;
  readonly fragmentAlpha: number;
  /** Opacity of frozen bugs. */
  readonly frozenAlpha: number;
}

const BUGS_ON_DARK = { g: '#6fcf7c', o: '#e8a33d', v: '#b98ae0' } as const;
const BUGS_ON_LIGHT = { g: '#1f7a33', o: '#a35a00', v: '#7437a8' } as const;

/** High-contrast themes use only the theme's own colours at full opacity; the shapes tell the bugs apart. */
export function buildColors(theme: ThemeInfo): DebugDashColors {
  const { background, foreground: ink, accent } = theme;
  const highContrast = theme.kind === 'high-contrast' || theme.kind === 'high-contrast-light';
  const bugs = highContrast ? { g: ink, o: ink, v: ink } : theme.kind === 'light' ? BUGS_ON_LIGHT : BUGS_ON_DARK;
  const breakpoint = highContrast ? { r: accent, w: background } : { r: '#e5484d', w: '#ffffff' };
  return {
    sprites: { background, ink, accent, f: ink, a: accent, n: background, ...bugs, ...breakpoint },
    traceAlpha: highContrast ? 1 : 0.55,
    fragmentAlpha: highContrast ? 1 : 0.65,
    frozenAlpha: highContrast ? 1 : 0.6,
  };
}
