let currentWindowId = null;
let isModified = false;
let treeView = null;
let updateTreeDebounce = null;

// Wait for Monaco to be ready
window.addEventListener('monaco-ready', () => {
  console.log('Monaco ready event fired');
  treeView = new JSONTreeView('tree-content');
  console.log('Tree view initialized');
  initializeApp();
});

function initializeApp() {
  console.log('initializeApp called');

  // Get monaco editor instance
  const monacoEditor = monaco.editor.getModels()[0];
  if (!monacoEditor) {
    console.error('Monaco editor model not found!');
    return;
  }

  // Editor change listener
  monacoEditor.onDidChangeContent(() => {
    validateJSON();
    updateStatusBar();
    updateTreeView();
    setModified(true);
  });

  // Toolbar buttons
  document.getElementById('btn-new').addEventListener('click', () => {
    window.electron.newWindow();
  });

  document.getElementById('btn-open').addEventListener('click', () => {
    window.electron.openFile();
  });

  document.getElementById('btn-save').addEventListener('click', async () => {
    const content = window.getEditorContent();
    await window.electron.saveFile(content);
  });

  document.getElementById('btn-prettify').addEventListener('click', () => {
    console.log('Prettify button clicked');
    try {
      const content = window.getEditorContent();
      console.log('Current content:', content);
      if (!content.trim()) {
        showError('Nothing to format');
        return;
      }
      const parsed = JSON.parse(content);
      window.setEditorContent(JSON.stringify(parsed, null, 2));
    } catch (e) {
      console.error('Prettify error:', e);
      showError('Cannot format invalid JSON');
    }
  });

  document.getElementById('btn-minify').addEventListener('click', () => {
    try {
      const content = window.getEditorContent();
      if (!content.trim()) {
        showError('Nothing to minify');
        return;
      }
      const parsed = JSON.parse(content);
      window.setEditorContent(JSON.stringify(parsed));
    } catch (e) {
      showError('Cannot minify invalid JSON');
    }
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey) {
      if (e.key === 'n') {
        e.preventDefault();
        window.electron.newWindow();
      } else if (e.key === 's') {
        e.preventDefault();
        document.getElementById('btn-save').click();
      } else if (e.key === 'o') {
        e.preventDefault();
        window.electron.openFile();
      }
    }
  });

  // File drop
  document.addEventListener('drop', async (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.json')) {
      const content = await file.text();
      window.setEditorContent(content);
      setModified(false);
    }
  });

  document.addEventListener('dragover', (e) => {
    e.preventDefault();
  });

  // IPC listeners
  window.electron.onWindowId((id) => {
    currentWindowId = id;
  });

  window.electron.onFileLoaded((data) => {
    window.setEditorContent(data.content);
    setModified(false);
  });

  window.electron.onFileSaved(() => {
    setModified(false);
  });

  // Menu events
  window.electron.onMenuOpen(() => {
    window.electron.openFile();
  });

  window.electron.onMenuSave(() => {
    document.getElementById('btn-save').click();
  });

  // Split pane resizer
  initializeSplitResizer();

  // Initial validation
  validateJSON();
  updateStatusBar();
  updateTreeView();
}

function validateJSON() {
  const content = window.getEditorContent();
  const statusIcon = document.querySelector('.status-icon');
  const statusText = document.getElementById('status-text');

  if (!content.trim()) {
    statusIcon.className = 'status-icon';
    statusText.textContent = 'Empty';
    return false;
  }

  try {
    JSON.parse(content);
    statusIcon.className = 'status-icon valid';
    statusText.textContent = 'Valid JSON';
    return true;
  } catch (e) {
    statusIcon.className = 'status-icon error';
    statusText.textContent = `Error: ${e.message}`;
    return false;
  }
}

function updateTreeView() {
  console.log('updateTreeView called');

  if (!treeView) {
    console.error('TreeView not initialized!');
    return;
  }

  // Debounce to avoid too many updates while typing
  clearTimeout(updateTreeDebounce);
  updateTreeDebounce = setTimeout(() => {
    console.log('updateTreeView debounce executed');
    const content = window.getEditorContent();
    console.log('Content for tree:', content?.substring(0, 100));

    if (!content || !content.trim()) {
      console.log('Content empty, clearing tree');
      if (treeView && treeView.container) {
        treeView.container.innerHTML = '<div style="padding: 16px; color: var(--text-secondary);">Paste JSON to see tree view</div>';
      }
      return;
    }

    try {
      const parsed = JSON.parse(content);
      console.log('Content parsed successfully, rendering tree');
      treeView.render(parsed);
    } catch (e) {
      console.error('Failed to parse for tree:', e);
      if (treeView && treeView.container) {
        treeView.container.innerHTML = `<div style="padding: 16px; color: var(--error);">Invalid JSON: ${e.message}</div>`;
      }
    }
  }, 500); // 500ms debounce
}

function initializeSplitResizer() {
  const resizer = document.getElementById('split-resizer');
  const leftPane = document.querySelector('.split-pane-left');
  const rightPane = document.querySelector('.split-pane-right');
  const container = document.querySelector('.split-container');

  let isResizing = false;

  resizer.addEventListener('mousedown', (e) => {
    isResizing = true;
    resizer.classList.add('resizing');
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  });

  document.addEventListener('mousemove', (e) => {
    if (!isResizing) return;

    const containerRect = container.getBoundingClientRect();
    const offsetX = e.clientX - containerRect.left;
    const percentage = (offsetX / containerRect.width) * 100;

    // Limit between 20% and 80%
    if (percentage >= 20 && percentage <= 80) {
      leftPane.style.width = `${percentage}%`;
      rightPane.style.width = `${100 - percentage}%`;
    }
  });

  document.addEventListener('mouseup', () => {
    if (isResizing) {
      isResizing = false;
      resizer.classList.remove('resizing');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }
  });
}

function updateStatusBar() {
  const content = window.getEditorContent();
  const lines = content.split('\n').length;
  const size = new Blob([content]).size;

  document.getElementById('status-lines').textContent = `${lines} lines`;
  document.getElementById('status-size').textContent = `${formatBytes(size)}`;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function setModified(modified) {
  if (isModified !== modified) {
    isModified = modified;
    window.electron.setModified(modified);
  }
}

function showError(message) {
  // Simple error display in status bar
  const statusIcon = document.querySelector('.status-icon');
  const statusText = document.getElementById('status-text');
  statusIcon.className = 'status-icon error';
  statusText.textContent = message;

  // Reset after 3 seconds
  setTimeout(() => {
    validateJSON();
  }, 3000);
}
