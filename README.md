# GameBox - Code Break Games

Casual mini-games you can play inside VS Code during your code breaks. No accounts, no network, no telemetry: just open the sidebar and play.

![The Runner: jumping over walls and ducking under rockets](images/screenshots/runner.gif)

## Games

### The Runner

Run as far as you can through the city. Jump over brick walls, duck under rockets, and watch the day turn to night as your score climbs.

- Hold jump for a higher jump; tap for a short hop. Press duck in the air to drop faster.
- Rockets appear from 300 points and fly at three heights: jump the low ones, duck the middle ones, and stay on the ground for the high ones.
- The speed keeps increasing, walls start to come in groups, and every 700 points day and night swap.

| Day | Night | High contrast |
| --- | --- | --- |
| ![Day](images/screenshots/runner-day.png) | ![Night](images/screenshots/runner-night.png) | ![High contrast](images/screenshots/runner-high-contrast.png) |

More games are on the way.

## Getting started

Open a game in any of these ways:

- Click the **GameBox** icon in the Activity Bar and pick a game.
- Click **GameBox** in the status bar.
- Run **GameBox: Open Game...** or **GameBox: Play The Runner** from the Command Palette.

![Menu](images/screenshots/menu.png)

## Controls

| Action | Default keys |
| --- | --- |
| Jump (hold for higher) | `Space`, `↑` |
| Duck / fast fall | `↓` |
| Pause / resume | `Esc`, `P` |
| Restart after game over | `Space` or `Enter` on **Play again** |

The game pauses automatically when you switch tabs or VS Code loses focus. Every menu works with the keyboard alone.

## Commands

| Command | Description |
| --- | --- |
| `GameBox: Open Game...` | Pick a game to play. |
| `GameBox: Play The Runner` | Open The Runner. |
| `GameBox: Show High Scores` | Open a game on its high-score table. |
| `GameBox: Reset High Scores...` | Clear the scores of one game or all games, after confirmation. |

## Settings

| Setting | Default | Description |
| --- | --- | --- |
| `gamebox.sound.enabled` | `true` | Play sound effects. You can also toggle sound from the game menu. |
| `gamebox.statusBar.enabled` | `true` | Show the GameBox launcher in the status bar. |
| `gamebox.runner.keys.jump` | `["Space", "ArrowUp"]` | Keys that make the runner jump. |
| `gamebox.runner.keys.duck` | `["ArrowDown"]` | Keys that make the runner duck. |
| `gamebox.runner.keys.pause` | `["Escape", "KeyP"]` | Keys that pause or resume the game. |

Keys use [`KeyboardEvent.code`](https://developer.mozilla.org/docs/Web/API/UI_Events/Keyboard_event_code_values) names such as `KeyW`, `Space`, or `ArrowUp`. Changes apply immediately, even mid-game.

## High scores

Each game keeps its top 10 scores with your name and the date.

![High scores](images/screenshots/leaderboard.png)

Scores are stored in VS Code's global state and follow you to other machines through [Settings Sync](https://code.visualstudio.com/docs/editor/settings-sync) when it is turned on.

Settings Sync keeps the most recent copy of the whole score table, so if you set new high scores on two machines before they sync, one machine's new scores can be lost.

Use **GameBox: Reset High Scores...** to clear the scores of one game or all games.

## Works everywhere

- VS Code desktop on Windows, macOS, and Linux, and in the browser on [vscode.dev](https://vscode.dev) and [github.dev](https://github.dev).
- Follows your theme: menus use your VS Code colours, and the game art has light, dark, and high-contrast palettes.
- Respects **reduce motion**: particles and the score blink are turned off.
- Lightweight: all art is drawn in code and all sounds are synthesized, so the extension has no images or audio files to load, and a paused or hidden game uses no CPU.

## Privacy

GameBox collects no telemetry and makes no network requests. High scores are stored locally and synced only through VS Code Settings Sync.

## Contributing

Bug reports, ideas, and new games are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), and report security issues as described in [SECURITY.md](SECURITY.md).

## License

[Apache-2.0](LICENSE)
