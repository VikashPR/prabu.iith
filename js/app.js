/* ==========================================================================
   Organometallics & Materials Chemistry Lab - Application Script
   Bootstrap 5 edition
   ========================================================================== */

(function () {
  'use strict';

  const DATA = window.LAB_DATA || { publications: [], group: [] };

  /* --------------------------------------------------------------------------
     Utilities
     -------------------------------------------------------------------------- */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  /* --------------------------------------------------------------------------
     Theme Toggle (Bootstrap 5 data-bs-theme on <html>)
     -------------------------------------------------------------------------- */
  function initTheme() {
    const toggle   = document.getElementById('themeToggle');
    const icon     = document.getElementById('themeIcon');
    const html     = document.documentElement;
    const saved    = localStorage.getItem('omc_theme');

    function applyTheme(dark) {
      html.setAttribute('data-bs-theme', dark ? 'dark' : 'light');
      if (icon) {
        icon.className = dark ? 'bi bi-sun-fill' : 'bi bi-moon-fill';
      }
      if (toggle) {
        toggle.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
      }
    }

    applyTheme(saved === 'dark');

    if (!toggle) return;
    toggle.addEventListener('click', () => {
      const isDark = html.getAttribute('data-bs-theme') === 'dark';
      localStorage.setItem('omc_theme', isDark ? 'light' : 'dark');
      applyTheme(!isDark);
    });
  }

  /* --------------------------------------------------------------------------
     Scroll Spy — highlight active nav link
     -------------------------------------------------------------------------- */
  function initScrollSpy() {
    const sections = document.querySelectorAll('main .page-section[id]');
    const navLinks = document.querySelectorAll('#navMenu a.nav-link[href^="#"]');

    if (!('IntersectionObserver' in window) || !sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navLinks.forEach((a) => {
            const isActive = a.getAttribute('href') === `#${id}`;
            a.classList.toggle('active', isActive);
            // also mark parent dropdown toggle active
            const parentDropdown = a.closest('.dropdown');
            if (parentDropdown) {
              const toggle = parentDropdown.querySelector('.dropdown-toggle');
              if (toggle) toggle.classList.toggle('active', isActive);
            }
          });
        });
      },
      { rootMargin: '-25% 0px -65% 0px' }
    );
    sections.forEach((sec) => observer.observe(sec));
  }

  /* --------------------------------------------------------------------------
     Publications Explorer
     -------------------------------------------------------------------------- */
  function initPublications() {
    const pubs   = DATA.publications || [];
    const listEl = document.getElementById('pubList');
    if (!listEl || !pubs.length) return;

    const searchEl  = document.getElementById('pubSearch');
    const typeEl    = document.getElementById('pubTypeFilter');
    const yearEl    = document.getElementById('pubYearFilter');
    const journalEl = document.getElementById('pubJournalFilter');
    const sortEl    = document.getElementById('pubSort');
    const resetEl   = document.getElementById('pubResetBtn');
    const exportEl  = document.getElementById('pubExportBtn');
    const countEl   = document.getElementById('pubResultCount');
    const paginationEl = document.getElementById('pubPagination');

    // --- Populate stats ---
    const articlesCount = pubs.filter((p) => p.type === 'Journal Article').length;
    const patentsCount  = pubs.filter((p) => p.type === 'Patent').length;
    const years = pubs.map((p) => p.year).filter(Boolean);
    const minYear = years.length ? Math.min(...years) : '';
    const maxYear = years.length ? Math.max(...years) : '';

    const setEl = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    setEl('statTotalPubs', pubs.length);
    setEl('statArticles',  articlesCount);
    setEl('statPatents',   patentsCount);
    if (minYear && maxYear) setEl('statYearSpan', `${minYear}–${maxYear}`);

    // --- Populate Year dropdown ---
    const uniqueYears = [...new Set(years)].sort((a, b) => b - a);
    uniqueYears.forEach((y) => {
      const opt = document.createElement('option');
      opt.value = String(y);
      opt.textContent = String(y);
      yearEl.appendChild(opt);
    });

    // --- Populate Journal dropdown ---
    const uniqueJournals = [...new Set(pubs.map((p) => p.journal).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b)
    );
    uniqueJournals.forEach((j) => {
      const opt = document.createElement('option');
      opt.value = j;
      opt.textContent = j;
      journalEl.appendChild(opt);
    });

    const state = { query: '', type: 'all', year: 'all', journal: 'all', sort: 'newest', page: 1, pageSize: 25, showAll: false };

    function getFiltered() {
      const q = state.query.trim().toLowerCase();
      let filtered = pubs.filter((p) => {
        if (state.type !== 'all' && p.type !== state.type) return false;
        if (state.year !== 'all' && String(p.year || '') !== state.year) return false;
        if (state.journal !== 'all' && p.journal !== state.journal) return false;
        if (q && !p.fullText.toLowerCase().includes(q) && !String(p.id).includes(q)) return false;
        return true;
      });

      filtered.sort((a, b) => {
        if (state.sort === 'newest')  return (b.year || 0) - (a.year || 0) || b.id - a.id;
        if (state.sort === 'oldest')  return (a.year || 9999) - (b.year || 9999) || a.id - b.id;
        if (state.sort === 'id-desc') return b.id - a.id;
        return a.id - b.id;
      });
      return filtered;
    }

    function render() {
      const filtered   = getFiltered();
      const total      = filtered.length;
      const totalPages = state.showAll ? 1 : Math.max(1, Math.ceil(total / state.pageSize));
      if (state.page > totalPages) state.page = totalPages;

      const start = state.showAll ? 0 : (state.page - 1) * state.pageSize;
      const slice = state.showAll ? filtered : filtered.slice(start, start + state.pageSize);

      if (countEl) {
        countEl.textContent = `Showing ${slice.length} of ${total} matching entries (${pubs.length} total)`;
      }

      if (!slice.length) {
        listEl.innerHTML = '<p class="text-muted text-center py-3"><i class="bi bi-search me-2"></i>No publications or patents match your current filters.</p>';
        paginationEl.innerHTML = '';
        return;
      }

      listEl.innerHTML = slice.map((p) => {
        const isPatent   = p.type === 'Patent';
        const typeBadge  = isPatent
          ? `<span class="badge bg-warning text-dark"><i class="bi bi-patch-check-fill me-1"></i>Patent</span>`
          : `<span class="badge bg-primary"><i class="bi bi-file-earmark-text-fill me-1"></i>Journal Article</span>`;
        const yearBadge  = p.year ? `<span class="badge bg-secondary"><i class="bi bi-calendar me-1"></i>${p.year}</span>` : '';
        const jrnlBadge  = (p.journal && !isPatent)
          ? `<span class="badge bg-light text-dark border"><i class="bi bi-journals me-1"></i>${escapeHtml(p.journal)}</span>` : '';
        const venueHtml  = p.venue ? ` <span class="pub-venue"> — ${escapeHtml(p.venue)}</span>` : '';
        const scholarUrl = `https://scholar.google.com/scholar?q=${encodeURIComponent(p.fullText.slice(0, 180))}`;

        return `
          <article class="pub-card ${isPatent ? 'is-patent' : ''}">
            <div class="pub-num" title="Entry #${p.id}">${p.id}</div>
            <div>
              <div class="pub-body">${p.bodyHtml}${venueHtml}</div>
              <div class="pub-meta-row mt-2">
                ${typeBadge}
                ${yearBadge}
                ${jrnlBadge}
                <div class="pub-actions ms-auto">
                  <button type="button" class="btn btn-sm btn-outline-primary copy-cite-btn" data-id="${p.id}">
                    <i class="bi bi-clipboard me-1"></i>Copy
                  </button>
                  <a class="btn btn-sm btn-outline-secondary" href="${scholarUrl}" target="_blank" rel="noopener noreferrer">
                    <i class="bi bi-box-arrow-up-right me-1"></i>Scholar
                  </a>
                </div>
              </div>
            </div>
          </article>
        `;
      }).join('');

      // --- Pagination ---
      if (total <= state.pageSize) {
        paginationEl.innerHTML = '';
      } else {
        paginationEl.innerHTML = `
          ${!state.showAll ? `<button type="button" class="btn btn-outline-primary btn-sm" id="pubPrevBtn" ${state.page <= 1 ? 'disabled' : ''}>
            <i class="bi bi-chevron-left me-1"></i>Prev
          </button>` : ''}
          ${!state.showAll ? `<span class="badge bg-light text-dark border px-3 py-2">Page ${state.page} of ${totalPages}</span>` : ''}
          ${!state.showAll ? `<button type="button" class="btn btn-outline-primary btn-sm" id="pubNextBtn" ${state.page >= totalPages ? 'disabled' : ''}>
            Next<i class="bi bi-chevron-right ms-1"></i>
          </button>` : ''}
          <button type="button" class="btn btn-primary btn-sm" id="pubToggleAllBtn">
            <i class="bi bi-${state.showAll ? 'grid-3x3-gap' : 'list-ul'} me-1"></i>
            ${state.showAll ? 'Show 25 per page' : `Show All (${total})`}
          </button>
        `;

        const prevBtn   = document.getElementById('pubPrevBtn');
        const nextBtn   = document.getElementById('pubNextBtn');
        const toggleBtn = document.getElementById('pubToggleAllBtn');
        if (prevBtn)   prevBtn.addEventListener('click',   () => { state.page--; render(); paginationEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
        if (nextBtn)   nextBtn.addEventListener('click',   () => { state.page++; render(); paginationEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); });
        if (toggleBtn) toggleBtn.addEventListener('click', () => { state.showAll = !state.showAll; state.page = 1; render(); });
      }
    }

    // Event listeners
    if (searchEl)  searchEl.addEventListener('input',  (e) => { state.query   = e.target.value; state.page = 1; render(); });
    if (typeEl)    typeEl.addEventListener('change',   (e) => { state.type    = e.target.value; state.page = 1; render(); });
    if (yearEl)    yearEl.addEventListener('change',   (e) => { state.year    = e.target.value; state.page = 1; render(); });
    if (journalEl) journalEl.addEventListener('change',(e) => { state.journal = e.target.value; state.page = 1; render(); });
    if (sortEl)    sortEl.addEventListener('change',   (e) => { state.sort    = e.target.value; state.page = 1; render(); });

    if (resetEl) resetEl.addEventListener('click', () => {
      Object.assign(state, { query: '', type: 'all', year: 'all', journal: 'all', sort: 'newest', page: 1, showAll: false });
      if (searchEl)  searchEl.value  = '';
      if (typeEl)    typeEl.value    = 'all';
      if (yearEl)    yearEl.value    = 'all';
      if (journalEl) journalEl.value = 'all';
      if (sortEl)    sortEl.value    = 'newest';
      render();
    });

    if (exportEl) exportEl.addEventListener('click', () => {
      const filtered = getFiltered();
      const text = filtered.map((p) => `[${p.id}] (${p.type}${p.year ? ', ' + p.year : ''}) ${p.fullText}`).join('\n\n');
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = 'omc-lab-publications.txt';
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${filtered.length} entries`);
    });

    listEl.addEventListener('click', async (e) => {
      const btn = e.target.closest('.copy-cite-btn');
      if (!btn) return;
      const id  = Number(btn.dataset.id);
      const pub = pubs.find((p) => p.id === id);
      if (!pub) return;
      try {
        await navigator.clipboard.writeText(pub.fullText);
        showToast('Citation copied to clipboard!');
        btn.innerHTML = '<i class="bi bi-clipboard-check me-1"></i>Copied!';
        setTimeout(() => { btn.innerHTML = '<i class="bi bi-clipboard me-1"></i>Copy'; }, 2000);
      } catch {
        showToast('Copy failed — please select text manually.');
      }
    });

    render();
  }

  /* --------------------------------------------------------------------------
     Research Group Directory
     -------------------------------------------------------------------------- */
  function initGroup() {
    const members = DATA.group || [];
    const gridEl  = document.getElementById('groupGrid');
    const pillsEl = document.getElementById('groupCategoryPills');
    if (!gridEl || !members.length) return;

    const categories = ['All', ...new Set(members.map((m) => m.category))];
    let activeCat = 'All';

    function renderPills() {
      pillsEl.innerHTML = categories.map((cat) => {
        const count = cat === 'All' ? members.length : members.filter((m) => m.category === cat).length;
        return `<button type="button" class="pill-btn ${cat === activeCat ? 'active' : ''}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)} <span class="badge ${cat === activeCat ? 'bg-light text-primary' : 'bg-primary'} ms-1">${count}</span></button>`;
      }).join('');
    }

    function renderGrid() {
      const filtered = activeCat === 'All' ? members : members.filter((m) => m.category === activeCat);
      gridEl.innerHTML = filtered.map((m) => `
        <div class="col-12 col-sm-6 col-lg-4">
          <article class="member-card h-100">
            <img src="${escapeHtml(m.photo)}" alt="${escapeHtml(m.name)}" class="member-photo zoomable" loading="lazy">
            <h4 class="member-name">${escapeHtml(m.name)}</h4>
            <span class="badge bg-primary mb-2">${escapeHtml(m.category)}</span>
            <ul class="member-details">
              ${m.details.map((d) => `<li><i class="bi bi-dot text-primary me-1"></i>${escapeHtml(d)}</li>`).join('')}
            </ul>
          </article>
        </div>
      `).join('');
    }

    pillsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.pill-btn');
      if (!btn) return;
      activeCat = btn.dataset.cat;
      renderPills();
      renderGrid();
    });

    renderPills();
    renderGrid();
  }

  /* --------------------------------------------------------------------------
     Lightbox
     -------------------------------------------------------------------------- */
  function initLightbox() {
    const lightbox  = document.getElementById('lightbox');
    const lbImg     = document.getElementById('lightboxImg');
    const lbCaption = document.getElementById('lightboxCaption');
    const lbClose   = document.getElementById('lightboxClose');
    if (!lightbox || !lbImg) return;

    const close = () => {
      lightbox.classList.remove('open');
      lightbox.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    };

    document.addEventListener('click', (e) => {
      const target = e.target;
      if (target.tagName === 'IMG' && target.classList.contains('zoomable')) {
        lbImg.src = target.src;
        lbImg.alt = target.alt || '';
        const fig    = target.closest('figure, .outreach-card, article');
        const capEl  = fig ? fig.querySelector('figcaption, .outreach-caption, .card-text') : null;
        lbCaption.textContent = capEl ? capEl.textContent.trim() : (target.alt || '');
        lightbox.classList.add('open');
        lightbox.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
      }
    });

    if (lbClose) lbClose.addEventListener('click', close);
    lightbox.addEventListener('click', (e) => { if (e.target === lightbox) close(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lightbox.classList.contains('open')) close(); });
  }

  /* --------------------------------------------------------------------------
     Back to Top
     -------------------------------------------------------------------------- */
  function initBackToTop() {
    const btn = document.getElementById('backToTop');
    if (!btn) return;
    window.addEventListener('scroll', () => {
      btn.classList.toggle('visible', window.scrollY > 400);
    }, { passive: true });
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* --------------------------------------------------------------------------
     Boot
     -------------------------------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initScrollSpy();
    initPublications();
    initGroup();
    initLightbox();
    initBackToTop();
  });
})();
