const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electron', {
  // File operations
  openFile: () => ipcRenderer.invoke('dialog:openFile'),
  saveFile: (content) => ipcRenderer.invoke('dialog:saveFile', content),

  // Window operations
  newWindow: () => ipcRenderer.invoke('window:new'),
  setModified: (isModified) => ipcRenderer.send('window:modified', isModified),

  // File drop
  onFileDrop: (callback) => {
    // Remove any existing listeners
    ipcRenderer.removeAllListeners('file-dropped');
    ipcRenderer.on('file-dropped', (_, filePath) => callback(filePath));
  },

  // Receive events from main
  onFileLoaded: (callback) => {
    ipcRenderer.on('file-loaded', (_, data) => callback(data));
  },

  onFileSaved: (callback) => {
    ipcRenderer.on('file-saved', (_, filePath) => callback(filePath));
  },

  onWindowId: (callback) => {
    ipcRenderer.on('window-id', (_, windowId) => callback(windowId));
  },

  // Menu events
  onMenuOpen: (callback) => {
    ipcRenderer.on('menu:open', () => callback());
  },

  onMenuSave: (callback) => {
    ipcRenderer.on('menu:save', () => callback());
  },

  // Theme
  getTheme: () => {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  },

  onThemeChange: (callback) => {
    window.matchMedia('(prefers-color-scheme: dark)')
      .addEventListener('change', (e) => callback(e.matches ? 'dark' : 'light'));
  }
});
