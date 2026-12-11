import { MAX_NAME_LENGTH, MAX_SCORE, sanitizeName } from '../../shared/scoring';
import type { GameOptionValue, GameSettings, GameView, ScoreEntry } from '../../shared/types';
import { AudioSynth } from '../engine/AudioSynth';
import { GameCanvas } from '../engine/Canvas';
import type { Game, GameDefinition } from '../engine/Game';
import { getHostBridge, type HostBridge } from '../engine/HostBridge';
import { formatKey, Input } from '../engine/Input';
import { Loop } from '../engine/Loop';
import { createRng } from '../engine/Rng';
import { readTheme, watchTheme } from '../engine/Theme';
import { h } from './dom';

type Screen = 'loading' | 'menu' | 'playing' | 'paused' | 'gameover' | 'leaderboard';
type GameOverMode = 'waiting' | 'initials' | 'buttons';

const PAUSE_ACTION = 'pause';
const TITLE_ID = 'screen-title';

export function runGame(definition: GameDefinition): Shell {
  const root = document.getElementById('app');
  if (!root) {
    throw new Error('Missing #app root');
  }
  return new Shell(definition, getHostBridge(), root);
}

/** Owns the screen flow (menu, play, pause, game over, leaderboard) around one game. */
export class Shell {
  private screen: Screen = 'loading';
  private settings: GameSettings = { soundEnabled: true, keys: {}, options: {} };
  private scores: readonly ScoreEntry[] = [];
  private lastInitials = '';
  private highlightRank: number | undefined;
  private finalScore = 0;
  private shownScore = -1;
  private flashing = false;
  private initialized = false;

  private readonly game: Game;
  private readonly audio = new AudioSynth();
  private readonly input: Input;
  private readonly loop: Loop;
  private readonly stage: HTMLElement;
  private readonly hudBest: HTMLElement;
  private readonly hudScore: HTMLElement;
  private readonly overlay: HTMLElement;
  private readonly live: HTMLElement;
  private readonly optionSelects = new Map<string, HTMLSelectElement>();

  constructor(
    private readonly definition: GameDefinition,
    private readonly bridge: HostBridge,
    root: HTMLElement,
  ) {
    const canvasElement = h('canvas', { attrs: { role: 'img', 'aria-label': `${definition.title} game area` } });
    this.hudBest = h('span', { className: 'hud-best' });
    this.hudScore = h('span', { className: 'hud-score' });
    const hudAbove = definition.hudPlacement === 'above';
    const hud = h('div', { className: 'hud', attrs: { 'aria-hidden': 'true' } }, this.hudBest, this.hudScore);
    this.stage = h(
      'div',
      { className: hudAbove ? 'stage hud-above' : 'stage', attrs: { tabindex: '-1' } },
      hud,
      canvasElement,
    );
    const viewport = h('div', { className: 'viewport' }, this.stage);
    this.overlay = h('div', { className: 'overlay' });
    this.live = h('div', { className: 'sr-only', attrs: { 'aria-live': 'polite' } });
    root.replaceChildren(viewport, this.overlay, this.live);

    this.game = definition.create();
    this.input = new Input({}, (action, pressed) => {
      if (action !== PAUSE_ACTION) {
        this.game.onAction(action, pressed);
      }
    });
    this.loop = new Loop({ update: (dt) => this.update(dt), render: (alpha) => this.render(alpha) });
    const canvas = new GameCanvas(
      canvasElement,
      definition.width,
      definition.height,
      viewport,
      () => this.renderStill(),
      hudAbove ? () => hud.offsetHeight : undefined,
    );
    this.game.init({
      ctx: canvas.ctx,
      width: definition.width,
      height: definition.height,
      rng: createRng(),
      audio: this.audio,
      theme: readTheme(),
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
    this.game.reset();
    this.initialized = true;
    this.updateBest();
    this.renderStill();

    watchTheme((theme) => {
      this.game.onThemeChange?.(theme);
      this.renderStill();
    });
    window.addEventListener('keydown', (event) => this.onKeyDown(event), true);
    window.addEventListener('keyup', (event) => this.onKeyUp(event), true);
    window.addEventListener('pointerdown', () => this.audio.unlock());
    window.addEventListener('blur', () => this.pause());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pause();
      }
    });

