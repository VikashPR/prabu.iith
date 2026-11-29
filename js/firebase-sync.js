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

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

function renderAlumni(members) {
  const container = document.getElementById('alumniGrid');
  if (!container || !Array.isArray(members)) return;
  const alumni = members
    .filter((m) => m.status === 'alumni')
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  if (!alumni.length) {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = alumni
    .map((m) => {
      const rows = [
        m.researchInterest ? `<li><i class="bi bi-flask text-primary me-2"></i><span><strong>Research:</strong> ${esc(m.researchInterest)}</span></li>` : '',
        m.education ? `<li><i class="bi bi-mortarboard text-primary me-2"></i><span><strong>Education:</strong> ${esc(m.education)}</span></li>` : '',
        m.joined ? `<li><i class="bi bi-calendar3 text-primary me-2"></i><span><strong>Joined:</strong> ${esc(m.joined)}</span></li>` : '',
        m.coGuide ? `<li><i class="bi bi-person-check text-primary me-2"></i><span><strong>Co-Guide:</strong> ${esc(m.coGuide)}</span></li>` : '',
      ].filter(Boolean).join('');

      return `
      <div class="col-12 col-sm-6 col-lg-4">
        <div class="card member-card h-100 shadow-sm border">
          <div class="card-body d-flex flex-column text-center p-4">
            ${m.photo ? `<img src="${esc(m.photo)}" alt="${esc(m.name)}" class="member-photo zoomable" loading="lazy">` : ''}
            <h4 class="h6 fw-bold mb-1">${esc(m.name)}</h4>
            <div class="mb-2">
              <span class="badge bg-secondary">${esc(m.category || 'Alumni')}</span>
              ${m.roleId ? `<div class="member-role-id">${esc(m.roleId)}</div>` : ''}
            </div>
            <ul class="member-details">${rows}</ul>
          </div>
        </div>
      </div>`;
    })
    .join('');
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
  if (typeof window.renderGroup === 'function') {
    window.renderGroup(currentMembers);
  }
  renderAlumni(groupMembers);
}

function applyPublications(publications) {
  if (Array.isArray(publications) && publications.length && typeof window.renderPublications === 'function') {
    window.renderPublications(publications);
  }
}

async function syncFromFirestore() {
  // Progressive parallel fetch from Firestore (renders each section as soon as it resolves)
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

syncFromFirestore();
