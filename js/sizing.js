/* Size engine maths, ported from madetomeasure (measurements.js + sizing.js). Exposes MTM.sizing */
(() => {
'use strict';

const r05 = v => Math.round(v * 2) / 2;

const COLORS = {
  white:   { name: 'White',   desc: 'Optic, clean',  hex: '#F4F2EC', photo: 'white-woman' },
  navy:    { name: 'Navy',    desc: 'Deep, timeless', hex: '#1E2638', photo: 'navy-man' },
  tobacco: { name: 'Tobacco', desc: 'Warm brown',    hex: '#946A48', photo: 'tobacco-man' },
  sage:    { name: 'Sage',    desc: 'Grey-green',    hex: '#8E978A', photo: 'sage-woman' },
};
const BASE_PRICE = 49;
const priceOf = sleeve => BASE_PRICE + (sleeve === 'long' ? 10 : 0);

/* ---------- pre-fill from height + weight ---------- */
const REF = {
  male:   { h: 178, w: 75, m: { back: 46, waist: 84, biceps: 31 } },
  female: { h: 165, w: 60, m: { back: 40, waist: 72, biceps: 27 } },
};
function estimate(height, weight, build) {
  const ref = REF[build] || REF.male;
  const lengthK = height / ref.h;
  const girthK = Math.sqrt((weight / height) / (ref.w / ref.h));
  return {
    back: r05(ref.m.back * lengthK * (0.6 + 0.4 * girthK)),
    waist: r05(ref.m.waist * girthK),
    biceps: r05(ref.m.biceps * girthK),
  };
}

/* ---------- 24 blocks: 4 back bands × 3 waist bands × 2 arm bands ---------- */
const BACK_NAMES = ['S', 'M', 'L', 'XL'], WAIST_NAMES = ['Lean', 'Regular', 'Full'], BICEPS_NAMES = ['Standard', 'Strong'];
const GRID = {
  back:   [38, 42, 46, 50, 56],
  waist:  [[64, 76, 86, 100], [70, 84, 94, 108], [76, 90, 102, 118], [82, 98, 110, 132]],   // per back band
  biceps: [[24, 29, 34], [26, 31, 36], [28, 33, 39], [30, 35, 44]],                         // per back band
};
const RANGES = { back: [34, 60], waist: [60, 140], biceps: [22, 46] };

// band index for v; values outside the grid clamp to the first/last band and raise a flag
function band(edges, v, what, flags) {
  const last = edges.length - 2;
  if (v < edges[0]) { flags.push(what); return 0; }
  if (v >= edges[edges.length - 1]) { flags.push(what); return last; }
  return edges.findIndex((e, k) => k > 0 && v < e) - 1;
}
function sizeOf(m) {
  const flags = [];
  const b = band(GRID.back, m.back, 'back width', flags);
  const w = band(GRID.waist[b], m.waist, 'waist', flags);
  const a = band(GRID.biceps[b], m.biceps, 'biceps', flags);
  return {
    no: b * 6 + w * 2 + a + 1,
    code: BACK_NAMES[b] + '-' + WAIST_NAMES[w][0] + (a ? '+' : ''),
    label: `${BACK_NAMES[b]} · ${WAIST_NAMES[w]} · ${BICEPS_NAMES[a]} arm`,
    flags,
  };
}

/* ---------- body + ease = garment ---------- */
const FITS = {
  slim:    { name: 'Slim',    ease: 4,  note: 'Close to the body.' },
  regular: { name: 'Regular', ease: 10, note: 'Easy, as a tee should sit.' },
  relaxed: { name: 'Relaxed', ease: 16, note: 'Roomy through body and sleeve.' },
};
const FIT_INDEX = { slim: 0, regular: 1, relaxed: 2 };
const LENGTH = { short: -4, regular: 0, long: 4 };

// returns { key: { name, body, ease, garment } } in cm
function garment(m, fit = 'regular', { sleeve = 'short', length = 'regular' } = {}) {
  const E = FITS[fit].ease, i = FIT_INDEX[fit];
  const chest = r05(2.15 * m.back + 0.2 * (m.waist - 88));
  const hips = r05(0.6 * m.waist + 0.48 * chest);
  const sleeveBody = r05({ short: 19.5, elbow: 33, long: 60 + 0.6 * (m.back - 46) }[sleeve]);
  const rows = {
    chest:    ['Chest', chest, E],
    waist:    ['Waist', m.waist, E + 4],
    hips:     ['Hips', hips, E],
    hem:      ['Hem width', hips, E + 2],
    neck:     ['Neck', r05(0.37 * chest + 3), [4, 5, 6][i]],
    back:     ['Across back', m.back, [1, 2, 4][i]],
    shoulder: ['Shoulder to shoulder', r05(m.back + 1.5), [0, 1, 3][i]],
    biceps:   ['Biceps', m.biceps, r05(0.35 * E + 3)],
    sleeve:   ['Sleeve length', sleeveBody, [-1, 0, 1.5][i]],
    length:   ['Back length', r05(70 + 0.35 * (m.back - 45) + LENGTH[length]), [-1, 0, 1.5][i]],
    armhole:  ['Armhole depth', r05(chest / 8 + 9.5), r05(0.25 * E)],
  };
  const out = {};
  for (const k in rows) {
    const [name, body, ease] = rows[k];
    out[k] = { name, body, ease: r05(ease), garment: r05(body + ease) };
  }
  return out;
}

MTM.sizing = { COLORS, BASE_PRICE, priceOf, estimate, sizeOf, garment, FITS, RANGES, GRID };
})();
