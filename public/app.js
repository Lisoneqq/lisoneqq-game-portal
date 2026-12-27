const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
const IS_GITHUB_PAGES = window.location.hostname.endsWith('.github.io');
const LOCAL_CLICKS_KEY = 'lisoneqq_local_clicks';

const FALLBACK_THUMB =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#312e81"/>' +
      '</linearGradient></defs>' +
      '<rect width="640" height="360" fill="url(#g)"/>' +
      '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#38bdf8" ' +
      'font-family="Segoe UI, sans-serif" font-size="38" font-weight="700">LISONEQQ</text>' +
      '</svg>'
  );

const state = {
  search: '',
  category: 'Tümü',
  source: 'all',
  sort: 'newest',
  games: [],
  staticMode: IS_GITHUB_PAGES,
  staticCatalog: null,
};

const els = {
  grid: document.getElementById('gamesGrid'),
  searchInput: document.getElementById('searchInput'),
  sortSelect: document.getElementById('sortSelect'),
  categoryBar: document.getElementById('categoryBar'),
  statApproved: document.getElementById('statApproved'),
  statAi: document.getElementById('statAi'),
  statClicks: document.getElementById('statClicks'),
  playModal: document.getElementById('playModal'),
  playModalContainer: document.getElementById('playModalContainer'),
  playModalTitle: document.getElementById('playModalTitle'),
  playExternalLink: document.getElementById('playExternalLink'),
  playIframe: document.getElementById('playIframe'),
  playModalClicks: document.getElementById('playModalClicks'),
  fullscreenBtn: document.getElementById('fullscreenBtn'),
  closePlayModal: document.getElementById('closePlayModal'),
  submitModal: document.getElementById('submitModal'),
  openSubmitBtn: document.getElementById('openSubmitBtn'),
  closeSubmitModal: document.getElementById('closeSubmitModal'),
  cancelSubmitBtn: document.getElementById('cancelSubmitBtn'),
  submitForm: document.getElementById('submitForm'),
  submitFormBtn: document.getElementById('submitFormBtn'),
  toast: document.getElementById('toast'),
};

let toastTimer = null;
let searchDebounce = null;

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(url) {
  try {
    const parsed = new URL(String(url || ''));
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return '#';
  } catch {
    return '#';
  }
}

function showToast(message, type = 'success') {
  els.toast.textContent = message;
  els.toast.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.className = 'toast';
  }, 3400);
}

