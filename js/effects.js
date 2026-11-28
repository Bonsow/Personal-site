// Adds the edge-blur layers (see scss/_card.scss) to every glass element,
// so the HTML stays clean. Each element gets:
//   <div class="edge-blur"><div></div><div></div><div></div><div></div></div>
const EDGE_BLUR_LAYERS = 4;
const EDGE_BLUR_TARGETS = '.card, .nav__pill, .project-close';

// Call addEdgeBlur(container) after adding new cards to the page
function addEdgeBlur(root = document) {
  root.querySelectorAll(EDGE_BLUR_TARGETS).forEach((target) => {
    if (target.querySelector(':scope > .edge-blur')) return;

    const wrap = document.createElement('div');
    wrap.className = 'edge-blur';
    wrap.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < EDGE_BLUR_LAYERS; i++) {
      wrap.appendChild(document.createElement('div'));
    }
    target.prepend(wrap);
  });
}

addEdgeBlur();

// ===============================================================
// Footer wave: the top of the footer is a shape (media/footer_ripple_obj.svg,
// 446.9 × 80) whose top edge has three points: left, middle and right.
// Scrolling bends it: the middle point moves with the scroll speed, pressing
// down while you scroll down and lifting up while you scroll up, then
// settling flat when you stop. The left and right points copy the middle
// one a moment later. All three use the same no-bounce ease-in-out follow
// as the before/after divider. Built here so it needs no HTML changes.
// ===============================================================
const FOOTER_WAVE_GAIN = 6;          // bend per px scrolled per frame (in the SVG's 80-tall units)
const FOOTER_WAVE_MAX = 40;          // furthest a point can move from its resting spot, up or down, in SVG units
                                     // (going up it also stops at the room above: --wave-room, 40px)
const FOOTER_WAVE_SIDE_DELAY = 120; // ms the left/right points lag behind the middle
const FOOTER_WAVE_SIDE_AMOUNT = 1;   // 0–1: how far the sides bend compared with the middle
const FOOTER_WAVE_STIFFNESS = 0.1;    // 0–1: how quickly the points chase their target
const FOOTER_WAVE_DAMPING = 0.4;    // 0–1: keep at or below ~0.6 at this stiffness or it starts to bounce

