/* Interactive Size Engine (section 5). Exposes MTM.engine */
(() => {
'use strict';
const { mk, FRONT_D, BACK_D, COLLAR_D, sleevePath, addFrontDetails } = MTM.svg;
const { COLORS, priceOf, estimate, sizeOf, garment, FITS, RANGES } = MTM.sizing;
const root = document.querySelector('#engine');
const fmt = v => (v % 1 ? v.toFixed(1) : String(v));

const state = { build: 'male', height: 178, weight: 75, fit: 'regular', sleeve: 'short', color: 'navy' };
state.m = estimate(state.height, state.weight, state.build);

/* ---------- markup ---------- */
const seg = (name, opts) => `<div class="seg" role="group" data-seg="${name}">${
  opts.map(([v, label]) => `<button type="button" data-v="${v}">${label}</button>`).join('')}</div>`;
const slider = (id, label, min, max, step, unit) => `<label class="rng"><span class="rng-top caps"><span>${label}</span>
  <output id="o-${id}"></output></span><input type="range" id="i-${id}" min="${min}" max="${max}" step="${step}" data-unit="${unit}"></label>`;

root.innerHTML = `
  <div class="eng-col eng-controls">
    <p class="eng-k caps">01 · You</p>
    ${seg('build', [['male', 'Male'], ['female', 'Female']])}
    ${slider('height', 'Height', 140, 210, 1, 'cm')}
    ${slider('weight', 'Weight', 40, 150, 1, 'kg')}
    <p class="eng-k caps">02 · Your three measures</p>
    ${slider('back', 'Back width', RANGES.back[0], RANGES.back[1], .5, 'cm')}
    ${slider('waist', 'Waist', RANGES.waist[0], RANGES.waist[1], .5, 'cm')}
    ${slider('biceps', 'Biceps', RANGES.biceps[0], RANGES.biceps[1], .5, 'cm')}
    <p class="eng-k caps">03 · Fit &amp; sleeve</p>
    ${seg('fit', Object.entries(FITS).map(([k, f]) => [k, `${f.name} +${f.ease}`]))}
    ${seg('sleeve', [['short', 'Short'], ['elbow', 'Elbow'], ['long', 'Long +€10']])}
  </div>
  <div class="eng-col eng-stage">
    <svg id="engTee" viewBox="-340 -270 680 560" aria-hidden="true"></svg>
    <div class="swatches" role="group" aria-label="Colour">${Object.entries(COLORS).map(([k, c]) =>
      `<button type="button" data-color="${k}" style="--c:${c.hex}" aria-label="${c.name}"></button>`).join('')}</div>
    <p class="eng-colour caps" id="engColour"></p>
  </div>
  <div class="eng-col eng-result">
    <p class="eng-k caps">Your block</p>
    <div class="eng-size"><span class="eng-no serif" id="engNo">13</span><span class="eng-of caps">of 24</span>
      <span class="eng-code serif" id="engCode"></span></div>
    <p class="eng-label" id="engLabel"></p>
    <p class="eng-flag" id="engFlag" hidden></p>
    <table class="eng-table"><thead><tr><th></th><th>Body</th><th>Ease</th><th>Garment</th></tr></thead><tbody id="engRows"></tbody></table>
    <button type="button" class="eng-buy caps" id="engBuy"></button>
    <p class="eng-status" id="engStatus">Made to order in 10–14 days · free remake</p>
  </div>`;

const $ = s => root.querySelector(s);
const inputs = { height: $('#i-height'), weight: $('#i-weight'), back: $('#i-back'), waist: $('#i-waist'), biceps: $('#i-biceps') };

/* ---------- the tee, redrawn from the garment numbers ---------- */
function drawTee(g) {
  const svg = $('#engTee');
  svg.textContent = '';
  const hex = COLORS[state.color].hex;
  const light = state.color === 'white';
  const sx = Math.max(.78, Math.min(1.35, g.chest.garment / 108)), sy = Math.max(.85, Math.min(1.15, g.length.garment / 70.5));
  const tee = mk('g', { transform: `scale(${sx.toFixed(3)} ${sy.toFixed(3)})`, filter: 'url(#softDark)' }, svg);
  const stitch = light ? 'rgba(40,30,15,.35)' : 'rgba(255,245,225,.3)';
  const piece = (d, shade, st) => {
    mk('path', { d, fill: hex }, tee);
    mk('path', { d, fill: `url(#${shade})` }, tee);
    mk('path', { d, fill: 'url(#knit)' }, tee);
    if (st) mk('path', { d: st, fill: 'none', stroke: stitch, 'stroke-width': 1.4, 'stroke-dasharray': '5 4', 'vector-effect': 'non-scaling-stroke' }, tee);
  };
  piece(BACK_D, 'gShadeIn');
  const sl = sleevePath(state.sleeve, -1), sr = sleevePath(state.sleeve, 1);
  piece(sl.d, 'gShade', sl.stitch);
  piece(sr.d, 'gShade', sr.stitch);
  piece(FRONT_D, 'gShade', 'M -127,152 Q 0,160 127,152');
  addFrontDetails(tee);
  piece(COLLAR_D, 'gShadeIn', 'M -50,-166 Q 0,-119 50,-166');

  // dimension lines in screen space so the labels are not stretched
  const dim = mk('g', { class: 'dims' }, svg);
  const line = (x1, y1, x2, y2) => mk('path', { d: `M ${x1},${y1} L ${x2},${y2}`, class: 'dim-line' }, dim);
  const label = (x, y, text, rot) => {
    const t = mk('text', { x, y, class: 'dim-text', 'text-anchor': 'middle', transform: rot ? `rotate(${rot} ${x} ${y})` : '' }, dim);
    t.textContent = text;
  };
  const cy = -40 * sy, cx = 124 * sx;
  line(-cx, cy, cx, cy); line(-cx, cy - 8, -cx, cy + 8); line(cx, cy - 8, cx, cy + 8);
  label(0, cy - 12, `Chest ${fmt(g.chest.garment)} cm`);
  const lx = -70 * sx, top = -160 * sy, bottom = 172 * sy;
  line(lx, top, lx, bottom); line(lx - 8, top, lx + 8, top); line(lx - 8, bottom, lx + 8, bottom);
  label(lx - 12, (top + bottom) / 2 + 40, `Length ${fmt(g.length.garment)} cm`, -90);
  const [ox, oy, ix, iy] = sr.cuff;
  label(((ox + ix) / 2) * sx + 30, ((oy + iy) / 2) * sy + 34, `Sleeve ${fmt(g.sleeve.garment)}`);
}

/* ---------- paint everything from state ---------- */
const ROWS = ['chest', 'waist', 'shoulder', 'biceps', 'sleeve', 'length'];
function update() {
  for (const k of ['height', 'weight']) inputs[k].value = state[k];
  for (const k of ['back', 'waist', 'biceps']) inputs[k].value = state.m[k];
  for (const k in inputs) root.querySelector('#o-' + k).textContent = `${fmt(+inputs[k].value)} ${inputs[k].dataset.unit}`;
  root.querySelectorAll('[data-seg]').forEach(s => s.querySelectorAll('button').forEach(b =>
    b.setAttribute('aria-pressed', b.dataset.v === state[s.dataset.seg])));
  root.querySelectorAll('[data-color]').forEach(b => b.setAttribute('aria-pressed', b.dataset.color === state.color));

  const size = sizeOf(state.m), g = garment(state.m, state.fit, { sleeve: state.sleeve });
  $('#engNo').textContent = size.no;
  $('#engCode').textContent = size.code;
  $('#engLabel').textContent = `${size.label} · ${FITS[state.fit].note}`;
  $('#engFlag').hidden = !size.flags.length;
  $('#engFlag').textContent = `Your ${size.flags.join(' and ')}: cut fully to measure.`;
  $('#engRows').innerHTML = ROWS.map(k => `<tr><th>${g[k].name}</th><td>${fmt(g[k].body)}</td><td>+${fmt(g[k].ease)}</td><td>${fmt(g[k].garment)}</td></tr>`).join('');
  $('#engColour').textContent = `${COLORS[state.color].name} · ${COLORS[state.color].desc}`;
  $('#engBuy').textContent = `Add to bag — €${priceOf(state.sleeve)}`;
  drawTee(g);
}

/* ---------- input ---------- */
root.addEventListener('input', e => {
  const id = e.target.id.replace('i-', '');
  if (id === 'height' || id === 'weight') {
    state[id] = +e.target.value;
    state.m = estimate(state.height, state.weight, state.build);   // pre-fill the three measures
  } else if (id in state.m) state.m[id] = +e.target.value;
  update();
});
root.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const s = b.closest('[data-seg]');
  if (s) {
    state[s.dataset.seg] = b.dataset.v;
    if (s.dataset.seg === 'build') state.m = estimate(state.height, state.weight, state.build);
  } else if (b.dataset.color) state.color = b.dataset.color;
  else if (b.id === 'engBuy') {
    const size = sizeOf(state.m);
    MTM.bag.add({ color: state.color, build: state.build, m: { ...state.m }, fit: state.fit, sleeve: state.sleeve,
                  size: size.code, price: priceOf(state.sleeve) });
    $('#engStatus').textContent = `Added to your bag · ${MTM.bag.count} in bag`;
  }
  update();
});

MTM.engine = {
  // used by the shop's "Customize"
  configure({ color, build }) {
    if (color) state.color = color;
    if (build && build !== state.build) {
      state.build = build;
      if (build === 'female' && state.height === 178) { state.height = 165; state.weight = 60; }
      state.m = estimate(state.height, state.weight, state.build);
    }
    update();
  },
};
update();
})();
