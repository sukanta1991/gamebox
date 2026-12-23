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

### Snake

The classic phone-style snake. Eat food to grow, don't bite your own tail, and slip through the edges of the screen to come out on the other side.

- Pick a starting level (1–9) and one of six mazes (No maze, Box, Tunnel, Mill, Rails, Apartment) from the game menu or in Settings.
- Each food is worth the current level in points, and every 10 foods the level and speed go up, to a maximum of 9.
- Every 5 foods a bonus critter appears for a short time: the faster you catch it, the more it is worth.
- The edges wrap in every maze, so a gap in a wall leads to the opposite side.

| No maze | Box | Apartment, high contrast |
| --- | --- | --- |
| ![Snake with no maze in a dark theme](images/screenshots/snake.png) | ![Snake in the Box maze in a light theme](images/screenshots/snake-box.png) | ![Snake in the Apartment maze in a high-contrast theme](images/screenshots/snake-high-contrast.png) |

### Pong

The classic paddle duel against the CPU. Your paddle is on the left; return the ball and make the CPU miss.

- Pick the CPU difficulty (Easy, Normal, Hard) and the winning score (5, 7 or 11 points) from the game menu or in Settings.
- Where the ball meets your paddle sets its angle: hit it near the edge for a steeper return. Moving your paddle as you hit the ball adds spin, bending the return further in that direction (within the maximum angle). The ball speeds up with every hit, up to a limit.
- The Easy CPU is slow and often aims off; the Hard CPU is fast and reacts early, but can still be out-angled.
- A power-up occasionally appears in the middle of the court: grab it with the ball to grow the paddle of whoever last hit it, slow the ball down, or set it on fire for a speed boost. Effects wear off after a while, and only one power-up is in play at a time.
- Keep a rally going (hit the ball back and forth several times) for a growing streak counter and bonus points when you win that point.
- Your score is 100 per point you win, plus a bonus for long rallies and a bonus for each point of lead when you win the match.

### Debug Dash

Drive a little robot through a circuit-board maze and collect every loose code fragment before the bugs catch you.

- Pick the difficulty (Easy, Normal, Hard) and the first of three mazes (Stack, Loop, Branch) from the game menu or in Settings. Clearing a maze takes you to the next one, with slightly faster bugs.
- Each bug hunts in its own way: the beetle follows you everywhere but stops to rest, the ant marches between breakpoints and charges when it sees you, and the spider prowls the area with the most fragments left.
- Drive over a breakpoint to freeze every bug for a few seconds, then squash them for 100, 200, and 300 points. They hatch again later.
- Goto pads carry you across the maze. A pad shows a bar instead of an arrow while a bug is too close to the other end.
- Coffee appears now and then for bonus points and a short burst of speed.
- You have three lives, and one more at 5,000 points.

| Stack | Loop, light theme | Branch, high contrast |
| --- | --- | --- |
| ![Debug Dash in the Stack maze with frozen bugs](images/screenshots/debugdash.png) | ![Debug Dash in the Loop maze in a light theme](images/screenshots/debugdash-loop.png) | ![Debug Dash in the Branch maze in a high-contrast theme](images/screenshots/debugdash-high-contrast.png) |

More games are on the way.

## Getting started

Open a game in any of these ways:

- Click the **GameBox** icon in the Activity Bar and pick a game.
- Click **GameBox** in the status bar.
- Run **GameBox: Open Game...** or **GameBox: Play The Runner** from the Command Palette.

![Menu](images/screenshots/menu.png)

## Controls

### The Runner

| Action | Default keys |
| --- | --- |
| Jump (hold for higher) | `Space`, `↑` |
| Duck / fast fall | `↓` |
| Pause / resume | `Esc`, `P` |
| Restart after game over | `Space` or `Enter` on **Play again** |

### Snake

| Action | Default keys |
| --- | --- |
| Turn up / down / left / right | `↑` `↓` `←` `→`, `W` `S` `A` `D`, numpad `8` `2` `4` `6` |
| Pause / resume | `Esc`, `P` |
| Restart after game over | `Space` or `Enter` on **Play again** |

Snake remembers up to two turns pressed between moves, so a quick double turn makes a tight U-turn.

### Pong

| Action | Default keys |
| --- | --- |
| Paddle up / down | `↑` `↓`, `W` `S` |
| Pause / resume | `Esc`, `P` |
| Restart after game over | `Space` or `Enter` on **Play again** |

### Debug Dash

| Action | Default keys |
| --- | --- |
| Steer up / down / left / right | `↑` `↓` `←` `→`, `W` `S` `A` `D`, numpad `8` `2` `4` `6` |
| Pause / resume | `Esc`, `P` |
| Restart after game over | `Space` or `Enter` on **Play again** |

