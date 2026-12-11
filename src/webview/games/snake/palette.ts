import type { Palette } from '../../engine/Sprites';
import type { ThemeInfo } from '../../engine/Theme';

/** `f` draws in the snake/wall colour, `a` (food and critters) in the accent colour. */
export interface SnakePalette extends Palette {
  readonly background: string;
  readonly ink: string;
  readonly accent: string;
  readonly f: string;
  readonly a: string;
}

/** Theme values are raw CSS colours, used directly as `fillStyle`; a new object per theme refreshes the sprite cache. */
export function buildPalette(theme: ThemeInfo): SnakePalette {
  return {
    background: theme.background,
    ink: theme.foreground,
    accent: theme.accent,
    f: theme.foreground,
    a: theme.accent,
  };
}
