// Monaco editor decorations for invalid JSON blocks

let invalidJSONDecorations = [];

/**
 * Highlight invalid JSON blocks in the Monaco editor.
 * @param {Array} jsonBlocks - Array of JSON block metadata objects
 */
function highlightInvalidJSONBlocks(jsonBlocks) {
  const editorInstance = monaco.editor.getEditors
    ? monaco.editor.getEditors()[0]
    : null;
  if (!editorInstance) return;

  const model = editorInstance.getModel();
  if (!model) return;

  // Find all invalid JSON blocks
  const invalidBlocks = jsonBlocks.filter(block => !block.valid);

  // Create decorations for invalid blocks
  const decorations = invalidBlocks.map(block => {
    const startPos = model.getPositionAt(block.startOffset);
    const endPos = model.getPositionAt(block.endOffset);

    return {
      range: new monaco.Range(
        startPos.lineNumber,
        startPos.column,
        endPos.lineNumber,
        endPos.column
      ),
      options: {
        isWholeLine: false,
        className: 'invalid-json-line',
        glyphMarginClassName: 'invalid-json-glyph',
        overviewRuler: {
          color: 'rgba(255, 59, 48, 0.5)',
          position: monaco.editor.OverviewRulerLane.Full
        },
        minimap: {
          color: 'rgba(255, 59, 48, 0.5)',
          position: monaco.editor.MinimapPosition.Inline
        }
      }
    };
  });

  // Apply decorations
  invalidJSONDecorations = editorInstance.deltaDecorations(invalidJSONDecorations, decorations);
}

export { highlightInvalidJSONBlocks };
