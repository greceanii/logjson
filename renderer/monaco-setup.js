let editor = null;

require.config({
  paths: { vs: 'https://cdn.jsdelivr.net/npm/monaco-editor@0.45.0/min/vs' }
});

require(['vs/editor/editor.main'], function() {
  console.log('Monaco module loaded');
  const theme = window.electron.getTheme();
  console.log('Theme:', theme);

  const container = document.getElementById('editor-container');
  console.log('Editor container:', container);

  editor = monaco.editor.create(container, {
    value: '',
    language: 'json',
    theme: theme === 'dark' ? 'vs-dark' : 'vs',
    fontSize: 13,
    fontFamily: 'SF Mono, Monaco, Menlo, Consolas, "Courier New", monospace',
    lineNumbers: 'off',
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    automaticLayout: true,
    tabSize: 2,
    formatOnPaste: false,
    formatOnType: false,
    wordWrap: 'on',
    lineHeight: 22,
    padding: { top: 16, bottom: 16, left: 16, right: 16 },
    scrollbar: {
      vertical: 'visible',
      horizontal: 'hidden',
      useShadows: false
    },
    overviewRulerLanes: 0,
    hideCursorInOverviewRuler: true,
    overviewRulerBorder: false,
    renderLineHighlight: 'none',
    glyphMargin: false,
    folding: false
  });

  // Add placeholder
  updatePlaceholder();

  console.log('Monaco editor created:', editor);

  // Listen to content changes for placeholder
  editor.onDidChangeModelContent(() => {
    updatePlaceholder();
  });

  // Theme change listener
  window.electron.onThemeChange((theme) => {
    monaco.editor.setTheme(theme === 'dark' ? 'vs-dark' : 'vs');
  });

  // Notify renderer that editor is ready
  console.log('Dispatching monaco-ready event');
  window.dispatchEvent(new Event('monaco-ready'));
});

function updatePlaceholder() {
  if (!editor) return;
  const value = editor.getValue();
  const placeholder = document.querySelector('.editor-placeholder');

  if (!placeholder) {
    const placeholderEl = document.createElement('div');
    placeholderEl.className = 'editor-placeholder';
    placeholderEl.textContent = 'Paste JSON';
    document.getElementById('editor-container').appendChild(placeholderEl);
  }

  const placeholderElement = document.querySelector('.editor-placeholder');
  if (placeholderElement) {
    placeholderElement.style.display = value ? 'none' : 'block';
  }
}

// Global access for main process
window.getEditorContent = () => {
  return editor ? editor.getValue() : '';
};

window.setEditorContent = (content) => {
  if (editor) {
    editor.setValue(content);
  }
};
