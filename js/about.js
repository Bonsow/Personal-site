// ---------------------------------------------------------------
// Where I've been — built from js/data/jobs.json
// Each job: company, role, start, end, and an optional logo path.
// ---------------------------------------------------------------
async function renderJobs() {
  const list = document.getElementById('jobs');
  if (!list) return;

  let jobs = [];
  try {
    const response = await fetch('js/data/jobs.json');
    if (!response.ok) throw new Error(`jobs.json: ${response.status}`);
    jobs = (await response.json()).jobs || [];
  } catch (err) {
    console.error('Could not load js/data/jobs.json', err);
    return;
  }

  list.replaceChildren(
    ...jobs.map((job) => {
      const item = document.createElement('li');
      item.className = 'job';

      // Logo image, or the placeholder box until there is one
      let logo;
      if (job.logo) {
        logo = document.createElement('img');
        logo.className = 'job__logo';
        logo.src = job.logo;
        logo.alt = '';
        logo.loading = 'lazy';
      } else {
        logo = document.createElement('div');
        logo.className = 'job__logo placeholder';
      }
      logo.setAttribute('aria-hidden', 'true');

      const text = document.createElement('div');
      const company = document.createElement('h2');
      company.className = 'job__company';
      company.textContent = job.company || '';
      const role = document.createElement('p');
      role.className = 'job__role';
      role.textContent = job.role || '';
      const dates = document.createElement('p');
      dates.className = 'label job__dates';
      dates.textContent = [job.start, job.end].filter(Boolean).join(' - ');
      text.append(company, role, dates);

      item.append(logo, text);
      return item;
    })
  );
}

renderJobs();

// ---------------------------------------------------------------
// My skills — built from js/data/skills.json
// Clicking a logo grows it and types its name into the section heading;
// clicking it again types "My skills" back.
// ---------------------------------------------------------------
const SKILLS_TITLE = 'My skills';
const SKILL_TYPE_SPEED = 45;       // ms per letter typed
const SKILL_GROW_PERCENT = 45;     // % the clicked logo grows (25 = 1.25× its size)
const PHONE_MAX_WIDTH = 600;       // matches $bp-mobile in the SCSS
const SKILL_GROW_DURATION = 600;   // ms for the elastic-out grow / shrink

async function renderSkills() {
  const list = document.getElementById('skills');
  const title = document.getElementById('skills-title');
  const status = document.getElementById('skills-status');
  if (!list) return;

  let skills = [];
  try {
    const response = await fetch('js/data/skills.json');
    if (!response.ok) throw new Error(`skills.json: ${response.status}`);
    skills = (await response.json()).skills || [];
  } catch (err) {
    console.error('Could not load js/data/skills.json', err);
    return;
  }

  // How much bigger the clicked logo's share of its row must be so it ends up
  // SKILL_GROW_PERCENT bigger, with the rest of the row shrinking to fit.
  // (n logos in the row, grow factor p: share = p(n − 1) / (n − p))
  const growShare = (n) => {
    const p = 1 + SKILL_GROW_PERCENT / 100;
    return n > 1 ? (p * (n - 1)) / (n - p) : 1;
  };
  list.style.setProperty('--skill-flex', growShare(skills.length)); // desktop: one row
  list.style.setProperty('--skill-flex-mobile', growShare(Math.min(4, skills.length))); // phones: 4 per row
  list.style.setProperty('--skill-grow-duration', `${SKILL_GROW_DURATION}ms`);

  // Every row is always as tall as a grown logo, so selecting one never
  // pushes the sections below around. Re-measured when the width changes.
  const isPhone = window.matchMedia(`(max-width: ${PHONE_MAX_WIDTH}px)`);
  const setRowHeight = () => {
    const perRow = isPhone.matches ? Math.min(4, skills.length) : skills.length;
    const gap = parseFloat(getComputedStyle(list).columnGap) || 0;
    const logo = (list.clientWidth - gap * (perRow - 1)) / perRow;
    list.style.setProperty('--skill-row-height', `${Math.ceil(logo * (1 + SKILL_GROW_PERCENT / 100))}px`);
  };
  new ResizeObserver(setRowHeight).observe(list);
  isPhone.addEventListener('change', setRowHeight);
  setRowHeight();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let typing = 0; // bumps on every click, so an older animation stops

  // Erase the heading, then type the new text letter by letter
  const typeTitle = async (text) => {
    if (!title) return;
    const run = ++typing;
    if (status) status.textContent = text; // screen readers hear it once
    if (reduced) {
      title.textContent = text;
      return;
    }
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    // Clear it instantly, to an invisible character (never truly empty) so
    // the heading keeps its height and nothing below it jumps
    title.textContent = '\u200b';
    for (let i = 1; i <= text.length; i++) {
      if (run !== typing) return;
      title.textContent = text.slice(0, i);
      await wait(SKILL_TYPE_SPEED);
    }
  };

  let selected = null;
  const items = [];

  // Select a logo (or null to clear): grows it, shrinks the rest, retypes the heading
  const select = (item, name) => {
    if (selected) {
      selected.classList.remove('is-selected');
      selected.querySelector('.skill').setAttribute('aria-pressed', 'false');
    }
    selected = item;
    if (selected) {
      selected.classList.add('is-selected');
      selected.querySelector('.skill').setAttribute('aria-pressed', 'true');
    }
    typeTitle(selected ? name : SKILLS_TITLE);
  };

  // Clicking anywhere outside the logos puts everything back
  document.addEventListener('click', (e) => {
    if (selected && !e.target.closest('.skill')) select(null);
  });
  skills.forEach((skill, index) => {
      const item = document.createElement('li');
      item.className = 'skills__item';
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'skill';
      button.setAttribute('aria-label', skill.name || '');
      button.setAttribute('aria-pressed', 'false');

      const icon = document.createElement('img');
      icon.className = `skill__icon${skill.rounded ? ' skill__icon--rounded' : ''}`;
      icon.src = skill.icon || '';
      icon.alt = '';
      icon.loading = 'lazy';
      button.append(icon);

      button.addEventListener('click', () => select(selected === item ? null : item, skill.name));

      item.append(button);
      items.push(item);

      // Phones: start a new row after every 4th logo
      if ((index + 1) % 4 === 0 && index < skills.length - 1) {
        const lineBreak = document.createElement('li');
        lineBreak.className = 'skills__break';
        lineBreak.setAttribute('aria-hidden', 'true');
        items.push(lineBreak);
      }
  });
  list.replaceChildren(...items);
}

