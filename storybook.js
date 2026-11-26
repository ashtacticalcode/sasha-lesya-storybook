// evening-storybook-2d / storybook.js
// Interactive Canvas 2D Pop-Up Storybook: Cover ("Саша + Леся") + 4 Evening Pop-Up Spreads + Flying Paper Balloons.
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { FlapSpring, windSway } from 'papercraft/lib/paper-motion.js';
import { PaperSound } from 'papercraft/lib/paper-sound.js';

const T0 = performance.now();
const Q_ = new URLSearchParams(location.search);
if (Q_.has('capture')) document.getElementById('hud')?.remove();

const cv = document.getElementById('c');
const g = cv.getContext('2d');
const SS = Math.max(1, Number(Q_.get('ss')) || 1);
const SIZE_PARAM = (() => {
  const m = /^(\d+)x(\d+)$/i.exec(Q_.get('size') || '');
  return m ? [Number(m[1]), Number(m[2])] : null;
})();

function resize() {
  if (SIZE_PARAM) {
    const [w, h] = SIZE_PARAM;
    const k = Math.min(1, innerWidth / w, innerHeight / h);
    cv.width = w * SS; cv.height = h * SS;
    Object.assign(cv.style, { position: 'absolute', width: w * k + 'px', height: h * k + 'px', left: (innerWidth - w * k) / 2 + 'px', top: (innerHeight - h * k) / 2 + 'px' });
  } else {
    const dpr = Math.min(devicePixelRatio || 1, 2) * SS;
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
    Object.assign(cv.style, { position: 'absolute', width: innerWidth + 'px', height: innerHeight + 'px', left: '0px', top: '0px' });
  }
}
resize();

// ---- Palette, Paper Stock & Light --------------------------------------------------------------------------------
const C = {
  desk: '#1f1826',
  cover: '#5b2838',
  coverRim: '#3e1824',
  coverGold: '#e9c87c',
  pageCream: '#efe3cf',
  pageEvening: '#7b6f84',
  cobble: '#cfc3b2',
  sidewalk: '#e3d6c4',
  garden: '#5c6d59',
  wallCream: '#e4cfb4',
  wallRose: '#c89184',
  wallSlate: '#8f9ba9',
  roofPlum: '#57475e',
  roofWine: '#7a4449',
  wood: '#7d5036',
  iron: '#362b35',
  leafA: '#546e59',
  leafB: '#6a7c58',
  leafC: '#b37a4c',
  trunk: '#5b3c2d',
  window: '#ffcb6b',
  shadow: '#2b1b3d',
  kraft: '#c8a882',
  heartDeep: '#8f2d3c',
  heartMid: '#c44959',
  heartLight: '#e57f7f',
  heartGold: '#f6dca8',
};

const PITCH_DEG = 38;
const sinP = Math.sin((PITCH_DEG * Math.PI) / 180);
const cosP = Math.cos((PITCH_DEG * Math.PI) / 180);
const L = (() => { const v = [-0.68, 1.05, 0.42], n = Math.hypot(...v); return v.map((x) => x / n); })();
const sheet = P2.paperSheet({ size: 512, color: '#fbf4e8', seed: 13 });
const D = P2.draw2;

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

// ---- Print & Sprite Builders (Paper Cuts with Lit Edge + Soft Twilight Shadow) -----------------------------------
function makeSprite(pts, paint, { pxPerUnit = 38, seed = 1, glow = false } = {}) {
  const pr = P2.printCard(pts, {
    pxPerUnit, sheet, seed,
    paint: (P) => {
      paint(P);
      P.draw((gg) => {
        const gr = gg.createLinearGradient(0, P.box.y0, 0, P.box.y0 + 0.35);
        gr.addColorStop(0, 'rgba(42,20,32,0.18)');
        gr.addColorStop(1, 'rgba(42,20,32,0)');
        gg.fillStyle = gr;
        gg.fillRect(P.box.x0 - 1, P.box.y0 - 1, P.box.w + 2, 1.2);
      });
      P.rim({ width: 0.075, skip: (x0, y0, x1, y1) => Math.abs(y0 - P.box.y0) < 1e-5 && Math.abs(y1 - P.box.y0) < 1e-5 });
    },
  });
  const q = pr.pxPerUnit, box = pr.box, pad = 4;
  const img = mk(pr.canvas.width + 2 * pad, pr.canvas.height + 2 * pad);
  { const c = img.getContext('2d'); c.filter = glow ? 'saturate(1.22) contrast(1.06)' : 'saturate(1.18) contrast(1.06)'; c.drawImage(pr.canvas, pad, pad); }

  const tint = (src, col) => {
    const c = mk(src.width, src.height), xx = c.getContext('2d');
    xx.drawImage(src, 0, 0); xx.globalCompositeOperation = 'source-in'; xx.fillStyle = col; xx.fillRect(0, 0, c.width, c.height);
    return c;
  };
  const dark = tint(img, '#231429');
  const back = tint(img, P2.mix(pr.mean || C.kraft, C.kraft, 0.65));
  {
    const xx = back.getContext('2d');
    xx.globalCompositeOperation = 'multiply'; xx.fillStyle = xx.createPattern(sheet, 'repeat'); xx.fillRect(0, 0, back.width, back.height);
    xx.globalCompositeOperation = 'destination-in'; xx.drawImage(img, 0, 0);
  }
  const sb = Math.max(2, 0.055 * box.h * q * 0.5), sp = Math.ceil(sb * 2 + 3);
  const shadowImg = mk(pr.canvas.width / 2 + 2 * sp, pr.canvas.height / 2 + 2 * sp);
  {
    const xx = shadowImg.getContext('2d');
    xx.filter = `blur(${sb}px)`; xx.drawImage(pr.canvas, sp, sp, pr.canvas.width / 2, pr.canvas.height / 2);
    xx.filter = 'none'; xx.globalCompositeOperation = 'source-in'; xx.fillStyle = C.shadow; xx.fillRect(0, 0, shadowImg.width, shadowImg.height);
  }
  return { box, q, pad, img, dark, back, shadow: shadowImg, sp };
}

// ---- Reusable Evening Town & Character Artwork (2D Collage Cuts) -------------------------------------------------
const rnd = P2.rng(707);
const mound = (w, h, lobes = 7, depth = 0.18) => P2.roughen(P2.shape.mound(rnd, { w, h, lobes, depth }), rnd);

