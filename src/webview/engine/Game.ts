import type { GameOptionValue } from '../../shared/types';
import type { AudioSynth } from './AudioSynth';
import type { Rng } from './Rng';
import type { ThemeInfo } from './Theme';

export interface GameContext {
  /** Already scaled: draw in logical game pixels. */
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  readonly rng: Rng;
  readonly audio: AudioSynth;
  readonly theme: ThemeInfo;
  readonly reducedMotion: boolean;
}

export interface Game {
  init(context: GameContext): void;
  /** Starts a fresh run. */
  reset(): void;
  update(dtMs: number): void;
  /** `alpha` is the fraction of a fixed step elapsed since the last update, for interpolation. */
  render(alpha: number): void;
  /** Receives every mapped action except `pause`, which the shell handles. */
  onAction(action: string, pressed: boolean): void;
  onThemeChange?(theme: ThemeInfo): void;
  /** Receives the selected option values; takes effect from the next `reset()`, never mid-run. */
  configure?(options: Readonly<Record<string, GameOptionValue>>): void;
  readonly score: number;
  readonly isOver: boolean;
  /** While true the shell hides the HUD score, so toggling it blinks the score (e.g. on milestones). */
  readonly scoreFlash?: boolean;
  /** Short mode tag saved with the score, e.g. `L5 Box`. */
  readonly scoreDetail?: string;
  dispose(): void;
}

export interface GameOptionDefinition {
  readonly id: string;
  readonly label: string;
  readonly values: readonly GameOptionValue[];
  format?(value: GameOptionValue): string;
}

export interface GameDefinition {
  readonly title: string;
  /** Logical resolution in game pixels. */
  readonly width: number;
  readonly height: number;
  /** Human-readable labels for the key hints, keyed by action. */
  readonly actionLabels: Readonly<Record<string, string>>;
  /** Shown as selectors in the menu; ids must match the manifest options. */
  readonly options?: readonly GameOptionDefinition[];
  /** `'above'` gives the score its own row above the canvas, for games that draw indicators along their top edge. Defaults to `'overlay'`. */
  readonly hudPlacement?: 'overlay' | 'above';
  create(): Game;
}
