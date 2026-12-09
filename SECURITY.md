# Security Policy

## Reporting a vulnerability

Please **do not** report security vulnerabilities through public GitHub issues, discussions, or pull requests.

Report them privately through GitHub's [private vulnerability reporting](https://github.com/sukanta1991/gamebox/security/advisories/new). Please include:

- the extension version and VS Code version (desktop or vscode.dev),
- your operating system,
- steps to reproduce, or a proof of concept,
- the impact you expect.

You should get an acknowledgement within a few days. Please give us reasonable time to release a fix before you disclose the issue publicly.

## Supported versions

Only the latest release on the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=SukantaSaha.gamebox) and [Open VSX](https://open-vsx.org/extension/SukantaSaha/gamebox) receives security fixes.

## Security model

```text
extension host (commands, sidebar, status bar, score store)
        ▲  typed messages, validated on arrival
        │
game webview (canvas + menus), strict Content Security Policy
```

- GameBox makes no network requests and collects no telemetry. It has no runtime dependencies.
- Each game runs in a webview whose Content Security Policy is `default-src 'none'` and allows only the extension's own script (per-load nonce) and stylesheet. No inline script, `eval`, or remote content is allowed, and the webview can load files only from the extension's `dist/webview` folder.
- Webview content is treated as untrusted. Every message from a webview is validated before the extension acts on it: unknown message types, out-of-range scores, and names outside `[A-Za-z0-9 _-]{1,12}` are dropped. A score can be saved only once, and only if it matches the last qualifying game-over score.
- Text in the game UI, including player names, is inserted with `textContent`, never parsed as HTML.
- High scores are the only data GameBox stores. They live in VS Code global state and sync through Settings Sync if you turn it on. Stored data is validated when read, so a corrupted or tampered entry is ignored.
- GameBox works in untrusted and virtual workspaces because it never reads workspace files.