function artHouse({ w = 5.4, wallH = 3.2, roofH = 2.2, wall = C.wallCream, roof = C.roofPlum, cafe = false, seed = 10 } = {}) {
  const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, wallH], [w / 2 + 0.28, wallH], [0, wallH + roofH], [-w / 2 - 0.28, wallH], [-w / 2, wallH]];
  const paint = (P) => {
    const { box, g: gg } = P;
    P.gradient(P2.shade(wall, 0.08), P2.shade(wall, -0.12), 0.5); P.felt(0.75);
    // Stone base
    P.layer((cx) => { cx.fillStyle = '#92837e'; cx.fillRect(box.x0 - 0.1, box.y0, box.w + 0.2, wallH * 0.22); }, '#92837e', { lip: 0.6 });
    // Roof triangle + scallops
    P.layer((cx) => {
      cx.fillStyle = roof;
      D.poly(cx, [[-w / 2 - 0.3, wallH], [w / 2 + 0.3, wallH], [0, wallH + roofH + 0.1]]);
      cx.fillStyle = '#7e3f3b';
      cx.fillRect(-w * 0.28, wallH + roofH * 0.48, w * 0.14, roofH * 0.56);
    }, roof, { lip: 0.7 });
    P.marks('scallop', { color: P2.shade(roof, -0.35), alpha: 0.5, size: 0.16, region: { ...box, y0: wallH } });
    // Door
    P.layer((cx) => {
      cx.fillStyle = cafe ? '#6c383d' : '#4d3b46';
      D.rect(cx, -w * 0.28, 0, w * 0.2, wallH * 0.44, 0.05);
      D.ell(cx, -w * 0.18, wallH * 0.44, w * 0.1, wallH * 0.14);
    }, '#4d3b46', { lip: 0.5 });
    // Glowing amber windows
    for (const [wx, wy, ww, wh] of [[w * 0.12, wallH * 0.28, w * 0.22, wallH * 0.28], [-w * 0.24, wallH * 0.6, w * 0.2, wallH * 0.24], [w * 0.12, wallH * 0.6, w * 0.2, wallH * 0.24]]) {
      P.layer((cx) => { cx.fillStyle = '#2d1f22'; D.rect(cx, wx - 0.06, wy - 0.06, ww + 0.12, wh + 0.12, 0.04); }, '#2d1f22', { lip: 0.5 });
      P.draw(() => {
        gg.fillStyle = C.window; D.rect(gg, wx, wy, ww, wh, 0.03);
        gg.fillStyle = '#fff5d8'; D.ell(gg, wx + ww * 0.5, wy + wh * 0.32, ww * 0.12, wh * 0.14);
        gg.fillStyle = '#2d1f22'; gg.fillRect(wx + ww * 0.47, wy, ww * 0.06, wh); gg.fillRect(wx, wy + wh * 0.47, ww, wh * 0.06);
      });
    }
    if (cafe) {
      P.layer((cx) => {
        cx.fillStyle = '#8b3e46'; D.rect(cx, -w * 0.4, wallH * 0.46, w * 0.8, wallH * 0.14, 0.04);
        cx.fillStyle = '#f2e2c8';
        for (let i = 0; i < 6; i += 2) cx.fillRect(-w * 0.37 + i * w * 0.13, wallH * 0.46, w * 0.065, wallH * 0.14);
      }, '#8b3e46', { lip: 0.6 });
    }
    P.innerShade('#23161e', { alpha: 0.34, blurPx: 9 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 38, seed, glow: true });
}

function artTree(seed = 20, leaf = C.leafA) {
  const h = 6.2, w = 4.6;
  const pts = P2.roughen(P2.shape.radial(P2.rng(seed), { cx: 0, cy: h * 0.62, rx: w * 0.5, ry: h * 0.38, lobes: 8, depth: 0.19, stalk: { w: w * 0.18, base: 0 } }), P2.rng(seed + 1)).map(([x, y]) => [x, y < 0.03 ? 0 : y]);
  const r = P2.rng(seed + 2);
  const paint = (P) => {
    const { box } = P;
    P.gradient(P2.shade(leaf, 0.12), P2.shade(leaf, -0.18), 0.5); P.felt(0.75);
    P.layer((cx) => {
      cx.fillStyle = C.trunk;
      P2.fillLimb(cx, 0, box.y0, 0, box.y0 + box.h * 0.25, 0, box.y0 + box.h * 0.44, box.w * 0.14, box.w * 0.06);
      P2.fillLimb(cx, 0, box.y0 + box.h * 0.34, -box.w * 0.1, box.y0 + box.h * 0.48, -box.w * 0.22, box.y0 + box.h * 0.62, box.w * 0.055, box.w * 0.02);
      P2.fillLimb(cx, 0, box.y0 + box.h * 0.36, box.w * 0.12, box.y0 + box.h * 0.5, box.w * 0.22, box.y0 + box.h * 0.64, box.w * 0.055, box.w * 0.02);
    }, C.trunk, { lip: 0.6 });
    const acc = P2.mix(leaf, '#f0d8a8', 0.36);
    P.layer((cx) => {
      cx.fillStyle = acc;
      for (let i = 0; i < 14; i++) P2.fillLeaf(cx, (r() - 0.5) * box.w * 0.65, box.y0 + box.h * (0.38 + r() * 0.5), box.w * 0.13, r() * 6.28, 0.45);
    }, acc, { lip: 0.6 });
    P.innerShade('#1f1a24', { alpha: 0.34, blurPx: 9 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 36, seed });
}

function artBush(seed = 30, col = C.leafB) {
  const w = 3.8, pts = mound(w, w * 0.44, 6, 0.18);
  const inner = P2.mix(col, '#e7c68d', 0.42), r = P2.rng(seed);
  const paint = (P) => {
    P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.14), 0.5); P.felt(0.72);
    P.layer((cx) => {
      cx.fillStyle = inner;
      D.ell(cx, 0, P.box.h * 0.35, P.box.w * 0.36, P.box.h * 0.28);
      cx.fillStyle = '#f2b89e';
      for (let i = 0; i < 5; i++) D.ell(cx, (r() - 0.5) * P.box.w * 0.55, P.box.h * (0.28 + r() * 0.35), P.box.w * 0.05, P.box.w * 0.05);
    }, inner, { lip: 0.5 });
    P.innerShade('#1d1720', { alpha: 0.32, blurPx: 7 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 36, seed });
}

