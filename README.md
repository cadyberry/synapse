# Synapse

A local-first Markdown note-taking app — write notes, link them together with `[[wiki links]]`, and see how your ideas connect in a D3 knowledge graph. Built as a lightweight, self-hostable alternative to Obsidian.

## Features

- **Markdown editor** — split-pane with live preview and syntax highlighting
- **File explorer** — create, rename, and delete notes and folders
- **Wiki links** — connect notes with `[[Note Name]]` syntax; links auto-resolve
- **Graph view** — interactive D3 knowledge graph showing connections between notes
- **Auto-save** — notes save as you type
- **Dark theme** — minimal, distraction-free UI

## Quick start

Requires [Node.js](https://nodejs.org/) v18+.

```bash
git clone https://github.com/cadyberry/synapse.git
cd synapse
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000). Notes are stored as plain `.md` files in a `vault/` folder (created automatically on first run).

## Stack

Vanilla HTML/CSS/JS frontend, Node.js backend, D3.js for the graph. No build step — all dependencies loaded from CDN.

## Development

```bash
npm run dev   # auto-restarts on server changes
```