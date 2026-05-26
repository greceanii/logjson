// JSON block navigation UI: scanning, selecting, and highlighting blocks

import { highlightInvalidJSONBlocks } from '../editor/decorations.mjs';

// Module-scoped shared state
let jsonBlocks = [];
let activeJsonIndex = -1;
let jsonScanner = null;

/**
 * Initialize the navigator with a JSONScanner instance.
 * @param {object} scanner - A JSONScanner instance
 */
function initNavigator(scanner) {
  jsonScanner = scanner;
}

/**
 * Scan the editor content for JSON blocks and update state.
 * @param {function} getEditorContent - Returns current editor text
 */
function scanJSONBlocks(getEditorContent) {
  if (!jsonScanner) return;

  const content = getEditorContent();
  jsonBlocks = jsonScanner.scan(content);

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
  highlightInvalidJSONBlocks(jsonBlocks);
}

/**
 * Wire up prev/next/selector nav controls. Callbacks are forwarded to
 * selectJSONBlock so user-driven navigation updates the tree and status bar.
 */
function initializeJSONNavigation(callbacks = {}) {
  const prevBtn = document.getElementById('btn-prev-json');
  const nextBtn = document.getElementById('btn-next-json');
  const selector = document.getElementById('json-selector');

  prevBtn.addEventListener('click', () => {
    if (activeJsonIndex > 0) {
      selectJSONBlock(activeJsonIndex - 1, callbacks);
    }
  });

  nextBtn.addEventListener('click', () => {
    if (activeJsonIndex < jsonBlocks.length - 1) {
      selectJSONBlock(activeJsonIndex + 1, callbacks);
    }
  });

  selector.addEventListener('change', (e) => {
    const index = parseInt(e.target.value);
    if (!isNaN(index)) {
      selectJSONBlock(index, callbacks);
    }
  });
}

/**
 * Refresh the navigation panel UI to reflect current state.
 */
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

/**
 * Select a JSON block by index and update all dependent UI.
 * @param {number} index
 * @param {object} callbacks - { updateTreeView, validateJSON }
 */
function selectJSONBlock(index, callbacks = {}) {
  if (index < 0 || index >= jsonBlocks.length) return;

  activeJsonIndex = index;

  // Update UI
  updateJSONNavigation();
  if (callbacks.updateTreeView) callbacks.updateTreeView();
  if (callbacks.validateJSON) callbacks.validateJSON();

  // Highlight in editor
  highlightJSONBlock(index);
}

/**
 * Scroll and select the given block in the Monaco editor.
 * @param {number} index
 */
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

/**
 * Handle cursor movement in the editor — auto-select the block under cursor.
 * @param {number} offset - Cursor offset in text
 * @param {object} callbacks - { updateTreeView, validateJSON }
 */
function handleCursorPositionChange(offset, callbacks = {}) {
  if (jsonBlocks.length === 0) return;

  const blockIndex = jsonScanner.findBlockAtOffset(offset);

  if (blockIndex >= 0 && blockIndex !== activeJsonIndex) {
    selectJSONBlock(blockIndex, callbacks);
  }
}

/**
 * Get current JSON blocks array (read-only reference).
 * @returns {Array}
 */
function getJsonBlocks() {
  return jsonBlocks;
}

/**
 * Get current active block index.
 * @returns {number}
 */
function getActiveJsonIndex() {
  return activeJsonIndex;
}

export {
  initNavigator,
  scanJSONBlocks,
  initializeJSONNavigation,
  updateJSONNavigation,
  selectJSONBlock,
  highlightJSONBlock,
  handleCursorPositionChange,
  getJsonBlocks,
  getActiveJsonIndex,
};