Press a turn early and the robot takes it at the next opening.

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
| `gamebox.snake.keys.up` | `["ArrowUp", "KeyW", "Numpad8"]` | Keys that turn the snake up. |
| `gamebox.snake.keys.down` | `["ArrowDown", "KeyS", "Numpad2"]` | Keys that turn the snake down. |
| `gamebox.snake.keys.left` | `["ArrowLeft", "KeyA", "Numpad4"]` | Keys that turn the snake left. |
| `gamebox.snake.keys.right` | `["ArrowRight", "KeyD", "Numpad6"]` | Keys that turn the snake right. |
| `gamebox.snake.keys.pause` | `["Escape", "KeyP"]` | Keys that pause or resume the game. |
| `gamebox.snake.level` | `5` | Starting level (1–9). You can also pick it from the Snake menu. |
| `gamebox.snake.maze` | `"none"` | Maze: `none`, `box`, `tunnel`, `mill`, `rails`, or `apartment`. You can also pick it from the Snake menu. |
| `gamebox.pong.keys.up` | `["ArrowUp", "KeyW"]` | Keys that move your paddle up. |
| `gamebox.pong.keys.down` | `["ArrowDown", "KeyS"]` | Keys that move your paddle down. |
| `gamebox.pong.keys.pause` | `["Escape", "KeyP"]` | Keys that pause or resume the game. |
| `gamebox.pong.difficulty` | `"normal"` | CPU skill: `easy`, `normal`, or `hard`. You can also pick it from the Pong menu. |
| `gamebox.pong.winScore` | `7` | Points needed to win a match: `5`, `7`, or `11`. You can also pick it from the Pong menu. |
| `gamebox.pong.theme` | `"auto"` | Color scheme: `auto` follows your VS Code theme, `dark` is always a high-clarity dark court. |
| `gamebox.debugdash.keys.up` | `["ArrowUp", "KeyW", "Numpad8"]` | Keys that steer the robot up. |
| `gamebox.debugdash.keys.down` | `["ArrowDown", "KeyS", "Numpad2"]` | Keys that steer the robot down. |
| `gamebox.debugdash.keys.left` | `["ArrowLeft", "KeyA", "Numpad4"]` | Keys that steer the robot left. |
| `gamebox.debugdash.keys.right` | `["ArrowRight", "KeyD", "Numpad6"]` | Keys that steer the robot right. |
| `gamebox.debugdash.keys.pause` | `["Escape", "KeyP"]` | Keys that pause or resume the game. |
| `gamebox.debugdash.difficulty` | `"normal"` | Bug speed and alertness: `easy`, `normal`, or `hard`. You can also pick it from the Debug Dash menu. |
| `gamebox.debugdash.maze` | `"stack"` | First maze: `stack`, `loop`, or `branch`. You can also pick it from the Debug Dash menu. |

Keys use [`KeyboardEvent.code`](https://developer.mozilla.org/docs/Web/API/UI_Events/Keyboard_event_code_values) names such as `KeyW`, `Space`, or `ArrowUp`. Changes apply immediately, even mid-game. A new level, maze, difficulty, or winning score takes effect from the next game.

## High scores

Each game keeps its top 10 scores with your name and the date. Snake scores also show the starting level and maze they were set in, such as `L5 Box`, Pong scores show the difficulty and target, such as `Hard to 11`, and Debug Dash scores show the difficulty and first maze, such as `Normal Stack`.

![High scores](images/screenshots/leaderboard.png)

Scores are stored in VS Code's global state and follow you to other machines through [Settings Sync](https://code.visualstudio.com/docs/editor/settings-sync) when it is turned on.

Settings Sync keeps the most recent copy of the whole score table, so if you set new high scores on two machines before they sync, one machine's new scores can be lost.

Use **GameBox: Reset High Scores...** to clear the scores of one game or all games.

## Works everywhere

- VS Code desktop on Windows, macOS, and Linux, and in the browser on [vscode.dev](https://vscode.dev) and [github.dev](https://github.dev).
- Follows your theme: menus use your VS Code colours, The Runner has light, dark, and high-contrast palettes, and Snake, Pong, and Debug Dash draw in your theme's own colours.
- Respects **reduce motion**: particles, the score blink, Snake's crash blink, Pong's score flash, match-end blink, rally counter pop, and power-up pulse, and Debug Dash's blinking are turned off.
- Lightweight: all art is drawn in code and all sounds are synthesized, so the extension has no images or audio files to load, and a paused or hidden game uses no CPU.

## Privacy

GameBox collects no telemetry and makes no network requests. High scores are stored locally and synced only through VS Code Settings Sync.

## Contributing

Bug reports, ideas, and new games are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md), and report security issues as described in [SECURITY.md](SECURITY.md).

## License

[Apache-2.0](LICENSE)
