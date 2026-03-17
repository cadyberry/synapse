// API client for Synapse backend
const API = {
  async listNotes() {
    const res = await fetch('/api/notes');
    return res.json();
  },

  async readNote(notePath) {
    const res = await fetch(`/api/notes/${notePath}`);
    if (!res.ok) throw new Error('Note not found');
    return res.json();
  },

  async createNote(notePath, content = '') {
    const res = await fetch(`/api/notes/${notePath}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content })
    });
    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.error);
    }
    return res.json();
  },

  async updateNote(notePath, content) {
    const res = await fetch(`/api/notes/${notePath}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content })
    });
    if (!res.ok) throw new Error('Failed to save');
    return res.json();
  },

  async deleteNote(notePath) {
    const res = await fetch(`/api/notes/${notePath}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete');
    return res.json();
  },

  async createFolder(folderPath) {
    const res = await fetch(`/api/folders/${folderPath}`, { method: 'POST' });
    if (!res.ok) throw new Error('Failed to create folder');
    return res.json();
  },

  async deleteFolder(folderPath) {
    const res = await fetch(`/api/folders/${folderPath}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete folder');
    return res.json();
  },

  async getGraph() {
    const res = await fetch('/api/graph');
    return res.json();
  }
};
