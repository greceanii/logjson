// app.mjs — ESM entrypoint for the renderer process

// Global error boundary — catches uncaught sync errors and unhandled promise
// rejections so they surface in the status bar rather than silently failing.
window.addEventListener('error', (e) => {
  console.error('Uncaught error in renderer:', e.error);
  const statusText = document.getElementById('status-text');
  const statusIcon = document.querySelector('.status-icon');
  if (statusText) statusText.textContent = `Error: ${e.message}`;
  if (statusIcon) statusIcon.className = 'status-icon error';
});

window.addEventListener('unhandledrejection', (e) => {
  console.error('Unhandled promise rejection:', e.reason);
});

import { JSONScanner } from './scanner/json-scanner.mjs';
import { JSONTreeView } from './tree/tree-view.mjs';
import { initEditor, getEditorContent, setEditorContent, setEditorWrap } from './editor/monaco.mjs';
import { validateJSON, updateStatusBar, showError } from './ui/statusbar.mjs';
import { initializeSplitResizer } from './ui/split-resizer.mjs';
import { setFileName } from './ui/filename.mjs';
import {
  initNavigator, scanJSONBlocks, initializeJSONNavigation,
  handleCursorPositionChange,
  getJsonBlocks, getActiveJsonIndex,
} from './scanner/navigator.mjs';
import { prettifyJSON, minifyJSON, replaceActiveJSONBlock, toggleSoftWrap } from './ui/toolbar.mjs';
import { initializeDragDrop } from './ui/drag-drop.mjs';
import { bridge } from './ipc/bridge.mjs';

// ===== App-level state =====

let currentWindowId = null;
let isModified = false;
let treeView = null;
let updateTreeDebounce = null;
let scanDebounce = null;
let isWrapEnabled = true;

// ===== Helpers =====

function setModified(modified) {
  if (isModified !== modified) {
    isModified = modified;
    bridge.setModified(modified);
  }
}

function _validateJSON() {
  return validateJSON(getJsonBlocks(), getActiveJsonIndex(), getEditorContent);
}

function _updateStatusBar() {
  updateStatusBar(getEditorContent);
}

function _showError(message) {
  showError(message, _validateJSON);
}

function _resetStatus() {
  _validateJSON();
}

// ===== Tree view =====

function updateTreeView() {
  clearTimeout(updateTreeDebounce);
  updateTreeDebounce = setTimeout(() => {
    const jsonBlocks = getJsonBlocks();
    const activeJsonIndex = getActiveJsonIndex();

    if (!treeView) {
      console.error('TreeView not initialized!');
      return;
    }

    // If no JSON blocks found
    if (jsonBlocks.length === 0) {
      const content = getEditorContent();
      treeView._data = null;
      if (!content || !content.trim()) {
        treeView.container.innerHTML = '<div style="padding: 16px; color: var(--text-secondary);">Paste JSON to see tree view</div>';
      } else {
        treeView.container.innerHTML = '<div style="padding: 16px; color: var(--error);">No valid JSON found in text</div>';
      }
      return;
    }

    // Show active JSON block in tree
    if (activeJsonIndex >= 0 && activeJsonIndex < jsonBlocks.length) {
      const activeBlock = jsonBlocks[activeJsonIndex];

      if (activeBlock.valid && activeBlock.parsed) {
        treeView.render(activeBlock.parsed);
      } else {
        treeView._data = null;
        treeView.container.innerHTML = '';
        const errDiv = document.createElement('div');
        errDiv.style.cssText = 'padding: 16px; color: var(--error);';
        errDiv.textContent = `Invalid JSON: ${activeBlock.error || 'Parse error'}`;
        treeView.container.appendChild(errDiv);
      }
    } else {
      treeView._data = null;
      treeView.container.innerHTML = '<div style="padding: 16px; color: var(--text-secondary);">Select a JSON block to view</div>';
    }
  }, 500); // 500ms debounce
}

// ===== Scanner callbacks =====

function _scanJSONBlocks() {
  scanJSONBlocks(getEditorContent);
}

// ===== Main init (called after Monaco is ready) =====