renderSkills();

// ---------------------------------------------------------------
// Geometry Dash levels — built from js/data/gd-levels.js
// ---------------------------------------------------------------
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
}

const VIDEO_TYPES = { webm: 'video/webm', mp4: 'video/mp4', mov: 'video/quicktime' };

// Builds a <video>, <img> or placeholder depending on the file(s) given
function previewHtml(level) {
  const files = [].concat(level.preview || []).filter(Boolean);
  if (!files.length) return '<div class="placeholder level__preview">Animated Preview</div>';

  const ext = (file) => file.split('.').pop().toLowerCase();
  const videos = files.filter((f) => VIDEO_TYPES[ext(f)]);

  if (videos.length) {
    // Muted + playsinline so browsers allow autoplay. preload="none": nothing
    // downloads until the card is opened (see setOpen below).
    const sources = videos
      .map((f) => `<source src="${escapeHtml(f)}" type="${VIDEO_TYPES[ext(f)]}" />`)
      .join('');
    return `<video class="level__preview" muted loop playsinline preload="none" tabindex="0" aria-label="${escapeHtml(level.name)} preview, click to pause or play">${sources}</video>`;
  }

  return `<img class="level__preview" src="${escapeHtml(files[0])}" alt="${escapeHtml(level.name)} preview" loading="lazy" />`;
}

function renderGdLevels() {
  const list = document.getElementById('gd-levels');
  if (!list || typeof GD_LEVELS === 'undefined') return;

  list.innerHTML = GD_LEVELS.map((level) => {
    const preview = previewHtml(level);
    const downloads = Number(level.downloads).toLocaleString('en-US');

    return `
      <li class="level">
        ${preview}
        <div>
          <h2>${escapeHtml(level.name)}</h2>
          <ul class="bullets label">
            <li>GDDL enjoyment: ${escapeHtml(level.enjoyment)}/10</li>
            <li>${escapeHtml(downloads)} downloads</li>
            <li>Difficulty rank: #${escapeHtml(level.rank)}</li>
          </ul>
        </div>
      </li>`;
  }).join('');
}

renderGdLevels();

// ---------------------------------------------------------------
// When a card opens, smooth-scroll so its top sits just below the nav.
// ---------------------------------------------------------------
const CARD_SCROLL_GAP = 20;        // space between the nav and the card (px)
const CARD_SCROLL_DURATION = 2;  // seconds the scroll takes: lower = faster, higher = slower

