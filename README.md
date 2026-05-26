<div align="center">
  <img src="build/icon-256.png" alt="LogJSON" width="128" height="128" />

  <h1>LogJSON</h1>

  <p>
    <strong>The JSON viewer designed for log files.</strong><br />
    Finds every JSON payload buried in arbitrary text, lets you navigate them,<br />
    and gives each one a Monaco editor and a folding tree view.
  </p>

  <p>
    <a href="https://github.com/greceanii/logjson/releases"><img alt="Release" src="https://img.shields.io/github/v/release/greceanii/logjson?style=flat-square&color=0a84ff" /></a>
    <a href="https://github.com/greceanii/logjson/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/greceanii/logjson/ci.yml?style=flat-square&label=tests" /></a>
    <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/github/license/greceanii/logjson?style=flat-square&color=34c759" /></a>
    <img alt="Electron 42" src="https://img.shields.io/badge/electron-42-47848f?style=flat-square&logo=electron&logoColor=white" />
    <img alt="Platform" src="https://img.shields.io/badge/platform-macOS-1d1d1f?style=flat-square&logo=apple&logoColor=white" />
    <img alt="Node 20+" src="https://img.shields.io/badge/node-%E2%89%A520-339933?style=flat-square&logo=node.js&logoColor=white" />
  </p>

  <img src="docs/screenshots/hero-dark.png" alt="LogJSON main window with an embedded JSON payload extracted from a log line" width="900" />
</div>

---

## Why LogJSON?

Most JSON viewers expect a clean JSON document. Real-world data isn't like that — logs, API traces, debugger output, and Slack pastes all bury JSON inside surrounding text.

LogJSON scans every keystroke for embedded JSON blocks, treats each one as a navigable object, and gives you the full Monaco editor plus a folding tree view to inspect them. Open a noisy log file, hit `Cmd+Shift+P` on any block, and read it like it was prettified from the start.

## Features

- **Embedded-JSON scanner** — character-by-character parser finds every `{…}` and `[…]` block in arbitrary text and validates each one independently.
- **Per-block prettify & minify** — formatting touches only the active block, leaving the surrounding log line intact.
- **Monaco Editor** — the same editor that powers VS Code, with JSON syntax highlighting and inline validation.
- **Folding tree view** — explore nested structures without scrolling through pretty-printed text.
- **Cursor-aware navigation** — moving the cursor in the editor auto-selects the JSON block under it; arrow buttons step between blocks.
- **Multi-window** — every `Cmd+N` opens an independent window with its own document state.
- **Drag & drop** — drop any `.json` or log file straight into the window.
- **macOS-native chrome** — unified titlebar, proxy icon (`Cmd`-click the title to reveal the file in Finder), and the dirty-dot indicator in the close button.
- **System theme aware** — follows light/dark mode automatically.
- **Fully offline** — Monaco and icons are vendored locally; the app makes no network requests at runtime.
- **Sandboxed renderer** — `contextIsolation`, `nodeIntegration: false`, `sandbox: true`, plus a strict CSP. Renderer talks to the main process through a single typed bridge.

## Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/screenshots/multi-block-dark.png" alt="Three JSON blocks detected in the same buffer, with prev/next navigation" />
      <br /><sub><strong>Multi-block navigation</strong> — three structured events detected in one buffer; arrow keys step through them.</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/screenshots/pretty-nested-dark.png" alt="Pretty-printed nested JSON with expanded tree view" />
      <br /><sub><strong>Tree view</strong> — fully expanded nested structure rendered alongside the editor.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <img src="docs/screenshots/hero-light.png" alt="LogJSON in light mode following system appearance" width="700" />
      <br /><sub><strong>Light mode</strong> — follows the system appearance.</sub>
    </td>
  </tr>
</table>

## Install

### Pre-built DMG (recommended)

