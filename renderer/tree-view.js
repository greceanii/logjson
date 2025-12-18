// JSON Tree View Renderer

class JSONTreeView {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    console.log('TreeView container:', this.container);
    if (!this.container) {
      console.error('TreeView container not found:', containerId);
    }
    this.collapsedPaths = new Set(); // Track collapsed nodes
  }

  render(jsonData) {
    console.log('TreeView.render called with:', jsonData);
    this.container.innerHTML = '';

    if (!jsonData) {
      console.log('No data to display');
      this.container.innerHTML = '<div style="padding: 16px; color: var(--text-secondary);">No data to display</div>';
      return;
    }

    try {
      const parsed = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
      console.log('Parsed JSON:', parsed);
      const tree = this.createNode(parsed, '', true);
      console.log('Tree node created:', tree);
      this.container.appendChild(tree);
      console.log('Tree appended to container');
    } catch (e) {
      console.error('TreeView render error:', e);
      this.container.innerHTML = `<div style="padding: 16px; color: var(--error);">Invalid JSON: ${e.message}</div>`;
    }
  }

  createNode(value, key, isRoot = false, path = '', depth = 0) {
    const nodeWrapper = document.createElement('div');
    const node = document.createElement('div');
    node.className = 'tree-node';

    const content = document.createElement('div');
    content.className = 'tree-node-content';

    const type = this.getType(value);
    const isExpandable = type === 'object' || type === 'array';
    const currentPath = path ? `${path}.${key}` : key;

    // First level (depth 0 = root, depth 1 = first level children) should be expanded by default
    // depth > 1 means second level and deeper - those should be collapsed by default
    let isCollapsed = false;
    if (this.collapsedPaths.has(currentPath)) {
      // Explicitly collapsed by user
      isCollapsed = true;
    } else if (depth > 0) {
      // Second level and deeper - collapsed by default
      isCollapsed = true;
    } else {
      // Root and first level - expanded by default
      isCollapsed = false;
    }

    // Toggle arrow
    const toggle = document.createElement('span');
    toggle.className = `tree-toggle ${isExpandable ? (isCollapsed ? '' : 'expanded') : 'leaf'}`;
    toggle.innerHTML = '▶';

    if (isExpandable) {
      toggle.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleNode(currentPath, childrenContainer, toggle);
      });
    }

    content.appendChild(toggle);

    // Key (if not root)
    if (!isRoot) {
      const keySpan = document.createElement('span');
      keySpan.className = 'tree-key';
      keySpan.textContent = key;
      content.appendChild(keySpan);

      const separator = document.createElement('span');
      separator.className = 'tree-separator';
      separator.textContent = ':';
      content.appendChild(separator);
    }

    // Value or bracket
    if (type === 'object') {
      const bracket = document.createElement('span');
      bracket.className = 'tree-bracket';
      bracket.textContent = '{';
      content.appendChild(bracket);

      const count = document.createElement('span');
      count.className = 'tree-count';
      const keys = Object.keys(value);
      count.textContent = keys.length === 0 ? '' : `${keys.length} ${keys.length === 1 ? 'key' : 'keys'}`;
      content.appendChild(count);

    } else if (type === 'array') {
      const bracket = document.createElement('span');
      bracket.className = 'tree-bracket';
      bracket.textContent = '[';
      content.appendChild(bracket);

      const count = document.createElement('span');
      count.className = 'tree-count';
      count.textContent = value.length === 0 ? '' : `${value.length} ${value.length === 1 ? 'item' : 'items'}`;
      content.appendChild(count);

    } else {
      const valueSpan = document.createElement('span');
      valueSpan.className = `tree-value ${type}`;
      valueSpan.textContent = this.formatValue(value, type);
      content.appendChild(valueSpan);
    }

    node.appendChild(content);
    nodeWrapper.appendChild(node);

    // Children (for objects and arrays)
    const childrenContainer = document.createElement('div');
    childrenContainer.className = `tree-children ${isCollapsed ? 'collapsed' : ''}`;

    if (type === 'object') {
      Object.entries(value).forEach(([childKey, childValue]) => {
        const childNode = this.createNode(childValue, childKey, false, currentPath, depth + 1);
        childrenContainer.appendChild(childNode);
      });

      // Closing bracket
      const closingBracket = document.createElement('div');
      closingBracket.className = 'tree-node';
      closingBracket.innerHTML = '<span class="tree-bracket">}</span>';
      childrenContainer.appendChild(closingBracket);

    } else if (type === 'array') {
      value.forEach((childValue, index) => {
        const childNode = this.createNode(childValue, `[${index}]`, false, currentPath, depth + 1);
        childrenContainer.appendChild(childNode);
      });

      // Closing bracket
      const closingBracket = document.createElement('div');
      closingBracket.className = 'tree-node';
      closingBracket.innerHTML = '<span class="tree-bracket">]</span>';
      childrenContainer.appendChild(closingBracket);
    }

    if (isExpandable) {
      nodeWrapper.appendChild(childrenContainer);
    }

    return nodeWrapper;
  }

  toggleNode(path, childrenContainer, toggleElement) {
    const isCollapsed = childrenContainer.classList.contains('collapsed');

    if (isCollapsed) {
      childrenContainer.classList.remove('collapsed');
      toggleElement.classList.add('expanded');
      this.collapsedPaths.delete(path);
    } else {
      childrenContainer.classList.add('collapsed');
      toggleElement.classList.remove('expanded');
      this.collapsedPaths.add(path);
    }
  }

  getType(value) {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    if (typeof value === 'object') return 'object';
    if (typeof value === 'string') return 'string';
    if (typeof value === 'number') return 'number';
    if (typeof value === 'boolean') return 'boolean';
    return 'unknown';
  }

  formatValue(value, type) {
    if (type === 'string') return `"${value}"`;
    if (type === 'null') return 'null';
    if (type === 'boolean') return value.toString();
    if (type === 'number') return value.toString();
    return String(value);
  }

  clear() {
    this.container.innerHTML = '';
    this.collapsedPaths.clear();
  }

  expandAll() {
    // Clear all collapsed paths
    this.collapsedPaths.clear();

    // Update UI - find all collapsed children and expand them
    const collapsedElements = this.container.querySelectorAll('.tree-children.collapsed');
    collapsedElements.forEach(el => {
      el.classList.remove('collapsed');
    });

    // Update all toggle arrows
    const toggles = this.container.querySelectorAll('.tree-toggle:not(.leaf)');
    toggles.forEach(toggle => {
      toggle.classList.add('expanded');
    });

    console.log('Expanded all tree nodes');
  }

  collapseAll() {
    // Find all expandable nodes and collapse them
    const allChildren = this.container.querySelectorAll('.tree-children:not(.collapsed)');
    allChildren.forEach(el => {
      el.classList.add('collapsed');
    });

    // Update all toggle arrows
    const toggles = this.container.querySelectorAll('.tree-toggle:not(.leaf)');
    toggles.forEach(toggle => {
      toggle.classList.remove('expanded');
    });

    // Mark all paths as collapsed (we'll rebuild this on next interaction)
    // For simplicity, we just update the UI here
    console.log('Collapsed all tree nodes');
  }
}

// Export for use in renderer.js
window.JSONTreeView = JSONTreeView;