function artLamp(seed = 40) {
  const pts = P2.fromDrawing((cx) => {
    D.rect(cx, -0.22, 0, 0.44, 0.2, 0.05);
    D.rect(cx, -0.075, 0.15, 0.15, 2.35);
    D.rect(cx, -0.26, 2.45, 0.52, 0.60, 0.06);
    D.poly(cx, [[-0.36, 3.02], [0, 3.38], [0.36, 3.02]]);
  }, { w: 0.9, h: 3.5, name: 'lamp' });
  const paint = (P) => {
    const { box, g: gg } = P;
    P.gradient('#493b48', C.iron, 0.4); P.felt(0.6);
    P.draw(() => {
      gg.fillStyle = '#ffe596'; D.rect(gg, box.x0 + box.w * 0.24, box.y0 + box.h * 0.72, box.w * 0.52, box.h * 0.15, 0.03);
      gg.fillStyle = C.iron; gg.fillRect(box.x0 + box.w * 0.47, box.y0 + box.h * 0.72, box.w * 0.06, box.h * 0.15);
    });
    P.innerShade('#1a121b', { alpha: 0.35, blurPx: 5 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 46, seed, glow: true });
}

function artBench(seed = 50) {
  const pts = P2.fromDrawing((cx) => {
    D.rect(cx, -1.25, 0, 0.18, 0.72); D.rect(cx, 1.07, 0, 0.18, 0.72);
    D.rect(cx, -1.32, 0.4, 2.64, 0.24, 0.04); D.rect(cx, -1.28, 0.78, 2.56, 0.58, 0.08);
    D.rect(cx, -1.16, 0.56, 0.18, 0.34); D.rect(cx, 0.98, 0.56, 0.18, 0.34);
  }, { w: 2.8, h: 1.45, name: 'bench' });
  const paint = (P) => {
    const { box } = P;
    P.gradient('#9a6a44', C.wood, 0.5); P.felt(0.7);
    P.layer((cx) => { cx.fillStyle = '#b47f52'; for (let i = 0; i < 3; i++) cx.fillRect(box.x0 + 0.05, box.y0 + box.h * (0.58 + i * 0.13), box.w - 0.1, box.h * 0.08); }, '#b47f52', { lip: 0.5 });
    P.layer((cx) => { cx.fillStyle = C.iron; cx.fillRect(box.x0, box.y0, box.w * 0.09, box.h * 0.62); cx.fillRect(box.x1 - box.w * 0.09, box.y0, box.w * 0.09, box.h * 0.62); }, C.iron, { lip: 0.4 });
    P.innerShade('#261710', { alpha: 0.34, blurPx: 5 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 44, seed });
}

function artMilasha(seed = 60) {
  const fawn = '#dfd0b8', fawnShade = '#cbba9f', mask = '#3e3336', earPink = '#e2a39e', collar = '#b64446';
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    // Compact pied French bulldog with large upright bat ears
    cx.fillStyle = ink(fawnShade); D.rect(cx, -0.36, 0.06, 0.72, 0.56, 0.22); // compact body
    cx.fillStyle = ink(fawn); D.rect(cx, -0.26, 0, 0.18, 0.34, 0.06); D.rect(cx, 0.08, 0, 0.18, 0.34, 0.06); // short legs
    cx.fillStyle = ink(collar, 'print'); D.rect(cx, -0.24, 0.52, 0.48, 0.1, 0.04);
    cx.fillStyle = ink('#e8c45e', 'print'); D.ell(cx, 0, 0.47, 0.05, 0.05);
    // Big upright bat ears
    cx.fillStyle = ink(mask); D.ell(cx, -0.22, 1.08, 0.11, 0.22, 0.16); D.ell(cx, 0.22, 1.08, 0.11, 0.22, -0.16);
    cx.fillStyle = ink(earPink, 'print'); D.ell(cx, -0.22, 1.06, 0.06, 0.14, 0.16); D.ell(cx, 0.22, 1.06, 0.06, 0.14, -0.16);
    // Round flat-faced head + patches + dark nose
    cx.fillStyle = ink(fawn); D.ell(cx, 0, 0.80, 0.31, 0.28);
    cx.fillStyle = ink(mask, 'print'); D.ell(cx, -0.13, 0.85, 0.09, 0.085); D.ell(cx, 0.13, 0.85, 0.09, 0.085);
    cx.fillStyle = ink('#1e1518', 'print'); D.ell(cx, -0.13, 0.85, 0.04, 0.042); D.ell(cx, 0.13, 0.85, 0.04, 0.042);
    cx.fillStyle = ink('#fff4e2', 'print'); D.ell(cx, -0.14, 0.86, 0.014, 0.014); D.ell(cx, 0.12, 0.86, 0.014, 0.014);
    cx.fillStyle = ink('#261b1e', 'print'); D.ell(cx, 0, 0.74, 0.07, 0.048);
    cx.fillStyle = ink('#e68f8b', 'print'); D.ell(cx, 0, 0.64, 0.045, 0.032);
  }, { w: 1.05, h: 1.4, name: 'milasha' });
  return makeSprite(pts, paint, { pxPerUnit: 56, seed });
}

function artPerson({ coat, scarf, trousers, hair, hat = null, seed = 70, scale = 1 } = {}) {
  const skin = '#f2d9bc';
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink(trousers); D.rect(cx, -0.22 * scale, 0, 0.18 * scale, 0.78 * scale, 0.05 * scale); D.rect(cx, 0.04 * scale, 0, 0.18 * scale, 0.78 * scale, 0.05 * scale);
    cx.fillStyle = ink('#3a251d'); D.rect(cx, -0.24 * scale, 0, 0.22 * scale, 0.18 * scale, 0.05 * scale); D.rect(cx, 0.02 * scale, 0, 0.22 * scale, 0.18 * scale, 0.05 * scale);
    cx.fillStyle = ink(coat); D.rect(cx, -0.38 * scale, 0.68 * scale, 0.76 * scale, 1.24 * scale, 0.2 * scale);
    cx.fillStyle = ink(coat); D.rect(cx, -0.52 * scale, 1.08 * scale, 0.18 * scale, 0.62 * scale, 0.08 * scale); D.rect(cx, 0.34 * scale, 1.08 * scale, 0.18 * scale, 0.62 * scale, 0.08 * scale);
    cx.fillStyle = ink(skin); D.ell(cx, -0.43 * scale, 1.04 * scale, 0.08 * scale, 0.08 * scale); D.ell(cx, 0.43 * scale, 1.04 * scale, 0.08 * scale, 0.08 * scale);
    cx.fillStyle = ink(scarf); D.poly(cx, [[-0.26 * scale, 1.92 * scale], [0.26 * scale, 1.92 * scale], [0.18 * scale, 1.66 * scale], [-0.18 * scale, 1.66 * scale]]);
    cx.fillStyle = ink(P2.shade(scarf, -0.14), 'print'); D.rect(cx, -0.05 * scale, 1.38 * scale, 0.13 * scale, 0.34 * scale, 0.04 * scale);
    cx.fillStyle = ink(skin); D.ell(cx, 0, 2.24 * scale, 0.34 * scale, 0.35 * scale);
    cx.fillStyle = ink(hair, 'print'); D.rect(cx, -0.28 * scale, 2.36 * scale, 0.56 * scale, 0.14 * scale, 0.06 * scale);
    cx.fillStyle = ink('#261510', 'print'); D.ell(cx, -0.11 * scale, 2.22 * scale, 0.038 * scale, 0.046 * scale); D.ell(cx, 0.11 * scale, 2.22 * scale, 0.038 * scale, 0.046 * scale);
    cx.fillStyle = ink('#d89378', 'print'); D.ell(cx, -0.17 * scale, 2.13 * scale, 0.05 * scale, 0.03 * scale); D.ell(cx, 0.17 * scale, 2.13 * scale, 0.05 * scale, 0.03 * scale);
    cx.fillStyle = ink('#8d4133', 'print'); D.rect(cx, -0.06 * scale, 2.05 * scale, 0.12 * scale, 0.028 * scale, 0.014 * scale);
    if (hat) {
      cx.fillStyle = ink(hat); D.ell(cx, 0, 2.58 * scale, 0.38 * scale, 0.17 * scale);
      cx.fillStyle = ink(P2.shade(hat, -0.2)); D.rect(cx, -0.34 * scale, 2.42 * scale, 0.68 * scale, 0.1 * scale, 0.04 * scale);
      cx.fillStyle = ink(hat); D.ell(cx, 0, 2.75 * scale, 0.06 * scale, 0.05 * scale);
    }
  }, { w: 1.4 * scale, h: 3.1 * scale, name: 'person' });
  return makeSprite(pts, paint, { pxPerUnit: 52, seed });
}

