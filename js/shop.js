/* Shop section (4 colours) + the bag. Exposes MTM.bag and MTM.shop */
(() => {
'use strict';
const { COLORS, BASE_PRICE } = MTM.sizing;
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

/* ---------- bag: kept per viewer in localStorage (falls back to memory) ---------- */
const KEY = 'mtm.landing.bag';
let lines = [];
try { lines = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { lines = []; }
const bag = {
  get count() { return lines.length; },
  add(line) {
    lines.push({ ...line, id: Date.now().toString(36), qty: 1 });
    try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) { /* private mode */ }
    paintBadges();
  },
};
function paintBadges() {
  $$('.badge').forEach(b => { b.textContent = bag.count; b.hidden = bag.count === 0; });
}

/* ---------- product cards ---------- */
const CHEVRON = '<svg width="7" height="12" viewBox="0 0 9 15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 1.5l6 6-6 6"/></svg>';
const imgFor = (key, filter) => filter === 'all'
  ? `assets/models/${COLORS[key].photo}.jpg`
  : `assets/studio/${filter}-${key}.jpg`;

function render() {
  const grid = $('#shopGrid');
  grid.innerHTML = Object.keys(COLORS).map((key, i) => {
    const c = COLORS[key];
    return `<article class="card" style="--i:${i}">
      <a class="card-img" href="#" data-custom="${key}" aria-label="Customize the ${c.name} t-shirt">
        <img src="${imgFor(key, 'all')}" alt="Model wearing the ${c.name} made-to-measure t-shirt" decoding="async">
      </a>
      <div class="card-row"><h3 class="card-name serif">${c.name}</h3>
        <span class="card-price"><i style="background:${c.hex}"></i>€${BASE_PRICE}</span></div>
      <p class="card-desc caps">${c.desc}</p>
      <a class="card-cta caps" href="#" data-custom="${key}">Customize ${CHEVRON}</a>
    </article>`;
  }).join('');
}

function setFilter(filter) {
  $$('.filter button').forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === filter));
  $$('#shopGrid .card').forEach((card, i) => {
    const key = Object.keys(COLORS)[i], img = card.querySelector('img'), src = imgFor(key, filter);
    if (img.getAttribute('src') === src) return;
    img.style.opacity = 0;
    const next = new Image();
    next.onload = next.onerror = () => { img.src = src; img.style.opacity = 1; };
    next.src = src;
  });
  MTM.shop.filter = filter;
}

// replay the staggered card entrance each time the section is entered
function enter() {
  const grid = $('#shopGrid');
  grid.classList.remove('in');
  void grid.offsetWidth;
  grid.classList.add('in');
}

render();
paintBadges();
document.addEventListener('click', e => {
  const f = e.target.closest('.filter button');
  if (f) { setFilter(f.dataset.filter); return; }
  const c = e.target.closest('[data-custom]');
  if (c) {
    e.preventDefault();
    const filter = MTM.shop.filter;
    MTM.engine.configure({ color: c.dataset.custom, build: filter === 'women' ? 'female' : filter === 'men' ? 'male' : undefined });
    MTM.go(4);
  }
});

MTM.bag = bag;
MTM.shop = { filter: 'all', enter };
})();
