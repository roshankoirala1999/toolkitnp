/* ==========================================================================
   Toolkit Pro — Multi-Page App Shell, Clean URLs, File Handoff, i18n & Motion
   ========================================================================== */

(function (global) {
  'use strict';

  const FCPro = (global.FCPro = global.FCPro || {});
  const { ICONS, CATEGORIES, TOOLS, getToolById, getCategory } = FCPro.catalog;
  const { escapeHtml, detectFileType, isImageType, bindDropZone, showToast, revokeAllUrls } = FCPro.utils;

  let activeCategory = 'all';
  let activeToolId = null;
  let activeCleanup = null;
  let revealObserver = null;
  let deferredInstallPrompt = null;
  let pendingDroppedFiles = null;

  const POPULAR_TOOL_IDS = [
    'merge-pdf', 'compress-pdf', 'date-converter', 'nepal-calculator',
    'pdf-to-docx', 'resize-image', 'write-pdf', 'protect-pdf'
  ];

  const RECENT_KEY = 'fcpro_recent_tools';

  function getRecentToolIds() {
    try {
      const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      return Array.isArray(raw) ? raw.filter(id => getToolById(id)).slice(0, 6) : [];
    } catch (_) {
      return [];
    }
  }

  function recordRecentTool(toolId) {
    if (!toolId || !getToolById(toolId)) return;
    try {
      const prev = getRecentToolIds().filter(id => id !== toolId);
      prev.unshift(toolId);
      localStorage.setItem(RECENT_KEY, JSON.stringify(prev.slice(0, 6)));
    } catch (_) {}
  }

  /* ---- Accessible Modal Focus Manager (Item 33) ---- */
  let modalReturnFocus = null;
  let activeModalEl = null;

  function getFocusable(container) {
    return Array.from(container.querySelectorAll(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.offsetParent !== null);
  }

  function openAccessibleModal(modalEl, focusSelector) {
    if (!modalEl) return;
    if (!activeModalEl) modalReturnFocus = document.activeElement;
    activeModalEl = modalEl;
    modalEl.classList.remove('hidden');
    requestAnimationFrame(() => {
      const target = (focusSelector && modalEl.querySelector(focusSelector)) || getFocusable(modalEl)[0];
      target?.focus?.();
    });
  }

  function closeAccessibleModal(modalEl) {
    if (!modalEl || modalEl.classList.contains('hidden')) return;
    modalEl.classList.add('hidden');
    if (activeModalEl === modalEl) {
      activeModalEl = null;
      const toRestore = modalReturnFocus;
      modalReturnFocus = null;
      if (toRestore && typeof toRestore.focus === 'function' && document.contains(toRestore)) {
        toRestore.focus();
      }
    }
  }

  function trapModalTab(e) {
    if (e.key !== 'Tab' || !activeModalEl || activeModalEl.classList.contains('hidden')) return;
    const focusables = getFocusable(activeModalEl);
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /* ---- Multi-Page URL Helpers (Netlify, GitHub Pages, Local HTTP & file://) ---- */
  function getBasePath() {
    return document.body?.dataset?.base || './';
  }

  function getPageToolId() {
    return document.body?.dataset?.tool || '';
  }

  function homeUrl() {
    const base = getBasePath();
    if (global.location.protocol === 'file:') {
      return base === '../' ? '../index.html' : './index.html';
    }
    return base;
  }

  function toolUrl(id) {
    const base = getBasePath();
    const prefix = base === '../' ? '../' : '';
    if (global.location.protocol === 'file:') {
      return `${prefix}${id}/index.html`;
    }
    return `${prefix}${id}/`;
  }

  /* ---- IndexedDB File Handoff Across Dedicated Tool HTML Pages ---- */
  const HANDOFF_DB = 'fcpro_handoff_db';
  const HANDOFF_STORE = 'handoff';

  function openHandoffDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = global.indexedDB.open(HANDOFF_DB, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(HANDOFF_STORE)) {
          db.createObjectStore(HANDOFF_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function stashHandoffFiles(toolId, files) {
    if (!files?.length) return false;
    try {
      const db = await openHandoffDb();
      const payload = {
        toolId,
        ts: Date.now(),
        files: Array.from(files).map(f => ({
          name: f.name || 'file',
          type: f.type || 'application/octet-stream',
          lastModified: f.lastModified || Date.now(),
          blob: f
        }))
      };
      await new Promise((resolve, reject) => {
        const tx = db.transaction(HANDOFF_STORE, 'readwrite');
        tx.objectStore(HANDOFF_STORE).put(payload, 'pending');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      return true;
    } catch (_) {
      return false;
    }
  }

  async function consumeHandoffFiles(expectedToolId) {
    try {
      const db = await openHandoffDb();
      const payload = await new Promise((resolve, reject) => {
        const tx = db.transaction(HANDOFF_STORE, 'readonly');
        const req = tx.objectStore(HANDOFF_STORE).get('pending');
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });

      if (!payload || payload.toolId !== expectedToolId || (Date.now() - payload.ts) > 120000) {
        db.close();
        return [];
      }

      await new Promise((resolve) => {
        const tx = db.transaction(HANDOFF_STORE, 'readwrite');
        tx.objectStore(HANDOFF_STORE).delete('pending');
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      db.close();

      return (payload.files || []).map(item =>
        new File([item.blob], item.name, { type: item.type, lastModified: item.lastModified })
      );
    } catch (_) {
      return [];
    }
  }

  async function clearHandoffFiles() {
    try {
      const db = await openHandoffDb();
      await new Promise((resolve) => {
        const tx = db.transaction(HANDOFF_STORE, 'readwrite');
        tx.objectStore(HANDOFF_STORE).delete('pending');
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      db.close();
    } catch (_) {}
  }

  /* ---- Theme, Motion, Language & Settings ---- */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('fcpro_theme', theme); } catch (_) {}
    const iconEl = document.getElementById('settings-theme-icon');
    const lblEl = document.getElementById('settings-theme-label');
    const pillEl = document.getElementById('settings-theme-pill');
    const isDark = theme === 'dark';
    if (iconEl) {
      iconEl.innerHTML = isDark
        ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>'
        : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    }
    if (lblEl) lblEl.textContent = isDark ? 'Night mode' : 'Day mode';
    if (pillEl) pillEl.textContent = isDark ? 'Dark' : 'Light';
  }

  function applyReduceMotion(reduce) {
    if (reduce) document.documentElement.setAttribute('data-reduce-motion', 'true');
    else document.documentElement.removeAttribute('data-reduce-motion');
    try { localStorage.setItem('fcpro_reduce_motion', reduce ? '1' : '0'); } catch (_) {}
    const lbl = document.getElementById('settings-motion-label');
    const pill = document.getElementById('settings-motion-pill');
    if (lbl) lbl.textContent = reduce ? 'Reduced motion' : 'Smooth motion on';
    if (pill) pill.textContent = reduce ? 'Off' : 'On';
  }

  function closeSettings() {
    document.getElementById('settings-popover')?.classList.add('hidden');
    document.getElementById('settings-btn')?.setAttribute('aria-expanded', 'false');
  }

  function openDeveloperModal() {
    closeSettings();
    openAccessibleModal(document.getElementById('developer-modal'), '#developer-modal-close');
  }

  function closeDeveloperModal() {
    closeAccessibleModal(document.getElementById('developer-modal'));
  }

  function openPrivacyModal() {
    closeSettings();
    openAccessibleModal(document.getElementById('privacy-modal'), '#privacy-modal-close');
  }

  function closePrivacyModal() {
    closeAccessibleModal(document.getElementById('privacy-modal'));
  }

  function openGuideModal() {
    closeSettings();
    openAccessibleModal(document.getElementById('guide-modal'), '#guide-modal-close');
  }

  function closeGuideModal() {
    closeAccessibleModal(document.getElementById('guide-modal'));
  }

  function openSuggestionModal() {
    closeSettings();
    openAccessibleModal(document.getElementById('suggestion-modal'), '#suggestion-input');
  }

  function closeSuggestionModal() {
    closeAccessibleModal(document.getElementById('suggestion-modal'));
  }

  function closeDropPickerModal() {
    pendingDroppedFiles = null;
    closeAccessibleModal(document.getElementById('drop-picker-modal'));
  }

  function sendSuggestionToWhatsApp() {
    const input = document.getElementById('suggestion-input');
    const msg = (input?.value || '').trim();
    if (!msg) {
      showToast('Please write your suggestion first.', 'warning', 2200);
      input?.focus();
      return;
    }
    const url = `https://wa.me/roshankoirala?text=${encodeURIComponent(msg)}`;
    const win = global.open(url, '_blank', 'noopener,noreferrer');
    if (!win) global.location.href = url;
    if (input) input.value = '';
    closeSuggestionModal();
  }

  /* ---- Scroll Progress Ribbon & Staggered Reveals ---- */
  function setupScrollMotion() {
    const bar = document.getElementById('scroll-progress-bar');
    const header = document.querySelector('.app-header');
    let ticking = false;

    const updateScroll = () => {
      const scrollTop = global.scrollY || document.documentElement.scrollTop || 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - global.innerHeight);
      const pct = Math.min(100, Math.max(0, (scrollTop / maxScroll) * 100));
      if (bar) bar.style.width = `${pct}%`;
      if (header) header.classList.toggle('scrolled', scrollTop > 8);
      ticking = false;
    };

    global.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateScroll);
      }
    }, { passive: true });
    updateScroll();
  }

  function observeReveals(scope = document) {
    if (revealObserver) revealObserver.disconnect();
    const els = scope.querySelectorAll('.reveal-el');
    if (!('IntersectionObserver' in global)) {
      els.forEach(el => el.classList.add('is-visible'));
      return;
    }
    revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -24px 0px' });

    els.forEach(el => revealObserver.observe(el));
  }

  /* ---- Navigation ---- */
  async function navigateToTool(toolId, files = []) {
    if (!getToolById(toolId)) return goHome();
    if (files?.length) {
      await stashHandoffFiles(toolId, files);
    }
    global.location.href = toolUrl(toolId);
  }

  function goHome() {
    if (typeof activeCleanup === 'function') { try { activeCleanup(); } catch (_) {} activeCleanup = null; }
    revokeAllUrls();
    global.location.href = homeUrl();
  }

  /* ---- Home Page Smart File Drop Tool Picker (Item 30) ---- */
  function getSuggestedToolsForFiles(files) {
    if (!files?.length) return [];
    return [...toolsForFileTypes(Array.from(files)), 'file-transfer'];
  }

  function toolsForFileTypes(arr) {
    if (arr.length > 1) {
      const types = arr.map(detectFileType);
      if (types.every(isImageType)) return ['images-to-pdf', 'image-converter', 'ocr-text', 'zip-utility'];
      if (types.every(x => x === 'pdf')) return ['merge-pdf', 'compress-pdf', 'watermark-pdf', 'compare-pdf', 'zip-utility'];
      if (types.every(x => x === 'pdf' || isImageType(x))) return ['merge-pdf', 'zip-utility'];
      return ['zip-utility'];
    }
    const ft = detectFileType(arr[0]);
    if (ft === 'pdf') return ['compress-pdf', 'organize-pdf', 'edit-pdf', 'sign-pdf', 'split-pdf', 'pdf-to-docx', 'protect-pdf', 'fill-pdf', 'watermark-pdf', 'pdf-to-images', 'ocr-text'];
    if (isImageType(ft)) return ['resize-image', 'image-compressor', 'background-remover', 'image-converter', 'images-to-pdf', 'ocr-text', 'qr-studio'];
    if (ft === 'docx') return ['docx-to-pdf', 'write-pdf', 'nepali-unicode'];
    if (ft === 'xlsx') return ['excel-to-pdf', 'data-converter'];
    if (ft === 'csv' || ft === 'json') return ['data-converter', 'excel-to-pdf'];
    if (ft === 'md' || ft === 'html') return ['markdown-converter', 'text-to-pdf', 'write-pdf'];
    if (ft === 'text') return ['text-to-pdf', 'write-pdf', 'nepali-unicode'];
    if (ft === 'zip') return ['zip-utility'];
    return ['zip-utility'];
  }

  function showDropToolPicker(files) {
    const arr = Array.from(files || []);
    if (!arr.length) return;
    const candidates = getSuggestedToolsForFiles(arr).map(getToolById).filter(Boolean);
    if (candidates.length <= 1) {
      return navigateToTool(candidates[0]?.id || 'zip-utility', arr);
    }

    let modal = document.getElementById('drop-picker-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'drop-picker-modal';
      modal.className = 'modal-backdrop hidden';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'drop-picker-title');
      modal.innerHTML = `
        <div class="modal-box drop-picker-box">
          <header class="modal-header">
            <h2 id="drop-picker-title" style="font-size:1.05rem;font-weight:800;"></h2>
            <button type="button" class="dev-close-btn" id="drop-picker-close" aria-label="Close">✕</button>
          </header>
          <div class="modal-body" id="drop-picker-body"></div>
        </div>
      `;
      document.body.appendChild(modal);
      modal.querySelector('#drop-picker-close').addEventListener('click', closeDropPickerModal);
      modal.addEventListener('click', e => { if (e.target.id === 'drop-picker-modal') closeDropPickerModal(); });
    }

    pendingDroppedFiles = arr;
    const fileLabel = arr.length === 1 ? arr[0].name : `${arr.length} files (${arr[0].name}…)`;
    modal.querySelector('#drop-picker-title').textContent = 'Choose a tool for your file';
    const body = modal.querySelector('#drop-picker-body');
    body.innerHTML = `
      <p class="drop-picker-sub">Pick how you want to open <strong>${escapeHtml(fileLabel)}</strong></p>
      <div class="drop-picker-grid">
        ${candidates.map(tool => `
          <button type="button" class="drop-picker-item cat-${tool.category}" data-pick-tool="${tool.id}">
            <span class="drop-picker-icon" style="background:${getCategory(tool.category).grad};">${ICONS[tool.icon] || ICONS.organize}</span>
            <span class="drop-picker-meta">
              <span class="drop-picker-name">${escapeHtml(tool.title)}</span>
              <span class="drop-picker-desc">${escapeHtml(tool.desc)}</span>
            </span>
          </button>
        `).join('')}
      </div>
    `;
    body.querySelectorAll('[data-pick-tool]').forEach(btn => btn.addEventListener('click', () => {
      const id = btn.dataset.pickTool;
      const toSend = pendingDroppedFiles || arr;
      closeDropPickerModal();
      navigateToTool(id, toSend);
    }));
    openAccessibleModal(modal, '[data-pick-tool]');
  }

  function routeSmartFiles(files) {
    if (!files?.length) return;
    if (!getPageToolId()) {
      return showDropToolPicker(files);
    }
    const suggested = getSuggestedToolsForFiles(files);
    return navigateToTool(suggested[0] || 'zip-utility', files);
  }

  /* ---- Home Directory ---- */
  function renderCardHtml(tool, idx) {
    return `
      <a class="tool-card cat-${tool.category} reveal-el is-visible" style="--stagger:${idx % 4};" href="${toolUrl(tool.id)}" data-tool-id="${tool.id}">
        <div class="tool-card-top">
          <div class="tool-icon">${ICONS[tool.icon] || ICONS.organize}</div>
          ${tool.badge ? `<span class="tool-badge">${escapeHtml(tool.badge)}</span>` : ''}
        </div>
        <div class="tool-title">${escapeHtml(tool.title)}</div>
        <div class="tool-desc">${escapeHtml(tool.desc)}</div>
        <div class="tool-formats">${tool.formats.map(f => `<span class="fmt-chip">${escapeHtml(f)}</span>`).join('')}</div>
      </a>
    `;
  }

  function renderCategoryTabs() {
    const wrap = document.getElementById('category-tabs');
    if (!wrap) return;
    wrap.innerHTML = [
      `<button type="button" class="cat-tab ${activeCategory === 'all' ? 'active' : ''}" data-cat="all">All</button>`,
      ...CATEGORIES.map(c =>
        `<button type="button" class="cat-tab ${activeCategory === c.id ? 'active' : ''}" data-cat="${c.id}"><span class="dot" style="background:${c.color};"></span>${escapeHtml(c.label)}</button>`
      )
    ].join('');
    wrap.querySelectorAll('.cat-tab').forEach(btn => btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat;
      renderCategoryTabs();
      renderToolDirectory(document.getElementById('global-search')?.value || '');
    }));
  }

  function renderToolDirectory(filterText = '') {
    const container = document.getElementById('tools-directory');
    if (!container) return;
    const q = filterText.trim().toLowerCase();
    const catsToShow = activeCategory === 'all' ? CATEGORIES : CATEGORIES.filter(c => c.id === activeCategory);

    let totalRendered = 0;
    const htmlParts = [];

    // Popular & Recently Used quick rows when browsing All with no search query
    if (!q && activeCategory === 'all') {
      const recentTools = getRecentToolIds().map(getToolById).filter(Boolean);
      if (recentTools.length) {
        htmlParts.push(`
          <section class="tool-section quick-shelf" id="recent-tools-section">
            <div class="tool-section-header">
              <span class="section-pill" style="background:linear-gradient(135deg,#0d9488,#06b6d4);"></span>
              <h2 class="tool-section-title">Recently used</h2>
            </div>
            <div class="tools-grid">
              ${recentTools.map((tool, idx) => renderCardHtml(tool, idx)).join('')}
            </div>
          </section>
        `);
      }

      const popularTools = POPULAR_TOOL_IDS.map(getToolById).filter(Boolean);
      if (popularTools.length) {
        htmlParts.push(`
          <section class="tool-section quick-shelf" id="popular-tools-section">
            <div class="tool-section-header">
              <span class="section-pill" style="background:linear-gradient(135deg,#ff4757,#f59e0b);"></span>
              <h2 class="tool-section-title">Popular</h2>
            </div>
            <div class="tools-grid">
              ${popularTools.map((tool, idx) => renderCardHtml(tool, idx)).join('')}
            </div>
          </section>
        `);
      }
    }

    // While searching, the best match and its category come first
    const tools = q ? FCPro.search.findTools(q) : TOOLS;
    const sections = catsToShow.map(cat => ({ cat, catTools: tools.filter(tool => tool.category === cat.id) })).filter(s => s.catTools.length);
    if (q) sections.sort((a, b) => tools.indexOf(a.catTools[0]) - tools.indexOf(b.catTools[0]));

    for (const { cat, catTools } of sections) {
      totalRendered += catTools.length;

      htmlParts.push(`
        <section class="tool-section">
          <div class="tool-section-header reveal-el is-visible" style="--stagger:0;">
            <span class="section-pill" style="background:${cat.grad};"></span>
            <h2 class="tool-section-title">${escapeHtml(cat.label)}</h2>
          </div>
          <div class="tools-grid">
            ${catTools.map((tool, idx) => renderCardHtml(tool, idx)).join('')}
          </div>
        </section>
      `);
    }

    container.innerHTML = totalRendered
      ? htmlParts.join('')
      : `<div style="text-align:center;padding:56px 20px;color:var(--text-tertiary);">No tools found for "${escapeHtml(filterText)}"</div>`;

    observeReveals(container);
  }

  /* ---- Dedicated Tool Page Mount ---- */
  function mountDedicatedTool(toolId, initialFiles = []) {
    const tool = getToolById(toolId);
    if (!tool) return;

    activeToolId = toolId;
    recordRecentTool(toolId);

    const wsView = document.getElementById('workspace-view');
    if (wsView) {
      wsView.className = `workspace-view container cat-${tool.category} view-animate`;
      wsView.classList.remove('hidden');
    }

    const iconEl = document.getElementById('ws-icon');
    if (iconEl) iconEl.innerHTML = ICONS[tool.icon] || ICONS.organize;
    const titleEl = document.getElementById('ws-title');
    if (titleEl) titleEl.textContent = tool.title;
    const subEl = document.getElementById('ws-subtitle');
    if (subEl) subEl.textContent = tool.desc;
    document.title = `${tool.title} — Toolkit Pro`;

    const badgeEl = document.getElementById('ws-cat-badge');
    if (badgeEl) {
      badgeEl.textContent = getCategory(tool.category).label;
      badgeEl.className = 'tool-badge';
    }

    const mount = document.getElementById('ws-mount');
    if (!mount) return;
    mount.innerHTML = '';

    const registry = { ...(FCPro.pdfTools || {}), ...(FCPro.convertTools || {}), ...(FCPro.utilityTools || {}), ...(FCPro.extraTools || {}) };
    const mounter = registry[toolId];
    if (mounter) {
      const cleanup = mounter(mount, {
        initialFiles,
        onChainTool: (nextId, fileObj) => {
          showToast(`Opening in ${getToolById(nextId)?.title || nextId}…`, 'info', 1600);
          navigateToTool(nextId, [fileObj]);
        }
      });
      if (typeof cleanup === 'function') activeCleanup = cleanup;
    }
  }

  /* ---- Global Search ---- */
  function setupSearch() {
    const input = document.getElementById('global-search');
    const dd = document.getElementById('search-dropdown');
    if (!input || !dd) return;

    const isHome = !getPageToolId();

    const renderDropdown = () => {
      const q = input.value.trim().toLowerCase();
      if (!q) {
        dd.classList.add('hidden');
        if (isHome) renderToolDirectory('');
        return;
      }
      const matches = FCPro.search.findTools(q).slice(0, 8);
      if (isHome) renderToolDirectory(q);
      dd.innerHTML = matches.length ? matches.map(tool => `
        <a class="search-item" href="${toolUrl(tool.id)}" data-pick="${tool.id}">
          <span class="search-item-icon" style="background:${getCategory(tool.category).grad};">${ICONS[tool.icon]}</span>
          <span class="search-item-meta">
            <div class="search-item-name">${escapeHtml(tool.title)}</div>
            <div class="search-item-desc">${escapeHtml(tool.desc)}</div>
          </span>
        </a>
      `).join('') : `<div style="padding:12px;font-size:0.84rem;color:var(--text-tertiary);">No matches</div>`;
      dd.classList.remove('hidden');
    };

    input.addEventListener('input', renderDropdown);
    input.addEventListener('focus', () => { if (input.value.trim()) renderDropdown(); });
    document.addEventListener('click', e => { if (!e.target.closest('.header-search-wrap')) dd.classList.add('hidden'); });
  }

  /* ---- Keyboard Shortcuts (Item 8 + Item 33) ---- */
  function isEditableTarget(target) {
    if (!target || target.nodeType !== 1) return false;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (target.isContentEditable) return true;
    return Boolean(target.closest?.('[contenteditable="true"], [contenteditable=""]'));
  }

  function setupShortcuts() {
    document.addEventListener('keydown', (e) => {
      trapModalTab(e);

      const inField = isEditableTarget(e.target);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); const s = document.getElementById('global-search'); s?.focus(); s?.select(); return; }
      if (!inField && e.key === '/') { e.preventDefault(); document.getElementById('global-search')?.focus(); return; }
      if (e.key === 'Escape') {
        document.getElementById('search-dropdown')?.classList.add('hidden');
        closeSettings();
        closeDeveloperModal();
        closePrivacyModal();
        closeGuideModal();
        closeSuggestionModal();
        closeDropPickerModal();
        if (FCPro.ui?.closePreviewModal) FCPro.ui.closePreviewModal();
        return;
      }

      const ed = FCPro._activeEditor;
      if (ed && !inField) {
        const mod = e.ctrlKey || e.metaKey;
        const key = e.key.toLowerCase();
        const sel = ed.getSelected?.();
        if (mod && key === 'z' && !e.shiftKey) { e.preventDefault(); ed.undo(); }
        else if (mod && (key === 'y' || (e.shiftKey && key === 'z'))) { e.preventDefault(); ed.redo(); }
        else if (mod && key === 'd') { e.preventDefault(); if (ed.state.selectedId) ed.duplicateById?.(ed.state.selectedId); }
        else if (mod && key === 'c' && sel) { e.preventDefault(); ed.copySelected?.(); }
        else if (mod && key === 'v') { e.preventDefault(); ed.pasteLayer?.(); }
        else if (mod && key === 'b' && sel?.type === 'text') { e.preventDefault(); ed.updateSelected?.({ bold: !sel.bold }, true); }
        else if (mod && key === 'i' && sel?.type === 'text') { e.preventDefault(); ed.updateSelected?.({ italic: !sel.italic }, true); }
        else if (mod && key === 'u' && sel?.type === 'text') { e.preventDefault(); ed.updateSelected?.({ underline: !sel.underline }, true); }
        else if (!mod && !e.altKey && key === 't') { e.preventDefault(); ed.addTextCenter?.(); }
        else if (!mod && e.key === '[' && sel) { e.preventDefault(); ed.moveLayer?.(sel.id, -1); }
        else if (!mod && e.key === ']' && sel) { e.preventDefault(); ed.moveLayer?.(sel.id, 1); }
        else if (e.key === 'Enter' && sel?.type === 'text') { e.preventDefault(); ed.startInlineEdit?.(sel.id, false); }
        else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); ed.deleteSelected(); }
        else if (sel && !sel.locked && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
          e.preventDefault();
          const step = e.shiftKey ? 10 : 2;
          const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
          const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
          ed.nudgeSelected?.(dx, dy);
        }
        else if (e.key === 'ArrowRight') ed.goToPage(ed.state.currentPage + 1);
        else if (e.key === 'ArrowLeft') ed.goToPage(ed.state.currentPage - 1);
      }
    });
  }

  /* ---- Offline Download & PWA Install ---- */
  function setupOfflineAndPwa() {
    const offlineBtn = document.getElementById('settings-offline-btn');
    const offlinePill = document.getElementById('settings-offline-pill');

    if (offlineBtn) {
      offlineBtn.addEventListener('click', async () => {
        if (!('serviceWorker' in navigator)) {
          showToast('Offline saving requires a modern browser over HTTPS.', 'warning', 3000);
          return;
        }
        try {
          if (offlinePill) offlinePill.textContent = '…';
          const reg = await navigator.serviceWorker.ready;
          const sw = reg.active || navigator.serviceWorker.controller;
          if (!sw) {
            showToast('Offline worker is starting — try again in a second.', 'info', 2500);
            if (offlinePill) offlinePill.textContent = 'Save All';
            return;
          }
          const ch = new MessageChannel();
          ch.port1.onmessage = (ev) => {
            if (ev.data?.type === 'offline-saved') {
              if (offlinePill) offlinePill.textContent = 'Saved';
              showToast('All tools & libraries saved for offline use!', 'success', 3200);
            }
          };
          sw.postMessage({ type: 'save-all-offline' }, [ch.port2]);
          showToast('Downloading tools for offline use…', 'info', 2500);
        } catch (_) {
          if (offlinePill) offlinePill.textContent = 'Save All';
          showToast('Could not save offline cache right now.', 'error', 2600);
        }
      });
    }

    const installBtn = document.getElementById('settings-install-btn');
    global.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      installBtn?.classList.remove('hidden');
    });
    global.addEventListener('appinstalled', () => {
      deferredInstallPrompt = null;
      installBtn?.classList.add('hidden');
      showToast('Toolkit Pro installed!', 'success', 2600);
    });
    installBtn?.addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      try { await deferredInstallPrompt.userChoice; } catch (_) {}
      deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
      closeSettings();
    });
  }

  /* ---- Settings Menu, Footer, Guide, Privacy, Suggestion & Developer Modals ---- */
  function setupSettingsMenu() {
    const btn = document.getElementById('settings-btn');
    const pop = document.getElementById('settings-popover');

    if (btn && pop) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = pop.classList.contains('hidden');
        pop.classList.toggle('hidden', !willOpen);
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      });

      document.addEventListener('click', (e) => {
        if (!e.target.closest('#settings-wrap')) closeSettings();
      });
    }

    document.getElementById('settings-theme-toggle')?.addEventListener('click', () => {
      applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });

    document.getElementById('settings-motion-toggle')?.addEventListener('click', () => {
      const reduced = document.documentElement.getAttribute('data-reduce-motion') === 'true';
      applyReduceMotion(!reduced);
    });

    document.getElementById('footer-guide-btn')?.addEventListener('click', openGuideModal);
    document.getElementById('guide-modal-close')?.addEventListener('click', closeGuideModal);
    document.getElementById('guide-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'guide-modal') closeGuideModal();
    });

    document.getElementById('open-privacy-btn')?.addEventListener('click', openPrivacyModal);
    document.getElementById('footer-privacy-btn')?.addEventListener('click', openPrivacyModal);
    document.getElementById('privacy-modal-close')?.addEventListener('click', closePrivacyModal);
    document.getElementById('privacy-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'privacy-modal') closePrivacyModal();
    });

    document.getElementById('open-suggestion-btn')?.addEventListener('click', openSuggestionModal);
    document.getElementById('footer-suggestion-btn')?.addEventListener('click', openSuggestionModal);
    document.getElementById('suggestion-modal-close')?.addEventListener('click', closeSuggestionModal);
    document.getElementById('suggestion-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'suggestion-modal') closeSuggestionModal();
    });
    document.getElementById('suggestion-send-btn')?.addEventListener('click', sendSuggestionToWhatsApp);
    document.getElementById('suggestion-input')?.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        sendSuggestionToWhatsApp();
      }
    });

    document.getElementById('open-developer-btn')?.addEventListener('click', openDeveloperModal);
    document.getElementById('footer-developer-btn')?.addEventListener('click', openDeveloperModal);
    document.getElementById('developer-modal-close')?.addEventListener('click', closeDeveloperModal);
    document.getElementById('developer-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'developer-modal') closeDeveloperModal();
    });
  }

  async function startNewTool() {
    const toolId = activeToolId || getPageToolId();
    if (!toolId || !getToolById(toolId)) return;

    // Ask before discarding unsaved work in Write PDF
    if (toolId === 'write-pdf' && typeof FCPro._writerGuard === 'function') {
      if (!FCPro._writerGuard('start a new blank document')) return;
    }

    if (typeof activeCleanup === 'function') {
      try { activeCleanup(); } catch (_) {}
      activeCleanup = null;
    }
    FCPro._activeEditor = null;
    revokeAllUrls();
    await clearHandoffFiles();
    if (FCPro.ui?.closePreviewModal) FCPro.ui.closePreviewModal();

    if (toolId === 'write-pdf') {
      try { localStorage.removeItem('tkp_writer_draft_v1'); } catch (_) {}
    }

    mountDedicatedTool(toolId, []);
    global.scrollTo({ top: 0, behavior: 'smooth' });
    showToast('Started fresh — all uploaded files cleared.', 'info', 2000);
  }

  /* ---- Bootstrap ---- */
  async function init() {
    let savedTheme = 'light';
    let savedReduce = false;
    try {
      savedTheme = localStorage.getItem('fcpro_theme') || (global.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      savedReduce = localStorage.getItem('fcpro_reduce_motion') === '1';
    } catch (_) {}
    applyTheme(savedTheme);
    applyReduceMotion(savedReduce);
    setupSettingsMenu();
    setupOfflineAndPwa();

    // Ensure home links work cleanly under file:// too
    const brandHome = document.getElementById('brand-home');
    if (brandHome && brandHome.tagName === 'A') brandHome.setAttribute('href', homeUrl());
    const wsBack = document.getElementById('ws-back-btn');
    if (wsBack && wsBack.tagName === 'A') wsBack.setAttribute('href', homeUrl());
    document.getElementById('ws-start-new')?.addEventListener('click', () => { startNewTool(); });

    const pdfjsLib = global['pdfjs-dist/build/pdf'];
    if (pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';

    document.getElementById('preview-modal-close')?.addEventListener('click', () => FCPro.ui?.closePreviewModal());
    document.getElementById('preview-modal')?.addEventListener('click', e => {
      if (e.target.id === 'preview-modal') FCPro.ui?.closePreviewModal();
    });

    setupScrollMotion();
    setupSearch();
    setupShortcuts();

    const pageTool = getPageToolId();
    if (pageTool && getToolById(pageTool)) {
      const handoffFiles = await consumeHandoffFiles(pageTool);
      mountDedicatedTool(pageTool, handoffFiles);
    } else {
      // Redirect legacy /#<tool-id> links smoothly to dedicated /<tool-id>/ page
      const hashTool = (global.location.hash || '').replace(/^#/, '');
      if (hashTool && getToolById(hashTool)) {
        global.location.replace(toolUrl(hashTool));
        return;
      }

      bindDropZone(document.getElementById('home-quick-drop'), document.getElementById('home-quick-input'), routeSmartFiles);
      renderCategoryTabs();
      renderToolDirectory();
    }
  }

  // Gradual offline support: registers SW without eagerly downloading >1MB of unused libraries on first visit
  const siteRoot = document.currentScript?.src ? new URL('../', document.currentScript.src).href : null;
  if (siteRoot && 'serviceWorker' in navigator && global.isSecureContext && /^https?:$/.test(global.location.protocol)) {
    global.addEventListener('load', async () => {
      try {
        await navigator.serviceWorker.register(`${siteRoot}sw.js`);
      } catch (_) {}
    });
  }

  FCPro.app = {
    openTool: navigateToTool,
    goHome,
    startNew: startNewTool,
    routeSmartFiles,
    showDropToolPicker,
    toolUrl,
    homeUrl,
    openModal: openAccessibleModal,
    closeModal: closeAccessibleModal
  };
  document.addEventListener('DOMContentLoaded', init);
})(window);
