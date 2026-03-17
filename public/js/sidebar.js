// File explorer sidebar for Synapse
const Sidebar = {
  tree: [],
  activePath: null,

  init() {
    document.getElementById('btn-new-note').addEventListener('click', () => this.promptNewNote());
    document.getElementById('btn-new-folder').addEventListener('click', () => this.promptNewFolder());

    // Context menu
    document.addEventListener('click', () => this.hideContextMenu());
    document.querySelectorAll('.ctx-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const action = e.target.dataset.action;
        if (action === 'rename') this.renameItem();
        if (action === 'delete') this.deleteItem();
      });
    });

    this.refresh();
  },

  async refresh() {
    this.tree = await API.listNotes();
    this.render();
  },

  render() {
    const container = document.getElementById('file-tree');
    container.innerHTML = '';
    this.renderItems(this.tree, container, 0);
  },

  renderItems(items, parent, depth) {
    for (const item of items) {
      if (item.type === 'folder') {
        this.renderFolder(item, parent, depth);
      } else {
        this.renderFile(item, parent, depth);
      }
    }
  },

  renderFolder(item, parent, depth) {
    const el = document.createElement('div');
    el.className = 'tree-item';
    el.dataset.depth = depth;
    el.dataset.path = item.path;
    el.dataset.type = 'folder';

    const toggle = document.createElement('span');
    toggle.className = 'tree-folder-toggle open';
    toggle.textContent = '\u25B6';

    const icon = document.createElement('span');
    icon.className = 'icon';
    icon.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>';

    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = item.name;

    el.append(toggle, icon, name);
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      toggle.classList.toggle('open');
      childrenDiv.classList.toggle('collapsed');
    });
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.showContextMenu(e, item);
    });

    parent.appendChild(el);

    const childrenDiv = document.createElement('div');
    childrenDiv.className = 'tree-children';
    parent.appendChild(childrenDiv);

    if (item.children) {
      this.renderItems(item.children, childrenDiv, depth + 1);
    }
  },

  renderFile(item, parent, depth) {
    const el = document.createElement('div');
    el.className = 'tree-item' + (item.path === this.activePath ? ' active' : '');
    el.dataset.depth = depth;
    el.dataset.path = item.path;
    el.dataset.type = 'file';

    // Spacer for toggle alignment
    const spacer = document.createElement('span');
    spacer.style.width = '16px';
    spacer.style.flexShrink = '0';

    const icon = document.createElement('span');
    icon.className = 'icon';
    icon.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>';

    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = item.name.replace(/\.md$/, '');

    el.append(spacer, icon, name);
    el.addEventListener('click', () => App.openNote(item.path));
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.showContextMenu(e, item);
    });

    parent.appendChild(el);
  },

  setActive(path) {
    this.activePath = path;
    document.querySelectorAll('.tree-item').forEach(el => {
      el.classList.toggle('active', el.dataset.path === path);
    });
  },

  // --- Context menu ---
  contextTarget: null,

  showContextMenu(e, item) {
    this.contextTarget = item;
    const menu = document.getElementById('context-menu');
    menu.style.display = 'block';
    menu.style.left = e.clientX + 'px';
    menu.style.top = e.clientY + 'px';
  },

  hideContextMenu() {
    document.getElementById('context-menu').style.display = 'none';
  },

  async renameItem() {
    const item = this.contextTarget;
    if (!item) return;

    const el = document.querySelector(`.tree-item[data-path="${CSS.escape(item.path)}"] .name`);
    if (!el) return;

    const oldName = el.textContent;
    const input = document.createElement('input');
    input.className = 'tree-rename-input';
    input.value = item.type === 'file' ? item.name.replace(/\.md$/, '') : item.name;
    el.replaceWith(input);
    input.focus();
    input.select();

    const finish = async () => {
      const newName = input.value.trim();
      if (!newName || newName === oldName) {
        input.replaceWith(el);
        return;
      }

      if (item.type === 'file') {
        const dir = item.path.includes('/') ? item.path.substring(0, item.path.lastIndexOf('/') + 1) : '';
        const newPath = dir + newName + '.md';
        try {
          const data = await API.readNote(item.path);
          await API.createNote(newPath, data.content);
          await API.deleteNote(item.path);
          if (this.activePath === item.path) {
            App.openNote(newPath);
          }
        } catch (err) {
          alert('Rename failed: ' + err.message);
        }
      }
      this.refresh();
    };

    input.addEventListener('blur', finish);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') input.blur();
      if (e.key === 'Escape') { input.value = oldName; input.blur(); }
    });
  },

  async deleteItem() {
    const item = this.contextTarget;
    if (!item) return;

    const confirmMsg = item.type === 'folder'
      ? `Delete folder "${item.name}" and all its contents?`
      : `Delete "${item.name}"?`;

    if (!confirm(confirmMsg)) return;

    try {
      if (item.type === 'folder') {
        await API.deleteFolder(item.path);
      } else {
        await API.deleteNote(item.path);
        if (this.activePath === item.path) {
          Editor.clear();
        }
      }
      this.refresh();
    } catch (err) {
      alert('Delete failed: ' + err.message);
    }
  },

  // --- New note/folder ---
  async promptNewNote(parentPath = '') {
    const name = prompt('Note name:');
    if (!name) return;
    const cleanName = name.trim().replace(/\.md$/, '') + '.md';
    const fullPath = parentPath ? parentPath + '/' + cleanName : cleanName;
    try {
      await API.createNote(fullPath, `# ${name.trim()}\n\n`);
      await this.refresh();
      App.openNote(fullPath);
    } catch (err) {
      alert('Could not create note: ' + err.message);
    }
  },

  async promptNewFolder(parentPath = '') {
    const name = prompt('Folder name:');
    if (!name) return;
    const fullPath = parentPath ? parentPath + '/' + name.trim() : name.trim();
    try {
      await API.createFolder(fullPath);
      this.refresh();
    } catch (err) {
      alert('Could not create folder: ' + err.message);
    }
  },

  // Get all note names (without .md) for wiki-link resolution
  getAllNoteNames() {
    const names = new Set();
    const walk = (items) => {
      for (const item of items) {
        if (item.type === 'file') {
          names.add(item.path.replace(/\.md$/, ''));
          // Also add just the filename without path
          const basename = item.name.replace(/\.md$/, '');
          names.add(basename);
        } else if (item.children) {
          walk(item.children);
        }
      }
    };
    walk(this.tree);
    return names;
  },

  // Find the full path for a note name
  findNotePath(name) {
    let result = null;
    const walk = (items) => {
      for (const item of items) {
        if (item.type === 'file') {
          const id = item.path.replace(/\.md$/, '');
          const basename = item.name.replace(/\.md$/, '');
          if (id === name || basename === name) {
            result = item.path;
            return;
          }
        } else if (item.children) {
          walk(item.children);
        }
      }
    };
    walk(this.tree);
    return result;
  }
};
