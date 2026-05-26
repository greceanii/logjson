// Monaco Editor initialization and content accessors

import { bridge } from '../ipc/bridge.mjs';

let editor = null;

/**
 * Initialize Monaco editor in the given container.
 * Returns a Promise that resolves with the editor instance once ready.
 * @param {HTMLElement|string} container - DOM element or element ID
 * @param {string} theme - 'dark' or 'light'
 * @returns {Promise<object>} Resolves with the monaco editor instance
 */
function initEditor(container, theme) {
  return new Promise((resolve) => {
    require.config({
      paths: { vs: 'vendor/monaco/vs' }
    });

    require(['vs/editor/editor.main'], function () {
      const el = typeof container === 'string'
        ? document.getElementById(container)
        : container;

      editor = monaco.editor.create(el, {
        value: '',
        language: 'json',
        theme: theme === 'dark' ? 'vs-dark' : 'vs',
        fontSize: 13,
        fontFamily: 'SF Mono, Monaco, Menlo, Consolas, "Courier New", monospace',
        lineNumbers: 'on',
        lineNumbersMinChars: 3,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 2,
        formatOnPaste: false,
        formatOnType: false,
        wordWrap: 'on',
        lineHeight: 22,
        padding: { top: 16, bottom: 16 },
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
      _updatePlaceholder();

      // Listen to content changes for placeholder
      editor.onDidChangeModelContent(() => {
        _updatePlaceholder();
      });

      // Listen to cursor position changes (when user clicks on a line)
      editor.onDidChangeCursorPosition((e) => {
        const position = e.position;
        const offset = editor.getModel().getOffsetAt(position);

        // Notify renderer about cursor position change
        window.dispatchEvent(new CustomEvent('editor-cursor-change', {
          detail: { offset, position }
        }));
      });

      // Theme change listener — routed through bridge for consistency
      bridge.onThemeChange((newTheme) => {
        monaco.editor.setTheme(newTheme === 'dark' ? 'vs-dark' : 'vs');
      });

      // Notify that editor is ready
      window.dispatchEvent(new Event('monaco-ready'));

      resolve(editor);
    });
  });
}

function _updatePlaceholder() {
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

function getEditorContent() {
  return editor ? editor.getValue() : '';
}

function setEditorContent(content) {
  if (editor) {
    editor.setValue(content);
  }
}

function setEditorWrap(enabled) {
  if (editor) {
    editor.updateOptions({
      wordWrap: enabled ? 'on' : 'off',
      scrollbar: {
        vertical: 'visible',
        horizontal: enabled ? 'hidden' : 'visible',
        useShadows: false
      }
    });
  }
}

export { initEditor, getEditorContent, setEditorContent, setEditorWrap };
