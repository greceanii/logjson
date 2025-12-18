let currentWindowId = null;
let isModified = false;
let treeView = null;
let updateTreeDebounce = null;
let jsonScanner = null;
let jsonBlocks = [];
let activeJsonIndex = -1;
let currentFileName = 'Untitled';
let isWrapEnabled = true;

// Wait for Monaco to be ready
window.addEventListener('monaco-ready', () => {
  console.log('Monaco ready event fired');
  treeView = new JSONTreeView('tree-content');
  jsonScanner = new JSONScanner();
  console.log('Tree view and scanner initialized');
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
    scanJSONBlocks();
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
    prettifyJSON();
  });

  document.getElementById('btn-minify').addEventListener('click', () => {
    console.log('Minify button clicked');
    minifyJSON();
  });

  document.getElementById('btn-wrap').addEventListener('click', () => {
    toggleSoftWrap();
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
    e.stopPropagation();

    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file) {
        try {
          const content = await file.text();
          window.setEditorContent(content);
          setModified(false);
        } catch (err) {
          console.error('Error reading dropped file:', err);
          showError('Failed to read file');
        }
      }
    }
  });

  document.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });

  document.addEventListener('dragenter', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });

  document.addEventListener('dragleave', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });

  // IPC listeners
  window.electron.onWindowId((id) => {
    currentWindowId = id;
  });

  window.electron.onFileLoaded((data) => {
    window.setEditorContent(data.content);
    setModified(false);
    if (data.fileName) {
      currentFileName = data.fileName;
      updateFileName();
    }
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

  // JSON navigation controls
  initializeJSONNavigation();

  // Initial validation
  scanJSONBlocks();
  validateJSON();
  updateStatusBar();
  updateTreeView();

  // Initialize Feather icons
  if (typeof feather !== 'undefined') {
    feather.replace();
    console.log('Feather icons initialized');
  }

  // Listen to cursor position changes in editor
  window.addEventListener('editor-cursor-change', (e) => {
    const { offset } = e.detail;
    handleCursorPositionChange(offset);
  });
}

function validateJSON() {
  const statusIcon = document.querySelector('.status-icon');
  const statusText = document.getElementById('status-text');

  // If we have JSON blocks, validate the active one
  if (jsonBlocks.length > 0 && activeJsonIndex >= 0) {
    const activeBlock = jsonBlocks[activeJsonIndex];
    if (activeBlock.valid) {
      statusIcon.className = 'status-icon valid';
      statusText.textContent = `JSON ${activeJsonIndex + 1} of ${jsonBlocks.length} • Valid`;
      return true;
    } else {
      statusIcon.className = 'status-icon error';
      statusText.textContent = `JSON ${activeJsonIndex + 1} of ${jsonBlocks.length} • ${activeBlock.error || 'Invalid'}`;
      return false;
    }
  }

  // No JSON blocks found
  const content = window.getEditorContent();
  if (!content.trim()) {
    statusIcon.className = 'status-icon';
    statusText.textContent = 'Empty';
    return false;
  }

  statusIcon.className = 'status-icon error';
  statusText.textContent = 'No JSON found';
  return false;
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

    // If no JSON blocks found
    if (jsonBlocks.length === 0) {
      const content = window.getEditorContent();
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
        console.log('Rendering active JSON block:', activeJsonIndex);
        treeView.render(activeBlock.parsed);
      } else {
        treeView.container.innerHTML = `<div style="padding: 16px; color: var(--error);">Invalid JSON: ${activeBlock.error || 'Parse error'}</div>`;
      }
    } else {
      treeView.container.innerHTML = '<div style="padding: 16px; color: var(--text-secondary);">Select a JSON block to view</div>';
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

// ===== JSON Scanner Integration =====

function scanJSONBlocks() {
  if (!jsonScanner) return;

  const content = window.getEditorContent();
  jsonBlocks = jsonScanner.scan(content);

  console.log(`Found ${jsonBlocks.length} JSON blocks`);

  // Auto-select first valid JSON block if none selected
  if (jsonBlocks.length > 0 && activeJsonIndex < 0) {
    // Try to find first valid block
    const firstValid = jsonBlocks.findIndex(block => block.valid);
    activeJsonIndex = firstValid >= 0 ? firstValid : 0;
  } else if (jsonBlocks.length === 0) {
    activeJsonIndex = -1;
  } else if (activeJsonIndex >= jsonBlocks.length) {
    // Active index out of bounds, reset to last block
    activeJsonIndex = jsonBlocks.length - 1;
  }

  updateJSONNavigation();

  // Highlight invalid JSON blocks in editor
  if (typeof window.highlightInvalidJSONBlocks === 'function') {
    window.highlightInvalidJSONBlocks(jsonBlocks);
  }
}

function initializeJSONNavigation() {
  const prevBtn = document.getElementById('btn-prev-json');
  const nextBtn = document.getElementById('btn-next-json');
  const selector = document.getElementById('json-selector');

  prevBtn.addEventListener('click', () => {
    if (activeJsonIndex > 0) {
      selectJSONBlock(activeJsonIndex - 1);
    }
  });

  nextBtn.addEventListener('click', () => {
    if (activeJsonIndex < jsonBlocks.length - 1) {
      selectJSONBlock(activeJsonIndex + 1);
    }
  });

  selector.addEventListener('change', (e) => {
    const index = parseInt(e.target.value);
    if (!isNaN(index)) {
      selectJSONBlock(index);
    }
  });
}

function updateJSONNavigation() {
  const countLabel = document.getElementById('json-count-label');
  const controls = document.getElementById('json-nav-controls');
  const selector = document.getElementById('json-selector');
  const prevBtn = document.getElementById('btn-prev-json');
  const nextBtn = document.getElementById('btn-next-json');

  if (jsonBlocks.length === 0) {
    countLabel.textContent = 'No JSON found';
    controls.style.display = 'none';
    return;
  }

  // Show count
  countLabel.textContent = `${jsonBlocks.length} JSON block${jsonBlocks.length > 1 ? 's' : ''} found`;
  controls.style.display = 'flex';

  // Populate selector
  selector.innerHTML = '';
  jsonBlocks.forEach((block, index) => {
    const option = document.createElement('option');
    option.value = index;
    option.textContent = jsonScanner.getBlockSummary(index);
    selector.appendChild(option);
  });

  // Set selected
  if (activeJsonIndex >= 0) {
    selector.value = activeJsonIndex;
  }

  // Update button states
  prevBtn.disabled = activeJsonIndex <= 0;
  nextBtn.disabled = activeJsonIndex >= jsonBlocks.length - 1;
}

function selectJSONBlock(index) {
  if (index < 0 || index >= jsonBlocks.length) return;

  activeJsonIndex = index;
  console.log('Selected JSON block:', index);

  // Update UI
  updateJSONNavigation();
  updateTreeView();
  validateJSON();

  // Highlight in editor
  highlightJSONBlock(index);
}

function highlightJSONBlock(index) {
  if (index < 0 || index >= jsonBlocks.length) return;

  const block = jsonBlocks[index];
  const editorInstance = monaco.editor.getModels()[0];
  if (!editorInstance) return;

  const editor = monaco.editor.getEditors()[0];
  if (!editor) return;

  // Convert offset to position
  const startPos = editorInstance.getPositionAt(block.startOffset);
  const endPos = editorInstance.getPositionAt(block.endOffset);

  // Set selection
  editor.setSelection({
    startLineNumber: startPos.lineNumber,
    startColumn: startPos.column,
    endLineNumber: endPos.lineNumber,
    endColumn: endPos.column
  });

  // Reveal in center
  editor.revealLineInCenter(startPos.lineNumber);
}

// ===== Filename Management =====

function updateFileName() {
  const fileNameEl = document.getElementById('file-name');
  if (fileNameEl) {
    fileNameEl.textContent = currentFileName;
  }
}

// ===== JSON Formatting =====

function prettifyJSON() {
  try {
    // If we have multiple JSON blocks, format the active one
    if (jsonBlocks.length > 1 && activeJsonIndex >= 0 && activeJsonIndex < jsonBlocks.length) {
      const activeBlock = jsonBlocks[activeJsonIndex];
      if (!activeBlock.valid || !activeBlock.parsed) {
        showError('Cannot format invalid JSON');
        return;
      }

      const formatted = JSON.stringify(activeBlock.parsed, null, 2);

      // Replace the active JSON block in the editor
      replaceActiveJSONBlock(formatted);
    } else {
      // Single JSON or no blocks - format entire content
      const content = window.getEditorContent();
      if (!content.trim()) {
        showError('Nothing to format');
        return;
      }
      const parsed = JSON.parse(content);
      window.setEditorContent(JSON.stringify(parsed, null, 2));
    }
  } catch (e) {
    console.error('Prettify error:', e);
    showError('Cannot format invalid JSON');
  }
}

function minifyJSON() {
  try {
    // If we have multiple JSON blocks, minify the active one
    if (jsonBlocks.length > 1 && activeJsonIndex >= 0 && activeJsonIndex < jsonBlocks.length) {
      const activeBlock = jsonBlocks[activeJsonIndex];
      if (!activeBlock.valid || !activeBlock.parsed) {
        showError('Cannot minify invalid JSON');
        return;
      }

      const minified = JSON.stringify(activeBlock.parsed);

      // Replace the active JSON block in the editor
      replaceActiveJSONBlock(minified);
    } else {
      // Single JSON or no blocks - minify entire content
      const content = window.getEditorContent();
      if (!content.trim()) {
        showError('Nothing to minify');
        return;
      }
      const parsed = JSON.parse(content);
      window.setEditorContent(JSON.stringify(parsed));
    }
  } catch (e) {
    console.error('Minify error:', e);
    showError('Cannot minify invalid JSON');
  }
}

function replaceActiveJSONBlock(newContent) {
  if (activeJsonIndex < 0 || activeJsonIndex >= jsonBlocks.length) return;

  const activeBlock = jsonBlocks[activeJsonIndex];
  const editorInstance = monaco.editor.getModels()[0];
  if (!editorInstance) return;

  const editor = monaco.editor.getEditors()[0];
  if (!editor) return;

  // Get positions
  const startPos = editorInstance.getPositionAt(activeBlock.startOffset);
  const endPos = editorInstance.getPositionAt(activeBlock.endOffset);

  // Create range and replace text
  const range = {
    startLineNumber: startPos.lineNumber,
    startColumn: startPos.column,
    endLineNumber: endPos.lineNumber,
    endColumn: endPos.column
  };

  // Execute edit operation
  editor.executeEdits('json-format', [{
    range: range,
    text: newContent
  }]);

  // Rescan to update blocks
  setTimeout(() => {
    scanJSONBlocks();
    validateJSON();
    updateTreeView();
  }, 100);
}

// ===== Cursor Position Handler =====

function handleCursorPositionChange(offset) {
  // Find which JSON block contains this offset
  if (jsonBlocks.length === 0) return;

  const blockIndex = jsonScanner.findBlockAtOffset(offset);

  if (blockIndex >= 0 && blockIndex !== activeJsonIndex) {
    // Cursor moved to a different JSON block
    console.log(`Cursor moved to JSON block ${blockIndex + 1}`);
    selectJSONBlock(blockIndex);
  }
}

// ===== Soft Wrap Toggle =====

function toggleSoftWrap() {
  isWrapEnabled = !isWrapEnabled;
  window.setEditorWrap(isWrapEnabled);

  const wrapBtn = document.getElementById('btn-wrap');
  if (wrapBtn) {
    // Update button state
    if (isWrapEnabled) {
      wrapBtn.classList.add('active');
    } else {
      wrapBtn.classList.remove('active');
    }

    // Update icon: toggle-right when ON, toggle-left when OFF
    const icon = wrapBtn.querySelector('i[data-feather]');
    if (icon) {
      icon.setAttribute('data-feather', isWrapEnabled ? 'toggle-right' : 'toggle-left');
      if (typeof feather !== 'undefined') {
        feather.replace();
      }
    }
  }
}
