const API_BASE = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
const FALLBACK_THUMB =
  'data:image/svg+xml;charset=UTF-8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">' +
      '<rect width="640" height="360" fill="#111827"/>' +
      '<text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#38bdf8" ' +
      'font-family="Segoe UI, sans-serif" font-size="36" font-weight="700">LISONEQQ</text>' +
      '</svg>'
  );

const CATEGORIES = ['Aksiyon', 'Yarış', 'Bulmaca', 'Simülasyon', 'Deneysel'];
let currentStatus = 'pending';
let pendingCount = 0;
let toastTimer = null;

const els = {
  list: document.getElementById('adminList'),
  statPending: document.getElementById('statPending'),
  statApproved: document.getElementById('statApproved'),
  statClicks: document.getElementById('statClicks'),
  approveAllBtn: document.getElementById('approveAllBtn'),
  adminKeyInput: document.getElementById('adminKeyInput'),
  saveKeyBtn: document.getElementById('saveKeyBtn'),
  refreshBtn: document.getElementById('refreshBtn'),
  toast: document.getElementById('toast'),
};

function updateApproveAllButton() {
  const show = currentStatus === 'pending' && pendingCount > 0;
  els.approveAllBtn.hidden = !show;
  if (show) {
    els.approveAllBtn.textContent = `✓ Toplu Onayla (${pendingCount})`;
  }
}

els.adminKeyInput.value = sessionStorage.getItem('portal_admin_key') || '';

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
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : '#';
  } catch {
    return '#';
  }
}

function getAdminHeaders() {
  const headers = { 'Content-Type': 'application/json' };
  const key = (sessionStorage.getItem('portal_admin_key') || '').trim();
  if (key) headers['x-admin-key'] = key;
  return headers;
}

function showToast(message, type = 'success') {
  els.toast.textContent = message;
  els.toast.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.className = 'toast';
  }, 3200);
}

async function loadStats() {
  try {
    const res = await fetch(`${API_BASE}/api/games/stats`, {
      headers: getAdminHeaders(),
    });
    if (!res.ok) return;
    const data = await res.json();
    pendingCount = typeof data.pending === 'number' ? data.pending : 0;
    els.statPending.textContent = typeof data.pending === 'number' ? pendingCount : '🔒';
    els.statApproved.textContent = data.approved;
    els.statClicks.textContent = data.totalClicks;
    updateApproveAllButton();
  } catch {
    // Sessiz geç
  }
}

async function loadGames() {
  try {
    const res = await fetch(`${API_BASE}/api/games?status=${currentStatus}&sort=newest`, {
      headers: getAdminHeaders(),
    });
    if (res.status === 401 || res.status === 503) {
      let msg = 'Yönetici anahtarı gerekli.';
      try {
        const errData = await res.json();
        if (errData && errData.error) msg = errData.error;
      } catch {
        // varsayılan mesajı koru
      }
      pendingCount = 0;
      updateApproveAllButton();
      els.list.innerHTML = `
        <div class="state-box">
          <h3>🔒 Admin Doğrulaması Gerekli</h3>
          <p>${escapeHtml(msg)} <code>.env</code> dosyasındaki <strong>ADMIN_KEY</strong> değerini yukarıdaki kutuya girip <strong>Kaydet</strong> butonuna tıklayın.</p>
        </div>
      `;
      return;
    }
    if (!res.ok) throw new Error('Liste alınamadı.');
    const data = await res.json();
    renderList(Array.isArray(data.games) ? data.games : []);
  } catch (err) {
    const hint =
      window.location.protocol === 'file:'
        ? 'Dosyayı doğrudan açtığınız için API erişimi başarısız olabilir. Terminalde <code>npm.cmd start</code> çalıştırıp <strong>http://localhost:3000/admin.html</strong> adresini açın.'
        : 'Backend (<code>npm.cmd start</code>) ve MySQL servisinin çalıştığından emin olun.';
    els.list.innerHTML = `<div class="state-box"><h3>Hata</h3><p>${escapeHtml(err.message)} ${hint}</p></div>`;
  }
}

