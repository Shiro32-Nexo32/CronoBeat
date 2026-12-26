(() => {
  const themeBtn = document.getElementById('theme-toggle');
  const applyTheme = (t) => {
    document.documentElement.setAttribute('data-theme', t);
    if (themeBtn) themeBtn.textContent = t === 'dark' ? 'Modo claro' : 'Modo oscuro';
  };
  applyTheme(localStorage.getItem('cronobeat_theme') || 'dark');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      localStorage.setItem('cronobeat_theme', next);
      applyTheme(next);
    });
  }

  // Ko-fi Monster download modal
  const dlBackdrop = document.getElementById('dl-modal-backdrop');
  const dlClose = document.getElementById('dl-modal-close');
  const dlKofi = document.getElementById('dl-modal-kofi');
  let pendingDownloadUrl = '';

  function triggerApkDownload(url) {
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.rel = 'noopener';
    a.download = 'CronoBeat.apk';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function closeModalAndDownload() {
    dlBackdrop.classList.remove('open');
    triggerApkDownload(pendingDownloadUrl);
    pendingDownloadUrl = '';
  }

  document.addEventListener('click', (e) => {
    const link = e.target.closest('.js-apk-download');
    if (!link) return;
    e.preventDefault();
    pendingDownloadUrl = link.getAttribute('href') || '';
    dlBackdrop.classList.add('open');
  });

  dlKofi.addEventListener('click', () => {
    window.open('https://ko-fi.com/shiro32', '_blank', 'noopener');
    closeModalAndDownload();
  });

  dlClose.addEventListener('click', closeModalAndDownload);
  dlBackdrop.addEventListener('click', (e) => {
    if (e.target === dlBackdrop) closeModalAndDownload();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dlBackdrop.classList.contains('open')) {
      closeModalAndDownload();
    }
  });

  // Live GitHub Releases feed
  const releasesList = document.getElementById('releases-list');

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInline(text) {
    return escapeHtml(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  }

  function renderReleaseBody(md) {
    const lines = String(md || '').split(/\r?\n/);
    let html = '';
    let inList = false;
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) {
        if (inList) { html += '</ul>'; inList = false; }
        continue;
      }
      if (line.startsWith('### ') || line.startsWith('## ')) {
        if (inList) { html += '</ul>'; inList = false; }
        html += `<h4>${formatInline(line.replace(/^#{2,3}\s+/, ''))}</h4>`;
      } else if (/^[-*•]\s+/.test(line)) {
        if (!inList) { html += '<ul>'; inList = true; }
        html += `<li>${formatInline(line.replace(/^[-*•]\s+/, ''))}</li>`;
      } else {
        if (inList) { html += '</ul>'; inList = false; }
        html += `<p>${formatInline(line)}</p>`;
      }
    }
    if (inList) html += '</ul>';
    return html || '<p>Versión lista para instalar en Android.</p>';
  }

  function formatDateEs(iso) {
    try {
      return new Date(iso).toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  }

  async function loadReleases() {
    if (!releasesList) return;
    try {
      const res = await fetch('https://api.github.com/repos/Shiro32-Nexo32/CronoBeat/releases?per_page=5', {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const releases = await res.json();
      if (!Array.isArray(releases) || releases.length === 0) {
        releasesList.innerHTML = '<div class="card release-loading">Todavía no hay lanzamientos publicados.</div>';
        return;
      }
      const latestStableIdx = releases.findIndex((r) => !r.prerelease);
      releasesList.innerHTML = releases.map((rel, idx) => {
        const apk = (rel.assets || []).find((a) => a.name && a.name.endsWith('.apk'));
        const isBeta = Boolean(rel.prerelease);
        const isLatestStable = idx === latestStableIdx;
        const downloadBtn = apk
          ? `<a class="btn ${isBeta ? 'btn-outline' : 'btn-primary'} js-apk-download" style="padding:8px 16px;font-size:13px;" href="${escapeHtml(apk.browser_download_url)}">${isBeta ? 'Probar Beta' : 'Descargar APK'}</a>`
          : `<a class="btn btn-outline" style="padding:8px 16px;font-size:13px;" href="${escapeHtml(rel.html_url)}" target="_blank" rel="noopener">Ver en GitHub</a>`;
        const badge = isBeta
          ? '<span class="release-badge-beta">PRUEBA (BETA)</span>'
          : isLatestStable
            ? '<span class="release-badge-latest">ESTABLE · ÚLTIMA</span>'
            : '';
        return `
          <article class="release-card${isLatestStable ? ' is-latest' : ''}${isBeta ? ' is-beta' : ''}">
            <div class="release-head">
              <div class="release-meta">
                <span class="release-tag">${escapeHtml(rel.tag_name)}</span>
                ${badge}
                <span class="release-date">${escapeHtml(formatDateEs(rel.published_at))}</span>
              </div>
              ${downloadBtn}
            </div>
            <div class="release-body">${renderReleaseBody(rel.body)}</div>
          </article>
        `;
      }).join('');
    } catch {
      releasesList.innerHTML = `
        <div class="card release-loading">
          No se pudieron cargar las notas en directo ahora mismo. Puedes consultarlas en
          <a href="https://github.com/Shiro32-Nexo32/CronoBeat/releases" target="_blank" rel="noopener" style="color:var(--accent);font-weight:700">GitHub Releases</a>.
        </div>
      `;
    }
  }

  loadReleases();
})();
