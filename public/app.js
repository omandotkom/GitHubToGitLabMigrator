const API = '/api';

let currentConfig = null;
let syncInProgress = false;

async function fetchJSON(url, options = {}) {
  const headers = {};
  if (options.body) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(url, { ...options, headers: { ...headers, ...options.headers } });
  return res.json();
}

function showToast(message, type = 'info') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type} show`;
  setTimeout(() => {
    toast.className = 'toast';
    setTimeout(() => { toast.style.display = 'none'; }, 300);
  }, 3000);
  toast.style.display = 'block';
}

function formatDate(iso) {
  if (!iso) return 'Never';
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function shortSha(sha) {
  if (!sha) return '-';
  return sha.substring(0, 7);
}

function badgeHTML(status) {
  const map = {
    synced: { cls: 'badge-synced', label: 'Synced' },
    'up-to-date': { cls: 'badge-up-to-date', label: 'Up-to-date' },
    pending: { cls: 'badge-pending', label: 'Pending' },
    syncing: { cls: 'badge-syncing', label: 'Syncing...' },
    error: { cls: 'badge-error', label: 'Error' },
  };
  const info = map[status] || map.pending;
  return `<span class="badge ${info.cls}">${info.label}</span>`;
}

function renderRepos(repos) {
  const tbody = document.getElementById('repos-table');

  if (!repos || repos.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" class="empty-state">
          <p>No repositories found.</p>
          <p>Click <strong>Discover Repos</strong> to fetch your GitHub repositories.</p>
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = repos.map(repo => {
    const ghLink = `https://github.com/${repo.githubOwner}/${repo.githubRepo}`;
    const glLink = repo.gitlabPath
      ? `<a href="https://gitlab.com/${repo.gitlabPath}" target="_blank">${repo.gitlabPath}</a>`
      : '-';
    const isSynced = repo.status === 'synced' || repo.status === 'up-to-date';
    const btnDisabled = repo.status === 'syncing' || syncInProgress;
    const btnLabel = repo.status === 'syncing' ? 'Syncing...' : 'Sync';

    return `
      <tr>
        <td><a href="${ghLink}" target="_blank" class="repo-name">${repo.githubOwner}/${repo.githubRepo}</a></td>
        <td>${glLink}</td>
        <td>${repo.branches || 0}</td>
        <td><span class="commit-sha">${shortSha(repo.lastGitHubCommit)}</span></td>
        <td>${formatDate(repo.lastSyncTime)}</td>
        <td>${badgeHTML(repo.status)}</td>
        <td>
          <button class="btn-sync" data-owner="${repo.githubOwner}" data-repo="${repo.githubRepo}" ${btnDisabled ? 'disabled' : ''}>
            ${btnLabel}
          </button>
        </td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('.btn-sync').forEach(btn => {
    btn.addEventListener('click', () => syncRepo(btn.dataset.owner, btn.dataset.repo));
  });
}

async function loadStatus() {
  const statusBar = document.getElementById('status-bar');
  try {
    const data = await fetchJSON(`${API}/status`);
    currentConfig = data;

    if (!data.configured) {
      statusBar.textContent = 'Not configured. Click Settings to add your GitHub and GitLab tokens.';
      statusBar.style.display = 'block';
      renderRepos([]);
      return;
    }

    statusBar.style.display = 'none';
    renderRepos(data.repos);
  } catch (err) {
    statusBar.textContent = 'Failed to load status: ' + err.message;
    statusBar.style.display = 'block';
  }
}

async function discoverRepos() {
  const btn = document.getElementById('btn-discover');
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');

  try {
    const data = await fetchJSON(`${API}/discover`, { method: 'POST' });
    if (data.error) {
      showToast(data.error, 'error');
    } else {
      showToast(data.message, 'success');
      await loadStatus();
    }
  } catch (err) {
    showToast('Discovery failed: ' + err.message, 'error');
  } finally {
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
  }
}

async function syncRepo(owner, repo) {
  const btn = document.querySelector(`.btn-sync[data-owner="${owner}"][data-repo="${repo}"]`);
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Syncing...';
  }

  try {
    const data = await fetchJSON(`${API}/sync/${owner}/${repo}`, { method: 'POST' });
    if (data.error) {
      showToast(data.error, 'error');
    } else if (data.status === 'error') {
      showToast(`${owner}/${repo}: ${data.message}`, 'error');
    } else {
      showToast(`${owner}/${repo}: ${data.message}`, 'success');
    }
    await loadStatus();
  } catch (err) {
    showToast(`Sync failed: ${err.message}`, 'error');
    await loadStatus();
  }
}

async function syncAll() {
  if (syncInProgress) return;
  syncInProgress = true;

  const btn = document.getElementById('btn-sync-all');
  btn.disabled = true;
  btn.setAttribute('aria-busy', 'true');

  showToast('Starting sync for all repositories...', 'info');

  try {
    const results = await fetchJSON(`${API}/sync-all`, { method: 'POST' });
    if (results.error) {
      showToast(results.error, 'error');
    } else {
      const synced = results.filter(r => r.status === 'synced').length;
      const upToDate = results.filter(r => r.status === 'up-to-date').length;
      const errors = results.filter(r => r.status === 'error').length;
      showToast(`Sync complete: ${synced} synced, ${upToDate} up-to-date, ${errors} errors`, errors > 0 ? 'error' : 'success');
    }
    await loadStatus();
  } catch (err) {
    showToast('Sync all failed: ' + err.message, 'error');
  } finally {
    syncInProgress = false;
    btn.disabled = false;
    btn.removeAttribute('aria-busy');
  }
}

async function loadSettings() {
  const dialog = document.getElementById('settings-dialog');
  try {
    const data = await fetchJSON(`${API}/status`);
    if (data.configured) {
      // Don't fill tokens for security, but fill other fields
      document.getElementById('cfg-gh-username').value = '';
      document.getElementById('cfg-gl-url').value = 'https://gitlab.com';
      document.getElementById('cfg-gl-namespace').value = '';
    }
  } catch {}
  dialog.showModal();
}

async function saveSettings(e) {
  e.preventDefault();

  const ghToken = document.getElementById('cfg-gh-token').value.trim();
  const ghUsername = document.getElementById('cfg-gh-username').value.trim();
  const glToken = document.getElementById('cfg-gl-token').value.trim();
  const glUrl = document.getElementById('cfg-gl-url').value.trim() || 'https://gitlab.com';
  const glNamespace = document.getElementById('cfg-gl-namespace').value.trim();
  const visibility = document.getElementById('cfg-visibility').value;

  const body = {};
  if (ghToken || ghUsername) {
    body.github = {};
    if (ghToken) body.github.token = ghToken;
    if (ghUsername) body.github.username = ghUsername;
  }
  if (glToken || glNamespace) {
    body.gitlab = {};
    if (glToken) body.gitlab.token = glToken;
    body.gitlab.url = glUrl;
    if (glNamespace) body.gitlab.namespace = glNamespace;
  }
  body.settings = { visibility };

  try {
    const data = await fetchJSON(`${API}/config`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
    if (data.error) {
      showToast(data.error, 'error');
    } else {
      showToast('Settings saved!', 'success');
      document.getElementById('settings-dialog').close();
      await loadStatus();
    }
  } catch (err) {
    showToast('Failed to save: ' + err.message, 'error');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('btn-discover').addEventListener('click', discoverRepos);
  document.getElementById('btn-sync-all').addEventListener('click', syncAll);
  document.getElementById('btn-settings').addEventListener('click', loadSettings);
  document.getElementById('settings-form').addEventListener('submit', saveSettings);

  document.querySelectorAll('.close-dialog').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('settings-dialog').close();
    });
  });

  loadStatus();
});
