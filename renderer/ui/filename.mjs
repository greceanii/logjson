// Filename display state and UI update

let currentFileName = 'Untitled';

/**
 * Get the current file name.
 * @returns {string}
 */
function getFileName() {
  return currentFileName;
}

/**
 * Set the current file name and update the title bar.
 * @param {string} name
 */
function setFileName(name) {
  currentFileName = name;
  updateFileNameUI();
}

/**
 * Update the file name element in the DOM to reflect currentFileName.
 */
function updateFileNameUI() {
  const fileNameEl = document.getElementById('file-name');
  if (fileNameEl) {
    fileNameEl.textContent = currentFileName;
  }
}

export { getFileName, setFileName, updateFileNameUI };