(function footerWave() {
  const footer = document.querySelector('.footer');
  if (!footer) return;

  footer.classList.add('has-wave');

  // Same size as the SVG file (80 tall at rest); the shape is rebuilt here so
  // its points can move. ROOM is extra space above it for the middle to rise
  // into (--wave-room in the SCSS), so the shape's top sits at 0 and the
  // viewBox starts at -ROOM.
  const W = 446.9;
  const H = 80;
  const ROOM = parseFloat(getComputedStyle(footer).getPropertyValue('--wave-room')) || 40;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'footer__wave');
  svg.setAttribute('viewBox', `0 ${-ROOM} ${W} ${H + ROOM}`);
  svg.setAttribute('preserveAspectRatio', 'none'); // stretches to the footer's width at 80px tall
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  svg.appendChild(path);
  footer.prepend(svg);

  // Smooth top edge through left → middle → right, shaped like a sine wave
  // (matches the artboards). Every point has flat (horizontal) handles, so
  // there are no corners; handles 0.364 of the way to the next point is the
  // standard Bézier match for a sine curve. Goes a few units past the bottom
  // to overlap the footer's blue and avoid a hairline gap.
  const draw = (left, mid, right) => {
    const h = 0.364 * (W / 2);
    path.setAttribute(
      'd',
      `M0,${left} C${h},${left} ${W / 2 - h},${mid} ${W / 2},${mid} ` +
        `C${W / 2 + h},${mid} ${W - h},${right} ${W},${right} V${H + 4} H0 Z`
    );
  };
  // All three points rest at the top of the 80-tall shape. They can rise
  // into the room above and press down into the shape, never past either.
  const REST = 0;
  const place = (offset) => Math.max(-ROOM, Math.min(H, REST + offset));
  draw(REST, REST, REST);
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; // stays flat

  // A point that eases towards a target with no overshoot
  const makePoint = () => ({ x: 0, speed: 0 });
  const step = (p, target) => {
    p.speed += (target - p.x) * FOOTER_WAVE_STIFFNESS;
    p.speed *= FOOTER_WAVE_DAMPING;
    p.x += p.speed;
  };
  const mid = makePoint();
  const side = makePoint();

  const history = []; // recent middle targets, so the sides can use a delayed copy
  let lastScroll = window.scrollY;
  let visible = false;
  let running = false;

  const tick = (now) => {
    const scroll = window.scrollY;
    const delta = scroll - lastScroll; // + scrolling down, − scrolling up
    lastScroll = scroll;

    const target = Math.max(-FOOTER_WAVE_MAX, Math.min(FOOTER_WAVE_MAX, delta * FOOTER_WAVE_GAIN));
    history.push({ time: now, target });
    let sideTarget = 0;
    while (history.length > 1 && history[1].time <= now - FOOTER_WAVE_SIDE_DELAY) history.shift();
    if (history[0].time <= now - FOOTER_WAVE_SIDE_DELAY) sideTarget = history[0].target;

    step(mid, target);
    step(side, sideTarget * FOOTER_WAVE_SIDE_AMOUNT);
    // The middle always leads: it moves first (down when scrolling down,
    // up when scrolling up) and the corners follow it a moment later.
    draw(place(side.x), place(mid.x), place(side.x));

    const settled =
      Math.abs(mid.x) < 0.05 && Math.abs(mid.speed) < 0.05 &&
      Math.abs(side.x) < 0.05 && Math.abs(side.speed) < 0.05 &&
      history.every((h) => h.target === 0);
    if (!visible && settled) {
      draw(REST, REST, REST);
      running = false;
      return;
    }
    requestAnimationFrame(tick);
  };

  // Only runs while the footer is on screen (or still settling)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !running) {
      running = true;
      lastScroll = window.scrollY;
      history.length = 0;
      requestAnimationFrame(tick);
    }
  }).observe(footer);
})();

// ===============================================================
// Safari bottom bleed: on iOS 26 Safari colours the strip under its bottom
// search bar from (1) a fixed element touching the bottom edge, otherwise
// (2) the <body> background colour. It only re-reads a fixed element when
// one is added or removed, and ignores ones that are too small.
// So while the footer covers the bottom of the screen:
//  - a full-width footer-blue bar (FOOTER_BLEED_HEIGHT tall) is added at the
//    bottom edge (it sits over the blue footer, so it can't be seen), and
//    removed again when the footer leaves;
//  - body's background colour also turns blue as a backup (a dark layer in
//    main.scss keeps the visible page the same).
// Footer top and wave are untouched.
// ===============================================================
const FOOTER_BLEED_HEIGHT = 40; // px: height of the bottom bar Safari samples

(function footerBottomBleed() {
  const footer = document.querySelector('.footer');
  if (!footer) return;
  const body = document.body;

  const bar = document.createElement('div');
  bar.className = 'footer-bleed';
  bar.setAttribute('aria-hidden', 'true');
  bar.style.cssText =
    `position: fixed; left: 0; right: 0; bottom: 0; height: ${FOOTER_BLEED_HEIGHT}px;` +
    'background-color: var(--color-primary); pointer-events: none; z-index: 1;'; // footer text sits above it (main.scss)

  let on = null;
  let frame = 0;
  const update = () => {
    frame = 0;
    // On once the animated wave at the top of the footer has scrolled up past
    // the bar, so the bar only ever sits over solid footer blue
    const wave = footer.querySelector('.footer__wave');
    const solidTop = wave ? wave.getBoundingClientRect().bottom : footer.getBoundingClientRect().top; // (SVGs have no offsetHeight)
    const covers = solidTop <= window.innerHeight - FOOTER_BLEED_HEIGHT;
    if (covers === on) return;
    on = covers;
    if (on) body.append(bar);
    else bar.remove();
    body.style.backgroundColor = on ? 'var(--color-primary)' : '';
  };
  const queue = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', queue);
  update();
})();
