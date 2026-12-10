/* SVG primitives: helpers, the tee and its props, drifting fibres. Exposes MTM.svg */
window.MTM = window.MTM || {};
(() => {
'use strict';

const NS = 'http://www.w3.org/2000/svg';
function mk(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
const clamp01 = x => Math.max(0, Math.min(1, x));
const easeInOut = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const easeOutBack = x => { const c = 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
// deterministic RNG (mulberry32) so every load looks the same
function rng(seed) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/* ---------- the tee: a flat lay in five pattern pieces (local coords, centred) ---------- */
const BODY = 'L 125,-140 C 118,-110 118,-85 125,-60 L 130,170 Q 0,178 -130,170 L -125,-60 C -118,-85 -118,-110 -125,-140 Z';
const FRONT_D = 'M -48,-165 Q 0,-118 48,-165 ' + BODY;
const BACK_D = 'M -48,-165 Q 0,-150 48,-165 ' + BODY;
const COLLAR_D = 'M -54,-170 Q 0,-112 54,-170 L 47,-163 Q 0,-126 -47,-163 Z';

// sleeve outline for a given cut; side = 1 (right) or -1 (left)
const SLEEVES = { short: { len: 100.6, ang: 26.6, cuff: 78 }, elbow: { len: 170, ang: 38, cuff: 66 }, long: { len: 300, ang: 56, cuff: 52 } };
function sleevePath(cut = 'short', side = 1) {
  const s = SLEEVES[cut], a = s.ang * Math.PI / 180;
  const ox = 125 + s.len * Math.cos(a), oy = -140 + s.len * Math.sin(a);
  const ix = ox - s.cuff * Math.sin(a), iy = oy + s.cuff * Math.cos(a);
  const f = n => (n * side).toFixed(1);
  return {
    d: `M ${f(125)},-140 L ${f(ox)},${oy.toFixed(1)} L ${f(ix)},${iy.toFixed(1)} L ${f(125)},-60 C ${f(118)},-85 ${f(118)},-110 ${f(125)},-140 Z`,
    // stitch line just inside the cuff
    stitch: `M ${f(ox - 12 * Math.cos(a))},${(oy - 12 * Math.sin(a)).toFixed(1)} L ${f(ix - 12 * Math.cos(a))},${(iy - 12 * Math.sin(a)).toFixed(1)}`,
    cuff: [ox * side, oy, ix * side, iy],
  };
}

const TEE_PIECES = {
  back:    { d: BACK_D, fill: 'gBack', c: [0, 0] },
  sleeveL: { ...sleevePath('short', -1), fill: 'gSleeve', c: [-165, -80] },
  sleeveR: { ...sleevePath('short', 1), fill: 'gSleeve', c: [165, -80] },
  front:   { d: FRONT_D, fill: 'gFront', c: [0, 0], stitch: 'M -127,152 Q 0,160 127,152' },
  collar:  { d: COLLAR_D, fill: 'gCollar', c: [0, -150], stitch: 'M -50,-166 Q 0,-119 50,-166' },
};

function addFrontDetails(g) {
  mk('path', { d: 'M -100,-40 Q -40,20 -70,125 M 96,-30 Q 58,45 82,140 M -20,40 Q 10,90 -5,150', fill: 'none',
               stroke: 'rgba(70,48,20,.22)', 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
  mk('path', { d: 'M -94,-44 Q -34,18 -63,122 M 102,-34 Q 64,42 88,136', fill: 'none',
               stroke: 'rgba(255,240,210,.12)', 'stroke-width': 2, 'stroke-linecap': 'round' }, g);
  mk('rect', { x: -118, y: 128, width: 7, height: 18, fill: '#c2a670' }, g);   // woven side label at the hem
}

// camel tee used by the story scenes; parts fan out in S2
function buildTee(parent, filter) {
  const root = mk('g', { filter: `url(#${filter})` }, parent);
  const parts = {};
  for (const name in TEE_PIECES) {
    const P = TEE_PIECES[name];
    const g = mk('g', {}, root);
    mk('path', { d: P.d, fill: `url(#${P.fill})` }, g);
    mk('path', { d: P.d, fill: 'url(#knit)' }, g);
    if (P.stitch) mk('path', { d: P.stitch, fill: 'none', stroke: 'rgba(52,36,16,.5)', 'stroke-width': 1.4, 'stroke-dasharray': '5 4' }, g);
    if (name === 'front') addFrontDetails(g);
    const [cx, cy] = P.c;
    // dashed cutting line, shown once the pieces separate
    const outline = mk('path', { d: P.d, fill: 'none', stroke: '#8b7448', 'stroke-width': 1.3, 'stroke-dasharray': '6 5', opacity: 0,
                                 transform: `translate(${cx} ${cy}) scale(1.07) translate(${-cx} ${-cy})` }, g);
    parts[name] = { g, c: P.c, outline };
  }
  return { root, parts };
}

// folded tee seen from slightly above (top face + thickness)
function buildFolded(parent, top, side, inside) {
  const g = mk('g', {}, parent);
  mk('path', { d: 'M -150,-6 L 150,-6 L 150,26 Q 150,34 142,34 L -142,34 Q -150,34 -150,26 Z', fill: `url(#${side})` }, g);
  mk('path', { d: 'M -148,15 H 148', stroke: 'rgba(30,20,8,.25)', 'stroke-width': 1.5 }, g);
  const face = 'M -136,-100 H 136 Q 150,-100 150,-86 V 0 H -150 V -86 Q -150,-100 -136,-100 Z';
  mk('path', { d: face, fill: `url(#${top})` }, g);
  mk('path', { d: face, fill: 'url(#knit)' }, g);
  mk('path', { d: 'M -96,-96 V -4 M 96,-96 V -4', stroke: 'rgba(40,25,10,.16)', 'stroke-width': 2 }, g);
  mk('path', { d: 'M -92,-96 V -4 M 100,-96 V -4', stroke: 'rgba(255,245,225,.12)', 'stroke-width': 1.5 }, g);
  mk('path', { d: 'M -62,-100 A 62 26 0 0 0 62,-100 Z', fill: `url(#${inside})` }, g);
  mk('path', { d: 'M -62,-100 A 62 26 0 0 0 62,-100', fill: 'none', stroke: 'rgba(60,40,18,.5)', 'stroke-width': 7 }, g);
  mk('rect', { x: -144, y: -4, width: 16, height: 7, fill: '#c2a670' }, g);
  mk('path', { d: 'M -146,28 H 146', stroke: 'rgba(40,25,10,.35)', 'stroke-width': 1.2, 'stroke-dasharray': '5 4' }, g);
  return g;
}

// coiled sewing tape measure
function buildRoll(parent) {
  const g = mk('g', {}, parent);
  mk('path', { d: 'M -70,0 A 70 30 0 0 0 70,0 V 22 A 70 30 0 0 1 -70,22 Z', fill: 'url(#gGoldSide)' }, g);
  mk('ellipse', { cx: 0, cy: 0, rx: 70, ry: 30, fill: 'url(#gGoldB)' }, g);
  [60, 50, 40, 30, 21].forEach(r => mk('ellipse', { cx: 0, cy: 0, rx: r, ry: r * .43, fill: 'none', stroke: 'rgba(90,65,25,.45)', 'stroke-width': 1.2 }, g));
  mk('ellipse', { cx: 0, cy: 0, rx: 12, ry: 5, fill: '#2a2114' }, g);
  return g;
}

// a strip of gold tape measure along a path, revealed through a dash mask
function buildTape(parent, d, id, width = 15) {
  const mask = mk('mask', { id, maskUnits: 'userSpaceOnUse', x: -400, y: -400, width: 2240, height: 1700 }, parent);
  const mpath = mk('path', { d, fill: 'none', stroke: '#fff', 'stroke-width': width + 30, 'stroke-linecap': 'round' }, mask);
  const g = mk('g', { mask: `url(#${id})` }, parent);
  mk('path', { d, fill: 'none', stroke: '#7a5c2a', 'stroke-width': width + 2.5 }, g);
  mk('path', { d, fill: 'none', stroke: 'url(#gGold)', 'stroke-width': width }, g);
  const ticks = mk('path', { d, fill: 'none', stroke: '#5c4620', 'stroke-width': width * .42, 'stroke-dasharray': '1 7' }, g);
  const major = mk('path', { d, fill: 'none', stroke: '#4a3818', 'stroke-width': width * .7, 'stroke-dasharray': '1.6 38.4' }, g);
  const len = mpath.getTotalLength();
  mpath.setAttribute('stroke-dasharray', `${len} ${len}`);
  return {
    set(q, flow) {
      mpath.setAttribute('stroke-dashoffset', len * (1 - q));
      ticks.setAttribute('stroke-dashoffset', flow);
      major.setAttribute('stroke-dashoffset', flow);
    },
  };
}

function fibre(parent, r, stroke) {
  return r() < .4
    ? mk('path', { d: 'M -7,0 Q 0,-4 7,0', fill: 'none', stroke: stroke || (r() < .5 ? '#d4b77c' : '#c2a670'), 'stroke-width': 1.3, 'stroke-linecap': 'round' }, parent)
    : mk('circle', { r: (1 + r() * 2.6).toFixed(2), fill: r() < .5 ? '#c2a670' : '#e3c98f' }, parent);
}

// drifting gold thread fibres + dust; position is a pure function of time, so the loop is seamless
class Flecks {
  constructor(parent, n, box, seed, { vy = 14, o = .85 } = {}) {
    const r = rng(seed);
    this.box = box;
    this.items = [];
    for (let i = 0; i < n; i++) {
      this.items.push({ e: fibre(parent, r), x: box[0] + r() * (box[2] - box[0]), y: r(), vy: vy * (.5 + r()), amp: 8 + r() * 26,
                        f: .2 + r() * .5, ph: r() * 6.28, spin: (r() - .5) * 90, o: o * (.4 + r() * .6) });
    }
  }
  update(t) {
    const [, y0, , y1] = this.box, H = y1 - y0;
    for (const p of this.items) {
      const y = y0 + (((p.y * H - p.vy * t) % H) + H) % H;
      const x = p.x + Math.sin(t * p.f + p.ph) * p.amp;
      const edge = Math.min(1, (y - y0) / 70, (y1 - y) / 70);
      const o = p.o * edge * (.65 + .35 * Math.sin(t * p.f * 2.3 + p.ph));
      p.e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((p.spin * t + p.ph * 57) % 360).toFixed(0)})`);
      p.e.setAttribute('opacity', o.toFixed(3));
    }
  }
}

// one-shot burst of fibres thrown up from a point
class Burst {
  constructor(parent, n, x, y, seed) {
    const r = rng(seed);
    this.items = [];
    for (let i = 0; i < n; i++) {
      this.items.push({ e: fibre(parent, r, '#e0c48a'), x, y, vx: (r() - .5) * 520, vy: -(260 + r() * 340),
                        spin: (r() - .5) * 600, life: 1.4 + r() * 1.1 });
    }
  }
  update(tau) {   // seconds since the burst; negative = not yet
    for (const p of this.items) {
      if (tau < 0 || tau > p.life) { p.e.setAttribute('opacity', 0); continue; }
      const x = p.x + p.vx * tau, y = p.y + p.vy * tau + 380 * tau * tau;
      p.e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(p.spin * tau).toFixed(0)})`);
      p.e.setAttribute('opacity', (1 - tau / p.life).toFixed(3));
    }
  }
}

MTM.svg = { mk, rng, clamp01, easeInOut, easeOutBack, FRONT_D, BACK_D, COLLAR_D, sleevePath, addFrontDetails,
            buildTee, buildFolded, buildRoll, buildTape, Flecks, Burst };
})();