function artHeartLayer(w, h, baseH, col, accent, glowCenter, seed) {
  const pts = [[-w * 0.12, 0], [w * 0.12, 0]];
  for (let i = 1; i < 40; i++) {
    const t = -Math.PI + (2 * Math.PI * i) / 40;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push([(x / 16) * (w / 2), baseH + ((y + 17) / 30) * (h - baseH)]);
  }
  const r = P2.rng(seed);
  const paint = (P) => {
    const { box, g: gg } = P;
    P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.16), 0.5); P.felt(0.75);
    P.layer((cx) => {
      cx.fillStyle = accent;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        P2.fillLeaf(cx, Math.cos(a) * box.w * 0.3, box.y0 + box.h * 0.56 + Math.sin(a) * box.h * 0.24, box.w * 0.085, a + 0.5, 0.5);
      }
      if (glowCenter) D.ell(cx, 0, box.y0 + box.h * 0.54, box.w * 0.26, box.h * 0.22);
    }, accent, { lip: 0.7 });
    P.draw(() => {
      gg.fillStyle = P2.rgba('#fff3d6', 0.6);
      for (let i = 0; i < 10; i++) D.ell(gg, (r() - 0.5) * box.w * 0.62, box.y0 + box.h * (0.3 + r() * 0.52), box.w * 0.02, box.w * 0.02);
    });
    P.innerShade('#2a0d16', { alpha: 0.34, blurPx: 9 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 42, seed, glow: glowCenter });
}

// Pre-bake shared sprites once at boot
const SPR = {
  houseA: artHouse({ wall: C.wallCream, roof: C.roofPlum, seed: 11 }),
  houseCafe: artHouse({ w: 5.8, wallH: 3.4, roofH: 2.3, wall: C.wallRose, roof: C.roofWine, cafe: true, seed: 12 }),
  houseSlate: artHouse({ w: 5.2, wallH: 3.3, roofH: 2.2, wall: C.wallSlate, roof: '#425363', seed: 13 }),
  treeA: artTree(21, C.leafA),
  treeB: artTree(22, C.leafC),
  bushA: artBush(31, C.leafA),
  bushB: artBush(32, C.leafB),
  lamp: artLamp(41),
  bench: artBench(51),
  milasha: artMilasha(61),
  sasha: artPerson({ coat: '#a66246', scarf: '#ecd8b6', trousers: '#363342', hair: '#3b2421', seed: 71, scale: 1.0 }),
  lesya: artPerson({ coat: '#73445e', scarf: '#dfb05a', trousers: '#2d2838', hair: '#693829', hat: '#e4cfac', seed: 72, scale: 0.96 }),
  son1: artPerson({ coat: '#4c768d', scarf: '#f0cf7b', trousers: '#2e3445', hair: '#4a2b20', hat: '#d6784f', seed: 73, scale: 0.62 }),
  son2: artPerson({ coat: '#5e825a', scarf: '#e99d8b', trousers: '#2d333d', hair: '#6b3b27', hat: '#ebd59b', seed: 74, scale: 0.55 }),
  heart: [
    artHeartLayer(6.8, 6.4, 0.45, C.heartDeep, '#b64a5b', false, 81),
    artHeartLayer(5.5, 5.2, 0.68, C.heartMid, '#eba1a1', false, 82),
    artHeartLayer(4.2, 4.0, 0.94, C.heartLight, '#f9e1bc', false, 83),
    artHeartLayer(2.4, 2.3, 1.40, C.heartGold, '#fff3d6', true, 84),
  ],
};

// ---- Flying Paper Balloons (Procedural Paper Cut-Outs Floating Across Every Page) ---------------------------------
const BALLOON_COLORS = ['#d8656b', '#e8aa5d', '#6f9ea8', '#b87aa0', '#f0cf82'];
const balloons = Array.from({ length: 11 }, (_, i) => ({
  u: (i * 0.13 + 0.08) % 1,
  v: 0.15 + (i % 5) * 0.15,
  r: 14 + (i % 4) * 4,
  col: BALLOON_COLORS[i % BALLOON_COLORS.length],
  speed: 0.018 + (i % 3) * 0.007,
  phase: i * 1.4,
  swayAmp: 12 + (i % 3) * 5,
}));

