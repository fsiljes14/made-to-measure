/* Story scenes for sections 1–3 (hero, pattern, made to order). Exposes MTM.scenes */
(() => {
'use strict';
const { mk, clamp01, easeInOut, easeOutBack, buildTee, buildFolded, buildRoll, buildTape, Flecks, Burst } = MTM.svg;
const reduced = MTM.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);

/* ---------- S1: tee floating over a rough stone slab ---------- */
const S1 = (() => {
  const svg = $('#sc1');
  const back = mk('g', {}, svg);
  mk('path', { d: 'M 352,712 L 400,746 L 540,752 L 720,756 L 900,752 L 1048,742 L 1062,708 L 1070,790 L 1058,850 L 880,862 L 720,866 L 520,862 L 340,852 L 330,780 Z', fill: 'url(#gStoneSide)' }, svg);
  mk('path', { d: 'M 352,712 L 420,698 L 560,694 L 720,690 L 880,693 L 1010,699 L 1062,708 L 1048,742 L 900,752 L 720,756 L 540,752 L 400,746 Z', fill: 'url(#gStoneTop)' }, svg);
  mk('path', { d: 'M 352,712 L 400,746 L 540,752 L 720,756 L 900,752 L 1048,742 L 1062,708', fill: 'none', stroke: 'rgba(194,166,112,.16)', 'stroke-width': 1.5 }, svg);
  mk('path', { d: 'M 420,770 L 470,800 M 610,790 L 640,830 L 700,842 M 930,780 L 990,812 M 1010,820 L 1040,845', fill: 'none', stroke: 'rgba(255,240,210,.035)', 'stroke-width': 2 }, svg);
  const shadow = mk('ellipse', { cx: 720, cy: 724, rx: 190, ry: 16, fill: '#000', filter: 'url(#blur8)' }, svg);
  const tee = buildTee(svg, 'softDark');
  const front = mk('g', {}, svg);
  const fBack = new Flecks(back, 18, [360, 200, 1080, 760], 11, { o: .6 });
  const fFront = new Flecks(front, 16, [380, 230, 1060, 780], 23);
  return {
    render(now) {
      const t = reduced ? 0 : now / 1000, w = t * 2 * Math.PI / 5.2;
      const bob = Math.sin(w) * 10, rot = Math.sin(w + 1) * 1.4;
      tee.root.setAttribute('transform', `translate(720 ${(490 + bob).toFixed(2)}) rotate(${rot.toFixed(2)}) scale(1.15)`);
      shadow.setAttribute('rx', (190 - bob * 2).toFixed(1));
      shadow.setAttribute('opacity', (.55 - bob * .012).toFixed(3));
      fBack.update(t); fFront.update(t);
    },
  };
})();

/* ---------- S2: the tee rides in whole, then splits into its pattern pieces ---------- */
const S2 = (() => {
  const svg = $('#sc2');
  const tapeBack = buildTape(svg, 'M 180,560 C 360,420 520,640 700,520 S 1000,300 1240,420', 'mt1');
  const tee = buildTee(svg, 'softLight');
  const tapeFront = buildTape(svg, 'M 300,700 C 500,610 640,760 860,650 S 1150,560 1300,640', 'mt2', 13);
  const flecks = new Flecks(mk('g', {}, svg), 22, [260, 180, 1200, 760], 37);
  // where each piece lands when the tee opens (local tee units)
  const FAN = {
    back:    { x: -175, y: -10, r: -9,  ph: 0 },
    sleeveL: { x: -230, y: 85,  r: -24, ph: 1.3 },
    sleeveR: { x: 250,  y: 70,  r: 22,  ph: 2.1 },
    front:   { x: 95,   y: 15,  r: 5,   ph: 3.4 },
    collar:  { x: 210,  y: -110, r: 14, ph: 4.6 },
  };
  return {
    splitAt: Infinity,
    render(now) {
      const t = reduced ? 0 : now / 1000;
      const raw = reduced ? 1 : clamp01((now - this.splitAt) / 900);
      const p = easeOutBack(raw);
      tee.root.setAttribute('transform', `translate(740 ${(470 + Math.sin(t * 1.2) * 6).toFixed(2)}) scale(1.05)`);
      for (const name in FAN) {
        const F = FAN[name], part = tee.parts[name];
        const dx = F.x * p + Math.sin(t * .9 + F.ph) * 5 * raw;
        const dy = F.y * p + Math.sin(t * 1.1 + F.ph) * 7 * raw;
        const r = F.r * p + Math.sin(t * .7 + F.ph) * .9 * raw;
        part.g.setAttribute('transform', `translate(${dx.toFixed(2)} ${dy.toFixed(2)}) rotate(${r.toFixed(2)} ${part.c[0]} ${part.c[1]})`);
        part.outline.setAttribute('opacity', clamp01((raw - .45) * 2).toFixed(3));
      }
      const q = reduced ? 1 : easeInOut(clamp01((now - this.splitAt - 150) / 1200));
      tapeBack.set(q, -t * 14);
      tapeFront.set(clamp01(q * 1.15 - .15), t * 12);
      flecks.update(t);
    },
  };
})();

/* ---------- S3: folded tees + tape roll drop onto a round stone board ---------- */
const S3 = (() => {
  const svg = $('#sc3');
  const BX = 915, BY = 540;
  mk('ellipse', { cx: BX, cy: BY + 60, rx: 450, ry: 40, fill: '#000', opacity: .6, filter: 'url(#blur8)' }, svg);
  mk('path', { d: `M ${BX - 430},${BY} A 430 110 0 0 0 ${BX + 430},${BY} L ${BX + 430},${BY + 34} A 430 110 0 0 1 ${BX - 430},${BY + 34} Z`, fill: 'url(#gStoneSide)' }, svg);
  mk('ellipse', { cx: BX, cy: BY, rx: 430, ry: 110, fill: 'url(#gBoardTop)' }, svg);
  mk('ellipse', { cx: BX, cy: BY, rx: 429, ry: 109, fill: 'none', stroke: 'rgba(194,166,112,.13)', 'stroke-width': 1.5 }, svg);
  const ambient = new Flecks(mk('g', {}, svg), 14, [520, 230, 1320, 600], 53, { vy: 9, o: .5 });
  const sh1 = mk('ellipse', { cx: 870, cy: 548, rx: 175, ry: 26, fill: '#000', filter: 'url(#blur8)', opacity: 0 }, svg);
  const sh2 = mk('ellipse', { cx: 1170, cy: 580, rx: 85, ry: 18, fill: '#000', filter: 'url(#blur8)', opacity: 0 }, svg);
  // each drop: start time (s) and fall duration; it lands at 75% of the duration
  const items = [
    { g: buildFolded(svg, 'gFront', 'gSide', 'gInside'), x: 860, y: 506, r: 0, r0: -9, at: .70, dur: .55, sh: sh1 },
    { g: buildFolded(svg, 'gNavy', 'gNavySide', 'gNavyIn'), x: 874, y: 470, r: -3, r0: 8, at: .88, dur: .55 },
  ];
  const tape = buildTape(svg, 'M 1110,575 C 1060,610 990,598 920,606 S 790,615 720,592', 'mt3', 12);
  items.push({ g: buildRoll(svg), x: 1170, y: 556, r: 0, r0: 14, at: 1.55, dur: .5, sh: sh2 });
  const burst = new Burst(mk('g', {}, svg), 30, 1170, 548, 71);
  const BURST_AT = 1.55 + .5 * .75, FALL = 720;
  // fall with gravity, then one small bounce
  const fallOffset = tau => tau < .75 ? FALL * (1 - Math.pow(tau / .75, 2)) : -18 * Math.sin(Math.PI * (tau - .75) / .25);
  return {
    t0: Infinity,
    render(now) {
      const e = reduced ? 99 : (now - this.t0) / 1000;
      for (const it of items) {
        const tau = (e - it.at) / it.dur;
        if (tau < 0) { it.g.setAttribute('opacity', 0); if (it.sh) it.sh.setAttribute('opacity', 0); continue; }
        const k = clamp01(tau), off = k >= 1 ? 0 : fallOffset(k);
        const r = it.r + it.r0 * (1 - clamp01(tau / .75));
        it.g.setAttribute('opacity', 1);
        it.g.setAttribute('transform', `translate(${it.x} ${(it.y - off).toFixed(2)}) rotate(${r.toFixed(2)})`);
        if (it.sh) it.sh.setAttribute('opacity', (.6 * (1 - clamp01(off / FALL))).toFixed(3));
      }
      tape.set(reduced ? 1 : easeInOut(clamp01((e - BURST_AT) / .7)), 0);
      burst.update(reduced ? -1 : e - BURST_AT);
      ambient.update(reduced ? 0 : now / 1000);
    },
  };
})();

MTM.scenes = { S1, S2, S3 };
})();
