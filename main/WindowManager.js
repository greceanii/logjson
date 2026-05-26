const { BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs').promises;

class WindowManager {
  constructor() {
    this.windows = new Map(); // windowId -> { window, filePath, isModified }
    this.nextWindowId = 1;
    this.setupIPCHandlers();
  }

  createWindow(filePath = null) {
    const windowId = this.nextWindowId++;

    const win = new BrowserWindow({
      width: 1000,
      height: 700,
      minWidth: 600,
      minHeight: 400,
      title: 'LogJSON',
      titleBarStyle: 'hiddenInset', // macOS unified titlebar
      trafficLightPosition: { x: 12, y: 16 },
      backgroundColor: '#1e1e1e',
      show: false, // Show after ready-to-show
      icon: path.join(__dirname, '../build/icon.png'),
      webPreferences: {
        preload: path.join(__dirname, '../preload/preload.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        // Forward the E2E test flag to the renderer/preload via argv so the
        // app can gate test-only globals (e.g. window.setEditorContent).
        additionalArguments: process.env.E2E_TEST === '1' ? ['--e2e-test'] : []
      }
    });

    // Store window state
    this.windows.set(windowId, {
      window: win,
      filePath: filePath,
      isModified: false
    });

    // Load UI
    win.loadFile(path.join(__dirname, '../renderer/index.html'));

    // Show when ready
    win.once('ready-to-show', () => {
      win.show();
      if (filePath) {
        this.loadFileIntoWindow(windowId, filePath);
      }
    });

    // Cleanup on close
    win.on('close', (e) => {
      const state = this.windows.get(windowId);
      if (state?.isModified) {
        e.preventDefault();
        this.showUnsavedDialog(windowId);
      }
    });

    win.on('closed', () => {
      this.windows.delete(windowId);
    });

    // Send windowId to renderer
    win.webContents.on('did-finish-load', () => {
      win.webContents.send('window-id', windowId);
    });

    return windowId;
  }

  async loadFileIntoWindow(windowId, filePath) {
    try {
      const stat = await fs.stat(filePath);
      if (stat.size > 50 * 1024 * 1024) {
        const state = this.windows.get(windowId);
        if (!state) return;
        const { response } = await dialog.showMessageBox(state.window, {
          type: 'warning',
          buttons: ['Open anyway', 'Cancel'],
          defaultId: 1,
          message: 'Large file',
          detail: `This file is ${(stat.size / 1024 / 1024).toFixed(1)} MiB. Opening may freeze the editor.`
        });
        if (response === 1) return;
      }

      const content = await fs.readFile(filePath, 'utf-8');
      const cleaned = content.charCodeAt(0) === 0xFEFF ? content.slice(1) : content;

      const state = this.windows.get(windowId);
      if (state) {
        state.window.webContents.send('file-loaded', {
          content: cleaned,
          filePath,
          fileName: path.basename(filePath)
        });
        state.filePath = filePath;
        state.window.setRepresentedFilename(filePath); // macOS feature
        state.window.setTitle(`${path.basename(filePath)} - LogJSON`);
      }
    } catch (error) {
      dialog.showErrorBox('Error', `Failed to open file: ${error.message}`);
    }
  }

  async showUnsavedDialog(windowId) {
    const state = this.windows.get(windowId);
    if (!state) return;

    const { response } = await dialog.showMessageBox(state.window, {
      type: 'warning',
      buttons: ['Save', 'Don\'t Save', 'Cancel'],
      defaultId: 0,
      message: 'Do you want to save changes?',
      detail: 'Your changes will be lost if you don\'t save them.'
    });

    if (response === 0) { // Save
      try {
        const ok = await this.handleSaveFile(windowId);
        if (ok) state.window.destroy();
        // If save failed (renderer hung, write error, etc.), keep the window alive
        // so the user's data is not lost.
      } catch (err) {
        dialog.showErrorBox('Save failed', err?.message ?? 'Unknown error');
      }
    } else if (response === 1) { // Don't Save
      state.window.destroy();
    }
    // Cancel: do nothing
  }

  setupIPCHandlers() {
    // Open file dialog
    ipcMain.handle('dialog:openFile', async (event) => {
      const windowId = this.getWindowIdByWebContents(event.sender);
      const state = this.windows.get(windowId);
      if (!state) return;

      const { canceled, filePaths } = await dialog.showOpenDialog(state.window, {
        properties: ['openFile'],
        filters: [{ name: 'JSON', extensions: ['json'] }]
      });

      if (!canceled && filePaths.length > 0) {
        await this.loadFileIntoWindow(windowId, filePaths[0]);
      }
    });

    // Save file dialog
    ipcMain.handle('dialog:saveFile', async (event, content) => {
      if (typeof content !== 'string') {
        throw new Error('Invalid content type: expected string');
      }
      if (content.length > 100 * 1024 * 1024) { // 100 MB cap
        throw new Error('Content too large');
      }
      const windowId = this.getWindowIdByWebContents(event.sender);
      return await this.handleSaveFile(windowId, content);
    });

    // New window
    ipcMain.handle('window:new', () => {
      this.createWindow();
    });

    // Mark as modified
    ipcMain.on('window:modified', (event, isModified) => {
      const windowId = this.getWindowIdByWebContents(event.sender);
      const state = this.windows.get(windowId);
      if (state) {
        state.isModified = isModified;
        state.window.setDocumentEdited(isModified); // macOS feature
      }
    });

  }

  async getEditorContent(windowId) {
    const state = this.windows.get(windowId);
    if (!state) throw new Error('Window not found');
    return new Promise((resolve, reject) => {
      const channel = `editor:content:${Date.now()}:${Math.random().toString(36).slice(2)}`;
      // If the renderer crashes or never replies within 5s, reject — never silently
      // resolve to '' (that would write zero bytes over the user's file on save).
      const timer = setTimeout(() => {
        ipcMain.removeAllListeners(channel);
        reject(new Error('Renderer did not respond with editor content'));
      }, 5000);
      ipcMain.once(channel, (_, content) => {
        clearTimeout(timer);
        resolve(content);
      });
      state.window.webContents.send('editor:requestContent', channel);
    });
  }

  async handleSaveFile(windowId, content = null) {
    const state = this.windows.get(windowId);
    if (!state) return false;

    // If no content provided, request it from the renderer via the official
    // IPC bridge instead of executeJavaScript, which bypasses contextBridge.
    if (content === null) {
      content = await this.getEditorContent(windowId);
    }

    let filePath = state.filePath;

    // Show save dialog if no path
    if (!filePath) {
      const { canceled, filePath: newPath } = await dialog.showSaveDialog(state.window, {
        defaultPath: 'untitled.json',
        filters: [{ name: 'JSON', extensions: ['json'] }]
      });

      if (canceled) return false;
      filePath = newPath;
    }

    try {
      await fs.writeFile(filePath, content, 'utf-8');
      state.filePath = filePath;
      state.isModified = false;
      state.window.setDocumentEdited(false);
      state.window.setRepresentedFilename(filePath);
      state.window.setTitle(`${path.basename(filePath)} - LogJSON`);
      state.window.webContents.send('file-saved', filePath);
      return true;
    } catch (error) {
      dialog.showErrorBox('Error', `Failed to save file: ${error.message}`);
      return false;
    }
  }

  getWindowIdByWebContents(webContents) {
    for (const [id, state] of this.windows.entries()) {
      if (state.window.webContents === webContents) return id;
    }
    return null;
  }

  openFile(filePath) {
    // Open in new window or reuse empty window
    const emptyWindow = Array.from(this.windows.entries())
      .find(([, state]) => !state.filePath && !state.isModified);

    if (emptyWindow) {
      this.loadFileIntoWindow(emptyWindow[0], filePath);
    } else {
      this.createWindow(filePath);
    }
  }
}

module.exports = WindowManager;
