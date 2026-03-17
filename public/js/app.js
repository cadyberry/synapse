// Main application orchestrator for Synapse
const App = {
  currentNotePath: null,

  init() {
    Sidebar.init();
    Editor.init();
    Graph.init();

    // Graph toggle
    document.getElementById('btn-graph').addEventListener('click', () => Graph.show());
    document.getElementById('btn-close-graph').addEventListener('click', () => Graph.hide());

    // Splitter drag for editor/preview
    this.initSplitter('divider', 'editor-pane', 'editor-view');

    // Sidebar resizer
    this.initSidebarResizer();

    // Open Welcome note on start
    setTimeout(() => this.openNote('Welcome.md'), 300);

    // Show onboarding for first-time users
    this.initOnboarding();
  },

  initOnboarding() {
    if (localStorage.getItem('synapse-onboarded')) return;

    const overlay = document.getElementById('onboarding-overlay');
    overlay.style.display = 'flex';
    let currentStep = 1;

    const showStep = (step) => {
      document.querySelectorAll('.onboarding-step').forEach(el => {
        el.style.display = el.dataset.step == step ? 'block' : 'none';
      });
      document.querySelectorAll('.dot').forEach(dot => {
        dot.classList.toggle('active', dot.dataset.step == step);
      });
      currentStep = step;
    };

    document.querySelectorAll('.onboarding-next').forEach(btn => {
      btn.addEventListener('click', () => {
        if (currentStep < 4) {
          showStep(currentStep + 1);
        } else {
          this.closeOnboarding();
        }
      });
    });

    document.getElementById('onboarding-skip').addEventListener('click', () => {
      this.closeOnboarding();
    });
  },

  closeOnboarding() {
    document.getElementById('onboarding-overlay').style.display = 'none';
    localStorage.setItem('synapse-onboarded', 'true');
  },

  async openNote(path) {
    try {
      const data = await API.readNote(path);
      this.currentNotePath = path;
      Editor.open(path, data.content);
      Sidebar.setActive(path);
    } catch (err) {
      console.error('Failed to open note:', err);
    }
  },

  async openNoteByName(name) {
    // Try to find the note in the tree
    const path = Sidebar.findNotePath(name);
    if (path) {
      this.openNote(path);
      return;
    }

    // Note doesn't exist — offer to create it
    if (confirm(`Note "${name}" doesn't exist. Create it?`)) {
      const newPath = name + '.md';
      try {
        await API.createNote(newPath, `# ${name}\n\n`);
        await Sidebar.refresh();
        this.openNote(newPath);
      } catch (err) {
        alert('Could not create note: ' + err.message);
      }
    }
  },

  initSplitter(dividerId, paneId, containerId) {
    const divider = document.getElementById(dividerId);
    let dragging = false;

    divider.addEventListener('mousedown', (e) => {
      e.preventDefault();
      dragging = true;
      document.body.classList.add('no-select');

      const onMove = (e) => {
        const container = document.getElementById(containerId);
        const pane = document.getElementById(paneId);
        const containerRect = container.getBoundingClientRect();
        const pct = ((e.clientX - containerRect.left) / containerRect.width) * 100;
        const clamped = Math.min(Math.max(pct, 20), 80);
        pane.style.flex = 'none';
        pane.style.width = clamped + '%';
      };

      const onUp = () => {
        dragging = false;
        document.body.classList.remove('no-select');
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
      };

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  },

  initSidebarResizer() {
    const resizer = document.getElementById('sidebar-resizer');
    const sidebar = document.getElementById('sidebar');

    resizer.addEventListener('mousedown', (e) => {
      e.preventDefault();
      document.body.classList.add('no-select');
      resizer.classList.add('dragging');

      const onMove = (e) => {
        const newWidth = Math.min(Math.max(e.clientX, 180), 500);
        sidebar.style.width = newWidth + 'px';
      };

      const onUp = () => {
        document.body.classList.remove('no-select');
        resizer.classList.remove('dragging');
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
      };

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    });
  }
};

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());