function renderList(games) {
  if (currentStatus === 'pending') {
    pendingCount = games.length;
  }
  updateApproveAllButton();

  if (!games.length) {
    els.list.innerHTML = `
      <div class="state-box">
        <h3>${currentStatus === 'pending' ? 'Bekleyen taslak yok' : 'Yayında oyun yok'}</h3>
        <p>${
          currentStatus === 'pending'
            ? 'Harika! İnceleme bekleyen tüm oyunlar işlenmiş. Yeni taslaklar için "npm run sync:github" çalıştırabilirsiniz.'
            : 'Henüz onaylanmış oyun bulunmuyor.'
        }</p>
      </div>
    `;
    return;
  }

  els.list.innerHTML = games
    .map((game) => {
      const thumb = game.thumbnail_url ? safeUrl(game.thumbnail_url) : FALLBACK_THUMB;
      const gameLink = safeUrl(game.game_url);
      const ghLink = game.github_url ? safeUrl(game.github_url) : null;
      const catOptions = CATEGORIES.map(
        (cat) => `<option value="${cat}" ${game.category === cat ? 'selected' : ''}>${cat}</option>`
      ).join('');

      return `
        <article class="admin-card" data-card-id="${game.id}">
          <img
            class="admin-thumb"
            src="${escapeHtml(thumb)}"
            alt="${escapeHtml(game.title)}"
          />
          <div class="admin-info">
            <h3>${escapeHtml(game.title)}</h3>
            <p>${escapeHtml(game.description)}</p>
            <div class="admin-links">
              <a href="${escapeHtml(gameLink)}" target="_blank" rel="noopener noreferrer">Canlı Oyun ↗</a>
              ${
                ghLink && ghLink !== '#'
                  ? `<a href="${escapeHtml(ghLink)}" target="_blank" rel="noopener noreferrer">GitHub Reposu ↗</a>`
                  : '<span>GitHub yok</span>'
              }
              <span>Tıklanma: <strong>${game.clicks}</strong></span>
            </div>
            <div class="admin-flags">
              <select data-field="category">${catOptions}</select>
              <label class="checkbox-label">
                <input type="checkbox" data-field="is_ai_made" ${game.is_ai_made ? 'checked' : ''} />
                AI Yapımı
              </label>
              <label class="checkbox-label">
                <input type="checkbox" data-field="allow_embed" ${game.allow_embed ? 'checked' : ''} />
                Iframe İzni
              </label>
              <label class="checkbox-label">
                <input type="checkbox" data-field="is_mobile_friendly" ${game.is_mobile_friendly ? 'checked' : ''} />
                Mobil Uyumlu
              </label>
            </div>
          </div>
          <div class="admin-actions">
            <button type="button" class="btn btn-success btn-sm" data-action="approve" data-id="${game.id}">
              ${currentStatus === 'pending' ? '✓ Onayla' : '💾 Güncelle'}
            </button>
            <button type="button" class="btn btn-danger btn-sm" data-action="delete" data-id="${game.id}">
              🗑 Sil
            </button>
          </div>
        </article>
      `;
    })
    .join('');
}

async function verifyAndSaveKey() {
  const key = els.adminKeyInput.value.trim();
  if (!key) {
    sessionStorage.removeItem('portal_admin_key');
    showToast('Admin anahtarı temizlendi.', 'error');
    loadStats();
    loadGames();
    return;
  }

  sessionStorage.setItem('portal_admin_key', key);
  els.saveKeyBtn.disabled = true;
  try {
    const res = await fetch(`${API_BASE}/api/games/admin/verify`, {
      headers: getAdminHeaders(),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Anahtar doğrulanamadı.');
    }
    showToast('Admin anahtarı doğrulandı ve oturum için kaydedildi.', 'success');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    els.saveKeyBtn.disabled = false;
    loadStats();
    loadGames();
  }
}

els.approveAllBtn.addEventListener('click', async () => {
  if (els.approveAllBtn.disabled || pendingCount <= 0) return;
  if (!window.confirm(`Bekleyen ${pendingCount} oyunun tamamını onaylayıp yayına almak istediğinize emin misiniz?`)) {
    return;
  }

  els.approveAllBtn.disabled = true;
  els.approveAllBtn.textContent = 'Onaylanıyor...';
  try {
    const res = await fetch(`${API_BASE}/api/games/approve-all`, {
      method: 'PATCH',
      headers: getAdminHeaders(),
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Toplu onaylama başarısız.');
    showToast(data.message || 'Oyunlar onaylandı.', 'success');
    await loadStats();
    await loadGames();
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    els.approveAllBtn.disabled = false;
    updateApproveAllButton();
  }
});

els.saveKeyBtn.addEventListener('click', verifyAndSaveKey);
els.adminKeyInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    verifyAndSaveKey();
  }
});

els.refreshBtn.addEventListener('click', () => {
  loadStats();
  loadGames();
});

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentStatus = btn.dataset.status;
    loadGames();
  });
});

els.list.addEventListener(
  'error',
  (e) => {
    if (e.target && e.target.tagName === 'IMG' && e.target.src !== FALLBACK_THUMB) {
      e.target.src = FALLBACK_THUMB;
    }
  },
  true
);

els.list.addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-action]');
  if (!btn || btn.disabled) return;

  const id = Number(btn.dataset.id);
  const action = btn.dataset.action;
  const card = btn.closest('.admin-card');

  if (action === 'approve') {
    const payload = {
      category: card.querySelector('[data-field="category"]').value,
      is_ai_made: card.querySelector('[data-field="is_ai_made"]').checked,
      allow_embed: card.querySelector('[data-field="allow_embed"]').checked,
      is_mobile_friendly: card.querySelector('[data-field="is_mobile_friendly"]').checked,
    };

    btn.disabled = true;
    try {
      const res = await fetch(`${API_BASE}/api/games/${id}/approve`, {
        method: 'PATCH',
        headers: getAdminHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'İşlem başarısız.');
      showToast(data.message || 'Oyun onaylandı.', 'success');
      loadStats();
      loadGames();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  } else if (action === 'delete') {
    if (!window.confirm('Bu oyunu kalıcı olarak silmek istediğinize emin misiniz?')) {
      return;
    }
    btn.disabled = true;
    try {
      const res = await fetch(`${API_BASE}/api/games/${id}`, {
        method: 'DELETE',
        headers: getAdminHeaders(),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Silme başarısız.');
      showToast(data.message || 'Oyun silindi.', 'success');
      loadStats();
      loadGames();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }
});

loadStats();
loadGames();
