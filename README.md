# Synapse

A local-first markdown note-taking app inspired by [Obsidian](https://obsidian.md). Write notes in Markdown, link them together with `[[wiki links]]`, and visualize your knowledge graph.

## Features

- **Markdown Editor** — Split-pane editor with live preview and syntax highlighting
- **File Explorer** — Create, rename, and delete notes and folders
- **Wiki Links** — Connect notes with `[[Note Name]]` syntax
- **Graph View** — Interactive D3-powered knowledge graph with glow effects
- **Dark Theme** — Obsidian-inspired UI
- **Auto-Save** — Notes save automatically as you type

## Quick Start

```bash
git clone <your-repo-url>
cd synapse
npm install
npm start
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

## Requirements

- [Node.js](https://nodejs.org/) v18 or later

## How It Works

- Notes are stored as plain `.md` files in a `vault/` folder (auto-created on first run)
- The server provides a REST API for reading/writing files
- The frontend is vanilla HTML/CSS/JS — no build step needed
- All libraries (marked.js, highlight.js, D3.js) are loaded from CDN

## Development

```bash
npm run dev
```

Uses Node's `--watch` flag for auto-restart on server changes.
