/* Full-screen pager: scaling, layout, one-gesture-one-section stepping, render loop, boot. */
(() => {
'use strict';
const reduced = MTM.reduced;
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => location.reload());
if (reduced) document.body.classList.add('rm');

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const pages = $('#pages');
const { S1, S2, S3 } = MTM.scenes;

/* ================= section table ================= */
// lines: [line1, line2] giant headline; base/slot/ratio drive the fit; top = line 1 top
const SECS = [
  { id: 's1', H: 885 },
  { id: 's2', H: 848, lines: ['#l2a', '#l2b'], base: 172, slot: 1360, ratio: .84, top: 98 },
  { id: 's3', H: 813 },
  { id: 's4', H: 900, long: true, lines: ['#l4a', '#l4b'], base: 172, slot: 1360, ratio: .84, top: 118 },
  { id: 's5', H: 900, long: true, lines: ['#l5a', '#l5b'], base: 140, slot: 1330, ratio: .8, top: 108 },
  { id: 's6', H: 900, long: true, lines: ['#l6a', '#l6b'], base: 120, slot: 1360, ratio: .84, top: 118 },
].map(s => {
  const sec = document.getElementById(s.id);
  return { ...s, sec, el: sec.querySelector('.frame'), sizer: sec.querySelector('.sizer'),
           wrap: sec.querySelector('.wrap'), label: sec.querySelector('.slabel'),
           lineEls: s.lines ? s.lines.map(q => $(q)) : null };
});
const N = SECS.length;

/* ================= shared chrome: logo, dots ================= */
const LOGO = (() => {
  const ticks = [28, 12, 11, 11, 19, 11, 11, 12, 28].map((h, i) => `<line x1="${2 + i * 9}" y1="30" x2="${2 + i * 9}" y2="${30 - h}"/>`).join('');
  return `<svg viewBox="0 0 128 38" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">${ticks}
    <path d="M74 30 C76 36 88 37 92 28 C95 21 89 17 86 22 C83 27 92 30 100 23" stroke-width="1.2"/>
    <path d="M97 26 L124 6" stroke-width="1.6"/><ellipse cx="99.5" cy="24.2" rx="2.6" ry=".9" transform="rotate(-36 99.5 24.2)" stroke-width="1"/></svg>`;
})();
$$('.logo').forEach(a => { a.innerHTML = LOGO + '<span class="sr">Made to Measure</span>'; });
SECS.forEach((s, i) => s.sec.querySelectorAll('.dots').forEach(d => {
  d.innerHTML = SECS.map((_, j) => `<button type="button" data-go="${j}" aria-label="Section ${j + 1}"${j === i ? ' class="on"' : ''}></button>`).join('');
}));

/* ================= headline letters ================= */
function splitLetters(el) {
  const text = el.textContent.trim();
  el.textContent = '';
  for (const ch of text) {
    const s = document.createElement('span');
    s.className = 'ch';
    s.setAttribute('aria-hidden', 'true');
    s.textContent = ch === ' ' ? ' ' : ch;
    el.appendChild(s);
  }
  const sr = document.createElement('span');
  sr.className = 'sr'; sr.textContent = text;
  el.appendChild(sr);
}
function resetLine(el) {
  el.classList.add('instant');
  el.classList.remove('on');
  el.querySelectorAll('.ch').forEach(s => (s.style.transitionDelay = '0ms'));
  void el.offsetWidth;
  el.classList.remove('instant');
}
function reveal(el, startMs, staggerMs) {
  el.querySelectorAll('.ch').forEach((s, i) => (s.style.transitionDelay = (startMs + i * staggerMs) + 'ms'));
  el.classList.add('on');
}
$$('.hl.split').forEach(splitLetters);
const L1A = $('#l1a'), L1B = $('#l1b');

/* ================= layout / scaling ================= */
let VW = innerWidth, VH = innerHeight, mobile = false;

// numbers become px; strings pass through
function put(el, props) {
  el.style.translate = 'none';
  for (const k in props) el.style[k] = typeof props[k] === 'number' ? props[k] + 'px' : props[k];
}
function inkWidth(el, k) {
  const r = document.createRange();
  r.selectNodeContents(el);
  return r.getBoundingClientRect().width / k;
}
// shrink a group of lines to one shared size so the widest fits its slot
function fit(lines, base, slot, k) {
  lines.forEach(l => (l.style.fontSize = base + 'px'));
  const w = Math.max(...lines.map(l => inkWidth(l, k)));
  const size = w > slot ? base * slot / w : base;
  lines.forEach(l => (l.style.fontSize = size + 'px'));
  return size;
}

function layout() {
  VW = innerWidth; VH = innerHeight;
  document.documentElement.style.setProperty('--vh', VH + 'px');
  mobile = VW <= 820 || VW / VH < 0.8;
  document.body.classList.toggle('mobile', mobile);
  const DW = VW < 600 ? 780 : 1050;
  // mobile text multiplier for the content-heavy sections (design px shrink a lot on phones)
  document.body.style.setProperty('--mf', mobile ? (VW < 600 ? 1.8 : 1.3) : 1);
  $$('[data-m]').forEach(el => (el.style.cssText = ''));

  SECS.forEach(f => {
    let k, x, y, H;
    if (!mobile) { H = f.H; k = Math.min(VW / 1440, VH / H); x = (VW - 1440 * k) / 2; y = (VH - H * k) / 2; }
    else { k = VW / DW; x = VW / 2 - 720 * k; y = 0; H = VH / k; }
    f.k = k; f.Hd = H;
    f.el.style.height = H + 'px';
    f.el.style.transform = `translate(${x}px,${y}px) scale(${k})`;
    f.el.style.setProperty('--ox', x / k + 'px');
    f.el.style.setProperty('--oy', y / k + 'px');
    if (f.sizer) f.sizer.style.height = '';
  });

  if (mobile) layoutMobile(DW); else layoutDesktop();
  applyPages(false);
}

function fitPair(f, slot) {
  const s = fit(f.lineEls, f.base, slot, f.k);
  return s;
}

function layoutDesktop() {
  let s = fit([L1A, L1B], 157, 1330, SECS[0].k);
  L1B.style.top = 150 + s * 0.8 + 'px';
  SECS.forEach(f => {
    if (!f.lineEls) return;
    s = fitPair(f, f.slot);
    f.lineEls[1].style.top = f.top + s * f.ratio + 'px';
  });
  fit([$('.tag')], 86, 1330, SECS[2].k);
}

function layoutMobile(DW) {
  const [f1, f2, f3] = SECS;
  const L = 720 - DW / 2, R = 720 + DW / 2;   // screen edges in design px
  const MIN_TOP = 130;                          // clear of the nav logo

  $$('.logo[data-m]').forEach(el => put(el, { left: L + 40, top: 34, width: 150 }));
  $$('.burger').forEach(el => put(el, { left: R - 40 - 30, top: 52, scale: '1.35', transformOrigin: '100% 0' }));
  $$('.bagbtn[data-m]').forEach(el => put(el, { left: R - 40 - 30 - 80, top: 42, scale: '1.35', transformOrigin: '100% 0' }));

  /* S1: label + headline + tee/slab block, centred vertically */
  {
    const s = fit([L1A, L1B], 157, DW - 110, f1.k);
    const t = Math.max(MIN_TOP, (f1.Hd - 760) / 2 + 20), hTop = t + 44;
    L1A.style.top = hTop + 'px';
    L1B.style.top = hTop + s * 0.8 + 'px';
    put($('.s1label'), { top: t, fontSize: 27 });
    put($('#sc1'), { top: hTop - 150 });        // scene y150 sits on the headline top
    put($('.floor'), { top: hTop - 150 + 770 });
    put($('.cta'), { left: L + 25, top: 'auto', bottom: 118, fontSize: 24 });
    put($('.chat'), { left: R - 25 - 74, top: 'auto', bottom: 99, width: 74, height: 74 });
  }

  /* S2: label, headline, then the scaled scene */
  {
    const [a, b] = f2.lineEls;
    const s = fitPair(f2, DW - 100);
    const cs = Math.min(1, (DW + 180) / 1150);
    const blockH = 50 + 1.7 * s - 210 + 812 * cs;
    const t = Math.max(MIN_TOP, (f2.Hd - blockH) / 2 + 20);
    const h = t + 50, cT = h + 1.7 * s - 210;
    put(f2.label, { left: L + 40, top: t, fontSize: 26 });
    put(a, { left: L + 40, top: h });
    put(b, { left: L + 40, top: h + s * 0.84 });
    put($('#sc2'), { top: cT, transformOrigin: '50% 0', scale: String(cs) });
    put($('.shadow'), { left: 720 + (330 - 720) * cs, top: cT + 735 * cs, width: 780 * cs, height: 60 * cs });
    put($('#s2 .dots'), { top: cT + 800 * cs });
  }

  /* S3: copy block, then the board, dots and tagline */
  {
    const sv = Math.min(1.05, (DW + 160) / 980);
    const tag = $('.tag'), copy = $('.s3copy');
    const ts = fit([tag], 86, DW - 50, f3.k);
    put(copy, { left: L + 40, width: DW - 80 });
    const copyH = copy.offsetHeight;
    const total = copyH + 20 + 400 * sv + 52 + ts;   // copy, board (scene y 250–650), dots, tagline
    const t = Math.max(MIN_TOP, (f3.Hd - total) / 2 + 20);
    copy.style.top = t + 'px';
    const vT = t + copyH + 20;
    put($('#sc3'), { left: 720 - 915 * sv, top: vT - 250 * sv, width: 1440 * sv, height: 813 * sv });
    put($('#s3 .dots'), { top: vT + 400 * sv });
    put(tag, { top: vT + 400 * sv + 52 });
  }

  /* S4–S6: label, headline, then the content flows and the section scrolls if it must */
  SECS.filter(f => f.long).forEach(f => {
    const centred = f.id === 's5';   // S5 keeps its full-width centred label + headline
    put(f.label, centred ? { top: MIN_TOP, fontSize: 26 } : { left: L + 40, top: MIN_TOP, fontSize: 26 });
    const s = fitPair(f, DW - 100);
    const [a, b] = f.lineEls;
    put(a, centred ? { top: MIN_TOP + 50 } : { left: L + 40, top: MIN_TOP + 50 });
    put(b, centred ? { top: MIN_TOP + 50 + s * f.ratio } : { left: L + 40, top: MIN_TOP + 50 + s * f.ratio });
    const wt = MIN_TOP + 50 + s * f.ratio + s + 40;
    put(f.wrap, { left: L + 40, top: wt, width: DW - 80 });
    const H = Math.max(f.Hd, wt + f.wrap.offsetHeight + 90);
    f.el.style.height = H + 'px';
    f.sizer.style.height = H * f.k + 'px';
  });
}

/* ================= section stepping ================= */
const SLIDE = reduced ? 0 : 900, MIN_GAP = 1100;
let idx = 0, lastStep = -1e9, queued = 0, qTimer = 0, timers = [];
const later = (fn, ms) => timers.push(setTimeout(fn, ms));

function applyPages(animate) {
  pages.style.transition = animate && !reduced ? '' : 'none';
  pages.style.transform = `translateY(${-idx * VH}px)`;
  if (!animate) { void pages.offsetWidth; pages.style.transition = ''; }
}

function goTo(n) {
  n = Math.max(0, Math.min(N - 1, n));
  if (n === idx) return;
  const from = idx;
  idx = n;
  lastStep = performance.now();
  timers.forEach(clearTimeout); timers = [];
  applyPages(true);
  enter(n, from);
}
MTM.go = goTo;

// relative steps honour the 1100ms gap; an early request queues one deep
function requestStep(dir) {
  const wait = lastStep + MIN_GAP - performance.now();
  if (wait <= 0) { goTo(idx + dir); return; }
  queued = dir;
  if (!qTimer) qTimer = setTimeout(() => { qTimer = 0; const d = queued; queued = 0; if (d) goTo(idx + d); }, wait);
}

function enter(n, from) {
  const f = SECS[n];
  if (f.long && mobile) f.sec.scrollTop = n > from ? 0 : f.sec.scrollHeight;
  if (n === 1) { S2.splitAt = Infinity; later(() => (S2.splitAt = performance.now()), 450); }
  if (n === 2) S3.t0 = performance.now();
  if (n === 3) MTM.shop.enter();
  if (f.lineEls && !reduced) {
    f.lineEls.forEach(resetLine);
    later(() => reveal(f.lineEls[0], 0, 30), 495);
    later(() => reveal(f.lineEls[1], 0, 30), 780);
  }
}

/* ================= input ================= */
// a long section on mobile scrolls natively until its edge, then the pager takes over
function canScroll(dir) {
  const sec = SECS[idx].sec;
  if (!mobile || !SECS[idx].long) return false;
  return dir > 0 ? sec.scrollTop + sec.clientHeight < sec.scrollHeight - 2 : sec.scrollTop > 2;
}
const isControl = t => t.closest && t.closest('input, select, textarea');

// wheel: one gesture = one section (impulse detection + sustained-scroll fallback)
const wh = { hist: [], last: 0, armed: true };
addEventListener('wheel', e => {
  let d = e.deltaY;
  if (e.deltaMode === 1) d *= 33; else if (e.deltaMode === 2) d *= innerHeight;
  if (Math.abs(d) < 1) { e.preventDefault(); return; }
  const now = performance.now(), a = Math.abs(d), h = wh.hist;
  if (now - wh.last > 180) { h.length = 0; wh.armed = true; }
  wh.last = now;
  if (canScroll(Math.sign(d))) { h.push(a); if (h.length > 8) h.shift(); wh.armed = false; return; }
  e.preventDefault();
  if (h.length && a < h[h.length - 1] * 0.97) wh.armed = true;      // a flick is decaying
  const prev = h.slice(-4), avg = prev.length ? prev.reduce((s, x) => s + x, 0) / prev.length : 0;
  let fire = false;
  if (wh.armed && (!prev.length || a > avg * 1.35 + 2)) { fire = true; wh.armed = false; }
  else if (h.length >= 2 && a >= avg * 0.98 && a >= 8 && now - lastStep >= MIN_GAP) fire = true;
  h.push(a); if (h.length > 8) h.shift();
  if (fire) requestStep(d > 0 ? 1 : -1);
}, { passive: false });

let touch = null;
addEventListener('touchstart', e => {
  touch = isControl(e.target) ? null : { y: e.touches[0].clientY, used: false, down: canScroll(1), up: canScroll(-1) };
}, { passive: true });
addEventListener('touchmove', e => {
  if (!touch) return;
  const dy = touch.y - e.touches[0].clientY, dir = dy > 0 ? 1 : -1;
  if ((dir > 0 && touch.down) || (dir < 0 && touch.up)) return;   // let the section scroll
  e.preventDefault();
  if (!touch.used && Math.abs(dy) >= 40) { touch.used = true; requestStep(dir); }
}, { passive: false });
addEventListener('touchend', () => (touch = null));

addEventListener('keydown', e => {
  if (e.altKey || e.ctrlKey || e.metaKey || isControl(e.target)) return;
  const k = e.key;
  if (k === ' ' && e.target.closest('button, a, [role=button]')) return;
  let act = null;
  if (k === 'ArrowDown' || k === 'PageDown' || k === ' ') act = () => requestStep(1);
  else if (k === 'ArrowUp' || k === 'PageUp') act = () => requestStep(-1);
  else if (k === 'Home') act = () => goTo(0);
  else if (k === 'End') act = () => goTo(N - 1);
  if (act) { e.preventDefault(); act(); }
});

document.addEventListener('click', e => {
  const a = e.target.closest('a,[data-go]');
  if (!a) return;
  if (a.hasAttribute('data-go')) { e.preventDefault(); goTo(+a.dataset.go); }
  else if (a.getAttribute('href') === '#') e.preventDefault();
});

let resizeT = 0;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(layout, 60); });

/* ================= render loop: only scenes on screen animate ================= */
function pagesOffset() {
  const t = getComputedStyle(pages).transform;
  return t && t !== 'none' ? -new DOMMatrixReadOnly(t).m42 : 0;
}
function tick(now) {
  requestAnimationFrame(tick);
  const off = pagesOffset(), seen = i => Math.abs(off - i * VH) < VH - 0.5;
  if (seen(0)) S1.render(now);
  if (seen(1)) S2.render(now);
  if (seen(2)) S3.render(now);
}

/* ================= boot ================= */
function showAll() {
  document.body.classList.add('ready');
  L1A.classList.add('on'); L1B.classList.add('on');
}

layout();
const t0 = performance.now();
S1.render(t0); S2.render(t0); S3.render(t0);   // paint once so nothing is blank before first view
requestAnimationFrame(tick);

Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))]).then(() => {
  layout();
  requestAnimationFrame(() => {
    document.body.classList.add('ready');
    if (reduced) { showAll(); $$('.hl.split').forEach(l => l.classList.add('on')); return; }
    reveal(L1A, 150, 35);
    reveal(L1B, 450, 35);
  });
});
setTimeout(showAll, 3500);   // failsafe
})();
