// PromptVault — Popup Controller

(async () => {
  'use strict';

  // ── State ─────────────────────────────────────────────────────────────────
  let allPrompts = [];
  let categories = [];
  let query = '';
  let activeCategory = '';
  let favoritesOnly = false;
  let kbIndex = -1; // keyboard nav index

  // ── DOM refs ──────────────────────────────────────────────────────────────
  const searchInput   = document.getElementById('search-input');
  const filterBar     = document.getElementById('filter-bar');
  const promptList    = document.getElementById('prompt-list');
  const emptyState    = document.getElementById('empty-state');
  const toast         = document.getElementById('toast');
  const btnFavorites  = document.getElementById('btn-favorites');
  const btnOptions    = document.getElementById('btn-options');
  const btnEmptyAdd   = document.getElementById('btn-empty-add');

  // ── Init ──────────────────────────────────────────────────────────────────
  async function init() {
    [allPrompts, categories] = await Promise.all([Storage.getPrompts(), Storage.getCategories()]);
    renderFilterBar();
    renderList();
    focusSearch();
  }

  // ── Render filter bar ─────────────────────────────────────────────────────
  function renderFilterBar() {
    filterBar.innerHTML = '';
    const cats = ['', ...categories];
    cats.forEach((cat) => {
      const btn = document.createElement('button');
      btn.className = 'filter-chip' + (cat === activeCategory ? ' active' : '');
      btn.dataset.cat = cat;
      btn.textContent = cat === '' ? 'Todos' : cat;
      btn.addEventListener('click', () => {
        activeCategory = cat;
        kbIndex = -1;
        renderFilterBar();
        renderList();
      });
      filterBar.appendChild(btn);
    });
  }

  // ── Filter + sort ─────────────────────────────────────────────────────────
  function getFiltered() {
    let prompts = [...allPrompts];

    if (favoritesOnly) prompts = prompts.filter((p) => p.favorite);
    if (activeCategory) prompts = prompts.filter((p) => p.category === activeCategory);
    if (query.trim()) {
      const q = query.toLowerCase();
      prompts = prompts.filter(
        (p) => p.title.toLowerCase().includes(q) || p.content.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    // Favorites first, then by date
    prompts.sort((a, b) => {
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    return prompts;
  }

  // ── Render list ───────────────────────────────────────────────────────────
  function renderList() {
    const prompts = getFiltered();
    promptList.innerHTML = '';
    kbIndex = -1;

    if (prompts.length === 0) {
      emptyState.hidden = false;
      promptList.appendChild(emptyState);
      return;
    }

    emptyState.hidden = true;
    prompts.forEach((p) => promptList.appendChild(createCard(p)));
  }

  // ── Build card ────────────────────────────────────────────────────────────
  function createCard(prompt) {
    const q = query.trim().toLowerCase();
    const card = document.createElement('div');
    card.className = 'prompt-card' + (prompt.favorite ? ' is-fav' : '');
    card.dataset.id = prompt.id;

    const titleHtml = q ? highlight(prompt.title, q) : escHtml(prompt.title);
    const previewHtml = q ? highlight(truncate(prompt.content, 120), q) : escHtml(truncate(prompt.content, 120));
    const tagsHtml = prompt.tags.map((t) => `<span class="tag-pill">${escHtml(t)}</span>`).join('');

    card.innerHTML = `
      <div class="card-meta">
        <span class="card-fav">★</span>
        <span class="card-title">${titleHtml}</span>
      </div>
      <div class="card-preview">${previewHtml}</div>
      ${prompt.tags.length ? `<div class="card-tags">${tagsHtml}</div>` : ''}
      ${prompt.category ? `<div class="card-cat">${escHtml(prompt.category)}</div>` : ''}
      <div class="card-actions">
        <button class="card-btn copy-btn" title="Copiar (Enter)">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="5" width="8" height="9" rx="1"/><path d="M3 11V3h8"/></svg>
        </button>
        <button class="card-btn fav-btn ${prompt.favorite ? 'active' : ''}" title="Favorito">
          <svg viewBox="0 0 16 16" fill="${prompt.favorite ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.5"><path d="M8 1.5l1.854 3.756 4.146.603-3 2.924.708 4.127L8 10.627l-3.708 1.95L5 8.45 2 5.525l4.146-.603z"/></svg>
        </button>
      </div>`;

    // Copy button
    card.querySelector('.copy-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      copyPrompt(prompt);
    });

    // Favorite button
    card.querySelector('.fav-btn').addEventListener('click', async (e) => {
      e.stopPropagation();
      await Storage.updatePrompt(prompt.id, { favorite: !prompt.favorite });
      allPrompts = await Storage.getPrompts();
      renderList();
    });

    // Click card → copy
    card.addEventListener('click', () => copyPrompt(prompt));

    return card;
  }

  // ── Copy ──────────────────────────────────────────────────────────────────
  async function copyPrompt(prompt) {
    try {
      await navigator.clipboard.writeText(prompt.content);
      showToast('✓ Copiado');
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = prompt.content;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('✓ Copiado');
    }
  }

  // ── Toast ─────────────────────────────────────────────────────────────────
  let toastTimer;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 1600);
  }

  // ── Keyboard navigation ───────────────────────────────────────────────────
  function getCards() {
    return [...promptList.querySelectorAll('.prompt-card')];
  }

  function moveFocus(dir) {
    const cards = getCards();
    if (!cards.length) return;
    cards.forEach((c) => c.classList.remove('kb-focus'));
    kbIndex = Math.max(0, Math.min(cards.length - 1, kbIndex + dir));
    cards[kbIndex].classList.add('kb-focus');
    cards[kbIndex].scrollIntoView({ block: 'nearest' });
  }

  document.addEventListener('keydown', async (e) => {
    // Ctrl+K → focus search
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      focusSearch();
      return;
    }

    // Alt+F → toggle favorites
    if (e.altKey && e.key === 'f') {
      e.preventDefault();
      favoritesOnly = !favoritesOnly;
      btnFavorites.classList.toggle('active', favoritesOnly);
      renderList();
      return;
    }

    // Alt+O → open options
    if (e.altKey && e.key === 'o') {
      e.preventDefault();
      openOptions();
      return;
    }

    if (document.activeElement === searchInput) {
      if (e.key === 'ArrowDown') { e.preventDefault(); kbIndex = -1; moveFocus(1); promptList.focus(); }
      if (e.key === 'Escape') { searchInput.value = ''; query = ''; renderList(); }
      return;
    }

    if (e.key === 'ArrowDown') { e.preventDefault(); moveFocus(1); }
    if (e.key === 'ArrowUp')   { e.preventDefault(); moveFocus(-1); }

    if (e.key === 'Enter' || e.key === ' ') {
      const cards = getCards();
      if (kbIndex >= 0 && cards[kbIndex]) {
        e.preventDefault();
        cards[kbIndex].querySelector('.copy-btn').click();
      }
    }

    if (e.key === 'Escape') focusSearch();
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
      focusSearch();
    }
  });

  // ── Helpers ───────────────────────────────────────────────────────────────
  function focusSearch() {
    searchInput.focus();
    searchInput.select();
  }

  function truncate(str, len) {
    return str.length <= len ? str : str.slice(0, len) + '…';
  }

  function escHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function highlight(text, q) {
    const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return escHtml(text).replace(new RegExp(`(${escaped})`, 'gi'), '<mark>$1</mark>');
  }

  function openOptions() {
    chrome.runtime.openOptionsPage();
  }

  // ── Event listeners ───────────────────────────────────────────────────────
  searchInput.addEventListener('input', () => {
    query = searchInput.value;
    renderList();
  });

  btnFavorites.addEventListener('click', () => {
    favoritesOnly = !favoritesOnly;
    btnFavorites.classList.toggle('active', favoritesOnly);
    renderList();
  });

  btnOptions.addEventListener('click', openOptions);
  btnEmptyAdd.addEventListener('click', openOptions);

  // ── Start ─────────────────────────────────────────────────────────────────
  await init();
})();
