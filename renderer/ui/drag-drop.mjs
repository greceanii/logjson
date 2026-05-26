// DOM drag-and-drop file handlers

/**
 * Register drag-and-drop file handlers on the document.
 * @param {object} opts
 * @param {function} opts.setEditorContent - Set editor text
 * @param {function} opts.setModified - Mark document modified state
 * @param {function} opts.onFileDrop - Called after content is loaded (no args)
 * @param {function} opts.showError - Show error in status bar
 */
function initializeDragDrop({ setEditorContent, setModified, onFileDrop, showError }) {
  document.addEventListener('drop', async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file) {
        try {
          const content = await file.text();
          setEditorContent(content);
          setModified(false);
          onFileDrop();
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
}

export { initializeDragDrop };