function getLocalClicksMap() {
  try {
    const raw = localStorage.getItem(LOCAL_CLICKS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveLocalClicksMap(map) {
  try {
    localStorage.setItem(LOCAL_CLICKS_KEY, JSON.stringify(map));
  } catch {
    // localStorage kapalıysa sessiz geç
  }
}

async function ensureStaticCatalog() {
  if (Array.isArray(state.staticCatalog)) {
    return state.staticCatalog;
  }
  const res = await fetch('games.json');
  if (!res.ok) {
    throw new Error('Statik oyun verisi (games.json) yüklenemedi.');
  }
  const data = await res.json();
  const localClicks = getLocalClicksMap();
  state.staticCatalog = (Array.isArray(data.games) ? data.games : []).map((g) => ({
    ...g,
    clicks: (Number(g.clicks) || 0) + (Number(localClicks[g.id]) || 0),
  }));
  return state.staticCatalog;
}

function updateStaticStats() {
  if (!Array.isArray(state.staticCatalog)) return;
  const approved = state.staticCatalog.length;
  const aiMade = state.staticCatalog.filter((g) => g.is_ai_made).length;
  const totalClicks = state.staticCatalog.reduce((sum, g) => sum + (Number(g.clicks) || 0), 0);
  els.statApproved.textContent = approved;
  els.statAi.textContent = aiMade;
  els.statClicks.textContent = totalClicks;
}

function filterStaticCatalog(catalog) {
  const q = state.search.trim().toLowerCase();
  const filtered = catalog.filter((g) => {
    if (state.category && state.category !== 'Tümü' && g.category !== state.category) {
      return false;
    }
    if (state.source === 'ai' && !g.is_ai_made) return false;
    if (state.source === 'human' && g.is_ai_made) return false;
    if (q) {
      const hay = `${g.title || ''} ${g.description || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (state.sort === 'popular') {
    filtered.sort((a, b) => (b.clicks || 0) - (a.clicks || 0) || (b.id || 0) - (a.id || 0));
  } else {
    filtered.sort((a, b) => (b.id || 0) - (a.id || 0));
  }
  return filtered;
}

async function fetchStats() {
  if (state.staticMode) {
    try {
      await ensureStaticCatalog();
      updateStaticStats();
    } catch {
      // Sessiz geç
    }
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/api/games/stats`);
    if (!res.ok) return;
    const data = await res.json();
    els.statApproved.textContent = data.approved;
    els.statAi.textContent = data.aiMade;
    els.statClicks.textContent = data.totalClicks;
  } catch {
    // İstatistik hatası ana listeyi engellemez
  }
}

async function fetchGames() {
  if (!state.staticMode) {
    const params = new URLSearchParams({
      status: 'approved',
      source: state.source,
      sort: state.sort,
    });

    if (state.search.trim()) {
      params.set('search', state.search.trim());
    }
    if (state.category && state.category !== 'Tümü') {
      params.set('category', state.category);
    }

    try {
      const res = await fetch(`${API_BASE}/api/games?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        state.games = Array.isArray(data.games) ? data.games : [];
        renderGames();
        return;
      }
      if (res.status === 404) {
        state.staticMode = true;
      } else {
        throw new Error('Oyun listesi alınamadı.');
      }
    } catch (err) {
      if (window.location.protocol !== 'file:') {
        state.staticMode = true;
      } else {
        els.grid.innerHTML = `
          <div class="state-box">
            <h3>Bağlantı Hatası</h3>
            <p>${escapeHtml(err.message)} Sayfayı doğrudan dosyadan açtınız. Terminalde <code>npm.cmd start</code> çalıştırıp tarayıcıda <strong>http://localhost:3000</strong> adresini açın.</p>
          </div>
        `;
        return;
      }
    }
  }

  try {
    const catalog = await ensureStaticCatalog();
    updateStaticStats();
    state.games = filterStaticCatalog(catalog);
    renderGames();
  } catch (err) {
    els.grid.innerHTML = `
      <div class="state-box">
        <h3>Bağlantı Hatası</h3>
        <p>${escapeHtml(err.message)} Backend (<code>npm.cmd start</code>) ve MySQL servisinin çalıştığından emin olun.</p>
      </div>
    `;
  }
}

function renderGames() {
  if (!state.games.length) {
    els.grid.innerHTML = `
      <div class="state-box">
        <h3>Sonuç Bulunamadı</h3>
        <p>Arama veya filtre kriterlerinize uyan oyun yok. Farklı bir filtre deneyin ya da yeni bir oyun önerin.</p>
      </div>
    `;
    return;
  }

  els.grid.innerHTML = state.games
    .map((game) => {
      const thumb = game.thumbnail_url ? safeUrl(game.thumbnail_url) : FALLBACK_THUMB;
      const safeGithub = game.github_url ? safeUrl(game.github_url) : null;
      const aiBadge = game.is_ai_made ? '<span class="badge badge-ai">🤖 AI Yapımı</span>' : '';
      const mobileBadge = game.is_mobile_friendly
        ? '<span class="badge badge-mobile" title="Mobil cihazlarda oynanabilir">📱 Mobil</span>'
        : '';
      const embedBadge = game.allow_embed
        ? '<span class="badge badge-embed" title="Site içinde açılır">🪟 Gömülü</span>'
        : '';

      return `
        <article class="game-card" data-id="${game.id}">
          <div class="card-media">
            <img
              src="${escapeHtml(thumb)}"
              alt="${escapeHtml(game.title)}"
              loading="lazy"
            />
            <div class="card-badges-top">
              <div class="badge-group">
                <span class="badge badge-category">${escapeHtml(game.category)}</span>
                ${aiBadge}
              </div>
              <div class="badge-group">
                ${mobileBadge}
              </div>
            </div>
          </div>
          <div class="card-body">
            <div class="card-title-row">
              <h2 class="card-title">${escapeHtml(game.title)}</h2>
              <span class="card-clicks" data-click-count="${game.id}">▶ ${game.clicks}</span>
            </div>
            <p class="card-desc">${escapeHtml(game.description)}</p>
            <div class="card-meta">
              ${embedBadge || '<span>↗ Harici sekmede açılır</span>'}
            </div>
            <div class="card-actions">
              <button
                type="button"
                class="btn btn-primary btn-play"
                data-play-id="${game.id}"
              >
                ${game.allow_embed ? '▶ Oyna' : '↗ Oyna'}
              </button>
              ${
                safeGithub && safeGithub !== '#'
                  ? `<a href="${escapeHtml(safeGithub)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary">GitHub</a>`
                  : ''
              }
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

async function registerClick(gameId) {
  if (state.staticMode) {
    const map = getLocalClicksMap();
    map[gameId] = (Number(map[gameId]) || 0) + 1;
    saveLocalClicksMap(map);

    const target = (state.staticCatalog || []).find((g) => g.id === gameId);
    const newClicks = target ? (target.clicks = (Number(target.clicks) || 0) + 1) : null;
    const badge = document.querySelector(`[data-click-count="${gameId}"]`);
    if (badge && newClicks !== null) badge.textContent = `▶ ${newClicks}`;
    updateStaticStats();
    return newClicks;
  }

  try {
    const res = await fetch(`${API_BASE}/api/games/${gameId}/click`, { method: 'POST' });
    if (!res.ok) return null;
    const data = await res.json();
    const target = state.games.find((g) => g.id === gameId);
    if (target) target.clicks = data.clicks;
    const badge = document.querySelector(`[data-click-count="${gameId}"]`);
    if (badge) badge.textContent = `▶ ${data.clicks}`;
    fetchStats();
    return data.clicks;
  } catch {
    return null;
  }
}

async function handlePlay(gameId) {
  const game = state.games.find((g) => g.id === gameId);
  if (!game) return;

  const url = safeUrl(game.game_url);
  if (url === '#') {
    showToast('Bu oyunun URL adresi geçersiz.', 'error');
    return;
  }

  if (game.allow_embed) {
    els.playModalTitle.textContent = game.title;
    els.playExternalLink.href = url;
    els.playIframe.src = url;
    els.playModalClicks.textContent = `Toplam oynanma: ${game.clicks + 1}`;
    els.playModal.hidden = false;
    document.body.style.overflow = 'hidden';

    const updatedClicks = await registerClick(game.id);
    if (updatedClicks !== null) {
      els.playModalClicks.textContent = `Toplam oynanma: ${updatedClicks}`;
    }
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
    await registerClick(game.id);
  }
}

function closePlayModal() {
  els.playModal.hidden = true;
  els.playIframe.src = 'about:blank';
  document.body.style.overflow = '';
}

function openSubmitModal() {
  els.submitModal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeSubmitModal() {
  els.submitModal.hidden = true;
  document.body.style.overflow = '';
}

// Event Listeners
els.searchInput.addEventListener('input', (e) => {
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(() => {
    state.search = e.target.value;
    fetchGames();
  }, 240);
});

els.sortSelect.addEventListener('change', (e) => {
  state.sort = e.target.value;
  fetchGames();
});

document.querySelectorAll('.source-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.source-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.source = btn.dataset.source;
    fetchGames();
  });
});

els.categoryBar.addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  els.categoryBar.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
  chip.classList.add('active');
  state.category = chip.dataset.category;
  fetchGames();
});

els.grid.addEventListener(
  'error',
  (e) => {
    if (e.target && e.target.tagName === 'IMG' && e.target.src !== FALLBACK_THUMB) {
      e.target.src = FALLBACK_THUMB;
    }
  },
  true
);

els.grid.addEventListener('click', (e) => {
  const playBtn = e.target.closest('[data-play-id]');
  if (!playBtn) return;
  handlePlay(Number(playBtn.dataset.playId));
});

els.closePlayModal.addEventListener('click', closePlayModal);
els.playModal.addEventListener('click', (e) => {
  if (e.target === els.playModal) closePlayModal();
});

els.fullscreenBtn.addEventListener('click', () => {
  try {
    if (document.fullscreenElement) {
      const p = document.exitFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else if (els.playIframe.requestFullscreen) {
      const p = els.playIframe.requestFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } else if (els.playModalContainer.requestFullscreen) {
      const p = els.playModalContainer.requestFullscreen();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  } catch {
    showToast('Tam ekran modu tarayıcı tarafından engellendi.', 'error');
  }
});

els.openSubmitBtn.addEventListener('click', openSubmitModal);
els.closeSubmitModal.addEventListener('click', closeSubmitModal);
els.cancelSubmitBtn.addEventListener('click', closeSubmitModal);
els.submitModal.addEventListener('click', (e) => {
  if (e.target === els.submitModal) closeSubmitModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (document.fullscreenElement) return;
    if (!els.playModal.hidden) closePlayModal();
    if (!els.submitModal.hidden) closeSubmitModal();
  }
});

els.submitForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const payload = {
    title: document.getElementById('fTitle').value.trim(),
    description: document.getElementById('fDesc').value.trim(),
    game_url: document.getElementById('fGameUrl').value.trim(),
    github_url: document.getElementById('fGithubUrl').value.trim(),
    thumbnail_url: document.getElementById('fThumbUrl').value.trim(),
    category: document.getElementById('fCategory').value,
    is_ai_made: document.getElementById('fIsAi').checked,
    allow_embed: document.getElementById('fAllowEmbed').checked,
    is_mobile_friendly: document.getElementById('fMobile').checked,
  };

  if (state.staticMode) {
    const issueTitle = encodeURIComponent(`[Oyun Önerisi] ${payload.title}`);
    const issueBody = encodeURIComponent(
      `**Oyun Adı:** ${payload.title}\n` +
        `**Kategori:** ${payload.category}\n` +
        `**Canlı Link:** ${payload.game_url}\n` +
        `**GitHub:** ${payload.github_url || '-'}\n` +
        `**Kapak Görseli:** ${payload.thumbnail_url || '-'}\n` +
        `**AI Yapımı:** ${payload.is_ai_made ? 'Evet' : 'Hayır'}\n` +
        `**Iframe İzni:** ${payload.allow_embed ? 'Evet' : 'Hayır'}\n` +
        `**Mobil Uyumlu:** ${payload.is_mobile_friendly ? 'Evet' : 'Hayır'}\n\n` +
        `**Açıklama:**\n${payload.description}`
    );
    window.open(
      `https://github.com/Lisoneqq/lisoneqq-game-portal/issues/new?title=${issueTitle}&body=${issueBody}`,
      '_blank',
      'noopener,noreferrer'
    );
    els.submitForm.reset();
    closeSubmitModal();
    showToast('Statik modda öneriniz GitHub Issue sayfasında hazırlandı.', 'success');
    return;
  }

  els.submitFormBtn.disabled = true;
  els.submitFormBtn.textContent = 'Gönderiliyor...';

  try {
    const res = await fetch(`${API_BASE}/api/games`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Oyun gönderilemedi.');
    }

    els.submitForm.reset();
    closeSubmitModal();
    showToast(data.message || 'Oyun öneriniz onaya gönderildi.', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    els.submitFormBtn.disabled = false;
    els.submitFormBtn.textContent = 'İncelemeye Gönder';
  }
});

fetchStats();
fetchGames();
