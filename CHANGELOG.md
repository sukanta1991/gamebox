# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