function scrollCardIntoView(card) {
  if (typeof lenis === 'undefined') return;

  const navPill = document.querySelector('.nav__pill');
  const navBottom = navPill ? navPill.getBoundingClientRect().bottom : 0;
  const offset = -(navBottom + CARD_SCROLL_GAP);

  lenis.scrollTo(card, { offset, duration: CARD_SCROLL_DURATION });

  // Cards near the bottom of the page may not have enough room to reach the
  // top until they've finished expanding, so try again once they have.
  const details = card.querySelector('.fun-card__details');
  details?.addEventListener(
    'transitionend',
    () => {
      lenis.resize();
      lenis.scrollTo(card, { offset, duration: CARD_SCROLL_DURATION });
    },
    { once: true }
  );
}

// Expandable "What I make for fun" cards.
// - Closed: clicking anywhere on the card opens it.
// - Open: clicking the top row (icon, title, ×) closes it; the content below doesn't.
// Each card works on its own, so both can be open at once.
document.querySelectorAll('.fun-card').forEach((card) => {
  const header = card.querySelector('.fun-card__header');
  const button = card.querySelector('.fun-card__toggle');
  const details = button && document.getElementById(button.getAttribute('aria-controls'));
  if (!header || !button || !details) return;

  function setOpen(open) {
    card.classList.toggle('is-open', open);
    button.setAttribute('aria-expanded', String(open));
    details.inert = !open; // closed content can't be tabbed into

    if (open) {
      buildMediaIn(details); // first open: create sliders/slideshows (starts their downloads)
      scrollCardIntoView(card);
    }

    // Play preview videos only while the card is open
    // (videos the visitor paused themselves stay paused)
    details.querySelectorAll('video').forEach((video) => {
      if (open && !video.dataset.userPaused) {
        video.play().catch(() => {}); // ignore if the browser blocks it
      } else {
        video.pause();
      }
    });
  }

  card.addEventListener('click', (e) => {
    const isOpen = card.classList.contains('is-open');
    if (!isOpen) {
      setOpen(true);
    } else if (header.contains(e.target)) {
      setOpen(false);
    }
  });
});

// ---------------------------------------------------------------
// Click (or Enter/Space) on a preview video to pause / play it
// ---------------------------------------------------------------
function toggleVideo(video) {
  if (video.paused) {
    delete video.dataset.userPaused;
    video.play().catch(() => {});
  } else {
    video.dataset.userPaused = 'true';
    video.pause();
  }
}

document.querySelectorAll('video.level__preview').forEach((video) => {
  // Dim the video only when the visitor paused it
  video.addEventListener('play', () => video.classList.remove('is-paused'));
  video.addEventListener('pause', () => video.classList.toggle('is-paused', !!video.dataset.userPaused));

  video.addEventListener('click', () => toggleVideo(video));
  video.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleVideo(video);
    }
  });
});

// ---------------------------------------------------------------
// Media spots: before/after sliders and slideshows (same ones the case
// studies use, from js/project-render.js).
//   Before/after: data-before-after + data-before / data-after image paths
//                 (and optional data-before-alt / data-after-alt / data-caption)
//   Slideshow:    data-slideshow + data-images="a.webp, b.webp, …"
//                 and optional data-alts="Alt A | Alt B | …" in the same order
//
// Spots inside a closed fun card aren't built until the card is first
// opened, so their images don't download for visitors who never open it.
// ---------------------------------------------------------------
function buildMediaSpot(spot) {
  if (typeof BLOCKS === 'undefined') return;
  const d = spot.dataset;

  if ('beforeAfter' in d) {
    spot.replaceWith(
      BLOCKS.beforeAfter({
        before: { src: d.before, alt: d.beforeAlt },
        after: { src: d.after, alt: d.afterAlt },
        caption: d.caption,
      })
    );
  } else if ('slideshow' in d) {
    const srcs = (d.images || '').split(',').map((src) => src.trim()).filter(Boolean);
    const alts = (d.alts || '').split('|').map((alt) => alt.trim());
    spot.replaceWith(BLOCKS.slideshow({ images: srcs.map((src, i) => ({ src, alt: alts[i] || '' })) }));
  }
}

// Build every media spot inside `root` (used when a fun card opens)
function buildMediaIn(root) {
  root.querySelectorAll('[data-before-after], [data-slideshow]').forEach(buildMediaSpot);
}

// Spots that aren't inside a fun card's hidden content are built right away
document.querySelectorAll('[data-before-after], [data-slideshow]').forEach((spot) => {
  if (!spot.closest('.fun-card__details')) buildMediaSpot(spot);
});