function drawBalloons(time, bookBox, count = 8) {
  for (let i = 0; i < count; i++) {
    const b = balloons[i];
    const progress = (b.u + time * b.speed) % 1.15 - 0.08;
    const x = bookBox.x + bookBox.w * (0.08 + ((i * 0.17 + 0.07) % 0.84)) + Math.sin(time * 1.1 + b.phase) * b.swayAmp;
    const y = bookBox.y + bookBox.h * (0.92 - progress * 0.85);
    const tilt = Math.sin(time * 1.6 + b.phase) * 0.14;
    const sc = (cv.width / 1600) * (b.r / 16);

    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(sc, sc);

    // Paper string
    g.strokeStyle = 'rgba(245, 232, 208, 0.65)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(0, 18);
    g.quadraticCurveTo(Math.sin(time * 2 + b.phase) * 5, 34, -2, 52);
    g.stroke();

    // Soft shadow behind paper balloon
    g.fillStyle = 'rgba(26, 14, 34, 0.25)';
    g.beginPath();
    g.ellipse(3, 4, 14, 17, 0, 0, Math.PI * 2);
    g.fill();

    // Cut paper balloon body + lit rim + tie knot
    g.fillStyle = b.col;
    g.beginPath();
    g.ellipse(0, 0, 14, 17, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(-3, 16); g.lineTo(3, 16); g.lineTo(0, 20); g.closePath();
    g.fill();

    // Lit paper highlight crescent on top-left
    g.fillStyle = 'rgba(255, 244, 224, 0.35)';
    g.beginPath();
    g.ellipse(-4.5, -5, 4, 6.5, -0.3, 0, Math.PI * 2);
    g.fill();

    // Cut outline
    g.strokeStyle = '#2d1a22';
    g.lineWidth = 1.5;
    g.beginPath();
    g.ellipse(0, 0, 14, 17, 0, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }
}

// ---- Printed Ground Texture Per Spread ---------------------------------------------------------------------------
function makePageGround(mode, seed) {
  const W = 1200, H = 680;
  const c = mk(W, H), x = c.getContext('2d'), r = P2.rng(seed);
  x.fillStyle = C.pageEvening; x.fillRect(0, 0, W, H);

  // Twilight watercolour washes
  for (const [n, r0, r1, a, col] of [[30, 80, 200, 0.32, '#695d74'], [50, 35, 95, 0.22, '#918394'], [120, 10, 35, 0.14, '#5a4e64']]) {
    for (let i = 0; i < n; i++) {
      const px = r() * W, py = r() * H, rr = r0 + r() * (r1 - r0);
      const gr = x.createRadialGradient(px, py, 0, px, py, rr);
      gr.addColorStop(0, P2.rgba(col, a * 0.6)); gr.addColorStop(0.8, P2.rgba(col, a)); gr.addColorStop(1, P2.rgba(col, 0));
      x.fillStyle = gr; x.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
  }

  // Garden patches
  x.fillStyle = P2.rgba(C.garden, 0.65);
  x.beginPath(); x.roundRect(70, 140, 300, 220, 36); x.fill();
  x.beginPath(); x.roundRect(820, 160, 300, 230, 36); x.fill();

  // Curved cobblestone street across the spread
  x.lineCap = 'round'; x.lineJoin = 'round';
  const drawLane = (w, col) => {
    x.strokeStyle = col; x.lineWidth = w; x.beginPath();
    if (mode === 1) { x.moveTo(140, 660); x.bezierCurveTo(360, 480, 740, 420, 1040, 120); }
    else if (mode === 2) { x.moveTo(40, 480); x.bezierCurveTo(380, 410, 760, 410, 1160, 470); }
    else { x.moveTo(60, 550); x.bezierCurveTo(360, 430, 820, 430, 1140, 540); }
    x.stroke();
  };
  drawLane(196, C.sidewalk);
  drawLane(150, C.cobble);
  drawLane(110, '#dad0c0');

  // Warm lamp light pools on the cobblestones
  const pools = mode === 1 ? [[660, 410]] : mode === 2 ? [[360, 410], [840, 410]] : [[600, 370]];
  for (const [px, py] of pools) {
    const gr = x.createRadialGradient(px, py, 10, px, py, 190);
    gr.addColorStop(0, 'rgba(255, 214, 128, 0.35)');
    gr.addColorStop(1, 'rgba(255, 214, 128, 0)');
    x.fillStyle = gr; x.fillRect(px - 200, py - 200, 400, 400);
  }

  x.globalCompositeOperation = 'multiply';
  x.fillStyle = x.createPattern(sheet, 'repeat');
  x.fillRect(0, 0, W, H);
  return c;
}

const SPREAD_GROUNDS = {
  1: makePageGround(1, 101),
  2: makePageGround(2, 102),
  3: makePageGround(3, 103),
  4: makePageGround(3, 104),
};

// ---- Storyboard Pages Definition (Cover + 4 Pop-Up Pages) --------------------------------------------------------
const PAGES = [
  { id: 0, title: 'Обкладинка', caption: 'Саша + Леся · Вечірній сторібук', kind: 'cover', items: [] },
  {
    id: 1, title: 'Сторінка 1 / 4', caption: 'Тихий вечір: затишний будиночок і пустотлива Мілаша',
    items: [
      { id: 'tree1', spr: SPR.treeB, x: -9.5, z: -4.2, sway: 0.7, delay: 0.25 },
      { id: 'tree2', spr: SPR.treeA, x: 9.8, z: -3.8, sway: 0.7, delay: 0.35 },
      { id: 'house1', spr: SPR.houseA, x: -3.8, z: -2.8, sway: 0.05, delay: 0.45, smoke: [-4.9, 5.2, -2.8] },
      { id: 'bush1', spr: SPR.bushA, x: -8.0, z: -0.6, sway: 0.5, delay: 0.55 },
      { id: 'bush2', spr: SPR.bushB, x: 7.4, z: -1.4, sway: 0.5, delay: 0.65 },
      { id: 'lamp1', spr: SPR.lamp, x: 3.4, z: -1.6, sway: 0.1, delay: 0.75 },
      { id: 'milasha1', spr: SPR.milasha, x: 0.6, z: 1.5, sway: 0.15, delay: 1.05, role: 'milasha_hop' },
    ],
  },
  {
    id: 2, title: 'Сторінка 2 / 4', caption: 'Назустріч вечором: Саша та Леся крокують вуличкою, Мілаша поруч',
    items: [
      { id: 'tree2a', spr: SPR.treeA, x: -10.5, z: -4.5, sway: 0.7, delay: 0.2 },
      { id: 'tree2b', spr: SPR.treeB, x: 10.6, z: -4.2, sway: 0.7, delay: 0.28 },
      { id: 'cafe2', spr: SPR.houseCafe, x: -4.2, z: -3.2, sway: 0.05, delay: 0.38, smoke: [-5.5, 5.5, -3.2] },
      { id: 'house2', spr: SPR.houseSlate, x: 4.8, z: -3.2, sway: 0.05, delay: 0.46, smoke: [3.6, 5.3, -3.2] },
      { id: 'lamp2a', spr: SPR.lamp, x: -6.8, z: -0.8, sway: 0.1, delay: 0.54 },
      { id: 'lamp2b', spr: SPR.lamp, x: 6.8, z: -0.8, sway: 0.1, delay: 0.62 },
      { id: 'bench2', spr: SPR.bench, x: 0.0, z: -1.4, sway: 0.05, delay: 0.70 },
      { id: 'bush2a', spr: SPR.bushA, x: -9.2, z: 1.2, sway: 0.5, delay: 0.78 },
      { id: 'bush2b', spr: SPR.bushB, x: 9.0, z: 1.4, sway: 0.5, delay: 0.84 },
      { id: 'sasha2', spr: SPR.sasha, x: -7.5, z: 1.8, sway: 0.15, delay: 1.15, role: 'sasha_walk' },
      { id: 'lesya2', spr: SPR.lesya, x: 7.5, z: 1.8, sway: 0.15, delay: 1.25, role: 'lesya_walk' },
      { id: 'milasha2', spr: SPR.milasha, x: -4.2, z: 2.3, sway: 0.15, delay: 1.0, role: 'milasha_trot' },
    ],
  },
  {
    id: 3, title: 'Сторінка 3 / 4', caption: 'Зустріч під вечірнім ліхтарем — розкривається велике паперове серце',
    items: [
      { id: 'tree3a', spr: SPR.treeB, x: -10.4, z: -4.2, sway: 0.7, delay: 0.2 },
      { id: 'tree3b', spr: SPR.treeA, x: 10.4, z: -4.0, sway: 0.7, delay: 0.25 },
      { id: 'house3a', spr: SPR.houseA, x: -6.8, z: -3.2, sway: 0.05, delay: 0.32, smoke: [-7.9, 5.2, -3.2] },
      { id: 'house3b', spr: SPR.houseCafe, x: 6.8, z: -3.1, sway: 0.05, delay: 0.38, smoke: [5.5, 5.5, -3.1] },
      { id: 'heart0', spr: SPR.heart[0], x: 0.0, z: -2.5, sway: 0.08, delay: 1.75 },
      { id: 'heart1', spr: SPR.heart[1], x: 0.0, z: -2.2, sway: 0.1, delay: 1.92 },
      { id: 'heart2', spr: SPR.heart[2], x: 0.0, z: -1.9, sway: 0.12, delay: 2.08 },
      { id: 'heart3', spr: SPR.heart[3], x: 0.0, z: -1.6, sway: 0.14, delay: 2.25 },
      { id: 'lamp3', spr: SPR.lamp, x: 2.8, z: -0.9, sway: 0.1, delay: 0.45 },
      { id: 'bench3', spr: SPR.bench, x: -2.6, z: -0.7, sway: 0.05, delay: 0.52 },
      { id: 'bush3a', spr: SPR.bushB, x: -9.0, z: 1.4, sway: 0.5, delay: 0.6 },
      { id: 'bush3b', spr: SPR.bushA, x: 8.8, z: 1.5, sway: 0.5, delay: 0.66 },
      { id: 'sasha3', spr: SPR.sasha, x: -0.85, z: 1.5, sway: 0.12, delay: 0.95 },
      { id: 'lesya3', spr: SPR.lesya, x: 0.85, z: 1.5, sway: 0.12, delay: 1.05, flip: -1 },
      { id: 'milasha3', spr: SPR.milasha, x: 2.45, z: 2.1, sway: 0.12, delay: 1.2, role: 'milasha_hop' },
    ],
  },
  {
    id: 4, title: 'Сторінка 4 / 4', caption: 'Щасливе продовження: у Саші та Лесі з’явилися двоє синів',
    items: [
      { id: 'tree4a', spr: SPR.treeA, x: -10.4, z: -4.2, sway: 0.7, delay: 0.2 },
      { id: 'tree4b', spr: SPR.treeB, x: 10.4, z: -4.0, sway: 0.7, delay: 0.26 },
      { id: 'house4a', spr: SPR.houseCafe, x: -6.8, z: -3.2, sway: 0.05, delay: 0.34, smoke: [-8.1, 5.5, -3.2] },
      { id: 'house4b', spr: SPR.houseSlate, x: 6.8, z: -3.2, sway: 0.05, delay: 0.4, smoke: [5.6, 5.3, -3.2] },
      { id: 'heart4', spr: SPR.heart[2], x: 0.0, z: -2.6, sway: 0.1, delay: 0.52 },
      { id: 'heart4b', spr: SPR.heart[3], x: 0.0, z: -2.25, sway: 0.12, delay: 0.65 },
      { id: 'bench4', spr: SPR.bench, x: -3.4, z: -0.9, sway: 0.05, delay: 0.48 },
      { id: 'lamp4', spr: SPR.lamp, x: 3.6, z: -1.0, sway: 0.1, delay: 0.56 },
      { id: 'bush4a', spr: SPR.bushA, x: -9.0, z: 1.4, sway: 0.5, delay: 0.62 },
      { id: 'bush4b', spr: SPR.bushB, x: 8.8, z: 1.4, sway: 0.5, delay: 0.68 },
      { id: 'sasha4', spr: SPR.sasha, x: -2.15, z: 1.4, sway: 0.12, delay: 0.9 },
      { id: 'son1', spr: SPR.son1, x: -0.75, z: 1.85, sway: 0.15, delay: 1.35, role: 'kid_hop1' },
      { id: 'son2', spr: SPR.son2, x: 0.65, z: 1.9, sway: 0.15, delay: 1.5, role: 'kid_hop2' },
      { id: 'lesya4', spr: SPR.lesya, x: 2.05, z: 1.4, sway: 0.12, delay: 0.98, flip: -1 },
      { id: 'milasha4', spr: SPR.milasha, x: 3.45, z: 2.0, sway: 0.12, delay: 1.15, role: 'milasha_hop' },
    ],
  },
];

// ---- Runtime State & Page-Turn Sound / Animation -----------------------------------------------------------------
const sound = new PaperSound({ volume: 0.95 });
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => sound.unlock());

let currentPage = Math.max(0, Math.min(4, Number(Q_.get('page')) || 0));
let targetPage = currentPage;
let turnPhase = 0; // 0 idle, >0 turning leaf sweep across book
let openState = true;
let pageTime = 0;
let globalTime = 0;
let autoPlay = !Q_.has('capture') && !Q_.has('page');

let activePieces = [];
function buildActivePieces(pageIdx) {
  const spec = PAGES[pageIdx];
  activePieces = spec.items.map((it, idx) => ({
    ...it,
    idNum: pageIdx * 100 + idx,
    baseX: it.x,
    baseZ: it.z,
    y: 0,
    flip: it.flip ?? 1,
    spring: new FlapSpring({ p: 0, size: Math.min(1, it.spr.box.h / 10) }),
    wait: it.delay ?? 0.2,
    pending: openState,
  }));
}
buildActivePieces(currentPage);

const pageLabel = document.getElementById('pageLabel');
const autoBtn = document.getElementById('autoBtn');
const foldBtn = document.getElementById('foldBtn');

function updateHud() {
  if (pageLabel) pageLabel.textContent = PAGES[currentPage].title;
  if (autoBtn) autoBtn.classList.toggle('active', autoPlay);
  if (foldBtn) foldBtn.textContent = openState ? 'Скласти' : 'Розкласти';
}

function goToPage(idx, instant = false) {
  idx = Math.max(0, Math.min(PAGES.length - 1, idx));
  if (idx === currentPage && !instant) return;
  if (instant) {
    currentPage = targetPage = idx;
    turnPhase = 0; pageTime = 0; openState = true;
    buildActivePieces(idx);
    updateHud();
    return;
  }
  targetPage = idx;
  turnPhase = 0.001;
  openState = false;
  for (const p of activePieces) { p.wait = 0.04; p.pending = true; }
  sound.flap({ size: 0.85, up: false, key: `turn-${idx}` });
  updateHud();
}

function toggleFold() {
  openState = !openState;
  for (const p of activePieces) {
    p.wait = openState ? (p.delay ?? 0.2) : 0.08;
    p.pending = true;
  }
  sound.flap({ size: 0.75, up: openState, key: `fold-${currentPage}` });
  updateHud();
}

document.getElementById('prevBtn')?.addEventListener('click', () => { autoPlay = false; goToPage(currentPage - 1); updateHud(); });
document.getElementById('nextBtn')?.addEventListener('click', () => { autoPlay = false; goToPage(currentPage + 1); updateHud(); });
autoBtn?.addEventListener('click', () => { autoPlay = !autoPlay; updateHud(); });
foldBtn?.addEventListener('click', () => { autoPlay = false; toggleFold(); });

addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') { autoPlay = false; goToPage(currentPage + 1); updateHud(); }
  else if (e.key === 'ArrowLeft') { autoPlay = false; goToPage(currentPage - 1); updateHud(); }
  else if (e.key === ' ') { e.preventDefault(); autoPlay = false; toggleFold(); }
});
cv.addEventListener('pointerup', (e) => {
  if (currentPage === 0) { autoPlay = false; goToPage(1); updateHud(); return; }
  if (e.clientX > innerWidth * 0.72) { autoPlay = false; goToPage(currentPage + 1); }
  else if (e.clientX < innerWidth * 0.28) { autoPlay = false; goToPage(currentPage - 1); }
  else { autoPlay = false; toggleFold(); }
  updateHud();
});

