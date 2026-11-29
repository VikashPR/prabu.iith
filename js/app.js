/* ==========================================================================
   Organometallics & Materials Chemistry Lab - Application Script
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
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
  }

  /* --------------------------------------------------------------------------
     Theme (Light / Dark)
     -------------------------------------------------------------------------- */
  function initTheme() {
    const toggle = document.getElementById('themeToggle');
    const saved = localStorage.getItem('omc_theme');
    if (saved === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      if (toggle) toggle.textContent = '☀️';
    }

    if (!toggle) return;
    toggle.addEventListener('click', () => {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('omc_theme', 'light');
        toggle.textContent = '🌙';
      } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('omc_theme', 'dark');
        toggle.textContent = '☀️';
      }
    });
  }

  /* --------------------------------------------------------------------------
     Navigation, Mobile Drawer & Scroll Spy
     -------------------------------------------------------------------------- */
  function initNavigation() {
    const menuBtn = document.getElementById('mobileMenuToggle');
    const navMenu = document.getElementById('navMenu');

    if (menuBtn && navMenu) {
      menuBtn.addEventListener('click', () => {
        const isOpen = navMenu.classList.toggle('mobile-open');
        menuBtn.setAttribute('aria-expanded', String(isOpen));
      });

      // Close mobile menu when clicking a leaf nav link
      navMenu.querySelectorAll('a.nav-link').forEach((link) => {
        link.addEventListener('click', (e) => {
          const parentItem = link.closest('.nav-item');
          const hasDropdown = parentItem && parentItem.querySelector('.dropdown-menu') && link.parentElement === parentItem;
          if (window.innerWidth <= 960 && hasDropdown) {
            e.preventDefault();
            parentItem.classList.toggle('open');
            return;
          }
          navMenu.classList.remove('mobile-open');
          menuBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }

    // Active section highlight via IntersectionObserver
    const sections = document.querySelectorAll('main .page-section[id]');
    const navLinks = document.querySelectorAll('#navMenu a.nav-link[href^="#"]');
    if ('IntersectionObserver' in window && sections.length) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const id = entry.target.id;
            navLinks.forEach((a) => {
              a.classList.toggle('active', a.getAttribute('href') === `#${id}`);
            });
          });
        },
        { rootMargin: '-25% 0px -65% 0px' }
      );
      sections.forEach((sec) => observer.observe(sec));
    }
  }

  /* --------------------------------------------------------------------------
     Publications Explorer
     -------------------------------------------------------------------------- */
  function initPublications() {
    const pubs = DATA.publications || [];
    const listEl = document.getElementById('pubList');
    if (!listEl || !pubs.length) return;

    const searchEl = document.getElementById('pubSearch');
    const typeEl = document.getElementById('pubTypeFilter');
    const yearEl = document.getElementById('pubYearFilter');
    const journalEl = document.getElementById('pubJournalFilter');
    const sortEl = document.getElementById('pubSort');
    const resetEl = document.getElementById('pubResetBtn');
    const exportEl = document.getElementById('pubExportBtn');
    const countEl = document.getElementById('pubResultCount');
    const paginationEl = document.getElementById('pubPagination');

    // Populate stats
    const articlesCount = pubs.filter((p) => p.type === 'Journal Article').length;
    const patentsCount = pubs.filter((p) => p.type === 'Patent').length;
    const years = pubs.map((p) => p.year).filter(Boolean);
    const minYear = years.length ? Math.min(...years) : '';
    const maxYear = years.length ? Math.max(...years) : '';

    const statTotal = document.getElementById('statTotalPubs');
    const statArticles = document.getElementById('statArticles');
    const statPatents = document.getElementById('statPatents');
    const statYears = document.getElementById('statYearSpan');
    if (statTotal) statTotal.textContent = pubs.length;
    if (statArticles) statArticles.textContent = articlesCount;
    if (statPatents) statPatents.textContent = patentsCount;
    if (statYears && minYear && maxYear) statYears.textContent = `${minYear}–${maxYear}`;

    // Populate Year dropdown
    const uniqueYears = [...new Set(years)].sort((a, b) => b - a);
    uniqueYears.forEach((y) => {
      const opt = document.createElement('option');
      opt.value = String(y);
      opt.textContent = String(y);
      yearEl.appendChild(opt);
    });

    // Populate Journal dropdown (top journals alphabetically)
    const uniqueJournals = [...new Set(pubs.map((p) => p.journal).filter(Boolean))].sort((a, b) =>
      a.localeCompare(b)
    );
    uniqueJournals.forEach((j) => {
      const opt = document.createElement('option');
      opt.value = j;
      opt.textContent = j;
      journalEl.appendChild(opt);
    });

    const state = {
      query: '',
      type: 'all',
      year: 'all',
      journal: 'all',
      sort: 'newest',
      page: 1,
      pageSize: 25,
      showAll: false,
    };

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
        if (state.sort === 'newest') return (b.year || 0) - (a.year || 0) || b.id - a.id;
        if (state.sort === 'oldest') return (a.year || 9999) - (b.year || 9999) || a.id - b.id;
        if (state.sort === 'id-desc') return b.id - a.id;
        return a.id - b.id;
      });
      return filtered;
    }

    function render() {
      const filtered = getFiltered();
      const total = filtered.length;
      const totalPages = state.showAll ? 1 : Math.max(1, Math.ceil(total / state.pageSize));
      if (state.page > totalPages) state.page = totalPages;

      const start = state.showAll ? 0 : (state.page - 1) * state.pageSize;
      const slice = state.showAll ? filtered : filtered.slice(start, start + state.pageSize);

      if (countEl) {
        countEl.textContent = `Showing ${slice.length} of ${total} matching entries (${pubs.length} total)`;
      }

      if (!slice.length) {
        listEl.innerHTML = '<p class="section-lead">No publications or patents match your current filters.</p>';
        paginationEl.innerHTML = '';
        return;
      }

      listEl.innerHTML = slice
        .map((p) => {
          const isPatent = p.type === 'Patent';
          const badgeClass = isPatent ? 'badge badge-patent' : 'badge';
          const venueHtml = p.venue ? ` <span class="pub-venue">${escapeHtml(p.venue)}</span>` : '';
          const scholarUrl = `https://scholar.google.com/scholar?q=${encodeURIComponent(p.fullText.slice(0, 180))}`;
          return `
            <article class="pub-card ${isPatent ? 'is-patent' : ''}">
              <div class="pub-num" title="Entry #${p.id}">${p.id}</div>
              <div>
                <div class="pub-body">${p.bodyHtml}${venueHtml}</div>
                <div class="pub-meta-row">
                  <span class="${badgeClass}">${escapeHtml(p.type)}</span>
                  ${p.year ? `<span class="badge">${p.year}</span>` : ''}
                  ${p.journal && !isPatent ? `<span class="badge">${escapeHtml(p.journal)}</span>` : ''}
                  <div class="pub-actions">
                    <button type="button" class="btn btn-xs copy-cite-btn" data-id="${p.id}">Copy Citation</button>
                    <a class="btn btn-xs" href="${scholarUrl}" target="_blank" rel="noopener noreferrer">Scholar ↗</a>
                  </div>
                </div>
              </div>
            </article>
          `;
        })
        .join('');

      // Pagination controls
      if (total <= state.pageSize) {
        paginationEl.innerHTML = '';
      } else {
        paginationEl.innerHTML = `
          ${!state.showAll ? `<button type="button" class="btn" id="pubPrevBtn" ${state.page <= 1 ? 'disabled' : ''}>← Prev</button>` : ''}
          ${!state.showAll ? `<span>Page ${state.page} of ${totalPages}</span>` : ''}
          ${!state.showAll ? `<button type="button" class="btn" id="pubNextBtn" ${state.page >= totalPages ? 'disabled' : ''}>Next →</button>` : ''}
          <button type="button" class="btn btn-primary" id="pubToggleAllBtn">${state.showAll ? 'Show 25 per page' : `Show All (${total})`}</button>
        `;

        const prevBtn = document.getElementById('pubPrevBtn');
        const nextBtn = document.getElementById('pubNextBtn');
        const toggleBtn = document.getElementById('pubToggleAllBtn');
        if (prevBtn) prevBtn.addEventListener('click', () => { state.page--; render(); });
        if (nextBtn) nextBtn.addEventListener('click', () => { state.page++; render(); });
        if (toggleBtn) toggleBtn.addEventListener('click', () => { state.showAll = !state.showAll; state.page = 1; render(); });
      }
    }

    // Event listeners
    searchEl.addEventListener('input', (e) => { state.query = e.target.value; state.page = 1; render(); });
    typeEl.addEventListener('change', (e) => { state.type = e.target.value; state.page = 1; render(); });
    yearEl.addEventListener('change', (e) => { state.year = e.target.value; state.page = 1; render(); });
    journalEl.addEventListener('change', (e) => { state.journal = e.target.value; state.page = 1; render(); });
    sortEl.addEventListener('change', (e) => { state.sort = e.target.value; state.page = 1; render(); });

    resetEl.addEventListener('click', () => {
      state.query = '';
      state.type = 'all';
      state.year = 'all';
      state.journal = 'all';
      state.sort = 'newest';
      state.page = 1;
      state.showAll = false;
      searchEl.value = '';
      typeEl.value = 'all';
      yearEl.value = 'all';
      journalEl.value = 'all';
      sortEl.value = 'newest';
      render();
    });

    exportEl.addEventListener('click', () => {
      const filtered = getFiltered();
      const text = filtered.map((p) => `[${p.id}] (${p.type}${p.year ? ', ' + p.year : ''}) ${p.fullText}`).join('\n\n');
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'omc-lab-publications.txt';
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Exported ${filtered.length} entries`);
    });

    listEl.addEventListener('click', async (e) => {
      const btn = e.target.closest('.copy-cite-btn');
      if (!btn) return;
      const id = Number(btn.dataset.id);
      const pub = pubs.find((p) => p.id === id);
      if (!pub) return;
      try {
        await navigator.clipboard.writeText(pub.fullText);
        showToast('Citation copied to clipboard!');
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
    const gridEl = document.getElementById('groupGrid');
    const pillsEl = document.getElementById('groupCategoryPills');
    if (!gridEl || !members.length) return;

    const categories = ['All', ...new Set(members.map((m) => m.category))];
    let activeCat = 'All';

    function renderPills() {
      pillsEl.innerHTML = categories
        .map((cat) => {
          const count = cat === 'All' ? members.length : members.filter((m) => m.category === cat).length;
          return `<button type="button" class="pill-btn ${cat === activeCat ? 'active' : ''}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)} (${count})</button>`;
        })
        .join('');
    }

    function renderGrid() {
      const filtered = activeCat === 'All' ? members : members.filter((m) => m.category === activeCat);
      gridEl.innerHTML = filtered
        .map(
          (m) => `
          <article class="member-card">
            <img src="${escapeHtml(m.photo)}" alt="${escapeHtml(m.name)}" class="member-photo zoomable" loading="lazy">
            <h4 class="member-name">${escapeHtml(m.name)}</h4>
            <span class="badge member-role-badge">${escapeHtml(m.category)}</span>
            <ul class="member-details">
              ${m.details.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
            </ul>
          </article>
        `
        )
        .join('');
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
     Lightbox & Back-to-Top
     -------------------------------------------------------------------------- */
  function initLightbox() {
    const lightbox = document.getElementById('lightbox');
    const lbImg = document.getElementById('lightboxImg');
    const lbCaption = document.getElementById('lightboxCaption');
    const lbClose = document.getElementById('lightboxClose');
    if (!lightbox || !lbImg) return;

    function close() {
      lightbox.classList.remove('open');
      lightbox.setAttribute('aria-hidden', 'true');
    }

    document.addEventListener('click', (e) => {
      const target = e.target;
      if (target.tagName === 'IMG' && target.classList.contains('zoomable')) {
        lbImg.src = target.src;
        lbImg.alt = target.alt || '';
        const fig = target.closest('figure, .outreach-card');
        const capEl = fig ? fig.querySelector('figcaption, .outreach-caption') : null;
        lbCaption.textContent = capEl ? capEl.textContent.trim() : target.alt || '';
        lightbox.classList.add('open');
        lightbox.setAttribute('aria-hidden', 'false');
      }
    });

    lbClose.addEventListener('click', close);
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && lightbox.classList.contains('open')) close();
    });
  }

  function initBackToTop() {
    const btn = document.getElementById('backToTop');
    if (!btn) return;
    window.addEventListener(
      'scroll',
      () => {
        btn.classList.toggle('visible', window.scrollY > 400);
      },
      { passive: true }
    );
    btn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* --------------------------------------------------------------------------
     Boot
     -------------------------------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initNavigation();
    initPublications();
    initGroup();
    initLightbox();
    initBackToTop();
  });
})();
