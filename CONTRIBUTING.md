# Contributing to GameBox

Thanks for your interest in contributing! This document explains how to set up the project, make changes, add a game, and release. By participating, you agree to abide by our [Code of Conduct](./CODE_OF_CONDUCT.md).

## Getting started

**Prerequisites:** Node.js 24+ and VS Code 1.95+.

```bash
git clone https://github.com/sukanta1991/gamebox.git
cd gamebox
npm install
npm run build
```

Press **F5** in VS Code to launch an Extension Development Host with GameBox loaded. Use the **Run Web Extension** launch configuration to try the browser (vscode.dev) build.

## Development workflow

| Command | Purpose |
| --- | --- |
| `npm run build` | Production bundles: desktop host, web host, and one webview bundle per game. Fails if a webview bundle exceeds 150 KB. |
| `npm run watch` | Rebuild on change (used by F5). |
| `npm run typecheck` | Type-check host, webview, and test code. |
| `npm run lint` | Run ESLint on the whole repository. |
| `npm run test:unit` | Unit tests (Vitest). |
| `npm run test:unit:coverage` | Unit tests with coverage (`coverage/lcov.info`). |
| `npm run test:integration` | Tests inside a downloaded VS Code desktop. |
| `npm run test:web` | The same tests inside VS Code for the web (headless Chromium; run `npx playwright install chromium` once). |
| `npm test` | Build, unit, and desktop integration tests. |
| `npm run package` | Produce a `.vsix`. |

Please run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run test:web` before opening a pull request.

## Project layout

- `src/extension/` – extension host: activation, game registry, sidebar, status bar, webview panels, score store, settings. Uses only VS Code and web APIs so it runs on desktop and in the browser.
- `src/shared/` – message protocol, validators, and types shared by the host and webviews.
- `src/webview/engine/` – game runtime: fixed-step loop, input mapping, synthesized audio, pixel sprites, theme, canvas scaling, host bridge.
- `src/webview/shell/` – menus, HUD, pause, game over, name entry, and leaderboard around every game.
- `src/webview/games/<id>/` – one folder per game.
- `test/unit/` – Vitest unit tests (per-game tests in `test/unit/games/<id>/`). `test/integration/` – tests run inside VS Code desktop and web. `test/web/` – web test runner.

## Adding a game

Everything specific to a game lives in `src/webview/games/<id>/`, where `<id>` is the folder name and the game id:

1. `manifest.ts` exports `manifest` (`id`, `title`, `description`, codicon `icon`, `actions` including `pause`, `modes`, optional `options`). It is bundled into the extension host too, so it may import only from `src/shared` (enforced by ESLint).
2. A class implementing `Game` from `src/webview/engine/Game.ts`. Keep simulation separate from drawing so it can be unit-tested without a canvas (see `games/snake/World.ts` and `games/pong/World.ts`).
3. `sounds.ts` with the game's tones for `AudioSynth.play(tones)`.
4. `index.ts` that imports `../../shell/styles.css` and calls `runGame({ title, width, height, actionLabels, options, create })`. esbuild finds it automatically and emits `dist/webview/<id>.js` and `<id>.css`. If the game draws indicators along its top edge, add `hudPlacement: 'above'` so the score gets its own row above the canvas instead of overlapping it (see Snake).

Outside the folder:

5. Add one import line for the manifest in `src/extension/registry/GameRegistry.ts`.
6. Contribute `gamebox.<id>.keys.<action>` for every action, and `gamebox.<id>.<option>` for every option (an `enum` or an `integer` range matching the option values), in `package.json`. New games don't get their own `Play X` command; they open from **Open Game...** and the sidebar.
7. Add unit tests in `test/unit/games/<id>/`. `test/unit/registry.test.ts` fails if a game folder is not registered or its settings are missing.
8. Update `README.md`, `CHANGELOG.md`, and in `site/index.html` add a card to both the games grid and the controls grid (one row per action, listing its default keys).

Games draw pixel art from code (no image or audio files), must not allocate in the per-frame path, and must stop requesting frames when paused.

## Making changes

1. Create a branch from `main`: `git checkout -b feat/my-change`.
2. Keep changes focused and small. Add or update tests where it makes sense.
3. Follow the existing code style (TypeScript strict, ESLint). Comment only where clarification is genuinely needed.
4. Update documentation (`README.md`, `CHANGELOG.md` under **Unreleased**) when behavior changes.

## Commit messages

Use clear, imperative commit messages (for example "Fix rocket hitbox at high speed"). Reference related issues where applicable (for example `Fixes #12`).

## Pull requests

- Fill out the pull request template.
- Ensure CI and the SonarCloud quality gate are green. Fork PRs are analyzed in a separate trusted workflow after CI passes.
- Describe what you changed and how you tested it. Screenshots or GIFs are welcome for visual changes.

## Reporting bugs and requesting features

Please use the [issue templates](https://github.com/sukanta1991/gamebox/issues/new/choose). Include your VS Code version, OS, extension version, and whether you use desktop VS Code or vscode.dev.

## Releases

Maintainers release by pushing a tag; CI builds, attests, and publishes the VSIX to the VS Code Marketplace, Open VSX, and a GitHub Release.

1. Move the entries under `## [Unreleased]` in `CHANGELOG.md` to `## [X.Y.Z] - YYYY-MM-DD`.
2. Set `version` in `package.json` to `X.Y.Z` and merge to `main` through a pull request.
3. Pre-release: `git tag vX.Y.Z-pre && git push origin vX.Y.Z-pre`.
4. Stable: `git tag vX.Y.Z && git push origin vX.Y.Z`.

The tag must match `package.json` (`vX.Y.Z` or `vX.Y.Z-pre`) and point to a commit on `main`, and `CHANGELOG.md` must have a `## [X.Y.Z]` section (used as the release notes), or the publish job stops before publishing anything. A version number can be published only once per store, so after `vX.Y.Z-pre` the next stable release needs a higher version (for example `X.Y.(Z+1)`).

## License

By contributing, you agree that your contributions will be licensed under the [Apache License 2.0](./LICENSE), as described in section 5 of the license, without any additional terms or conditions.
