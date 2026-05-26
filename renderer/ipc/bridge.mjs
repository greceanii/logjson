// Thin wrapper around window.electron IPC API

const bridge = {
  isE2E: () => (window.electron.isE2E ? window.electron.isE2E() : false),
  getTheme: () => window.electron.getTheme(),
  newWindow: () => window.electron.newWindow(),
  openFile: () => window.electron.openFile(),
  saveFile: (content) => window.electron.saveFile(content),
  setModified: (modified) => window.electron.setModified(modified),
  replyEditorContent: (channel, content) => window.electron.replyEditorContent(channel, content),
  onWindowId: (cb) => window.electron.onWindowId(cb),
  onFileLoaded: (cb) => window.electron.onFileLoaded(cb),
  onFileSaved: (cb) => window.electron.onFileSaved(cb),
  onMenuOpen: (cb) => window.electron.onMenuOpen(cb),
  onMenuSave: (cb) => window.electron.onMenuSave(cb),
  onEditorRequest: (cb) => window.electron.onEditorRequest(cb),
  onThemeChange: (cb) => window.electron.onThemeChange(cb),
};

export { bridge };
