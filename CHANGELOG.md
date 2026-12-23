# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.0] - 2026-12-23

### Added

- Debug Dash: steer a robot through a circuit-board maze and collect every code fragment while a beetle, an ant and a spider hunt you, each in its own way. Breakpoints freeze the bugs so you can squash them, goto pads carry you across the maze, and coffee gives points and speed. Three mazes, three lives plus a bonus life, and colours from your VS Code theme.
- Debug Dash options in the menu (Difficulty and First maze), saved as settings so they also appear in the Settings editor.

## [0.3.0] - 2026-12-15

### Added

- Pong: a single-player paddle duel against a CPU with Easy, Normal and Hard difficulty, a winning score of 5, 7 or 11, ball angles that depend on where it meets the paddle, a round ball with a fading trail, synthesized sound effects, and colours from your VS Code theme.
- Pong options in the menu (Difficulty, winning score, and Theme), saved as settings so they also appear in the Settings editor.
- Pong theme setting (`gamebox.pong.theme`): `auto` follows your VS Code theme; `dark` uses a high-clarity dark court. High-contrast themes always keep their own colours.
- High-score tables show the Pong mode a score was set in (for example `Hard to 11`).
- Pong rally streaks: a visible counter for long rallies and a score bonus for each hit beyond the first few, paid out when you win that point.
- Pong paddle spin: moving your paddle as the ball arrives adds spin to the return, within the usual maximum bounce angle.
- Pong power-ups: a grow, slow, or fireball pickup appears from time to time in the middle of the court, with its own sound, icon, and timed effect.

## [0.2.0] - 2026-12-14

### Added

- Snake: the classic phone-style snake with starting levels 1–9 that speed up as you eat, six mazes (No maze, Box, Tunnel, Mill, Rails, Apartment), timed bonus critters, wrap-around edges, and colours from your VS Code theme.
- Game options in the menu (Snake's Level and Maze), saved as settings so they also appear in the Settings editor.
- High-score tables show the mode a score was set in (for example `L5 Box`) for games that record one.

### Changed

- Each game now lives entirely in its own folder (manifest, sounds, and entry point), and game bundles are discovered automatically.

## [0.1.0] - 2026-12-09

### Added

- The Runner: jump over brick walls and duck under rockets, with variable jump height, fast fall, rising speed, wall clusters, rockets at three heights from 300 points, and a day/night cycle every 700 points.
- GameBox sidebar, status bar launcher, and commands to open games, show high scores, and reset high scores.
- Top 10 high scores per game with player names, synced through Settings Sync.
- Configurable keys, sound toggle, pause on Esc/P and when the tab or window loses focus.
- Light, dark, and high-contrast game palettes; keyboard-only menus, screen-reader labels, and reduced motion support.
- Runs on VS Code desktop and in the browser (vscode.dev, github.dev).