// ---- Update Simulation -------------------------------------------------------------------------------------------
function step(dt) {
  globalTime += dt;
  pageTime += dt;

  if (turnPhase > 0) {
    turnPhase += dt * 1.45;
    if (turnPhase >= 0.5 && currentPage !== targetPage) {
      currentPage = targetPage;
      pageTime = 0; openState = true;
      buildActivePieces(currentPage);
      sound.flap({ size: 0.9, up: true, key: `open-${currentPage}` });
      updateHud();
    }
    if (turnPhase >= 1) turnPhase = 0;
  }

  if (autoPlay && turnPhase === 0) {
    const waitLimit = currentPage === 0 ? 4.2 : currentPage === 3 ? 8.0 : 7.0;
    if (pageTime >= waitLimit && currentPage < PAGES.length - 1) {
      goToPage(currentPage + 1);
    }
  }

  for (const p of activePieces) {
    if (p.pending) {
      p.wait -= dt;
      if (p.wait <= 0) {
        p.pending = false;
        p.spring.set(openState ? 1 : 0);
        sound.flap({ size: Math.min(1, p.spr.box.h / 10), up: openState, key: p.idNum });
      }
    }
    p.spring.step(dt);

    // Character animation inside pages
    const moveT = Math.max(0, pageTime - (p.delay ?? 0.5) - 0.5);
    if (p.role === 'sasha_walk') {
      const k = Math.min(1, moveT / 4.2);
      p.x = -7.5 + k * 6.2;
      p.y = Math.abs(Math.sin(moveT * 6.5)) * 0.14 * (k < 0.99 ? 1 : 0);
      p.flip = 1;
    } else if (p.role === 'lesya_walk') {
      const k = Math.min(1, moveT / 4.2);
      p.x = 7.5 - k * 6.2;
      p.y = Math.abs(Math.sin(moveT * 6.5 + 1.2)) * 0.14 * (k < 0.99 ? 1 : 0);
      p.flip = -1;
    } else if (p.role === 'milasha_trot') {
      const k = Math.min(1, moveT / 4.2);
      p.x = -4.2 + k * 4.2 + Math.sin(moveT * 2.5) * 0.45;
      p.y = Math.abs(Math.sin(moveT * 10)) * 0.18 * (k < 0.99 ? 1 : 0.35);
      p.flip = 1;
    } else if (p.role === 'milasha_hop') {
      p.y = Math.max(0, Math.sin(pageTime * 4.2)) * 0.12;
      p.flip = Math.sin(pageTime * 0.8) > -0.35 ? 1 : -1;
    } else if (p.role === 'kid_hop1' || p.role === 'kid_hop2') {
      const ph = p.role === 'kid_hop1' ? 0 : 1.7;
      p.y = Math.abs(Math.sin(pageTime * 3.8 + ph)) * 0.16;
    }
  }
}

