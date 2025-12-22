# LogJSON

Elegant JSON viewer and editor with syntax highlighting, tree navigation, and real-time validation.

## Features

- **Monaco Editor** — Same editor as VS Code with JSON syntax highlighting
- **Multi-window support** — Open unlimited independent windows (Cmd+N)
- **Format/Minify** — Pretty print or compress JSON
- **Real-time validation** — Instant error feedback
- **Drag & Drop** — Drop JSON files into window
- **macOS integration** — Unified titlebar, traffic lights, document state
- **Light/Dark theme** — Follows system appearance

## Installation for End Users

1. Download the latest `LogJSON-X.X.X-arm64.dmg` from releases
2. Open the DMG and drag LogJSON to Applications folder
3. **Important:** On first launch, if you see "cannot be opened" error, run this command in Terminal:
   ```bash
   xattr -cr /Applications/LogJSON.app
   ```
   Then launch LogJSON from Applications

## Development Setup

```bash
npm install
```

## Usage

```bash
npm start
```

## Keyboard Shortcuts

- `Cmd+N` — New window
- `Cmd+O` — Open file
- `Cmd+S` — Save file
- `Cmd+W` — Close window
- `Cmd+Q` — Quit application

## Architecture

```
main/           — Electron main process
preload/        — IPC bridge (contextIsolation)
renderer/       — UI (HTML/CSS/JS)
```

### Key Components

- **WindowManager** — Manages multiple independent windows
- **Monaco Editor** — Code editor with JSON support
- **IPC Bridge** — Secure communication between processes

## Build

```bash
npm run package  # Package for current platform
npm run make     # Create distributable
npx electron-forge make --platform=darwin --arch=universal # Create universal DMG
```

## Security

- `contextIsolation: true`
- `nodeIntegration: false`
- Minimal preload API surface
- No telemetry or analytics