function initializeApp() {
  treeView = new JSONTreeView('tree-content');
  const scanner = new JSONScanner();
  initNavigator(scanner);

  // Get monaco editor model
  const monacoEditor = monaco.editor.getModels()[0];
  if (!monacoEditor) {
    console.error('Monaco editor model not found!');
    return;
  }

  // Editor change listener
  monacoEditor.onDidChangeContent(() => {
    setModified(true);
    _updateStatusBar();
    clearTimeout(scanDebounce);
    scanDebounce = setTimeout(() => {
      _scanJSONBlocks();
      _validateJSON();
      updateTreeView();
    }, 150);
  });

  // Toolbar buttons
  document.getElementById('btn-new').addEventListener('click', () => {
    bridge.newWindow();
  });

  document.getElementById('btn-open').addEventListener('click', () => {
    bridge.openFile();
  });

  document.getElementById('btn-save').addEventListener('click', async () => {
    try {
      const content = getEditorContent();
      await bridge.saveFile(content);
    } catch (err) {
      _showError('Save failed: ' + (err?.message ?? 'unknown error'));
    }
  });

  document.getElementById('btn-prettify').addEventListener('click', () => {
    prettifyJSON({
      jsonBlocks: getJsonBlocks(),
      activeJsonIndex: getActiveJsonIndex(),
      getEditorContent,
      setEditorContent,
      replaceActiveJSONBlock: (newContent) => replaceActiveJSONBlock(newContent, {
        jsonBlocks: getJsonBlocks(),
        activeJsonIndex: getActiveJsonIndex(),
        afterReplace: () => {
          _scanJSONBlocks();
          _validateJSON();
          updateTreeView();
        },
      }),
      resetStatus: _resetStatus,
    });
  });

  document.getElementById('btn-minify').addEventListener('click', () => {
    minifyJSON({
      jsonBlocks: getJsonBlocks(),
      activeJsonIndex: getActiveJsonIndex(),
      getEditorContent,
      setEditorContent,
      replaceActiveJSONBlock: (newContent) => replaceActiveJSONBlock(newContent, {
        jsonBlocks: getJsonBlocks(),
        activeJsonIndex: getActiveJsonIndex(),
        afterReplace: () => {
          _scanJSONBlocks();
          _validateJSON();
          updateTreeView();
        },
      }),
      resetStatus: _resetStatus,
    });
  });

  document.getElementById('btn-wrap').addEventListener('click', () => {
    isWrapEnabled = toggleSoftWrap({ isWrapEnabled, setEditorWrap });
  });

  document.getElementById('btn-collapse-all').addEventListener('click', () => {
    if (treeView) {
      treeView.collapseAll();
    }
  });

  document.getElementById('btn-expand-all').addEventListener('click', () => {
    if (treeView) {
      treeView.expandAll();
    }
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey) {
      if (e.shiftKey) {
        if (e.key.toLowerCase() === 'p') {
          e.preventDefault();
          document.getElementById('btn-prettify').click();
          return;
        }
        if (e.key.toLowerCase() === 'm') {
          e.preventDefault();
          document.getElementById('btn-minify').click();
          return;
        }
      }
      if (e.key === 'n') {
        e.preventDefault();
        bridge.newWindow();
      } else if (e.key === 's') {
        e.preventDefault();
        document.getElementById('btn-save').click();
      } else if (e.key === 'o') {
        e.preventDefault();
        bridge.openFile();
      }
    }
  });

  // File drag-and-drop
  initializeDragDrop({
    setEditorContent,
    setModified: (v) => setModified(v),
    onFileDrop: () => {
      clearTimeout(scanDebounce);
      _scanJSONBlocks();
      _validateJSON();
      updateTreeView();
    },
    showError: _showError,
  });

  // IPC listeners
  bridge.onWindowId((id) => {
    currentWindowId = id;
  });

  bridge.onFileLoaded((data) => {
    setEditorContent(data.content);
    setModified(false);
    if (data.fileName) {
      setFileName(data.fileName);
    }
    // Bypass the 150ms scan debounce on file open
    clearTimeout(scanDebounce);
    _scanJSONBlocks();
    _validateJSON();
    updateTreeView();
  });

  bridge.onFileSaved(() => {
    setModified(false);
  });

  // Menu events
  bridge.onMenuOpen(() => {
    bridge.openFile();
  });

  bridge.onMenuSave(() => {
    document.getElementById('btn-save').click();
  });

  // Reply-channel: main requests editor content without executeJavaScript
  bridge.onEditorRequest((replyChannel) => {
    const content = getEditorContent();
    bridge.replyEditorContent(replyChannel, content);
  });

  // Split pane resizer
  initializeSplitResizer();

  // JSON navigation controls — pass callbacks so Prev/Next/selector
  // also refresh the tree and status bar (not just the nav UI).
  initializeJSONNavigation({ updateTreeView, validateJSON: _validateJSON });

  // Initial validation
  _scanJSONBlocks();
  _validateJSON();
  _updateStatusBar();
  updateTreeView();

  // Initialize Feather icons
  if (typeof feather !== 'undefined') {
    feather.replace();
  }

  // Listen to cursor position changes in editor
  window.addEventListener('editor-cursor-change', (e) => {
    const { offset } = e.detail;
    handleCursorPositionChange(offset, {
      updateTreeView,
      validateJSON: _validateJSON,
    });
  });
}

// ===== Boot =====

// Initialize Monaco editor; initializeApp is called once Monaco is ready
const theme = bridge.getTheme();
initEditor('editor-container', theme).then(() => {
  // Expose editor content accessors on window ONLY in E2E test mode.
  // In production these would be a needless surface for any code with
  // renderer-context execution to bypass the contextBridge boundary.
  if (bridge.isE2E && bridge.isE2E()) {
    window.setEditorContent = setEditorContent;
    window.getEditorContent = getEditorContent;
  }

  initializeApp();
});