// ---- Render Physical Storybook, Pitched 2D Pop-Up Cards, Smoke, Fireflies & Balloons -----------------------------
function drawCover(W, H) {
  const bw = Math.min(W * 0.48, H * 0.66), bh = bw * 1.26;
  const bx = (W - bw) / 2, by = (H - bh) / 2 - H * 0.02;

  // Book cast shadow on dusk desk
  g.save();
  g.fillStyle = 'rgba(8, 4, 14, 0.55)';
  g.beginPath(); g.roundRect(bx + 18, by + 22, bw, bh, 14); g.fill();

  // Stacked cream page edges sticking out on right & bottom
  g.fillStyle = '#e6d6bc';
  g.beginPath(); g.roundRect(bx + 10, by + 8, bw - 2, bh - 4, 10); g.fill();
  g.strokeStyle = '#baa386'; g.lineWidth = 1.5;
  for (let i = 1; i <= 3; i++) {
    g.beginPath(); g.moveTo(bx + bw + 2 + i * 2, by + 12); g.lineTo(bx + bw + 2 + i * 2, by + bh - 4); g.stroke();
  }

  // Hardcover burgundy cloth binding
  const gr = g.createLinearGradient(bx, by, bx + bw, by + bh);
  gr.addColorStop(0, '#6e3144'); gr.addColorStop(0.6, C.cover); gr.addColorStop(1, C.coverRim);
  g.fillStyle = gr;
  g.beginPath(); g.roundRect(bx, by, bw, bh, 12); g.fill();

  // Spine rib shadow on left
  g.fillStyle = 'rgba(20, 8, 16, 0.35)';
  g.fillRect(bx + 18, by + 4, 12, bh - 8);
  g.strokeStyle = C.coverGold; g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(bx + 36, by + 22, bw - 58, bh - 44, 8); g.stroke();

  // Cream-gold cardstock title plaque: "Саша + Леся"
  const pw = bw * 0.72, ph = bh * 0.36, px = bx + (bw - pw) / 2 + 10, py = by + bh * 0.23;
  g.fillStyle = 'rgba(18, 6, 14, 0.32)';
  g.beginPath(); g.roundRect(px + 5, py + 6, pw, ph, 12); g.fill();
  g.fillStyle = '#f8eedc';
  g.beginPath(); g.roundRect(px, py, pw, ph, 12); g.fill();
  g.strokeStyle = '#b48a4e'; g.lineWidth = 2.5;
  g.beginPath(); g.roundRect(px + 8, py + 8, pw - 16, ph - 16, 8); g.stroke();

  g.fillStyle = '#3b1f27';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${Math.round(bw * 0.086)}px Georgia, serif`;
  g.fillText('Саша + Леся', px + pw / 2, py + ph * 0.44);
  g.fillStyle = '#8b414d';
  g.font = `italic ${Math.round(bw * 0.044)}px Georgia, serif`;
  g.fillText('Вечірній паперовий сторібук', px + pw / 2, py + ph * 0.73);

  // Small embossed heart + Milasha silhouette emblem on cover
  const ex = bx + bw * 0.52, ey = by + bh * 0.73;
  g.fillStyle = '#c44959';
  g.beginPath();
  g.arc(ex - 14, ey - 6, 14, 0, Math.PI * 2);
  g.arc(ex + 14, ey - 6, 14, 0, Math.PI * 2);
  g.moveTo(ex - 27, ey - 1); g.lineTo(ex, ey + 27); g.lineTo(ex + 27, ey - 1);
  g.fill();

  g.fillStyle = 'rgba(248, 236, 212, 0.85)';
  g.font = `italic ${Math.round(bw * 0.036)}px Georgia, serif`;
  g.fillText('Натисніть, щоб відкрити книгу →', bx + bw * 0.52, by + bh - 44);
  g.restore();

  drawBalloons(globalTime, { x: bx - bw * 0.25, y: by - bh * 0.05, w: bw * 1.5, h: bh * 1.1 }, 8);
}

function render() {
  const W = cv.width, H = cv.height;
  g.setTransform(1, 0, 0, 1, 0, 0);

  // Warm dark evening tabletop background
  const bg = g.createRadialGradient(W * 0.5, H * 0.45, W * 0.05, W * 0.5, H * 0.5, W * 0.75);
  bg.addColorStop(0, '#32263c'); bg.addColorStop(1, C.desk);
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  if (currentPage === 0 && turnPhase === 0) {
    drawCover(W, H);
    return;
  }

  // Open Double-Spread Book Frame
  const bookW = Math.min(W * 0.88, H * 1.48), bookH = bookW * 0.56;
  const bookX = (W - bookW) / 2, bookY = (H - bookH) / 2 + H * 0.02;

  // Book outer cover shadow & binding rim
  g.fillStyle = 'rgba(6, 3, 12, 0.58)';
  g.beginPath(); g.roundRect(bookX + 12, bookY + 18, bookW, bookH, 16); g.fill();
  g.fillStyle = C.cover;
  g.beginPath(); g.roundRect(bookX - 16, bookY - 12, bookW + 32, bookH + 24, 16); g.fill();
  g.strokeStyle = C.coverGold; g.lineWidth = 2;
  g.beginPath(); g.roundRect(bookX - 10, bookY - 7, bookW + 20, bookH + 14, 13); g.stroke();

  // Cream page stack border
  g.fillStyle = '#e7d9c2';
  g.beginPath(); g.roundRect(bookX - 4, bookY - 3, bookW + 8, bookH + 6, 8); g.fill();

  // Evening spread ground inside book
  g.save();
  g.beginPath(); g.roundRect(bookX, bookY, bookW, bookH, 6); g.clip();
  const groundImg = SPREAD_GROUNDS[currentPage] || SPREAD_GROUNDS[1];
  g.drawImage(groundImg, bookX, bookY, bookW, bookH);

  // Center book gutter shadow
  const gut = g.createLinearGradient(bookX + bookW * 0.46, 0, bookX + bookW * 0.54, 0);
  gut.addColorStop(0, 'rgba(20, 10, 28, 0)');
  gut.addColorStop(0.5, 'rgba(20, 10, 28, 0.34)');
  gut.addColorStop(1, 'rgba(20, 10, 28, 0)');
  g.fillStyle = gut; g.fillRect(bookX + bookW * 0.46, bookY, bookW * 0.08, bookH);
  g.restore();

  // Projection mapping world coords (x in [-13..13], z in [-5..4]) onto the open book spread
  const S = bookW / 26.5;
  const CX = bookX + bookW * 0.5;
  const CY = bookY + bookH * 0.65;
  const DIST = 68;
  const proj = (wx, wy, wz) => {
    const k = DIST / (DIST - wz * cosP);
    return [CX + wx * S * k, CY + (wz * sinP - wy * cosP) * S * k, k];
  };

  // Compute standing transforms & sort back-to-front
  const states = activePieces.map((p) => {
    const sway = p.sway ? windSway(globalTime, p.baseX, p.baseZ, { amp: 1.4 * p.sway, heroHeight: 3.0 }) : 0;
    const phi = (1 - p.spring.p) * Math.PI / 2 + sway * Math.min(1, p.spring.p);
    const [bx, by, k] = proj(p.x, p.y, p.z);
    return { p, phi, k: Math.cos(phi + (PITCH_DEG * Math.PI) / 180), bx, by, s: S * k };
  });

  // Cast shadows on book spread
  for (const st of states) {
    const open01 = Math.min(1, Math.max(0, st.p.spring.p));
    if (open01 < 0.03) continue;
    const { spr, flip } = st.p, { box, q, sp } = spr, Sk = st.s;
    const a = -Math.cos(st.phi) * L[0] / L[1], bz = Math.sin(st.phi) - Math.cos(st.phi) * L[2] / L[1], qs = q / 2;
    const A = Sk * flip / qs, Cc = -Sk * a / qs, Dd = -Sk * sinP * bz / qs;
    g.save();
    g.beginPath(); g.roundRect(bookX, bookY, bookW, bookH, 6); g.clip();
    g.globalAlpha = 0.44 * open01;
    g.setTransform(A, 0, Cc, Dd, st.bx + Sk * flip * box.x0 + Sk * a * box.y1 - sp * A - sp * Cc, st.by + Sk * sinP * bz * box.y1 - sp * Dd);
    g.drawImage(spr.shadow, 0, 0);
    g.restore();
  }

  // Draw cards sorted by depth (lying flat first, then standing back-to-front)
  const flat = states.filter((s) => s.k <= 0).sort((a, b) => b.p.z - a.p.z);
  const up = states.filter((s) => s.k > 0).sort((a, b) => a.p.z - b.p.z);
  g.save();
  g.beginPath(); g.roundRect(bookX - 40, bookY - 140, bookW + 80, bookH + 160, 8); g.clip();
  for (const st of [...flat, ...up]) {
    if (Math.abs(st.k) < 0.004) continue;
    const { p, k, bx, by } = st, { spr, flip } = p, { box, q, pad } = spr, Sk = st.s;
    const front = k > 0;
    const sx = Sk * flip;
    g.setTransform(sx / q, 0, 0, (k * Sk) / q, bx + sx * box.x0 - (pad * sx) / q, by - k * Sk * box.y1 - (k * pad * Sk) / q);
    g.drawImage(front ? spr.img : spr.back, 0, 0);
  }
  g.restore();

  // Chimney spiral smoke puffs + warm glowing fireflies inside book
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (const p of activePieces) {
    if (!p.smoke || p.spring.p < 0.85) continue;
    const [sx, sy] = proj(p.smoke[0], p.smoke[1], p.smoke[2]);
    for (let k = 0; k < 3; k++) {
      const age = (globalTime * 0.25 + k * 0.33) % 1;
      const px = sx + age * 28 + Math.sin(age * 6 + k) * 6;
      const py = sy - age * 72;
      const r = (6 + age * 12) * (bookW / 1200);
      g.save();
      g.globalAlpha = (1 - age) * 0.55;
      g.fillStyle = '#efe5ec';
      g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#b9a8bc'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(px, py, r * 0.55, 0, Math.PI * 1.6); g.stroke();
      g.restore();
    }
  }

  // Fireflies & warm sparkles (more festive on Page 3 & Page 4)
  const fireflyCount = currentPage >= 3 ? 16 : 9;
  for (let i = 0; i < fireflyCount; i++) {
    const fx = bookX + bookW * (0.12 + ((i * 0.23 + 0.05) % 0.76)) + Math.sin(globalTime * 0.9 + i * 2.1) * 26;
    const fy = bookY + bookH * (0.24 + ((i * 0.31 + 0.1) % 0.52)) + Math.cos(globalTime * 1.2 + i * 1.7) * 18;
    const pulse = 0.4 + 0.6 * Math.max(0, Math.sin(globalTime * 2.4 + i * 1.5));
    g.fillStyle = `rgba(255, 232, 148, ${0.8 * pulse})`;
    g.beginPath(); g.arc(fx, fy, 3.2 * (bookW / 1200) * (0.7 + 0.4 * pulse), 0, Math.PI * 2); g.fill();
  }

  // Flying Paper Balloons floating over the book
  drawBalloons(globalTime, { x: bookX, y: bookY - bookH * 0.14, w: bookW, h: bookH * 1.05 }, currentPage >= 3 ? 10 : 7);

  // Page turning cardstock leaf overlay during page-turn transition
  if (turnPhase > 0) {
    const dir = targetPage > currentPage ? 1 : -1;
    const u = turnPhase;
    const leafX = bookX + bookW * (dir > 0 ? (1 - u) : u);
    const leafW = Math.max(12, Math.abs(Math.cos(u * Math.PI)) * bookW * 0.48);
    g.fillStyle = 'rgba(20, 10, 26, 0.28)';
    g.fillRect(leafX - leafW * 0.5 + 12, bookY + 4, leafW, bookH - 8);
    g.fillStyle = C.pageCream;
    g.beginPath(); g.roundRect(leafX - leafW * 0.5, bookY, leafW, bookH, 4); g.fill();
    g.strokeStyle = '#bfa88a'; g.lineWidth = 1.5;
    g.strokeRect(leafX - leafW * 0.5, bookY, leafW, bookH);
  }

  // Handwritten-style cream caption banner at bottom of book spread
  const cap = PAGES[currentPage].caption;
  const cw = Math.min(bookW * 0.78, 760), ch = 38 * (bookW / 1200);
  const cx = bookX + (bookW - cw) / 2, cy = bookY + bookH - ch - 14;
  g.fillStyle = 'rgba(248, 238, 220, 0.92)';
  g.beginPath(); g.roundRect(cx, cy, cw, ch, 999); g.fill();
  g.strokeStyle = '#9c7860'; g.lineWidth = 1.5;
  g.beginPath(); g.roundRect(cx, cy, cw, ch, 999); g.stroke();
  g.fillStyle = '#362127';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `italic 600 ${Math.round(17 * (bookW / 1200))}px Georgia, serif`;
  g.fillText(cap, cx + cw / 2, cy + ch / 2);
}

// ---- Main Loop & __papercraft Capture Hook -----------------------------------------------------------------------
updateHud();
let last = performance.now(), autoLoop = true;
function loop(now) {
  if (!autoLoop) return;
  step(Math.min(0.05, Math.max(0, (now - last) / 1000)));
  last = now;
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

addEventListener('resize', () => { resize(); render(); });

window.__papercraft = {
  ready: true,
  buildMs: Math.round(performance.now() - T0),
  get page() { return currentPage; },
  get pieces() { return activePieces.length; },
  setPage(idx) { autoPlay = false; goToPage(idx, true); updateHud(); render(); },
  restart() { globalTime = 0; pageTime = 0; autoPlay = false; goToPage(Number(Q_.get('page')) || 0, true); },
  step(sec, fps = 60) {
    autoLoop = false;
    const n = Math.max(1, Math.round(sec * fps));
    for (let i = 0; i < n; i++) step(1 / fps);
    render();
    return pageTime;
  },
  resume() { last = performance.now(); autoLoop = true; requestAnimationFrame(loop); },
};
