// Markdown editor with live preview and wiki-link support
const Editor = {
  currentPath: null,
  saveTimeout: null,

  init() {
    const textarea = document.getElementById('editor');

    // Configure marked
    marked.setOptions({
      highlight: function(code, lang) {
        if (lang && hljs.getLanguage(lang)) {
          return hljs.highlight(code, { language: lang }).value;
        }
        return hljs.highlightAuto(code).value;
      },
      breaks: true,
      gfm: true
    });

    // Custom wiki-link extension
    const noteNames = () => Sidebar.getAllNoteNames();

    marked.use({
      extensions: [{
        name: 'wikiLink',
        level: 'inline',
        start(src) { return src.indexOf('[['); },
        tokenizer(src) {
          const match = src.match(/^\[\[([^\]]+)\]\]/);
          if (match) {
            return {
              type: 'wikiLink',
              raw: match[0],
              noteName: match[1].trim()
            };
          }
        },
        renderer(token) {
          const name = token.noteName;
          const exists = noteNames().has(name);
          const cls = exists ? 'wiki-link' : 'wiki-link wiki-link-new';
          const escapedName = name.replace(/'/g, "\\'").replace(/"/g, '&quot;');
          return `<a class="${cls}" href="#" onclick="App.openNoteByName('${escapedName}'); return false;">${name}</a>`;
        }
      }]
    });

    // Live preview on input
    textarea.addEventListener('input', () => {
      this.renderPreview();
      this.updateWordCount();
      this.setSaveStatus('saving');
      this.debouncedSave();
    });

    // Save immediately on page unload (refresh/close) so no keystrokes are lost
    window.addEventListener('beforeunload', () => {
      this.saveNow();
    });

    // Also save on visibility change (tab switch)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.saveNow();
    });

    // Formatting toolbar
    this.initToolbar(textarea);

    // Tab key support
    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        textarea.value = textarea.value.substring(0, start) + '  ' + textarea.value.substring(end);
        textarea.selectionStart = textarea.selectionEnd = start + 2;
        textarea.dispatchEvent(new Event('input'));
      }
    });
  },

  open(path, content) {
    // Cancel any pending save for the previous note
    clearTimeout(this.saveTimeout);
    this.currentPath = path;

    const textarea = document.getElementById('editor');
    textarea.value = content;
    textarea.disabled = false;

    document.getElementById('editor-title').textContent = path.replace(/\.md$/, '');
    this.renderPreview();
    this.updateWordCount();
    this.setSaveStatus('saved');

    // Show editor view
    document.getElementById('editor-view').style.display = 'flex';
    document.getElementById('graph-view').style.display = 'none';
  },

  clear() {
    clearTimeout(this.saveTimeout);
    this.currentPath = null;
    document.getElementById('editor').value = '';
    document.getElementById('editor').disabled = true;
    document.getElementById('preview').innerHTML = '';
    document.getElementById('editor-title').textContent = 'Editor';
  },

  getContent() {
    return document.getElementById('editor').value;
  },

  // Toolbar for non-technical users
  initToolbar(textarea) {
    document.querySelectorAll('.toolbar-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        this.applyFormat(textarea, action);
        textarea.focus();
      });
    });
  },

  applyFormat(textarea, action) {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = textarea.value.substring(start, end);
    const before = textarea.value.substring(0, start);
    const after = textarea.value.substring(end);

    let insert = '';
    let cursorOffset = 0;

    switch (action) {
      case 'heading':
        // If at start of line, add ##, otherwise insert newline first
        const lineStart = before.lastIndexOf('\n') + 1;
        const currentLine = before.substring(lineStart);
        if (currentLine.startsWith('### ')) {
          // Cycle: ### -> remove heading
          textarea.value = before.substring(0, lineStart) + currentLine.substring(4) + selected + after;
          textarea.selectionStart = start - 4;
          textarea.selectionEnd = end - 4;
        } else if (currentLine.startsWith('## ')) {
          // Cycle: ## -> ###
          textarea.value = before.substring(0, lineStart) + '#' + currentLine + selected + after;
          textarea.selectionStart = start + 1;
          textarea.selectionEnd = end + 1;
        } else if (currentLine.startsWith('# ')) {
          // Cycle: # -> ##
          textarea.value = before.substring(0, lineStart) + '#' + currentLine + selected + after;
          textarea.selectionStart = start + 1;
          textarea.selectionEnd = end + 1;
        } else {
          insert = '# ';
          textarea.value = before.substring(0, lineStart) + insert + currentLine + selected + after;
          textarea.selectionStart = start + 2;
          textarea.selectionEnd = end + 2;
        }
        textarea.dispatchEvent(new Event('input'));
        return;

      case 'bold':
        insert = selected ? `**${selected}**` : '**bold text**';
        cursorOffset = selected ? insert.length : 2;
        break;

      case 'italic':
        insert = selected ? `*${selected}*` : '*italic text*';
        cursorOffset = selected ? insert.length : 1;
        break;

      case 'bullet-list':
        insert = selected
          ? selected.split('\n').map(l => `- ${l}`).join('\n')
          : '- ';
        cursorOffset = insert.length;
        break;

      case 'numbered-list':
        insert = selected
          ? selected.split('\n').map((l, i) => `${i + 1}. ${l}`).join('\n')
          : '1. ';
        cursorOffset = insert.length;
        break;

      case 'checklist':
        insert = selected
          ? selected.split('\n').map(l => `- [ ] ${l}`).join('\n')
          : '- [ ] ';
        cursorOffset = insert.length;
        break;

      case 'link':
        insert = selected ? `[[${selected}]]` : '[[';
        cursorOffset = selected ? insert.length : 2;
        break;

      case 'quote':
        insert = selected
          ? selected.split('\n').map(l => `> ${l}`).join('\n')
          : '> ';
        cursorOffset = insert.length;
        break;

      case 'divider':
        insert = '\n---\n';
        cursorOffset = insert.length;
        break;

      default:
        return;
    }

    textarea.value = before + insert + after;
    textarea.selectionStart = start + cursorOffset;
    textarea.selectionEnd = start + cursorOffset;
    textarea.dispatchEvent(new Event('input'));
  },

  updateWordCount() {
    const text = document.getElementById('editor').value.trim();
    const words = text ? text.split(/\s+/).length : 0;
    const el = document.getElementById('word-count');
    if (el) el.textContent = `${words} word${words !== 1 ? 's' : ''}`;
  },

  renderPreview() {
    const html = marked.parse(document.getElementById('editor').value);
    document.getElementById('preview').innerHTML = html;
  },

  // Immediate save (for beforeunload / tab switch)
  saveNow() {
    clearTimeout(this.saveTimeout);
    if (!this.currentPath) return;
    const content = this.getContent();
    // Synchronous XHR ensures the request completes before the page unloads
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', `/api/notes/${this.currentPath}`, false); // false = synchronous
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.send(JSON.stringify({ content }));
  },

  setSaveStatus(status) {
    const el = document.getElementById('save-status');
    if (!el) return;
    el.className = status;
    switch (status) {
      case 'saving': el.textContent = 'Saving...'; break;
      case 'saved': el.textContent = 'All changes saved'; break;
      case 'error': el.textContent = 'Save failed'; break;
    }
  },

  debouncedSave() {
    clearTimeout(this.saveTimeout);
    if (!this.currentPath) return;
    const pathToSave = this.currentPath;
    this.saveTimeout = setTimeout(async () => {
      if (this.currentPath === pathToSave) {
        try {
          await API.updateNote(pathToSave, this.getContent());
          this.setSaveStatus('saved');
        } catch (err) {
          console.error('Auto-save failed:', err);
          this.setSaveStatus('error');
        }
      }
    }, 500);
  }
};
