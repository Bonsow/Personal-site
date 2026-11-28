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
const FOOTER_WAVE_MAX = 40;          // furthest the middle can bend, up or down, in SVG units (40 = half its height)
const FOOTER_WAVE_SIDE_DELAY = 120;  // ms the left/right points lag behind the middle
const FOOTER_WAVE_SIDE_AMOUNT = 1;   // 0–1: how far the sides bend compared with the middle
const FOOTER_WAVE_STIFFNESS = 0.1;   // 0–1: how quickly the points chase their target
const FOOTER_WAVE_DAMPING = 0.4;    // 0–1: keep at or below ~0.6 at this stiffness or it starts to bounce

(function footerWave() {
  const footer = document.querySelector('.footer');
  if (!footer) return;

  // Same size as the SVG file; the shape is rebuilt here so its points can move
  const W = 446.9;
  const H = 80;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'footer__wave');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  // Scales with the footer's width, keeping the SVG's proportions, so the
  // curve looks the same as in the artboard at every screen size
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  svg.appendChild(path);
  footer.prepend(svg);
  footer.classList.add('has-wave');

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
  draw(0, 0, 0);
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
    // Positive presses the middle down (corners stay at the top, like your
    // first artboard). Negative lifts it: rather than poking above the
    // footer, the whole edge shifts down so the middle sits at the top and
    // the corners drop (like your second artboard).
    const lift = Math.max(0, -Math.min(side.x, mid.x));
    draw(side.x + lift, mid.x + lift, side.x + lift);

    const settled =
      Math.abs(mid.x) < 0.05 && Math.abs(mid.speed) < 0.05 &&
      Math.abs(side.x) < 0.05 && Math.abs(side.speed) < 0.05 &&
      history.every((h) => h.target === 0);
    if (!visible && settled) {
      draw(0, 0, 0);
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
