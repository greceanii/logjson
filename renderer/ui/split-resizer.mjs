// Split pane resizer

/**
 * Initialize the drag-to-resize behavior between split panes.
 */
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

export { initializeSplitResizer };
