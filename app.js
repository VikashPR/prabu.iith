/* ==========================================================================
   Organometallics & Materials Chemistry Lab - Application Script
   ========================================================================== */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js';
import {
  getFirestore,
  collection,
  getDocs,
  doc,
  getDoc,
} from 'https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyDn3TBWWg7z2bOcwqp4Lstm07tvhF_ACtQ',
  authDomain: 'prabu-iith.firebaseapp.com',
  projectId: 'prabu-iith',
  storageBucket: 'prabu-iith.firebasestorage.app',
  messagingSenderId: '137573194833',
  appId: '1:137573194833:web:fbbb85e76708986e01ec70',
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const DATA = window.LAB_DATA || { publications: [], group: [] };

  /* --------------------------------------------------------------------------
     Utilities
     -------------------------------------------------------------------------- */
  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  /* --------------------------------------------------------------------------
     Navigation & Smooth Scroll
     -------------------------------------------------------------------------- */
  function initNavigation() {
    const navCollapseEl = document.getElementById('navMenu');

    function scrollToSection(href) {
      if (!href || href === '#') return;
      const id = href.replace('#', '');
      const el = document.getElementById(id);
      if (!el) return;
      const headerH = document.querySelector('.site-header')?.offsetHeight || 140;
      const top = el.getBoundingClientRect().top + window.scrollY - headerH - 12;
      window.scrollTo({ top, behavior: 'smooth' });
    }

    // Handle all anchor links in navbar & ticker
    document.querySelectorAll('.site-header a[href^="#"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        const href = link.getAttribute('href');
        const isDropdownToggle = link.classList.contains('dropdown-toggle');

        // On mobile (< 992px), let Bootstrap handle dropdown toggle tap
        if (isDropdownToggle && window.innerWidth < 992) {
          return;
        }

        if (href && href.startsWith('#')) {
          e.preventDefault();
          scrollToSection(href);

          // Close mobile collapse if open
          if (navCollapseEl && navCollapseEl.classList.contains('show') && window.bootstrap) {
            const bsCollapse = window.bootstrap.Collapse.getInstance(navCollapseEl);
            if (bsCollapse) bsCollapse.hide();
          }
        }
      });
    });

    // Scroll spy
    const sections = document.querySelectorAll('main .page-section[id]');
    const navLinks = document.querySelectorAll('#navMenu a.nav-link[href^="#"]');
    if ('IntersectionObserver' in window && sections.length) {
      const obs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const id = entry.target.id;
            navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${id}`));
          });
        },
        { rootMargin: '-20% 0px -70% 0px' }
      );
      sections.forEach((s) => obs.observe(s));
    }
  }

  /* --------------------------------------------------------------------------
     Publications Explorer (Simple "Show More" Pagination)
     -------------------------------------------------------------------------- */
  let pubsRef = [];
  const pubState = {
    query: '',
    type: 'all',
    year: 'all',
    journal: 'all',
    sort: 'newest',
    visibleCount: 25,
  };

  function initPublications(overridePubs) {
    pubsRef = Array.isArray(overridePubs) ? overridePubs : (DATA.publications || []);
    const pubs = pubsRef;
    const listEl = document.getElementById('pubList');
    if (!listEl || !pubs.length) return;

    const searchEl = document.getElementById('pubSearch');
    const typeEl = document.getElementById('pubTypeFilter');
    const yearEl = document.getElementById('pubYearFilter');
    const journalEl = document.getElementById('pubJournalFilter');
    const sortEl = document.getElementById('pubSort');
    const countEl = document.getElementById('pubResultCount');
    const paginEl = document.getElementById('pubPagination');

    // Stats (Total, Articles, Patents)
    const articles = pubs.filter((p) => p.type === 'Journal Article').length;
    const patents = pubs.filter((p) => p.type === 'Patent').length;
    const setEl = (id, v) => {
      const e = document.getElementById(id);
      if (e) e.textContent = v;
    };
    setEl('statTotalPubs', pubs.length);
    setEl('statArticles', articles);
    setEl('statPatents', patents);

    // Populate Year & Journal dropdowns cleanly
    yearEl.innerHTML = '<option value="all">All Years</option>';
    const years = pubs.map((p) => p.year).filter(Boolean);
    [...new Set(years)]
      .sort((a, b) => b - a)
      .forEach((y) => {
        yearEl.appendChild(Object.assign(document.createElement('option'), { value: y, textContent: y }));
      });
    journalEl.innerHTML = '<option value="all">All Journals</option>';
    [...new Set(pubs.map((p) => p.journal).filter(Boolean))]
      .sort()
      .forEach((j) => {
        journalEl.appendChild(Object.assign(document.createElement('option'), { value: j, textContent: j }));
      });

    const PAGE_STEP = 25;
    const state = pubState;

    function getFiltered() {
      const q = state.query.trim().toLowerCase();
      return pubsRef
        .filter((p) => {
          if (state.type !== 'all' && p.type !== state.type) return false;
          if (state.year !== 'all' && String(p.year || '') !== state.year) return false;
          if (state.journal !== 'all' && p.journal !== state.journal) return false;
          if (q && !p.fullText.toLowerCase().includes(q) && !String(p.id).includes(q)) return false;
          return true;
        })
        .sort((a, b) => {
          if (state.sort === 'newest') return (b.year || 0) - (a.year || 0) || b.id - a.id;
          if (state.sort === 'oldest') return (a.year || 9999) - (b.year || 9999) || a.id - b.id;
          if (state.sort === 'id-desc') return b.id - a.id;
          return a.id - b.id;
        });
    }

    function render() {
      const filtered = getFiltered();
      const total = filtered.length;
      const slice = filtered.slice(0, state.visibleCount);

      if (countEl) {
        countEl.textContent = `Showing ${slice.length} of ${total} matching entries (${pubsRef.length} total)`;
      }

      if (!slice.length) {
        listEl.innerHTML = '<p class="text-muted py-3">No publications or patents match your current filters.</p>';
        paginEl.innerHTML = '';
        return;
      }

      listEl.innerHTML = slice
        .map((p) => {
          const isPatent = p.type === 'Patent';
          const typeBadge = isPatent
            ? `<span class="badge bg-warning text-dark"><i class="bi bi-patch-check-fill me-1"></i>Patent</span>`
            : `<span class="badge bg-primary"><i class="bi bi-file-earmark-text-fill me-1"></i>Journal Article</span>`;
          const yearBadge = p.year
            ? `<span class="badge bg-secondary"><i class="bi bi-calendar me-1"></i>${p.year}</span>`
            : '';
          const jrnlBadge =
            p.journal && !isPatent
              ? `<span class="badge bg-light text-dark border"><i class="bi bi-journals me-1"></i>${esc(p.journal)}</span>`
              : '';
          const venueHtml = p.venue ? ` <span class="pub-venue"> — ${esc(p.venue)}</span>` : '';
          const scholarUrl = `https://scholar.google.com/scholar?q=${encodeURIComponent(p.fullText.slice(0, 180))}`;

          return `
          <article class="pub-card${isPatent ? ' is-patent' : ''}">
            <div class="pub-num" title="Entry #${p.id}">${p.id}</div>
            <div>
              <div class="pub-body">${p.bodyHtml}${venueHtml}</div>
              <div class="pub-meta-row">
                ${typeBadge}
                ${yearBadge}
                ${jrnlBadge}
                <div class="pub-actions">
                  <button type="button" class="btn btn-sm btn-outline-primary copy-cite-btn" data-id="${p.id}">
                    <i class="bi bi-clipboard me-1"></i>Copy
                  </button>
                  <a class="btn btn-sm btn-outline-secondary" href="${scholarUrl}" target="_blank" rel="noopener noreferrer">
                    <i class="bi bi-box-arrow-up-right me-1"></i>Scholar
                  </a>
                </div>
              </div>
            </div>
          </article>`;
        })
        .join('');

      // Simple "Show More" Pagination
      if (slice.length < total) {
        const remaining = total - slice.length;
        paginEl.innerHTML = `
          <button type="button" class="btn btn-outline-primary px-4" id="pubShowMoreBtn">
            <i class="bi bi-plus-circle me-2"></i>Show More (${remaining} remaining)
          </button>`;
        document.getElementById('pubShowMoreBtn').addEventListener('click', () => {
          state.visibleCount += PAGE_STEP;
          render();
        });
      } else {
        paginEl.innerHTML = '';
      }
    }

    if (!listEl.dataset.bound) {
      listEl.dataset.bound = '1';
      if (searchEl) searchEl.addEventListener('input', (e) => { state.query = e.target.value; state.visibleCount = PAGE_STEP; render(); });
      if (typeEl) typeEl.addEventListener('change', (e) => { state.type = e.target.value; state.visibleCount = PAGE_STEP; render(); });
      if (yearEl) yearEl.addEventListener('change', (e) => { state.year = e.target.value; state.visibleCount = PAGE_STEP; render(); });
      if (journalEl) journalEl.addEventListener('change', (e) => { state.journal = e.target.value; state.visibleCount = PAGE_STEP; render(); });
      if (sortEl) sortEl.addEventListener('change', (e) => { state.sort = e.target.value; state.visibleCount = PAGE_STEP; render(); });

      listEl.addEventListener('click', async (e) => {
        const btn = e.target.closest('.copy-cite-btn');
        if (!btn) return;
        const pub = pubsRef.find((p) => p.id === Number(btn.dataset.id));
        if (!pub) return;
        try {
          await navigator.clipboard.writeText(pub.fullText);
          showToast('Citation copied to clipboard!');
          btn.innerHTML = '<i class="bi bi-clipboard-check me-1"></i>Copied';
          setTimeout(() => {
            btn.innerHTML = '<i class="bi bi-clipboard me-1"></i>Copy';
          }, 2000);
        } catch {
          showToast('Copy failed — please select text manually.');
        }
      });
    }

    render();
  }

  /* --------------------------------------------------------------------------
     Research Group (Bootstrap Cards)
     -------------------------------------------------------------------------- */
  let groupRef = [];
  let activeGroupCat = 'All';

  const ORCID_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0zM7.369 4.378c.525 0 .947.431.947.947s-.422.947-.947.947a.95.95 0 0 1-.947-.947c0-.525.422-.947.947-.947zm-.722 3.038h1.444v10.041H6.647V7.416zm3.562 0h3.9c3.712 0 5.344 2.653 5.344 5.025 0 2.578-2.016 5.025-5.325 5.025h-3.919V7.416zm1.444 1.303v7.444h2.297c3.272 0 4.022-2.484 4.022-3.722 0-2.016-1.284-3.722-4.097-3.722h-2.222z"/></svg>`;
  const SCHOLAR_SVG = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 24a7 7 0 1 1 0-14 7 7 0 0 1 0 14zm0-24L0 9.5l4.838 3.94A8 8 0 0 1 12 9a8 8 0 0 1 7.162 4.44L24 9.5z"/></svg>`;

  function renderSocialIcon(url, label, cssClass, iconHtml) {
    const clean = (url || '').trim();
    if (clean) {
      return `<a href="${esc(clean)}" target="_blank" rel="noopener noreferrer" class="member-social-btn ${cssClass}" aria-label="${esc(label)}" title="${esc(label)}">${iconHtml}</a>`;
    }
    return `<span class="member-social-btn ${cssClass} member-social-btn--empty" aria-label="${esc(label)} (not yet linked)" title="${esc(label)} (coming soon)">${iconHtml}</span>`;
  }

  function renderMemberCard(m, { isAlumni = false } = {}) {
    const orcidId = (m.orcid || '').trim();
    const orcidUrl = orcidId ? (orcidId.startsWith('http') ? orcidId : `https://orcid.org/${orcidId}`) : '';

    const rows = [
      m.presentPosition ? `<li><i class="bi bi-briefcase-fill text-primary me-2"></i><span><strong>Present:</strong> ${esc(m.presentPosition)}</span></li>` : '',
      m.researchInterest ? `<li><i class="bi bi-flask text-primary me-2"></i><span><strong>Research:</strong> ${esc(m.researchInterest)}</span></li>` : '',
      m.education ? `<li><i class="bi bi-mortarboard text-primary me-2"></i><span><strong>Education:</strong> ${esc(m.education)}</span></li>` : '',
      m.joined ? `<li><i class="bi bi-calendar3 text-primary me-2"></i><span><strong>${isAlumni ? 'Tenure' : 'Joined'}:</strong> ${esc(m.joined)}</span></li>` : '',
      m.coGuide ? `<li><i class="bi bi-person-check text-primary me-2"></i><span><strong>Co-Guide:</strong> ${esc(m.coGuide)}</span></li>` : '',
    ].filter(Boolean).join('');

    return `
      <div class="col-12 col-sm-6 col-lg-4">
        <div class="card member-card h-100 shadow-sm border">
          <div class="card-body d-flex flex-column text-center p-4">
            ${m.photo ? `<img src="${esc(m.photo)}" alt="${esc(m.name)}" class="member-photo zoomable" loading="lazy">` : ''}
            <h4 class="h6 fw-bold mb-1">${esc(m.name)}</h4>
            <div class="mb-2">
              <span class="badge bg-primary">${esc(m.category || (isAlumni ? 'Alumni' : 'Member'))}</span>
              ${m.roleId ? `<div class="member-role-id">${esc(m.roleId)}</div>` : ''}
            </div>
            <div class="member-links mb-3">
              ${renderSocialIcon(m.linkedin, `LinkedIn profile of ${m.name}`, 'member-social--linkedin', '<i class="bi bi-linkedin"></i>')}
              ${renderSocialIcon(orcidUrl, `ORCID profile of ${m.name}`, 'member-social--orcid', ORCID_SVG)}
              ${renderSocialIcon(m.scholar, `Google Scholar profile of ${m.name}`, 'member-social--scholar', SCHOLAR_SVG)}
            </div>
            <ul class="member-details">
              ${rows}
            </ul>
          </div>
        </div>
      </div>`;
  }

  function initGroup(overrideMembers) {
    groupRef = Array.isArray(overrideMembers) ? overrideMembers : (DATA.group || []);
    const members = groupRef;
    const gridEl = document.getElementById('groupGrid');
    const pillsEl = document.getElementById('groupCategoryPills');
    if (!gridEl || !members.length) return;

    const cats = ['All', ...new Set(members.map((m) => m.category))];
    if (!cats.includes(activeGroupCat)) activeGroupCat = 'All';

    function renderPills() {
      pillsEl.innerHTML = cats
        .map((cat) => {
          const count = cat === 'All' ? groupRef.length : groupRef.filter((m) => m.category === cat).length;
          return `<button type="button" class="pill-btn${cat === activeGroupCat ? ' active' : ''}" data-cat="${esc(cat)}">${esc(cat)} (${count})</button>`;
        })
        .join('');
    }

    function renderGrid() {
      const list = activeGroupCat === 'All' ? groupRef : groupRef.filter((m) => m.category === activeGroupCat);
      gridEl.innerHTML = list.map((m) => renderMemberCard(m, { isAlumni: false })).join('');
    }

    if (!pillsEl.dataset.bound) {
      pillsEl.dataset.bound = '1';
      pillsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('.pill-btn');
        if (!btn) return;
        activeGroupCat = btn.dataset.cat;
        renderPills();
        renderGrid();
      });
    }

    renderPills();
    renderGrid();
  }

  /* --------------------------------------------------------------------------
     Lightbox
     -------------------------------------------------------------------------- */
  function initLightbox() {
    const lb = document.getElementById('lightbox');
    const lbImg = document.getElementById('lightboxImg');
    const lbCap = document.getElementById('lightboxCaption');
    const lbClose = document.getElementById('lightboxClose');
    if (!lb || !lbImg) return;

    const close = () => {
      lb.classList.remove('open');
      lb.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    };

    document.addEventListener('click', (e) => {
      if (e.target.tagName === 'IMG' && e.target.classList.contains('zoomable')) {
        lbImg.src = e.target.src;
        lbImg.alt = e.target.alt || '';
        const fig = e.target.closest('figure, .photo-item');
        const capEl = fig?.querySelector('figcaption');
        lbCap.textContent = capEl ? capEl.textContent.trim() : e.target.alt || '';
        lb.classList.add('open');
        lb.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
      }
    });

    lbClose?.addEventListener('click', close);
    lb.addEventListener('click', (e) => {
      if (e.target === lb) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && lb.classList.contains('open')) close();
    });
  }

  /* --------------------------------------------------------------------------
     Back to Top
     -------------------------------------------------------------------------- */
  function initBackToTop() {
    const btn = document.getElementById('backToTop');
    if (!btn) return;
    window.addEventListener('scroll', () => btn.classList.toggle('visible', window.scrollY > 400), { passive: true });
    btn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  /* --------------------------------------------------------------------------
     Firestore Live Sync
     -------------------------------------------------------------------------- */
  async function fetchCollection(name) {
    const snap = await getDocs(collection(db, name));
    return snap.docs.map((d) => d.data());
  }

  async function fetchDoc(col, id) {
    const snap = await getDoc(doc(db, col, id));
    return snap.exists() ? snap.data() : null;
  }

  function renderAnnouncements(items) {
    const track = document.getElementById('tickerTrack');
    if (!track || !Array.isArray(items) || !items.length) return;
    const active = items
      .filter((a) => a.active !== false)
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    if (!active.length) return;

    const htmlItems = active
      .map((a) => {
        const icon = `<i class="bi ${esc(a.icon || 'bi-megaphone-fill')} me-1"></i>`;
        const link = a.linkUrl
          ? ` — <a href="${esc(a.linkUrl)}" class="text-white text-decoration-underline">${esc(a.linkLabel || a.linkUrl)}</a>`
          : '';
        return `<span class="ticker-item">${icon}${esc(a.text)}${link}</span>`;
      })
      .join('<span class="ticker-sep">•</span>');

    track.innerHTML = `${htmlItems}<span class="ticker-sep">•</span>${htmlItems}<span class="ticker-sep">•</span>`;
  }

  function renderHighlights(items) {
    const studentList = document.getElementById('studentAwardsList');
    const researchList = document.getElementById('researchAwardsList');
    if (!Array.isArray(items) || !items.length) return;

    const sorted = [...items].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const studentItems = sorted.filter((h) => h.category === 'Students Award / Fellowship');
    const researchItems = sorted.filter((h) => h.category === 'Research Excellence Awards');

    if (studentList && studentItems.length) {
      studentList.innerHTML = studentItems
        .map((h) => `<li><i class="bi bi-star-fill text-warning me-2"></i>${esc(h.text)}</li>`)
        .join('');
    }

    if (researchList && researchItems.length) {
      researchList.innerHTML = researchItems
        .map((h) => `<li><i class="bi bi-gem text-primary me-2"></i>${esc(h.text)}</li>`)
        .join('');
    }
  }

  function renderOutreach(items) {
    const grid = document.getElementById('outreachCardsGrid');
    const earlier = document.getElementById('earlierOutreachList');
    if (!Array.isArray(items) || !items.length) return;

    const sorted = [...items].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const cards = sorted.filter((o) => o.kind !== 'earlier');
    const earlierItems = sorted.filter((o) => o.kind === 'earlier');

    if (grid && cards.length) {
      grid.innerHTML = cards
        .map((o) => {
          const linkHtml = o.photosLink
            ? ` <a href="${esc(o.photosLink)}" target="_blank" rel="noopener noreferrer">[Photos]</a>`
            : '';
          return `
          <div class="col-12 col-sm-6 col-lg-4">
            <figure class="photo-item">
              <img src="${esc(o.imageUrl)}" alt="${esc(o.caption)}" class="photo-img zoomable" loading="lazy">
              <figcaption>${esc(o.caption)}${linkHtml}</figcaption>
            </figure>
          </div>`;
        })
        .join('');
    }

    if (earlier && earlierItems.length) {
      earlier.innerHTML = earlierItems
        .map((o) => `<li><i class="bi bi-calendar2-check text-primary me-2"></i>${esc(o.caption)}</li>`)
        .join('');
    }
  }

  function renderCourses(items) {
    const currentList = document.getElementById('currentCoursesList');
    const pastList = document.getElementById('pastCoursesList');
    if (!Array.isArray(items) || !items.length) return;

    const sorted = [...items].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const current = sorted.filter((c) => c.status !== 'past');
    const past = sorted.filter((c) => c.status === 'past');

    if (currentList && current.length) {
      currentList.innerHTML = current
        .map((c) => `<li>${esc(c.code)} — ${esc(c.title)}</li>`)
        .join('');
    }

    if (pastList && past.length) {
      pastList.innerHTML = past
        .map((c) => `<li>${esc(c.code)} — ${esc(c.title)}</li>`)
        .join('');
    }
  }

  let alumniRef = [];
  let activeAlumniCat = 'All';
  let alumniVisibleCount = 24;

  function renderAlumni(items) {
    if (Array.isArray(items)) {
      alumniRef = [...items].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    }
    const container = document.getElementById('alumniGrid');
    const pillsEl = document.getElementById('alumniCategoryPills');
    const paginEl = document.getElementById('alumniPagination');
    if (!container) return;

    if (!alumniRef.length) {
      container.innerHTML = '';
      if (pillsEl) pillsEl.innerHTML = '';
      if (paginEl) paginEl.innerHTML = '';
      return;
    }

    const cats = ['All', ...new Set(alumniRef.map((m) => m.category).filter(Boolean))];
    if (!cats.includes(activeAlumniCat)) activeAlumniCat = 'All';

    if (pillsEl) {
      pillsEl.innerHTML = cats
        .map((cat) => {
          const count = cat === 'All' ? alumniRef.length : alumniRef.filter((m) => m.category === cat).length;
          return `<button type="button" class="pill-btn${cat === activeAlumniCat ? ' active' : ''}" data-cat="${esc(cat)}">${esc(cat)} (${count})</button>`;
        })
        .join('');

      if (!pillsEl.dataset.bound) {
        pillsEl.dataset.bound = '1';
        pillsEl.addEventListener('click', (e) => {
          const btn = e.target.closest('.pill-btn');
          if (!btn) return;
          activeAlumniCat = btn.dataset.cat;
          alumniVisibleCount = 24;
          renderAlumni();
        });
      }
    }

    const filtered =
      activeAlumniCat === 'All'
        ? alumniRef
        : alumniRef.filter((m) => m.category === activeAlumniCat);
    const slice = filtered.slice(0, alumniVisibleCount);

    container.innerHTML = slice
      .map((m) => renderMemberCard(m, { isAlumni: true }))
      .join('');

    if (paginEl) {
      if (slice.length < filtered.length) {
        const remaining = filtered.length - slice.length;
        paginEl.innerHTML = `
          <button type="button" class="btn btn-outline-primary px-4" id="alumniShowMoreBtn">
            <i class="bi bi-plus-circle me-2"></i>Show More (${remaining} remaining)
          </button>`;
        document.getElementById('alumniShowMoreBtn').addEventListener('click', () => {
          alumniVisibleCount += 24;
          renderAlumni();
        });
      } else {
        paginEl.innerHTML = '';
      }
    }
  }

  function applyHeroConfig(hero) {
    if (!hero) return;
    const heroImg = document.getElementById('heroGroupImg');
    if (heroImg && hero.heroGroupPhotoUrl) heroImg.src = hero.heroGroupPhotoUrl;

    const resImg = document.getElementById('researchOverviewImg');
    if (resImg && hero.researchOverviewImageUrl) resImg.src = hero.researchOverviewImageUrl;
  }

  function applyFundingsConfig(fundings) {
    if (!fundings) return;
    const countEl = document.getElementById('fundingCountLabel');
    if (countEl && fundings.projectCountLabel) countEl.textContent = fundings.projectCountLabel;

    const leadEl = document.getElementById('fundingLeadText');
    if (leadEl && fundings.leadText) leadEl.textContent = fundings.leadText;

    const imgEl = document.getElementById('fundingImg');
    if (imgEl && fundings.imageUrl) imgEl.src = fundings.imageUrl;

    const agenciesEl = document.getElementById('fundingAgencies');
    if (agenciesEl && Array.isArray(fundings.agencies) && fundings.agencies.length) {
      agenciesEl.innerHTML = fundings.agencies
        .map((a) => `<span class="badge rounded-pill bg-primary fs-6 px-3 py-2">${esc(a)}</span>`)
        .join('');
    }
  }

  function applyPiProfileConfig(pi) {
    if (!pi) return;
    const photoEl = document.getElementById('piPhoto');
    if (photoEl && pi.photoUrl) photoEl.src = pi.photoUrl;

    const nameEl = document.getElementById('piName');
    if (nameEl && pi.name) nameEl.textContent = pi.name;

    const deptEl = document.getElementById('piDept');
    if (deptEl && pi.department) {
      deptEl.innerHTML = `<i class="bi bi-building me-1 text-primary"></i>${esc(pi.department)}`;
    }

    const renderList = (id, arr) => {
      const el = document.getElementById(id);
      if (el && Array.isArray(arr) && arr.length) {
        el.innerHTML = arr.map((item) => `<li>${esc(item)}</li>`).join('');
      }
    };
    renderList('piAcademicList', pi.academicProfile);
    renderList('piPresentExpList', pi.presentExperience);
    renderList('piPastExpList', pi.pastExperience);
    renderList('piAwardsList', pi.awards);

    const scopusEl = document.getElementById('piScopus');
    if (scopusEl && pi.scopusId) {
      scopusEl.innerHTML = `<i class="bi bi-fingerprint text-primary me-1"></i><strong>Scopus:</strong> ${esc(pi.scopusId)}`;
    }
    const orcidEl = document.getElementById('piOrcidLink');
    if (orcidEl && pi.orcidId) {
      orcidEl.href = `https://orcid.org/${pi.orcidId}`;
      orcidEl.textContent = pi.orcidId;
    }
  }

  function applyContactConfig(contact) {
    if (!contact) return;
    const setText = (id, val) => {
      const el = document.getElementById(id);
      if (el && val) el.textContent = val;
    };
    setText('contactPiName', contact.piName);
    setText('contactSubtitle', contact.subtitle);
    setText('contactAddress', contact.address);
    setText('contactPhone', contact.phone);
    setText('contactRecruitmentNote', contact.recruitmentNote);

    const emailEl = document.getElementById('contactEmail');
    if (emailEl && contact.email) {
      emailEl.href = `mailto:${contact.email}`;
      emailEl.textContent = contact.email.replace('@', '[at]');
    }

    const piIn = document.getElementById('contactPiLinkedin');
    if (piIn && contact.piLinkedin) {
      piIn.href = contact.piLinkedin;
      piIn.textContent = contact.piLinkedin.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    }

    const labIn = document.getElementById('contactLabLinkedin');
    if (labIn && contact.labLinkedin) {
      labIn.href = contact.labLinkedin;
      labIn.textContent = contact.labLinkedin.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    }
  }

  function applyGroupMembers(groupMembers) {
    if (!Array.isArray(groupMembers) || !groupMembers.length) return;
    const currentMembers = groupMembers
      .filter((m) => m.status !== 'alumni')
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const alumniMembers = groupMembers
      .filter((m) => m.status === 'alumni')
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    initGroup(currentMembers);
    renderAlumni(alumniMembers);
  }

  function applyPublications(publications) {
    if (Array.isArray(publications) && publications.length) {
      initPublications(publications);
    }
  }

  async function syncFromFirestore() {
    const tasks = [
      fetchDoc('siteConfig', 'hero').then(applyHeroConfig),
      fetchCollection('announcements').then(renderAnnouncements),
      fetchDoc('siteConfig', 'fundings').then(applyFundingsConfig),
      fetchDoc('siteConfig', 'piProfile').then(applyPiProfileConfig),
      fetchDoc('siteConfig', 'contact').then(applyContactConfig),
      fetchCollection('highlights').then(renderHighlights),
      fetchCollection('outreach').then(renderOutreach),
      fetchCollection('courses').then(renderCourses),
      fetchCollection('groupMembers').then(applyGroupMembers),
      fetchCollection('publications').then(applyPublications),
    ];
    await Promise.allSettled(tasks);
  }

  /* --------------------------------------------------------------------------
     Boot
     -------------------------------------------------------------------------- */
  function boot() {
    initNavigation();
    initPublications();
    initGroup();
    initLightbox();
    initBackToTop();
    syncFromFirestore();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
