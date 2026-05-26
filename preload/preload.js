const { contextBridge, ipcRenderer } = require('electron');

// E2E flag: main process passes --e2e-test via additionalArguments when the
// E2E_TEST env var is set. Sandboxed preload can still read process.argv.
const isE2E = process.argv.includes('--e2e-test');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electron', {
  isE2E: () => isE2E,

  // File operations
  openFile: () => ipcRenderer.invoke('dialog:openFile'),
  saveFile: (content) => ipcRenderer.invoke('dialog:saveFile', content),

  // Window operations
  newWindow: () => ipcRenderer.invoke('window:new'),
  setModified: (isModified) => ipcRenderer.send('window:modified', isModified),

  // Receive events from main
  // Each on* method removes any previous listener for the channel before
  // registering the new one, so re-initialising the renderer (e.g. DevTools
  // reload) cannot stack duplicate listeners.
  onFileLoaded: (callback) => {
    ipcRenderer.removeAllListeners('file-loaded');
    ipcRenderer.on('file-loaded', (_, data) => callback(data));
  },

  onFileSaved: (callback) => {
    ipcRenderer.removeAllListeners('file-saved');
    ipcRenderer.on('file-saved', (_, filePath) => callback(filePath));
  },

  onWindowId: (callback) => {
    ipcRenderer.removeAllListeners('window-id');
    ipcRenderer.on('window-id', (_, windowId) => callback(windowId));
  },

  // Menu events
  onMenuOpen: (callback) => {
    ipcRenderer.removeAllListeners('menu:open');
    ipcRenderer.on('menu:open', () => callback());
  },

  onMenuSave: (callback) => {
    ipcRenderer.removeAllListeners('menu:save');
    ipcRenderer.on('menu:save', () => callback());
  },

  // Editor content request (main→renderer round-trip to avoid executeJavaScript)
  onEditorRequest: (callback) => {
    ipcRenderer.removeAllListeners('editor:requestContent');
    ipcRenderer.on('editor:requestContent', (_, replyChannel) => {
      callback(replyChannel);
    });
  },

  replyEditorContent: (replyChannel, content) => {
    // Whitelist channel pattern to prevent abuse
    if (typeof replyChannel === 'string' && replyChannel.startsWith('editor:content:')) {
      ipcRenderer.send(replyChannel, content);
    }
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