Grab the latest universal DMG from the [Releases](https://github.com/greceanii/logjson/releases) page and drag LogJSON into `/Applications`. Builds shipped from this repository are unsigned — clear the macOS quarantine attribute once with:

```bash
xattr -cr /Applications/LogJSON.app
```

### Build from source

```bash
git clone https://github.com/greceanii/logjson.git
cd logjson
npm install        # also runs the postinstall vendor copy
npm start          # launch the dev build
```

Requires **Node 20 or newer**. The `postinstall` step copies Monaco Editor and Feather Icons from `node_modules` into `renderer/vendor/`, so the app runs fully offline.

## Quick start

1. Launch LogJSON.
2. Paste a log line, an API response, or a stack trace into the editor.
3. The status bar shows how many JSON blocks were found and which one is active.
4. Use the arrows in the right pane (or `←` / `→` while focused there) to step between blocks.
5. Press `Cmd+Shift+P` to prettify the active block, or `Cmd+Shift+M` to minify it.

## Keyboard shortcuts

| Action | Shortcut |
|---|---|
| New window | `Cmd+N` |
| Open file | `Cmd+O` |
| Save file | `Cmd+S` |
| Prettify active JSON block | `Cmd+Shift+P` |
| Minify active JSON block | `Cmd+Shift+M` |
| Close window | `Cmd+W` |
| Quit | `Cmd+Q` |

## Development

```bash
npm start              # launch the app (electron .)
npm test               # unit tests (Vitest)
npm run test:e2e       # E2E tests (Playwright, requires E2E_TEST=1 — set automatically by the script)
npm run test:all       # unit + E2E
npm run screenshots    # regenerate docs/screenshots/*.png
npm run package        # package for the current platform (no installer)
npm run make           # build a distributable DMG + ZIP for the current arch
npm run make:universal # build a universal (Apple Silicon + Intel) DMG
```

### Signing & notarization

`forge.config.js` reads two environment variables. When neither is set, builds are unsigned and suitable for local use.

| Variable | Purpose |
|---|---|
| `APPLE_DEVELOPER_IDENTITY` | Developer ID Application identity, e.g. `"Developer ID Application: Your Name (TEAMID)"` |
| `APPLE_KEYCHAIN_PROFILE` | A `notarytool` keychain profile name created with `xcrun notarytool store-credentials` |

Example:

```bash
export APPLE_DEVELOPER_IDENTITY="Developer ID Application: Your Name (TEAMID)"
export APPLE_KEYCHAIN_PROFILE="logjson-notary"
npm run make:universal
```

## Architecture

Three-process Electron app with a hardened triple of `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. All IPC goes through a single bridge (`preload/preload.js`) exposed as `window.electron` — the renderer never touches `ipcRenderer` directly.

```
main/
  main.js                — bootstrap, single WindowManager instance
  WindowManager.js       — window lifecycle, file I/O, every IPC handler
  menu.js                — application menu (Cmd+O/S route through ipc, not direct calls)
preload/
  preload.js             — context-isolated bridge, listener-dedup on every channel
renderer/                — ESM modules loaded by index.html
  app.mjs                — entry point; wires modules together
  editor/monaco.mjs      — Monaco init + content accessors
  scanner/
    json-scanner.mjs     — char-by-char JSON block extractor (the core feature)
    navigator.mjs        — active-block state, cursor tracking, Prev/Next
  tree/tree-view.mjs     — DOM-based JSON tree renderer
  ui/                    — toolbar, status bar, split resizer, drag-drop, filename
  ipc/bridge.mjs         — thin wrapper over window.electron
  vendor/                — vendored Monaco + Feather (gitignored, populated by postinstall)
scripts/
  copy-vendor.mjs        — populates renderer/vendor/ atomically
  generate-screenshots.mjs — drives Electron via Playwright to refresh README screenshots
tests/
  unit/json-scanner.test.mjs  — Vitest, 29 tests
  e2e/smoke.spec.mjs          — Playwright, 6 tests
```

### How the scanner works

The scanner does a manual character-by-character walk that tracks string state, escape sequences, and bracket depth. Every balanced `{…}` or `[…]` substring is fed to `JSON.parse` — valid blocks become navigable, invalid ones are flagged with their parse error in the editor margin. The scan is debounced 150 ms after the last keystroke; the tree view re-renders 500 ms after that.

## Security

- `contextIsolation`, `sandbox`, and `nodeIntegration: false` are all set on every window.
- The renderer talks to main through one explicit bridge — no `ipcRenderer` exposure.
- A strict Content-Security-Policy meta tag pins script and style sources to `'self'`, forbids inline scripts, and blocks `object`, `base`, `form`, and `frame-ancestors`.
- Save requests are validated (type and size capped at 100 MiB) before they touch disk.
- File opens are size-checked (50 MiB warn-threshold) before reading.
- No telemetry, no analytics, no auto-updater, no network calls at runtime.

If you find a vulnerability, please open a private security advisory on GitHub rather than a public issue.

## Contributing

Pull requests welcome. Before submitting:

```bash
npm test
E2E_TEST=1 npm run test:e2e
```

…both should be green. CI runs the same matrix on macOS for every PR.

For larger changes, open an issue first to discuss the approach.

## Built with vibe-coding

LogJSON was built using **vibe-coding** — pairing with an AI coding assistant (Claude) for the bulk of implementation, refactoring, and review. Every line was read, exercised, and signed off by a human; the test suite (29 unit + 6 E2E), the security hardening, and the architecture decisions in this repo all exist because they were verified, not because they were generated.

If you're curious how this approach scales, the codebase is small enough to read end-to-end in an afternoon. Start with `renderer/scanner/json-scanner.mjs` — it's the heart of the product, and it was the very first thing covered by tests.

## License

[MIT](LICENSE) © LogJSON Contributors
