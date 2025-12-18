// JSON Scanner - Safe JSON block detection in arbitrary text

class JSONScanner {
  constructor() {
    this.jsonBlocks = [];
  }

  /**
   * Scans text for JSON objects and arrays
   * @param {string} text - Text to scan
   * @returns {Array} Array of found JSON blocks with metadata
   */
  scan(text) {
    this.jsonBlocks = [];

    if (!text || text.trim().length === 0) {
      return this.jsonBlocks;
    }

    let i = 0;
    while (i < text.length) {
      const char = text[i];

      // Look for JSON start characters
      if (char === '{') {
        const result = this.extractJSON(text, i, 'object');
        if (result) {
          this.jsonBlocks.push(result);
          i = result.endOffset;
        } else {
          i++;
        }
      } else if (char === '[') {
        const result = this.extractJSON(text, i, 'array');
        if (result) {
          this.jsonBlocks.push(result);
          i = result.endOffset;
        } else {
          i++;
        }
      } else {
        i++;
      }
    }

    return this.jsonBlocks;
  }

  /**
   * Extracts a JSON block starting at given position
   * @param {string} text - Full text
   * @param {number} startPos - Starting position
   * @param {string} type - 'object' or 'array'
   * @returns {Object|null} JSON block metadata or null if invalid
   */
  extractJSON(text, startPos, type) {
    const openChar = type === 'object' ? '{' : '[';
    const closeChar = type === 'object' ? '}' : ']';

    let depth = 0;
    let inString = false;
    let escapeNext = false;
    let i = startPos;

    while (i < text.length) {
      const char = text[i];

      if (escapeNext) {
        escapeNext = false;
        i++;
        continue;
      }

      if (char === '\\' && inString) {
        escapeNext = true;
        i++;
        continue;
      }

      if (char === '"') {
        inString = !inString;
        i++;
        continue;
      }

      // Only count brackets outside of strings
      if (!inString) {
        if (char === openChar) {
          depth++;
        } else if (char === closeChar) {
          depth--;

          // Found matching closing bracket
          if (depth === 0) {
            const content = text.substring(startPos, i + 1);
            const block = {
              startOffset: startPos,
              endOffset: i + 1,
              type: type,
              content: content,
              valid: false,
              parsed: null,
              error: null,
              size: content.length
            };

            // Try to parse JSON to validate
            try {
              block.parsed = JSON.parse(content);
              block.valid = true;
            } catch (e) {
              block.error = e.message;
            }

            return block;
          }
        }
      }

      i++;
    }

    // Unclosed JSON block - return partial if it's reasonably sized
    if (depth > 0 && i - startPos < 1000000) { // Max 1MB for partial blocks
      const content = text.substring(startPos, i);
      return {
        startOffset: startPos,
        endOffset: i,
        type: type,
        content: content,
        valid: false,
        parsed: null,
        error: 'Unclosed JSON block',
        size: content.length,
        partial: true
      };
    }

    return null;
  }

  /**
   * Get JSON block by index
   * @param {number} index - Block index
   * @returns {Object|null} JSON block or null
   */
  getBlock(index) {
    return this.jsonBlocks[index] || null;
  }

  /**
   * Get total number of found blocks
   * @returns {number} Block count
   */
  getCount() {
    return this.jsonBlocks.length;
  }

  /**
   * Get all blocks
   * @returns {Array} All JSON blocks
   */
  getAllBlocks() {
    return this.jsonBlocks;
  }

  /**
   * Find which block contains a given offset
   * @param {number} offset - Text offset
   * @returns {number} Block index or -1 if not found
   */
  findBlockAtOffset(offset) {
    for (let i = 0; i < this.jsonBlocks.length; i++) {
      const block = this.jsonBlocks[i];
      if (offset >= block.startOffset && offset < block.endOffset) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Get summary info for display
   * @param {number} index - Block index
   * @returns {string} Human-readable summary
   */
  getBlockSummary(index) {
    const block = this.getBlock(index);
    if (!block) return '';

    const validIcon = block.valid ? '✓' : '✗';
    const typeLabel = block.type === 'object' ? 'Object' : 'Array';
    const sizeLabel = this.formatSize(block.size);
    const partialLabel = block.partial ? ' (incomplete)' : '';

    return `${validIcon} JSON #${index + 1}: ${typeLabel}, ${sizeLabel}${partialLabel}`;
  }

  /**
   * Format byte size
   * @param {number} bytes - Size in bytes
   * @returns {string} Formatted size
   */
  formatSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
}

// Export for use in renderer
window.JSONScanner = JSONScanner;
