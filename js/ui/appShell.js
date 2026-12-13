/**
 * Global Application Shell Controller (Phase 6)
 * Manages:
 * - 9-workspace navigation with URL hash synchronization
 * - Collapsible sidebar (desktop) & slide-over drawer (tablet/mobile)
 * - Contextual right inspector toggle (Planner & Simulation)
 * - Collapsible bottom utility drawer (Activity Log, Validation, Serial Mirror)
 * - Native <dialog> confirmation prompts
 */

const $ = (id) => document.getElementById(id);

export const WORKSPACES = [
  { id: 'overview', label: 'Overview', usesStage: false },
  { id: 'planner', label: 'Planner', usesStage: true },
  { id: 'trajectory', label: 'Trajectory', usesStage: false },
  { id: 'simulation', label: 'Simulation', usesStage: true },
  { id: 'hardware', label: 'Hardware', usesStage: false },
  { id: 'monitor', label: 'Monitor', usesStage: false },
  { id: 'projects', label: 'Projects', usesStage: false },
  { id: 'reports', label: 'Reports', usesStage: false },
  { id: 'settings', label: 'Settings', usesStage: false }
];

const WORKSPACE_MAP = new Map(WORKSPACES.map((w) => [w.id, w]));

const timeFormatter = new Intl.DateTimeFormat('id-ID', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});

