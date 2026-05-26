// Status bar: validation display, info display, error display

/**
 * Validate JSON based on current blocks and update status bar.
 * @param {Array} jsonBlocks - Current JSON blocks
 * @param {number} activeJsonIndex - Currently active block index
 * @param {function} getEditorContent - Function to get editor text
 * @returns {boolean} Whether active JSON is valid
 */
function validateJSON(jsonBlocks, activeJsonIndex, getEditorContent) {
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
  const content = getEditorContent();
  if (!content.trim()) {
    statusIcon.className = 'status-icon';
    statusText.textContent = 'Empty';
    return false;
  }

  statusIcon.className = 'status-icon error';
  statusText.textContent = 'No JSON found';
  return false;
}

/**
 * Update the status bar info (line count and byte size).
 * @param {function} getEditorContent - Function to get editor text
 */
function updateStatusBar(getEditorContent) {
  const content = getEditorContent();
  const lines = content.split('\n').length;
  const size = new TextEncoder().encode(content).byteLength;

  document.getElementById('status-lines').textContent = `${lines} lines`;
  document.getElementById('status-size').textContent = `${formatBytes(size)}`;
}

/**
 * Show an error message in the status bar for 3 seconds.
 * @param {string} message - Error message
 * @param {function} resetFn - Function to call to reset status after 3s
 */
function showError(message, resetFn) {
  const statusIcon = document.querySelector('.status-icon');
  const statusText = document.getElementById('status-text');
  statusIcon.className = 'status-icon error';
  statusText.textContent = message;

  // Reset after 3 seconds
  setTimeout(() => {
    resetFn();
  }, 3000);
}

/**
 * Format byte count to human-readable string.
 * @param {number} bytes
 * @returns {string}
 */
function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export { validateJSON, updateStatusBar, showError, formatBytes };
