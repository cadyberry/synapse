const express = require('express');
const fs = require('fs/promises');
const path = require('path');

const app = express();
const PORT = 3000;
const VAULT_PATH = path.join(__dirname, 'vault');

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- Path safety ---
function safePath(userPath) {
  const resolved = path.resolve(VAULT_PATH, userPath);
  if (!resolved.startsWith(VAULT_PATH)) {
    return null;
  }
  return resolved;
}

// --- Recursive directory walk ---
async function buildTree(dirPath, relativeTo) {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  const folders = [];
  const files = [];

  for (const entry of entries) {
    const relPath = path.relative(relativeTo, path.join(dirPath, entry.name)).replace(/\\/g, '/');
    if (entry.isDirectory()) {
      const children = await buildTree(path.join(dirPath, entry.name), relativeTo);
      folders.push({ name: entry.name, type: 'folder', path: relPath, children });
    } else if (entry.name.endsWith('.md')) {
      files.push({ name: entry.name, type: 'file', path: relPath });
    }
  }

  folders.sort((a, b) => a.name.localeCompare(b.name));
  files.sort((a, b) => a.name.localeCompare(b.name));
  return [...folders, ...files];
}

// --- Get all .md files recursively ---
async function getAllMdFiles(dirPath) {
  const results = [];
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...await getAllMdFiles(full));
    } else if (entry.name.endsWith('.md')) {
      results.push(full);
    }
  }
  return results;
}

// --- Seed vault ---
async function seedVault() {
  try {
    await fs.access(VAULT_PATH);
  } catch {
    await fs.mkdir(VAULT_PATH, { recursive: true });
    const welcome = `# Welcome to Synapse!

This is your personal notebook. Everything you write here is saved automatically on your computer.

## How to use Synapse

### Writing

You're looking at the **editor** on the left and the **preview** on the right. Just start typing on the left side! Use the **toolbar buttons** above to format your text — no need to memorize any special codes.

### Organizing

Use the sidebar on the left to:

- Click **New Note** to create a fresh note
- Click **New Folder** to group related notes together
- Right-click any note to **rename** or **delete** it

### Connecting your ideas

The most powerful feature in Synapse is linking notes together. Just type a note's name inside double brackets, like this: [[Ideas]]

When you click that link in the preview, Synapse will take you to that note. If it doesn't exist yet, it will offer to create it for you!

### Seeing the big picture

Click the **Graph** button in the sidebar to see a visual map of how all your notes connect to each other. You can drag the dots around, zoom in and out, and click any dot to open that note.

---

> Everything saves automatically as you type. You'll never lose your work, even if you close or refresh the page.
`;
    await fs.writeFile(path.join(VAULT_PATH, 'Welcome.md'), welcome, 'utf-8');
  }
}

// --- API Routes ---

// List all notes as tree
app.get('/api/notes', async (req, res) => {
  try {
    const tree = await buildTree(VAULT_PATH, VAULT_PATH);
    res.json(tree);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Read a note
app.get('/api/notes/*', async (req, res) => {
  const notePath = req.params[0];
  const full = safePath(notePath);
  if (!full) return res.status(400).json({ error: 'Invalid path' });

  try {
    const content = await fs.readFile(full, 'utf-8');
    res.json({ path: notePath, content });
  } catch {
    res.status(404).json({ error: 'Note not found' });
  }
});

// Create a note
app.post('/api/notes/*', async (req, res) => {
  const notePath = req.params[0];
  const full = safePath(notePath);
  if (!full) return res.status(400).json({ error: 'Invalid path' });

  try {
    await fs.access(full);
    return res.status(409).json({ error: 'Note already exists' });
  } catch {
    // File doesn't exist, good
  }

  try {
    await fs.mkdir(path.dirname(full), { recursive: true });
    await fs.writeFile(full, req.body.content || '', 'utf-8');
    res.status(201).json({ path: notePath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update a note
app.put('/api/notes/*', async (req, res) => {
  const notePath = req.params[0];
  const full = safePath(notePath);
  if (!full) return res.status(400).json({ error: 'Invalid path' });

  try {
    await fs.access(full);
  } catch {
    return res.status(404).json({ error: 'Note not found' });
  }

  try {
    await fs.writeFile(full, req.body.content, 'utf-8');
    res.json({ path: notePath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a note
app.delete('/api/notes/*', async (req, res) => {
  const notePath = req.params[0];
  const full = safePath(notePath);
  if (!full) return res.status(400).json({ error: 'Invalid path' });

  try {
    await fs.unlink(full);
    res.json({ deleted: notePath });
  } catch {
    res.status(404).json({ error: 'Note not found' });
  }
});

// Create a folder
app.post('/api/folders/*', async (req, res) => {
  const folderPath = req.params[0];
  const full = safePath(folderPath);
  if (!full) return res.status(400).json({ error: 'Invalid path' });

  try {
    await fs.mkdir(full, { recursive: true });
    res.status(201).json({ path: folderPath });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a folder
app.delete('/api/folders/*', async (req, res) => {
  const folderPath = req.params[0];
  const full = safePath(folderPath);
  if (!full) return res.status(400).json({ error: 'Invalid path' });

  try {
    await fs.rm(full, { recursive: true });
    res.json({ deleted: folderPath });
  } catch {
    res.status(404).json({ error: 'Folder not found' });
  }
});

// Graph data
app.get('/api/graph', async (req, res) => {
  try {
    const files = await getAllMdFiles(VAULT_PATH);
    const nodes = [];
    const links = [];
    const linkRegex = /\[\[([^\]]+)\]\]/g;

    for (const filePath of files) {
      const relPath = path.relative(VAULT_PATH, filePath).replace(/\\/g, '/');
      const id = relPath.replace(/\.md$/, '');
      nodes.push({ id, path: relPath, exists: true });

      let content = await fs.readFile(filePath, 'utf-8');
      // Strip code blocks and inline code before extracting links
      content = content.replace(/```[\s\S]*?```/g, '').replace(/`[^`]+`/g, '');
      let match;
      while ((match = linkRegex.exec(content)) !== null) {
        links.push({ source: id, target: match[1].trim() });
      }
    }

    // Add dangling reference nodes
    const nodeIds = new Set(nodes.map(n => n.id));
    for (const link of links) {
      if (!nodeIds.has(link.target)) {
        nodes.push({ id: link.target, path: null, exists: false });
        nodeIds.add(link.target);
      }
    }

    res.json({ nodes, links });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Start ---
seedVault().then(() => {
  app.listen(PORT, () => {
    console.log(`Synapse running at http://localhost:${PORT}`);
  });
});
