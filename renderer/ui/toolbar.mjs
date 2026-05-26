// Toolbar button wiring and JSON formatting operations

import { showError } from './statusbar.mjs';

/**
 * Prettify the active JSON block (or entire content for single block).
 * @param {object} opts
 * @param {Array} opts.jsonBlocks
 * @param {number} opts.activeJsonIndex
 * @param {function} opts.getEditorContent
 * @param {function} opts.setEditorContent
 * @param {function} opts.replaceActiveJSONBlock
 * @param {function} opts.resetStatus - called when showError resets
 */
function prettifyJSON({ jsonBlocks, activeJsonIndex, getEditorContent, setEditorContent, replaceActiveJSONBlock, resetStatus }) {
  try {
    // If we have any JSON blocks with an active selection, format just that block.
    // This covers the LogJSON primary use-case: a log line containing one embedded JSON.
    if (jsonBlocks.length >= 1 && activeJsonIndex >= 0 && activeJsonIndex < jsonBlocks.length) {
      const activeBlock = jsonBlocks[activeJsonIndex];
      if (!activeBlock.valid || !activeBlock.parsed) {
        showError('Cannot format invalid JSON', resetStatus);
        return;
      }

      const formatted = JSON.stringify(activeBlock.parsed, null, 2);

      // Replace the active JSON block in the editor
      replaceActiveJSONBlock(formatted);
    } else {
      // No blocks at all — try formatting the entire content as pure JSON.
      const content = getEditorContent();
      if (!content.trim()) {
        showError('Nothing to format', resetStatus);
        return;
      }
      const parsed = JSON.parse(content);
      setEditorContent(JSON.stringify(parsed, null, 2));
    }
  } catch (e) {
    console.error('Prettify error:', e);
    showError('Cannot format invalid JSON', resetStatus);
  }
}

/**
 * Minify the active JSON block (or entire content for single block).
 * @param {object} opts - Same shape as prettifyJSON opts
 */
function minifyJSON({ jsonBlocks, activeJsonIndex, getEditorContent, setEditorContent, replaceActiveJSONBlock, resetStatus }) {
  try {
    // If we have any JSON blocks with an active selection, minify just that block.
    if (jsonBlocks.length >= 1 && activeJsonIndex >= 0 && activeJsonIndex < jsonBlocks.length) {
      const activeBlock = jsonBlocks[activeJsonIndex];
      if (!activeBlock.valid || !activeBlock.parsed) {
        showError('Cannot minify invalid JSON', resetStatus);
        return;
      }

      const minified = JSON.stringify(activeBlock.parsed);

      // Replace the active JSON block in the editor
      replaceActiveJSONBlock(minified);
    } else {
      // No blocks at all — try minifying the entire content as pure JSON.
      const content = getEditorContent();
      if (!content.trim()) {
        showError('Nothing to minify', resetStatus);
        return;
      }
      const parsed = JSON.parse(content);
      setEditorContent(JSON.stringify(parsed));
    }
  } catch (e) {
    console.error('Minify error:', e);
    showError('Cannot minify invalid JSON', resetStatus);
  }
}

/**
 * Replace the active JSON block in the editor with new content.
 * @param {string} newContent
 * @param {object} opts
 * @param {Array} opts.jsonBlocks
 * @param {number} opts.activeJsonIndex
 * @param {function} opts.afterReplace - Called after the edit (e.g. rescan)
 */
function replaceActiveJSONBlock(newContent, { jsonBlocks, activeJsonIndex, afterReplace }) {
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
    if (afterReplace) afterReplace();
  }, 100);
}

/**
 * Toggle editor soft-wrap and update the wrap button state.
 * @param {object} opts
 * @param {boolean} opts.isWrapEnabled - Current wrap state
 * @param {function} opts.setEditorWrap - Function to update editor wrap setting
 * @returns {boolean} New wrap state
 */
function toggleSoftWrap({ isWrapEnabled, setEditorWrap }) {
  const newState = !isWrapEnabled;
  setEditorWrap(newState);

  const wrapBtn = document.getElementById('btn-wrap');
  if (wrapBtn) {
    // Update button state
    if (newState) {
      wrapBtn.classList.add('active');
    } else {
      wrapBtn.classList.remove('active');
    }

    // Update icon: toggle-right when ON, toggle-left when OFF
    const icon = wrapBtn.querySelector('i[data-feather]');
    if (icon) {
      icon.setAttribute('data-feather', newState ? 'toggle-right' : 'toggle-left');
      if (typeof feather !== 'undefined') {
        feather.replace();
      }
    }
  }

  return newState;
}

export { prettifyJSON, minifyJSON, replaceActiveJSONBlock, toggleSoftWrap };