export class AppShellController {
  constructor({ onWorkspaceChange }) {
    this.onWorkspaceChange = onWorkspaceChange;
    this.activeWorkspace = 'planner';
    this.sidebarCollapsed = false;
    this.inspectorOpen = true;
    this.utilityOpen = false;
    this.activeUtilityTab = 'activity';
    this.activityLogs = [];

    this.#bindShellEvents();
    this.logActivity('A* Robot Planner Workspace siap.');

    // Read initial hash if valid
    const initialHash = window.location.hash.replace(/^#/, '').toLowerCase();
    if (WORKSPACE_MAP.has(initialHash)) {
      this.activeWorkspace = initialHash;
    }
    this.setWorkspace(this.activeWorkspace, false);
  }

  #bindShellEvents() {
    // Primary sidebar + mobile bottom nav buttons
    document.querySelectorAll('[data-workspace]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setWorkspace(btn.dataset.workspace);
        this.closeMobileNav();
      });
    });

    // Quick jump buttons inside workspaces
    document.querySelectorAll('[data-jump-workspace]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setWorkspace(btn.dataset.jumpWorkspace);
      });
    });

    document.querySelectorAll('[data-workspace-link]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        this.setWorkspace(link.dataset.workspaceLink);
      });
    });

    // Topbar chips
    $('topbar-project-btn')?.addEventListener('click', () => this.setWorkspace('projects'));
    $('topbar-mcu-chip')?.addEventListener('click', () => this.setWorkspace('hardware'));
    $('topbar-conn-chip')?.addEventListener('click', () => this.setWorkspace('monitor'));

    // Desktop sidebar collapse
    $('btn-sidebar-toggle')?.addEventListener('click', () => {
      this.sidebarCollapsed = !this.sidebarCollapsed;
      $('app-shell').classList.toggle('is-sidebar-collapsed', this.sidebarCollapsed);
      $('btn-sidebar-toggle').setAttribute('aria-expanded', String(!this.sidebarCollapsed));
    });

    // Mobile drawer menu
    $('btn-mobile-menu')?.addEventListener('click', () => {
      const open = !$('app-shell').classList.contains('is-mobile-nav-open');
      $('app-shell').classList.toggle('is-mobile-nav-open', open);
      $('btn-mobile-menu').setAttribute('aria-expanded', String(open));
    });

    $('sidebar-backdrop')?.addEventListener('click', () => this.closeMobileNav());

    // Contextual inspector toggle
    $('btn-toggle-inspector')?.addEventListener('click', () => {
      this.setInspectorOpen(!this.inspectorOpen);
    });
    $('btn-close-inspector')?.addEventListener('click', () => {
      this.setInspectorOpen(false);
    });

    // Bottom utility drawer toggle
    $('btn-toggle-utility')?.addEventListener('click', () => {
      this.setUtilityOpen(!this.utilityOpen);
    });
    $('btn-close-utility')?.addEventListener('click', () => {
      this.setUtilityOpen(false);
    });
    $('btn-clear-activity')?.addEventListener('click', () => {
      this.activityLogs = [];
      this.renderActivityLog();
    });

    // Utility drawer tabs
    document.querySelectorAll('[data-util-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        this.activeUtilityTab = tab.dataset.utilTab;
        document.querySelectorAll('[data-util-tab]').forEach((t) => {
          t.setAttribute('aria-selected', String(t.dataset.utilTab === this.activeUtilityTab));
        });
        $('util-panel-activity').hidden = this.activeUtilityTab !== 'activity';
        $('util-panel-validation').hidden = this.activeUtilityTab !== 'validation';
        $('util-panel-serial').hidden = this.activeUtilityTab !== 'serial';
      });
    });

    // Sync Settings toggles
    $('set-show-inspector')?.addEventListener('change', (e) => {
      this.setInspectorOpen(e.target.checked);
    });
    $('set-show-utility')?.addEventListener('change', (e) => {
      this.setUtilityOpen(e.target.checked);
    });

    // Browser hash navigation
    window.addEventListener('hashchange', () => {
      const target = window.location.hash.replace(/^#/, '').toLowerCase();
      if (WORKSPACE_MAP.has(target) && target !== this.activeWorkspace) {
        this.setWorkspace(target, false);
      }
    });

    // Keyboard shortcuts: Alt+1..9 workspaces, Ctrl+J utility console, Esc close mobile drawer
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.closeMobileNav();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        this.setUtilityOpen(!this.utilityOpen);
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < WORKSPACES.length) {
          e.preventDefault();
          this.setWorkspace(WORKSPACES[idx].id);
        }
      }
    });
  }

  closeMobileNav() {
    $('app-shell')?.classList.remove('is-mobile-nav-open');
    $('btn-mobile-menu')?.setAttribute('aria-expanded', 'false');
  }

  setInspectorOpen(open) {
    this.inspectorOpen = Boolean(open);
    const stage = $('workspace-stage-shell');
    stage?.classList.toggle('is-inspector-hidden', !this.inspectorOpen);
    $('btn-toggle-inspector')?.setAttribute('aria-pressed', String(this.inspectorOpen));
    const chk = $('set-show-inspector');
    if (chk) chk.checked = this.inspectorOpen;
  }

  setUtilityOpen(open) {
    this.utilityOpen = Boolean(open);
    $('utility-panel').hidden = !this.utilityOpen;
    $('app-shell')?.classList.toggle('has-utility-open', this.utilityOpen);
    $('btn-toggle-utility')?.setAttribute('aria-pressed', String(this.utilityOpen));
    const chk = $('set-show-utility');
    if (chk) chk.checked = this.utilityOpen;
  }

  setWorkspace(wsId, updateHash = true) {
    const ws = WORKSPACE_MAP.get(wsId) || WORKSPACE_MAP.get('planner');
    this.activeWorkspace = ws.id;

    // Update nav items aria-current
    document.querySelectorAll('[data-workspace]').forEach((btn) => {
      btn.setAttribute('aria-current', btn.dataset.workspace === ws.id ? 'page' : 'false');
    });

    // Update topbar title & inspector button visibility
    const titleEl = $('topbar-workspace-title');
    if (titleEl) titleEl.textContent = ws.label;

    const inspBtn = $('btn-toggle-inspector');
    if (inspBtn) inspBtn.hidden = !ws.usesStage;

    // Toggle stage shell vs full-page views
    const stageShell = $('workspace-stage-shell');
    stageShell.hidden = !ws.usesStage;

    const pageIds = ['overview', 'trajectory', 'hardware', 'monitor', 'projects', 'reports', 'settings'];
    for (const pid of pageIds) {
      const el = $(`view-${pid}`);
      if (el) el.hidden = ws.id !== pid;
    }

    // Configure shared Stage for Planner vs Simulation
    if (ws.usesStage) {
      const isPlanner = ws.id === 'planner';
      $('planner-toolbar').hidden = !isPlanner;
      $('inspector-planner').hidden = !isPlanner;
      $('inspector-simulation').hidden = isPlanner;
      $('inspector-header-title').textContent = isPlanner
        ? 'Robot & Planner Inspector'
        : 'Differential Drive Simulation';
    }

    if (updateHash && window.location.hash !== `#${ws.id}`) {
      try {
        history.replaceState(null, '', `#${ws.id}`);
      } catch {
        // Ignore in restricted environments
      }
    }

    if (typeof this.onWorkspaceChange === 'function') {
      this.onWorkspaceChange(ws.id);
    }
  }

  logActivity(message) {
    const stamp = timeFormatter.format(new Date());
    this.activityLogs.push(`[${stamp}] ${message}`);
    if (this.activityLogs.length > 80) {
      this.activityLogs.shift();
    }
    this.renderActivityLog();
  }

  renderActivityLog() {
    const el = $('util-panel-activity');
    if (!el) return;
    el.textContent = this.activityLogs.length > 0
      ? this.activityLogs.join('\n')
      : 'Belum ada log aktivitas.';
    el.scrollTop = el.scrollHeight;
  }

  updateUtilityMirrors({ validationText, serialText }) {
    const valEl = $('util-panel-validation');
    if (valEl && validationText !== undefined) {
      valEl.textContent = validationText;
    }
    const serEl = $('util-panel-serial');
    if (serEl && serialText !== undefined) {
      serEl.textContent = serialText;
      serEl.scrollTop = serEl.scrollHeight;
    }
  }

  setDirtyState(isDirty, projectName) {
    const dot = $('topbar-save-dot');
    if (dot) dot.dataset.dirty = isDirty ? 'true' : 'false';

    const nameEl = $('topbar-project-name');
    if (nameEl && projectName) nameEl.textContent = projectName;

    const badge = $('proj-dirty-badge');
    if (badge) {
      badge.dataset.state = isDirty ? 'warning' : 'ok';
      badge.textContent = isDirty ? 'Belum disimpan' : 'Tersinkron';
    }
  }
}

/**
 * Accessible native <dialog> confirmation helper (non-blocking alternative to window.confirm).
 */
export function showConfirmDialog({ title, message, confirmLabel = 'Lanjutkan', danger = true }) {
  return new Promise((resolve) => {
    const dialog = $('confirm-dialog');
    if (!dialog || typeof dialog.showModal !== 'function') {
      resolve(true);
      return;
    }

    $('confirm-dialog-title').textContent = title;
    $('confirm-dialog-message').textContent = message;
    const okBtn = $('confirm-dialog-ok');
    const cancelBtn = $('confirm-dialog-cancel');
    okBtn.textContent = confirmLabel;
    okBtn.className = danger ? 'btn btn-danger' : 'btn btn-primary';

    const cleanup = (result) => {
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
      dialog.removeEventListener('cancel', onCancel);
      if (dialog.open) dialog.close();
      resolve(result);
    };

    const onOk = () => cleanup(true);
    const onCancel = (e) => {
      if (e) e.preventDefault();
      cleanup(false);
    };

    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
    dialog.addEventListener('cancel', onCancel);
    dialog.showModal();
  });
}