    bridge.on('init', (message) => {
      this.applySettings(message.settings);
      this.scores = message.scores;
      this.lastInitials = message.lastInitials;
      this.updateBest();
      this.show(this.initialView());
    });
    bridge.on('settingsChanged', (message) => this.applySettings(message.settings));
    bridge.on('gameOverResult', (message) => {
      if (this.screen === 'gameover' && message.score === this.finalScore) {
        this.lastInitials = message.lastInitials;
        this.renderGameOver(message.qualifies ? 'initials' : 'buttons');
      }
    });
    bridge.on('scoresUpdated', (message) => {
      this.scores = message.scores;
      this.highlightRank = message.rank;
      this.updateBest();
      if (message.rank !== undefined) {
        this.announce(`Score saved at rank ${message.rank}.`);
        this.show('leaderboard');
      } else if (this.screen === 'leaderboard') {
        this.show('leaderboard');
      }
    });
    bridge.on('showView', (message) => {
      this.pause();
      this.show(message.view);
    });

    this.renderLoading();
    bridge.post({ type: 'ready' });
  }

  private initialView(): GameView {
    const view = this.bridge.state?.view ?? document.body.dataset.view;
    return view === 'leaderboard' ? 'leaderboard' : 'menu';
  }

  private applySettings(settings: GameSettings): void {
    this.settings = settings;
    this.input.setKeymap(settings.keys);
    this.audio.muted = !settings.soundEnabled;
    this.game.configure?.(settings.options);
    for (const [id, select] of this.optionSelects) {
      const value = settings.options[id];
      if (value !== undefined) {
        select.value = String(value);
      }
    }
    if (this.screen === 'menu' || this.screen === 'leaderboard') {
      this.game.reset();
      this.renderStill();
    }
  }

  private setOption(id: string, value: GameOptionValue): void {
    this.applySettings({ ...this.settings, options: { ...this.settings.options, [id]: value } });
    this.bridge.post({ type: 'setOption', option: id, value });
  }

  // Screen transitions

  private show(view: GameView): void {
    this.loop.stop();
    this.input.releaseAll();
    this.game.reset();
    this.shownScore = -1;
    this.screen = view;
    this.bridge.state = { view };
    if (view === 'menu') {
      this.renderMenu();
    } else {
      this.renderLeaderboard();
    }
    this.renderStill();
  }

  private play(): void {
    this.audio.unlock();
    this.game.reset();
    this.shownScore = -1;
    this.highlightRank = undefined;
    this.screen = 'playing';
    this.hideOverlay();
    this.stage.focus();
    this.loop.start();
  }

  private pause(): void {
    if (this.screen !== 'playing') {
      return;
    }
    this.loop.stop();
    this.input.releaseAll();
    this.screen = 'paused';
    this.renderPaused();
  }

  private resume(): void {
    if (this.screen !== 'paused') {
      return;
    }
    this.screen = 'playing';
    this.hideOverlay();
    this.stage.focus();
    this.loop.start();
  }

  private onGameOver(): void {
    this.input.releaseAll();
    this.finalScore = Math.min(Math.floor(this.game.score), MAX_SCORE);
    this.screen = 'gameover';
    this.announce(`Game over. Score ${this.finalScore}.`);
    this.renderGameOver('waiting');
    const detail = this.game.scoreDetail;
    this.bridge.post({ type: 'gameOver', score: this.finalScore, ...(detail === undefined ? {} : { detail }) });
  }

  // Loop callbacks

  private update(dtMs: number): void {
    this.game.update(dtMs);
    if (this.game.isOver) {
      this.loop.stop();
      this.onGameOver();
    }
  }

  private render(alpha: number): void {
    this.game.render(alpha);
    this.updateHud();
  }

  private renderStill(): void {
    if (this.initialized) {
      this.render(1);
    }
  }

  private updateHud(): void {
    const score = Math.floor(this.game.score);
    if (score !== this.shownScore) {
      this.shownScore = score;
      this.hudScore.textContent = pad(score);
    }
    const flash = this.game.scoreFlash === true;
    if (flash !== this.flashing) {
      this.flashing = flash;
      this.hudScore.classList.toggle('flash', flash);
    }
  }

  private updateBest(): void {
    this.hudBest.textContent = `HI ${pad(this.scores[0]?.score ?? 0)}`;
  }

  // Keyboard

  private onKeyDown(event: KeyboardEvent): void {
    this.audio.unlock();
    const isPause = this.input.actionsFor(event.code).includes(PAUSE_ACTION);
    switch (this.screen) {
      case 'playing':
        if (isPause) {
          event.preventDefault();
          if (!event.repeat) {
            this.pause();
          }
        } else {
          this.input.keyDown(event);
        }
        return;
      case 'paused':
        if (isPause) {
          event.preventDefault();
          if (!event.repeat) {
            this.resume();
          }
        }
        return;
      case 'leaderboard':
        if (event.code === 'Escape') {
          event.preventDefault();
          this.show('menu');
        }
        return;
    }
    // A key still held from gameplay must not auto-repeat into a freshly focused button.
    if (event.repeat) {
      event.preventDefault();
    }
  }

  private onKeyUp(event: KeyboardEvent): void {
    if (this.screen === 'playing') {
      this.input.keyUp(event);
    }
  }

  // Overlay screens

  private renderLoading(): void {
    // A status message, not a dialog: there is no heading to label it and nothing to focus.
    this.overlay.replaceChildren(h('p', { className: 'panel', text: 'Loading…', attrs: { role: 'status' } }));
    this.overlay.hidden = false;
  }

  private renderMenu(): void {
    const sound = button(this.soundLabel(), () => {
      const enabled = !this.settings.soundEnabled;
      this.applySettings({ ...this.settings, soundEnabled: enabled });
      this.bridge.post({ type: 'setSound', enabled });
      sound.textContent = this.soundLabel();
      sound.setAttribute('aria-pressed', String(enabled));
    });
    sound.setAttribute('aria-pressed', String(this.settings.soundEnabled));

    this.optionSelects.clear();
    const optionDefs = this.definition.options ?? [];
    const options = h('div', { className: 'options' });
    for (const option of optionDefs) {
      const id = `option-${option.id}`;
      const select = h(
        'select',
        { attrs: { id } },
        ...option.values.map((value) => h('option', { text: option.format?.(value) ?? String(value), attrs: { value: String(value) } })),
      );
      select.value = String(this.settings.options[option.id] ?? option.values[0]);
      select.addEventListener('change', () => {
        const value = option.values.find((candidate) => String(candidate) === select.value);
        if (value !== undefined) {
          this.setOption(option.id, value);
        }
      });
      this.optionSelects.set(option.id, select);
      options.append(h('label', { text: option.label, attrs: { for: id } }), select);
    }
    const hints = h('dl', { className: 'keys' });
    for (const [action, label] of Object.entries(this.definition.actionLabels)) {
      const keys = this.settings.keys[action] ?? [];
      hints.append(h('dt', { text: label }), h('dd', { text: keys.map(formatKey).join(' / ') || 'Not set' }));
    }

    this.setOverlay(
      heading(this.definition.title),
      h(
        'div',
        { className: 'actions' },
        button('Play', () => this.play()),
        button('High scores', () => this.show('leaderboard')),
        sound,
      ),
      optionDefs.length > 0 ? options : undefined,
      hints,
    );
  }

  private renderPaused(): void {
    const keys = (this.settings.keys[PAUSE_ACTION] ?? []).map(formatKey).join(' / ');
    this.setOverlay(
      heading('Paused'),
      h(
        'div',
        { className: 'actions' },
        button('Resume', () => this.resume()),
        button('Quit to menu', () => this.show('menu')),
      ),
      keys && h('p', { className: 'hint', text: `Press ${keys} to resume.` }),
    );
  }

  private renderGameOver(mode: GameOverMode): void {
    const summary = h('p', { className: 'score', text: `Score ${this.finalScore}` });
    if (mode === 'waiting') {
      this.setOverlay(heading('Game over'), summary);
      return;
    }
    if (mode === 'buttons') {
      this.setOverlay(
        heading('Game over'),
        summary,
        h(
          'div',
          { className: 'actions' },
          button('Play again', () => this.play()),
          button('High scores', () => this.show('leaderboard')),
          button('Menu', () => this.show('menu')),
        ),
      );
      return;
    }

    const field = h('input', {
      attrs: {
        id: 'player-name',
        type: 'text',
        maxlength: String(MAX_NAME_LENGTH),
        autocomplete: 'off',
        spellcheck: 'false',
        'aria-describedby': 'name-error',
      },
    });
    field.value = this.lastInitials;
    const error = h('p', { className: 'error', attrs: { id: 'name-error', role: 'alert' } });
    const save = h('button', { text: 'Save', attrs: { type: 'submit' } });
    const form = h(
      'form',
      { className: 'initials' },
      h('label', { text: 'New high score! Your name', attrs: { for: 'player-name' } }),
      field,
      error,
      h('div', { className: 'actions' }, save, button('Skip', () => this.renderGameOver('buttons'))),
    );
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = sanitizeName(field.value);
      if (name === undefined) {
        error.textContent = `Use 1–${MAX_NAME_LENGTH} letters, numbers, spaces, - or _.`;
        field.setAttribute('aria-invalid', 'true');
        field.focus();
        return;
      }
      this.lastInitials = name;
      field.disabled = true;
      save.disabled = true;
      save.textContent = 'Saving…';
      this.bridge.post({ type: 'submitScore', score: this.finalScore, name });
    });
    form.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.renderGameOver('buttons');
      }
    });
    this.setOverlay(heading('Game over'), summary, form);
    field.select();
  }

  private renderLeaderboard(): void {
    const showDetail = this.scores.some((entry) => entry.detail !== undefined);
    const body = h('tbody');
    this.scores.forEach((entry, index) => {
      const rank = index + 1;
      const highlighted = rank === this.highlightRank;
      body.append(
        h(
          'tr',
          { className: highlighted ? 'highlight' : '', attrs: highlighted ? { 'aria-current': 'true' } : {} },
          h('td', { className: 'num', text: String(rank) }),
          h('td', { text: entry.name }),
          h('td', { className: 'num', text: String(entry.score) }),
          showDetail && h('td', { text: entry.detail ?? '' }),
          h('td', { text: new Date(entry.at).toLocaleDateString() }),
        ),
      );
    });
    const table =
      this.scores.length > 0
        ? h(
            'table',
            { className: 'scores' },
            h(
              'thead',
              {},
              h(
                'tr',
                {},
                h('th', { text: '#', attrs: { scope: 'col' } }),
                h('th', { text: 'Name', attrs: { scope: 'col' } }),
                h('th', { text: 'Score', attrs: { scope: 'col' } }),
                showDetail && h('th', { text: 'Mode', attrs: { scope: 'col' } }),
                h('th', { text: 'Date', attrs: { scope: 'col' } }),
              ),
            ),
            body,
          )
        : h('p', { className: 'hint', text: 'No scores yet. Play a game to set one.' });

    this.setOverlay(
      heading('High scores'),
      table,
      h(
        'div',
        { className: 'actions' },
        button('Play', () => this.play()),
        button('Back', () => this.show('menu')),
      ),
    );
  }

  private setOverlay(...children: (Node | '' | undefined)[]): void {
    const panel = h('section', { className: 'panel', attrs: { role: 'dialog', 'aria-labelledby': TITLE_ID } }, ...children);
    this.overlay.replaceChildren(panel);
    this.overlay.hidden = false;
    panel.querySelector<HTMLElement>('input, button')?.focus();
  }

  private hideOverlay(): void {
    this.overlay.hidden = true;
    this.overlay.replaceChildren();
  }

  private announce(text: string): void {
    this.live.textContent = text;
  }

  private soundLabel(): string {
    return `Sound: ${this.settings.soundEnabled ? 'On' : 'Off'}`;
  }
}

function heading(text: string): HTMLHeadingElement {
  return h('h1', { text, attrs: { id: TITLE_ID } });
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  return h('button', { text: label, attrs: { type: 'button' }, onClick });
}

function pad(score: number): string {
  return String(score).padStart(5, '0');
}
