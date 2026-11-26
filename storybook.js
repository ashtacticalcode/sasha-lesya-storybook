// evening-storybook-2d / storybook.js
// Purely Visual Portrait Canvas 2D Pop-Up Storybook: Tactile Cover + 4 Rich Evening Pop-Up Pages.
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
  desk: '#18111f',
  cover: '#5e2739',
  coverRim: '#3a1421',
  coverGold: '#e9c87c',
  pageCream: '#efe2cd',
  cobble: '#cfc1ae',
  sidewalk: '#e3d5c2',
  garden: '#4f6250',
  wallCream: '#e8d3b7',
  wallRose: '#cd8e83',
  wallSlate: '#8c99a8',
  roofPlum: '#54435c',
  roofWine: '#7a3f46',
  wood: '#7d5036',
  iron: '#322632',
  leafA: '#4e6b54',
  leafB: '#6a7e56',
  leafC: '#b77b4b',
  trunk: '#5b3c2d',
  window: '#ffcf6e',
  shadow: '#231433',
  kraft: '#c8a882',
  heartDeep: '#8c2838',
  heartMid: '#c64658',
  heartLight: '#e87d80',
  heartGold: '#f7dca4',
};

const PITCH_DEG = 38;
const sinP = Math.sin((PITCH_DEG * Math.PI) / 180);
const cosP = Math.cos((PITCH_DEG * Math.PI) / 180);
const L = (() => { const v = [-0.68, 1.05, 0.42], n = Math.hypot(...v); return v.map((x) => x / n); })();
const sheet = P2.paperSheet({ size: 512, color: '#fbf4e8', seed: 13 });
const D = P2.draw2;

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

// ---- Print & Sprite Builders (Paper Cuts with Lit Edge + Soft Twilight Shadow) -----------------------------------
function makeSprite(pts, paint, { pxPerUnit = 42, seed = 1, glow = false } = {}) {
  const pr = P2.printCard(pts, {
    pxPerUnit, sheet, seed,
    paint: (P) => {
      paint(P);
      P.draw((gg) => {
        const gr = gg.createLinearGradient(0, P.box.y0, 0, P.box.y0 + 0.34);
        gr.addColorStop(0, 'rgba(38,18,28,0.20)');
        gr.addColorStop(1, 'rgba(38,18,28,0)');
        gg.fillStyle = gr;
        gg.fillRect(P.box.x0 - 1, P.box.y0 - 1, P.box.w + 2, 1.1);
      });
      P.rim({ width: 0.072, skip: (x0, y0, x1, y1) => Math.abs(y0 - P.box.y0) < 1e-5 && Math.abs(y1 - P.box.y0) < 1e-5 });
    },
  });
  const q = pr.pxPerUnit, box = pr.box, pad = 4;
  const img = mk(pr.canvas.width + 2 * pad, pr.canvas.height + 2 * pad);
  {
    const c = img.getContext('2d');
    c.filter = glow ? 'saturate(1.24) contrast(1.07)' : 'saturate(1.18) contrast(1.06)';
    c.drawImage(pr.canvas, pad, pad);
  }
  const tint = (src, col) => {
    const c = mk(src.width, src.height), xx = c.getContext('2d');
    xx.drawImage(src, 0, 0); xx.globalCompositeOperation = 'source-in'; xx.fillStyle = col; xx.fillRect(0, 0, c.width, c.height);
    return c;
  };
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
  return { box, q, pad, img, back, shadow: shadowImg, sp };
}

// ---- Reusable Evening Town, Architecture, Lighting & Character Collage Artwork ----------------------------------
const rnd = P2.rng(707);
const mound = (w, h, lobes = 7, depth = 0.18) => P2.roughen(P2.shape.mound(rnd, { w, h, lobes, depth }), rnd);

function artHouse({ w = 4.6, wallH = 3.0, roofH = 2.0, wall = C.wallCream, roof = C.roofPlum, cafe = false, seed = 10 } = {}) {
  const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, wallH], [w / 2 + 0.28, wallH], [0, wallH + roofH], [-w / 2 - 0.28, wallH], [-w / 2, wallH]];
  const paint = (P) => {
    const { box, g: gg } = P;
    P.gradient(P2.shade(wall, 0.09), P2.shade(wall, -0.14), 0.5); P.felt(0.75);
    // Cobble base trim
    P.layer((cx) => { cx.fillStyle = '#8b7d79'; cx.fillRect(box.x0 - 0.1, box.y0, box.w + 0.2, wallH * 0.22); }, '#8b7d79', { lip: 0.6 });
    // Roof & brick chimney
    P.layer((cx) => {
      cx.fillStyle = roof;
      D.poly(cx, [[-w / 2 - 0.3, wallH], [w / 2 + 0.3, wallH], [0, wallH + roofH + 0.1]]);
      cx.fillStyle = '#85403b';
      cx.fillRect(-w * 0.28, wallH + roofH * 0.48, w * 0.14, roofH * 0.56);
    }, roof, { lip: 0.7 });
    P.marks('scallop', { color: P2.shade(roof, -0.35), alpha: 0.52, size: 0.16, region: { ...box, y0: wallH } });
    // Arched door + golden brass handle + tiny hanging lamp beside door
    P.layer((cx) => {
      cx.fillStyle = cafe ? '#6e363c' : '#4a3843';
      D.rect(cx, -w * 0.29, 0, w * 0.20, wallH * 0.44, 0.05);
      D.ell(cx, -w * 0.19, wallH * 0.44, w * 0.10, wallH * 0.14);
      cx.fillStyle = '#f2c96b'; D.ell(cx, -w * 0.12, wallH * 0.22, 0.04, 0.04);
    }, '#4a3843', { lip: 0.5 });
    // Warm glowing cottage / cafe windows + flower boxes
    const wins = [
      [w * 0.10, wallH * 0.27, w * 0.22, wallH * 0.27],
      [-w * 0.26, wallH * 0.59, w * 0.19, wallH * 0.24],
      [w * 0.10, wallH * 0.59, w * 0.19, wallH * 0.24],
    ];
    for (const [wx, wy, ww, wh] of wins) {
      P.layer((cx) => { cx.fillStyle = '#2d1f24'; D.rect(cx, wx - 0.06, wy - 0.06, ww + 0.12, wh + 0.12, 0.04); }, '#2d1f24', { lip: 0.5 });
      P.draw(() => {
        gg.fillStyle = C.window; D.rect(gg, wx, wy, ww, wh, 0.03);
        gg.fillStyle = '#fff6dc'; D.ell(gg, wx + ww * 0.5, wy + wh * 0.34, ww * 0.16, wh * 0.16);
        gg.fillStyle = '#2d1f24'; gg.fillRect(wx + ww * 0.47, wy, ww * 0.06, wh); gg.fillRect(wx, wy + wh * 0.47, ww, wh * 0.06);
      });
      // Window flower box
      P.layer((cx) => {
        cx.fillStyle = '#734532'; D.rect(cx, wx - 0.05, wy - 0.15, ww + 0.1, 0.11, 0.03);
        cx.fillStyle = '#4e734e'; D.ell(cx, wx + ww * 0.5, wy - 0.03, ww * 0.55, 0.09);
        cx.fillStyle = '#ec9088';
        D.ell(cx, wx + ww * 0.25, wy - 0.02, 0.06, 0.06);
        D.ell(cx, wx + ww * 0.55, wy, 0.06, 0.06);
        D.ell(cx, wx + ww * 0.8, wy - 0.03, 0.05, 0.05);
      }, '#734532', { lip: 0.4 });
    }
    // Attic gable round window
    P.layer((cx) => { cx.fillStyle = '#2d1f24'; D.ell(cx, 0, wallH + roofH * 0.42, 0.28, 0.28); }, '#2d1f24', { lip: 0.5 });
    P.draw(() => { gg.fillStyle = '#ffdf88'; D.ell(gg, 0, wallH + roofH * 0.42, 0.21, 0.21); });
    if (cafe) {
      P.layer((cx) => {
        cx.fillStyle = '#8b3a44'; D.rect(cx, -w * 0.42, wallH * 0.46, w * 0.84, wallH * 0.14, 0.04);
        cx.fillStyle = '#f5e6cc';
        for (let i = 0; i < 6; i += 2) cx.fillRect(-w * 0.39 + i * w * 0.135, wallH * 0.46, w * 0.068, wallH * 0.14);
      }, '#8b3a44', { lip: 0.6 });
    }
    P.innerShade('#23161e', { alpha: 0.34, blurPx: 9 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 40, seed, glow: true });
}

function artTree(seed = 20, leaf = C.leafA, { fairyLights = true } = {}) {
  const h = 5.6, w = 4.1;
  const pts = P2.roughen(P2.shape.radial(P2.rng(seed), { cx: 0, cy: h * 0.62, rx: w * 0.5, ry: h * 0.38, lobes: 8, depth: 0.19, stalk: { w: w * 0.18, base: 0 } }), P2.rng(seed + 1)).map(([x, y]) => [x, y < 0.03 ? 0 : y]);
  const r = P2.rng(seed + 2);
  const paint = (P) => {
    const { box, g: gg } = P;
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
    if (fairyLights) {
      P.draw(() => {
        for (let i = 0; i < 7; i++) {
          gg.fillStyle = i % 2 === 0 ? '#ffe594' : '#ffcb74';
          D.ell(gg, (r() - 0.5) * box.w * 0.58, box.y0 + box.h * (0.45 + r() * 0.42), 0.08, 0.08);
        }
      });
    }
    P.innerShade('#1f1a24', { alpha: 0.34, blurPx: 9 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 38, seed, glow: fairyLights });
}

function artBush(seed = 30, col = C.leafB, w = 3.2) {
  const pts = mound(w, w * 0.46, 6, 0.18);
  const inner = P2.mix(col, '#e7c68d', 0.42), r = P2.rng(seed);
  const paint = (P) => {
    P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.15), 0.5); P.felt(0.72);
    P.layer((cx) => {
      cx.fillStyle = inner;
      D.ell(cx, 0, P.box.h * 0.36, P.box.w * 0.36, P.box.h * 0.28);
      cx.fillStyle = '#f2b89e';
      for (let i = 0; i < 6; i++) D.ell(cx, (r() - 0.5) * P.box.w * 0.58, P.box.h * (0.28 + r() * 0.38), P.box.w * 0.055, P.box.w * 0.055);
    }, inner, { lip: 0.5 });
    P.innerShade('#1d1720', { alpha: 0.32, blurPx: 7 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 38, seed });
}

function artLamp(seed = 40, { double = false } = {}) {
  const pts = P2.fromDrawing((cx) => {
    D.rect(cx, -0.24, 0, 0.48, 0.22, 0.05);
    D.rect(cx, -0.075, 0.16, 0.15, 2.55);
    if (double) {
      D.rect(cx, -0.62, 2.52, 1.24, 0.12, 0.04);
      D.rect(cx, -0.78, 2.55, 0.42, 0.50, 0.05);
      D.poly(cx, [[-0.86, 3.03], [-0.57, 3.34], [-0.28, 3.03]]);
      D.rect(cx, 0.36, 2.55, 0.42, 0.50, 0.05);
      D.poly(cx, [[0.28, 3.03], [0.57, 3.34], [0.86, 3.03]]);
    } else {
      D.rect(cx, -0.27, 2.65, 0.54, 0.62, 0.06);
      D.poly(cx, [[-0.37, 3.24], [0, 3.60], [0.37, 3.24]]);
    }
  }, { w: double ? 1.8 : 0.95, h: 3.7, name: 'lamp' });
  const paint = (P) => {
    const { box, g: gg } = P;
    P.gradient('#493b48', C.iron, 0.4); P.felt(0.6);
    P.draw(() => {
      if (double) {
        for (const ox of [-0.57, 0.57]) {
          gg.fillStyle = '#ffe99e'; D.rect(gg, ox - 0.15, 2.62, 0.30, 0.36, 0.03);
          gg.fillStyle = C.iron; gg.fillRect(ox - 0.02, 2.62, 0.04, 0.36);
        }
      } else {
        gg.fillStyle = '#ffe99e'; D.rect(gg, box.x0 + box.w * 0.24, 2.72, box.w * 0.52, 0.46, 0.03);
        gg.fillStyle = C.iron; gg.fillRect(box.x0 + box.w * 0.47, 2.72, box.w * 0.06, 0.46);
      }
    });
    P.innerShade('#1a121b', { alpha: 0.35, blurPx: 5 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 46, seed, glow: true });
}

function artBollard(seed = 42) {
  const pts = P2.fromDrawing((cx) => {
    D.rect(cx, -0.18, 0, 0.36, 0.14, 0.04);
    D.rect(cx, -0.10, 0.12, 0.20, 0.78, 0.04);
    D.rect(cx, -0.15, 0.88, 0.30, 0.24, 0.04);
    D.poly(cx, [[-0.20, 1.11], [0, 1.32], [0.20, 1.11]]);
  }, { w: 0.52, h: 1.4, name: 'bollard' });
  const paint = (P) => {
    const { g: gg } = P;
    P.gradient('#4b3d4a', C.iron, 0.45); P.felt(0.6);
    P.draw(() => {
      gg.fillStyle = '#ffe694'; D.rect(gg, -0.10, 0.91, 0.20, 0.18, 0.02);
    });
    P.innerShade('#1a121b', { alpha: 0.32, blurPx: 4 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 52, seed, glow: true });
}

function artFence(seed = 45) {
  const pts = P2.fromDrawing((cx) => {
    for (const x of [-1.25, -0.65, 0, 0.65, 1.25]) D.rect(cx, x - 0.11, 0, 0.22, 0.96, 0.04);
    D.rect(cx, -1.35, 0.26, 2.70, 0.16, 0.03);
    D.rect(cx, -1.35, 0.64, 2.70, 0.16, 0.03);
  }, { w: 2.8, h: 1.05, name: 'fence' });
  const paint = (P) => {
    P.gradient('#e6d5bd', '#c7b299', 0.5); P.felt(0.7);
    P.layer((cx) => {
      cx.fillStyle = '#4e6f52';
      D.ell(cx, -0.5, 0.55, 0.28, 0.14);
      D.ell(cx, 0.45, 0.45, 0.32, 0.16);
    }, '#4e6f52', { lip: 0.4 });
    P.innerShade('#2a1d19', { alpha: 0.3, blurPx: 5 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 42, seed });
}

function artBistro(seed = 47) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    // Charming evening Parisian cafe table with terracotta cloth + two wrought-iron bistro chairs + warm candle lantern
    cx.fillStyle = ink('#3a2a36');
    // Left & right bistro chair frames
    D.rect(cx, -1.18, 0, 0.11, 0.96, 0.03);
    D.rect(cx, -0.74, 0, 0.11, 0.48, 0.03);
    D.rect(cx, -1.18, 0.44, 0.50, 0.11, 0.04);
    D.rect(cx, -1.16, 0.84, 0.40, 0.12, 0.04);
    D.rect(cx, 1.07, 0, 0.11, 0.96, 0.03);
    D.rect(cx, 0.63, 0, 0.11, 0.48, 0.03);
    D.rect(cx, 0.68, 0.44, 0.50, 0.11, 0.04);
    D.rect(cx, 0.76, 0.84, 0.40, 0.12, 0.04);
    // Pedestal base & center table stem
    D.rect(cx, -0.34, 0, 0.68, 0.13, 0.04);
    D.rect(cx, -0.07, 0.11, 0.14, 0.92, 0.03);
    // Draped wine-terracotta cloth & crisp cream tabletop
    cx.fillStyle = ink('#a6424d');
    D.poly(cx, [[-0.72, 1.06], [0.72, 1.06], [0.64, 0.68], [0.30, 0.78], [0, 0.64], [-0.30, 0.78], [-0.64, 0.68]]);
    cx.fillStyle = ink('#f6e7ce');
    D.rect(cx, -0.76, 0.98, 1.52, 0.15, 0.06);
    // Warm candle lantern + teapot + two mugs
    cx.fillStyle = ink('#3b2c32'); D.rect(cx, -0.13, 1.12, 0.26, 0.34, 0.04);
    cx.fillStyle = ink('#ffea9e', 'print'); D.rect(cx, -0.08, 1.17, 0.16, 0.22, 0.02);
    cx.fillStyle = ink('#688d9c', 'print'); D.rect(cx, -0.48, 1.12, 0.20, 0.19, 0.05);
    cx.fillStyle = ink('#d8656b', 'print'); D.rect(cx, 0.28, 1.12, 0.18, 0.16, 0.04);
  }, { w: 2.5, h: 1.58, name: 'bistro' });
  return makeSprite(pts, paint, { pxPerUnit: 50, seed, glow: true });
}

function artRoseArch(seed = 49) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    const rw = 3.15, colH = 3.6;
    cx.fillStyle = ink('#4c343f');
    D.rect(cx, -rw, 0, 0.26, colH + 0.2, 0.06);
    D.rect(cx, rw - 0.26, 0, 0.26, colH + 0.2, 0.06);
    D.poly(cx, [
      [-rw, colH], [-2.7, 5.1], [-1.5, 6.0], [0, 6.28], [1.5, 6.0], [2.7, 5.1], [rw, colH],
      [rw - 0.30, colH], [2.38, 4.9], [1.32, 5.66], [0, 5.90], [-1.32, 5.66], [-2.38, 4.9], [-rw + 0.30, colH],
    ]);
    // Lush ivy + roses + fairy lights lining the tall wide arch
    cx.fillStyle = ink('#4e6e52', 'print');
    for (let i = 0; i <= 14; i++) {
      const a = Math.PI * (i / 14);
      D.ell(cx, -Math.cos(a) * 2.95, colH + Math.sin(a) * 2.42, 0.34, 0.26);
    }
    cx.fillStyle = ink('#e46b75', 'print');
    for (let i = 1; i < 14; i += 2) {
      const a = Math.PI * (i / 14);
      D.ell(cx, -Math.cos(a) * 2.95, colH + Math.sin(a) * 2.42, 0.17, 0.17);
    }
    cx.fillStyle = ink('#ffe58c', 'print');
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * (i / 10);
      D.ell(cx, -Math.cos(a) * 2.75, colH + Math.sin(a) * 2.22, 0.10, 0.10);
    }
  }, { w: 6.6, h: 6.6, name: 'arch' });
  return makeSprite(pts, paint, { pxPerUnit: 40, seed, glow: true });
}

function artFlowerBed(seed = 53) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#517053');
    D.ell(cx, -0.45, 0.24, 0.42, 0.24);
    D.ell(cx, 0.45, 0.24, 0.42, 0.24);
    D.ell(cx, 0, 0.36, 0.48, 0.30);
    cx.fillStyle = ink('#a65c44'); D.rect(cx, -0.78, 0, 1.56, 0.24, 0.06);
    const cols = ['#eb7e82', '#f4c56e', '#d689b4', '#f4b096'];
    for (let i = 0; i < 7; i++) {
      cx.fillStyle = ink(cols[i % cols.length], 'print');
      D.ell(cx, -0.60 + i * 0.20, 0.34 + (i % 3) * 0.11, 0.10, 0.10);
    }
  }, { w: 1.7, h: 0.72, name: 'flowers' });
  return makeSprite(pts, paint, { pxPerUnit: 50, seed });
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
  const fawn = '#e2d2ba', fawnShade = '#ccb99e', mask = '#3e3336', earPink = '#e2a39e', collar = '#b64446';
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink(fawnShade); D.rect(cx, -0.36, 0.06, 0.72, 0.56, 0.22);
    cx.fillStyle = ink(fawn); D.rect(cx, -0.26, 0, 0.18, 0.34, 0.06); D.rect(cx, 0.08, 0, 0.18, 0.34, 0.06);
    cx.fillStyle = ink(collar, 'print'); D.rect(cx, -0.24, 0.52, 0.48, 0.1, 0.04);
    cx.fillStyle = ink('#e8c45e', 'print'); D.ell(cx, 0, 0.47, 0.055, 0.055);
    cx.fillStyle = ink(mask); D.ell(cx, -0.22, 1.08, 0.11, 0.22, 0.16); D.ell(cx, 0.22, 1.08, 0.11, 0.22, -0.16);
    cx.fillStyle = ink(earPink, 'print'); D.ell(cx, -0.22, 1.06, 0.06, 0.14, 0.16); D.ell(cx, 0.22, 1.06, 0.06, 0.14, -0.16);
    cx.fillStyle = ink(fawn); D.ell(cx, 0, 0.80, 0.31, 0.28);
    cx.fillStyle = ink(mask, 'print'); D.ell(cx, -0.13, 0.85, 0.09, 0.085); D.ell(cx, 0.13, 0.85, 0.09, 0.085);
    cx.fillStyle = ink('#1e1518', 'print'); D.ell(cx, -0.13, 0.85, 0.04, 0.042); D.ell(cx, 0.13, 0.85, 0.04, 0.042);
    cx.fillStyle = ink('#fff4e2', 'print'); D.ell(cx, -0.14, 0.86, 0.014, 0.014); D.ell(cx, 0.12, 0.86, 0.014, 0.014);
    cx.fillStyle = ink('#261b1e', 'print'); D.ell(cx, 0, 0.74, 0.07, 0.048);
    cx.fillStyle = ink('#e68f8b', 'print'); D.ell(cx, 0, 0.64, 0.045, 0.032);
  }, { w: 1.05, h: 1.4, name: 'milasha' });
  return makeSprite(pts, paint, { pxPerUnit: 58, seed });
}

// Builds male (coat + trousers), military (pixel camo uniform + tactical vest + cap + UA chevron), and female (flared dress + long hair) figures
function artPerson({ coat, scarf, trousers, hair, hat = null, dress = false, military = false, trimCol = '#f3dfbe', seed = 70, scale = 1 } = {}) {
  const skin = '#f3dac0';
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    if (dress) {
      // Back wavy hair framing shoulders & upper dress
      cx.fillStyle = ink(P2.shade(hair, -0.08));
      D.ell(cx, -0.26 * scale, 1.98 * scale, 0.20 * scale, 0.42 * scale, -0.15);
      D.ell(cx, 0.26 * scale, 1.98 * scale, 0.20 * scale, 0.42 * scale, 0.15);
      D.ell(cx, 0, 2.02 * scale, 0.40 * scale, 0.38 * scale);

      // Slender legs + graceful ankle boots peeking beneath dress hem
      cx.fillStyle = ink(skin);
      D.rect(cx, -0.17 * scale, 0.18 * scale, 0.11 * scale, 0.56 * scale, 0.04 * scale);
      D.rect(cx, 0.06 * scale, 0.18 * scale, 0.11 * scale, 0.56 * scale, 0.04 * scale);
      cx.fillStyle = ink('#4c2630');
      D.rect(cx, -0.20 * scale, 0, 0.16 * scale, 0.22 * scale, 0.05 * scale);
      D.rect(cx, 0.04 * scale, 0, 0.16 * scale, 0.22 * scale, 0.05 * scale);

      // Wide flared A-line bell dress skirt + delicate cream petticoat scallop trim + soft pleat shadows
      cx.fillStyle = ink(trimCol);
      D.poly(cx, [[-0.58 * scale, 0.54 * scale], [-0.46 * scale, 0.46 * scale], [-0.30 * scale, 0.54 * scale], [-0.14 * scale, 0.46 * scale], [0, 0.54 * scale], [0.14 * scale, 0.46 * scale], [0.30 * scale, 0.54 * scale], [0.46 * scale, 0.46 * scale], [0.58 * scale, 0.54 * scale], [0.48 * scale, 0.72 * scale], [-0.48 * scale, 0.72 * scale]]);
      cx.fillStyle = ink(coat);
      D.poly(cx, [
        [-0.22 * scale, 1.46 * scale],
        [0.22 * scale, 1.46 * scale],
        [0.64 * scale, 0.55 * scale],
        [0.42 * scale, 0.50 * scale],
        [0, 0.52 * scale],
        [-0.42 * scale, 0.50 * scale],
        [-0.64 * scale, 0.55 * scale],
      ]);
      // Soft vertical dress folds
      cx.fillStyle = ink(P2.shade(coat, -0.18), 'print');
      D.poly(cx, [[-0.10 * scale, 1.42 * scale], [-0.04 * scale, 1.42 * scale], [-0.26 * scale, 0.53 * scale], [-0.34 * scale, 0.53 * scale]]);
      D.poly(cx, [[0.04 * scale, 1.42 * scale], [0.10 * scale, 1.42 * scale], [0.34 * scale, 0.53 * scale], [0.26 * scale, 0.53 * scale]]);

      // Fitted bodice + sleeves + cream lace collar + cinched waist belt with bow
      cx.fillStyle = ink(coat);
      D.poly(cx, [[-0.27 * scale, 1.92 * scale], [0.27 * scale, 1.92 * scale], [0.22 * scale, 1.42 * scale], [-0.22 * scale, 1.42 * scale]]);
      D.rect(cx, -0.42 * scale, 1.24 * scale, 0.16 * scale, 0.64 * scale, 0.08 * scale);
      D.rect(cx, 0.26 * scale, 1.24 * scale, 0.16 * scale, 0.64 * scale, 0.08 * scale);
      cx.fillStyle = ink(skin);
      D.ell(cx, -0.35 * scale, 1.21 * scale, 0.075 * scale, 0.075 * scale);
      D.ell(cx, 0.35 * scale, 1.21 * scale, 0.075 * scale, 0.075 * scale);
      // Warm cinched gold/cream ribbon belt + bow
      cx.fillStyle = ink(scarf, 'print');
      D.rect(cx, -0.23 * scale, 1.40 * scale, 0.46 * scale, 0.11 * scale, 0.04 * scale);
      D.ell(cx, -0.06 * scale, 1.44 * scale, 0.07 * scale, 0.05 * scale);
      D.ell(cx, 0.06 * scale, 1.44 * scale, 0.07 * scale, 0.05 * scale);
      // Cream scalloped dress neckline collar
      cx.fillStyle = ink(trimCol, 'print');
      D.ell(cx, -0.11 * scale, 1.88 * scale, 0.13 * scale, 0.08 * scale);
      D.ell(cx, 0.11 * scale, 1.88 * scale, 0.13 * scale, 0.08 * scale);

      // Head & feminine face + framing bangs + side waves
      cx.fillStyle = ink(skin); D.ell(cx, 0, 2.24 * scale, 0.31 * scale, 0.33 * scale);
      cx.fillStyle = ink(hair, 'print');
      D.ell(cx, -0.25 * scale, 2.15 * scale, 0.10 * scale, 0.28 * scale, 0.12);
      D.ell(cx, 0.25 * scale, 2.15 * scale, 0.10 * scale, 0.28 * scale, -0.12);
      D.ell(cx, -0.12 * scale, 2.46 * scale, 0.20 * scale, 0.12 * scale, -0.22);
      D.ell(cx, 0.12 * scale, 2.46 * scale, 0.20 * scale, 0.12 * scale, 0.22);
      // Expressive eyes, warm blush, berry lips
      cx.fillStyle = ink('#261510', 'print'); D.ell(cx, -0.10 * scale, 2.22 * scale, 0.036 * scale, 0.044 * scale); D.ell(cx, 0.10 * scale, 2.22 * scale, 0.036 * scale, 0.044 * scale);
      cx.fillStyle = ink('#e59488', 'print'); D.ell(cx, -0.17 * scale, 2.13 * scale, 0.052 * scale, 0.032 * scale); D.ell(cx, 0.17 * scale, 2.13 * scale, 0.052 * scale, 0.032 * scale);
      cx.fillStyle = ink('#b84457', 'print'); D.ell(cx, 0, 2.05 * scale, 0.068 * scale, 0.028 * scale);
      if (hat) {
        cx.fillStyle = ink(hat); D.ell(cx, 0.06 * scale, 2.57 * scale, 0.36 * scale, 0.15 * scale, 0.12);
        cx.fillStyle = ink(P2.shade(hat, -0.18)); D.rect(cx, -0.26 * scale, 2.43 * scale, 0.62 * scale, 0.09 * scale, 0.04 * scale);
        cx.fillStyle = ink('#d85d6b', 'print'); D.ell(cx, -0.22 * scale, 2.54 * scale, 0.065 * scale, 0.065 * scale);
      }
    } else if (military) {
      const camoBase = '#5b6847', camoDark = '#3c4731', camoTan = '#948d6b', vestCol = '#444f36';
      // Combat trousers + sturdy tactical boots
      cx.fillStyle = ink(camoBase);
      D.rect(cx, -0.24 * scale, 0.20 * scale, 0.21 * scale, 0.72 * scale, 0.05 * scale);
      D.rect(cx, 0.03 * scale, 0.20 * scale, 0.21 * scale, 0.72 * scale, 0.05 * scale);
      cx.fillStyle = ink(camoDark, 'print');
      D.rect(cx, -0.22 * scale, 0.42 * scale, 0.10 * scale, 0.14 * scale, 0.02 * scale);
      D.rect(cx, 0.08 * scale, 0.56 * scale, 0.11 * scale, 0.14 * scale, 0.02 * scale);
      cx.fillStyle = ink(camoTan, 'print');
      D.rect(cx, -0.13 * scale, 0.62 * scale, 0.09 * scale, 0.12 * scale, 0.02 * scale);
      D.rect(cx, 0.05 * scale, 0.34 * scale, 0.10 * scale, 0.12 * scale, 0.02 * scale);
      cx.fillStyle = ink('#342a21');
      D.rect(cx, -0.26 * scale, 0, 0.24 * scale, 0.24 * scale, 0.05 * scale);
      D.rect(cx, 0.02 * scale, 0, 0.24 * scale, 0.24 * scale, 0.05 * scale);

      // Military field jacket + pixel camo patches + sleeves + hands
      cx.fillStyle = ink(camoBase);
      D.rect(cx, -0.39 * scale, 0.80 * scale, 0.78 * scale, 1.14 * scale, 0.16 * scale);
      D.rect(cx, -0.54 * scale, 1.08 * scale, 0.19 * scale, 0.74 * scale, 0.07 * scale);
      D.rect(cx, 0.35 * scale, 1.08 * scale, 0.19 * scale, 0.74 * scale, 0.07 * scale);
      cx.fillStyle = ink(camoDark, 'print');
      D.rect(cx, -0.51 * scale, 1.46 * scale, 0.12 * scale, 0.18 * scale, 0.02 * scale);
      D.rect(cx, 0.38 * scale, 1.22 * scale, 0.12 * scale, 0.16 * scale, 0.02 * scale);
      D.rect(cx, -0.34 * scale, 0.86 * scale, 0.18 * scale, 0.16 * scale, 0.02 * scale);
      cx.fillStyle = ink(camoTan, 'print');
      D.rect(cx, -0.50 * scale, 1.18 * scale, 0.11 * scale, 0.14 * scale, 0.02 * scale);
      D.rect(cx, 0.39 * scale, 1.50 * scale, 0.11 * scale, 0.14 * scale, 0.02 * scale);
      D.rect(cx, 0.16 * scale, 0.86 * scale, 0.16 * scale, 0.15 * scale, 0.02 * scale);
      cx.fillStyle = ink(skin);
      D.ell(cx, -0.44 * scale, 1.04 * scale, 0.08 * scale, 0.08 * scale);
      D.ell(cx, 0.44 * scale, 1.04 * scale, 0.08 * scale, 0.08 * scale);

      // Tactical plate carrier vest + utility pouches + belt
      cx.fillStyle = ink(vestCol, 'print');
      D.rect(cx, -0.29 * scale, 1.04 * scale, 0.58 * scale, 0.80 * scale, 0.08 * scale);
      cx.fillStyle = ink('#323a29', 'print');
      D.rect(cx, -0.38 * scale, 0.94 * scale, 0.76 * scale, 0.10 * scale, 0.02 * scale);
      cx.fillStyle = ink('#535f42', 'print');
      D.rect(cx, -0.24 * scale, 1.10 * scale, 0.20 * scale, 0.22 * scale, 0.03 * scale);
      D.rect(cx, 0.04 * scale, 1.10 * scale, 0.20 * scale, 0.22 * scale, 0.03 * scale);
      D.rect(cx, -0.22 * scale, 1.44 * scale, 0.44 * scale, 0.18 * scale, 0.03 * scale);
      // Small Ukrainian flag chevron patch on left shoulder sleeve & chest
      cx.fillStyle = ink('#2b6cb8', 'print'); D.rect(cx, -0.50 * scale, 1.66 * scale, 0.12 * scale, 0.06 * scale, 0.01 * scale);
      cx.fillStyle = ink('#f0c846', 'print'); D.rect(cx, -0.50 * scale, 1.60 * scale, 0.12 * scale, 0.06 * scale, 0.01 * scale);
      cx.fillStyle = ink('#2b6cb8', 'print'); D.rect(cx, 0.05 * scale, 1.54 * scale, 0.14 * scale, 0.045 * scale, 0.01 * scale);
      cx.fillStyle = ink('#f0c846', 'print'); D.rect(cx, 0.05 * scale, 1.495 * scale, 0.14 * scale, 0.045 * scale, 0.01 * scale);

      // Head, warm expression & military kepi field cap with visor brim
      cx.fillStyle = ink(skin); D.ell(cx, 0, 2.24 * scale, 0.33 * scale, 0.34 * scale);
      cx.fillStyle = ink(hair, 'print'); D.rect(cx, -0.28 * scale, 2.34 * scale, 0.56 * scale, 0.11 * scale, 0.04 * scale);
      cx.fillStyle = ink('#261510', 'print'); D.ell(cx, -0.11 * scale, 2.22 * scale, 0.038 * scale, 0.046 * scale); D.ell(cx, 0.11 * scale, 2.22 * scale, 0.038 * scale, 0.046 * scale);
      cx.fillStyle = ink('#d89378', 'print'); D.ell(cx, -0.17 * scale, 2.13 * scale, 0.048 * scale, 0.028 * scale); D.ell(cx, 0.17 * scale, 2.13 * scale, 0.048 * scale, 0.028 * scale);
      cx.fillStyle = ink('#8d4133', 'print'); D.rect(cx, -0.06 * scale, 2.05 * scale, 0.12 * scale, 0.028 * scale, 0.014 * scale);
      // Military kepi cap + visor + gold emblem dot
      cx.fillStyle = ink(camoBase); D.rect(cx, -0.33 * scale, 2.43 * scale, 0.66 * scale, 0.25 * scale, 0.07 * scale);
      cx.fillStyle = ink(camoDark); D.rect(cx, -0.38 * scale, 2.38 * scale, 0.76 * scale, 0.09 * scale, 0.04 * scale);
      cx.fillStyle = ink('#e8c35a', 'print'); D.ell(cx, 0, 2.56 * scale, 0.042 * scale, 0.052 * scale);
    } else {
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
    }
  }, { w: 1.55 * scale, h: 3.1 * scale, name: dress ? 'lesya' : military ? 'sasha' : 'person' });
  return makeSprite(pts, paint, { pxPerUnit: 54, seed });
}

// Hand-cut papercraft KIA Sorento SUV parked near the houses (or driving with Sasha inside cabin when withDriver: true)
function artKiaSorento(seed = 65, { withDriver = false } = {}) {
  const body = '#465466', bodyLight = '#66778c', cladding = '#272c34', glass = '#243042', glassShine = '#8ca6bf';
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    // Lower SUV body & muscular bumper sill (facing right: nose at +x, rear at -x)
    cx.fillStyle = ink(cladding);
    D.rect(cx, -1.78, 0.24, 3.56, 0.26, 0.08);
    cx.fillStyle = ink(body);
    D.poly(cx, [
      [-1.76, 0.42], [-1.72, 1.06], [-1.52, 1.56], [-0.95, 1.66], [0.22, 1.66],
      [0.86, 1.14], [1.62, 1.06], [1.78, 0.86], [1.78, 0.40],
    ]);
    // Sleek metallic roof rails
    cx.fillStyle = ink('#bfc8d4');
    D.rect(cx, -1.36, 1.63, 1.52, 0.10, 0.03);
    // Sunlit upper shoulder crease highlight
    cx.fillStyle = ink(bodyLight, 'print');
    D.poly(cx, [[-1.66, 0.96], [1.56, 0.96], [1.64, 1.05], [-1.62, 1.07]]);
    // Cabin greenhouse windows
    cx.fillStyle = ink(glass, 'print');
    D.poly(cx, [[-1.44, 1.12], [-1.30, 1.54], [0.16, 1.54], [0.70, 1.12]]);
    if (withDriver) {
      // Military Sasha visible behind the wheel inside front window
      cx.fillStyle = ink('#5b6847', 'print');
      D.rect(cx, -0.14, 1.12, 0.26, 0.16, 0.06);
      cx.fillStyle = ink('#f3dac0', 'print');
      D.ell(cx, -0.01, 1.33, 0.10, 0.11);
      cx.fillStyle = ink('#261510', 'print');
      D.ell(cx, 0.04, 1.34, 0.02, 0.025);
      cx.fillStyle = ink('#5b6847', 'print');
      D.rect(cx, -0.13, 1.40, 0.24, 0.10, 0.04);
      cx.fillStyle = ink('#3c4731', 'print');
      D.rect(cx, -0.11, 1.38, 0.30, 0.045, 0.02);
      // Steering wheel rim & hand holding wheel
      cx.fillStyle = ink('#2b3340', 'print');
      D.rect(cx, 0.14, 1.13, 0.05, 0.17, 0.02);
      cx.fillStyle = ink('#f3dac0', 'print');
      D.ell(cx, 0.13, 1.24, 0.04, 0.04);
    }
    cx.fillStyle = ink(glassShine, 'print');
    D.poly(cx, [[-0.45, 1.16], [-0.25, 1.50], [-0.08, 1.50], [-0.28, 1.16]]);
    D.poly(cx, [[0.10, 1.16], [0.30, 1.50], [0.46, 1.50], [0.26, 1.16]]);
    cx.fillStyle = ink('#262d38', 'print');
    D.rect(cx, -0.34, 1.11, 0.09, 0.44);
    cx.fillStyle = ink('#cfd8e3', 'print');
    D.poly(cx, [[-1.02, 1.11], [-0.88, 1.11], [-0.80, 1.28], [-0.96, 1.28]]);
    // Door seams & silver door handles + side mirror
    cx.fillStyle = ink('#2e3846', 'print');
    D.rect(cx, -0.31, 0.44, 0.03, 0.66);
    D.rect(cx, 0.56, 0.44, 0.03, 0.64);
    cx.fillStyle = ink('#d8e0ea', 'print');
    D.rect(cx, -0.58, 0.92, 0.16, 0.045, 0.02);
    D.rect(cx, 0.14, 0.92, 0.16, 0.045, 0.02);
    cx.fillStyle = ink(bodyLight, 'print');
    D.ell(cx, 0.64, 1.11, 0.11, 0.075);

    // Front tiger-nose grille, LED DRL headlight & vertical twin rear LED taillights
    cx.fillStyle = ink('#1d222b', 'print');
    D.rect(cx, 1.62, 0.50, 0.16, 0.36, 0.04);
    cx.fillStyle = ink('#fff0b3', 'print');
    D.rect(cx, 1.48, 0.82, 0.28, 0.13, 0.04);
    cx.fillStyle = ink('#ffffff', 'print');
    D.rect(cx, 1.58, 0.85, 0.14, 0.07, 0.02);
    cx.fillStyle = ink('#e64b50', 'print');
    D.rect(cx, -1.75, 0.78, 0.11, 0.32, 0.03);
    D.rect(cx, -1.61, 0.80, 0.07, 0.26, 0.02);

    // Bold SUV wheel arches, rubber tires & machined silver alloy rims (overlapping cladding cleanly)
    for (const wx of [-1.06, 1.06]) {
      cx.fillStyle = ink('#1d1c22'); D.ell(cx, wx, 0.36, 0.40, 0.36);
      cx.fillStyle = ink('#c8d2de', 'print'); D.ell(cx, wx, 0.36, 0.23, 0.21);
      cx.fillStyle = ink('#3b4350', 'print'); D.ell(cx, wx, 0.36, 0.09, 0.09);
    }
  }, { w: 3.8, h: 1.82, name: withDriver ? 'kia_driving' : 'kia_sorento' });
  return makeSprite(pts, paint, { pxPerUnit: 52, seed, glow: true });
}

// Countryside golden wheat & blooming sunflowers tussock (overlaps cleanly as one cut-paper silhouette)
function artWheatSunflowers(seed = 66) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#4e6d4b');
    D.rect(cx, -1.28, 0, 2.56, 0.36, 0.14);
    D.ell(cx, -0.70, 0.30, 0.62, 0.26);
    D.ell(cx, 0.70, 0.30, 0.62, 0.26);
    D.ell(cx, 0, 0.36, 0.72, 0.30);
    // Wheat stems & golden ears
    const stems = [-1.05, -0.78, -0.50, -0.22, 0.05, 0.32, 0.58, 0.85, 1.12];
    for (let i = 0; i < stems.length; i++) {
      const sx = stems[i], sh = 0.78 + (i % 3) * 0.22;
      cx.fillStyle = ink('#6d8347');
      D.rect(cx, sx - 0.045, 0.18, 0.09, sh, 0.03);
      cx.fillStyle = ink(i % 2 === 0 ? '#d6a84f' : '#ecc86e');
      D.ell(cx, sx, 0.26 + sh, 0.12, 0.22);
    }
    // Cheerful Ukrainian sunflowers overlapping stems & foliage
    for (const [fx, fy, fr] of [[-0.82, 0.76, 0.25], [-0.14, 0.94, 0.28], [0.54, 0.80, 0.26], [1.06, 0.62, 0.22]]) {
      cx.fillStyle = ink('#55774a');
      D.rect(cx, fx - 0.055, 0.12, 0.11, fy - 0.12, 0.03);
      cx.fillStyle = ink('#f7c948');
      D.ell(cx, fx, fy, fr, fr);
      cx.fillStyle = ink('#4a2f22', 'print');
      D.ell(cx, fx, fy, fr * 0.48, fr * 0.48);
    }
  }, { w: 3.0, h: 1.55, name: 'wheat_sunflowers' });
  return makeSprite(pts, paint, { pxPerUnit: 46, seed });
}

// Rustic countryside wooden windmill
function artWindmill(seed = 67) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#8b6043');
    D.poly(cx, [[-0.78, 0], [0.78, 0], [0.52, 2.38], [-0.52, 2.38]]);
    cx.fillStyle = ink('#5c4352');
    D.poly(cx, [[-0.62, 2.34], [0.62, 2.34], [0, 3.12]]);
    cx.fillStyle = ink('#4a3428', 'print');
    D.rect(cx, -0.22, 0, 0.44, 0.72, 0.08);
    cx.fillStyle = ink('#ffd97d', 'print');
    D.ell(cx, 0, 1.55, 0.17, 0.17);
    // 4 overlapping cream-wood sails anchored on center hub
    cx.fillStyle = ink('#e5d3b7');
    D.ell(cx, 0, 2.35, 0.22, 0.22);
    for (const ang of [0.62, 2.19, 3.76, 5.33]) {
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const px = -dy * 0.14, py = dx * 0.14;
      D.poly(cx, [
        [-px * 0.6, 2.35 - py * 0.6],
        [px * 0.6, 2.35 + py * 0.6],
        [dx * 1.15 + px, 2.35 + dy * 1.15 + py],
        [dx * 1.15 - px, 2.35 + dy * 1.15 - py],
      ]);
    }
    cx.fillStyle = ink('#6d4631', 'print');
    D.ell(cx, 0, 2.35, 0.12, 0.12);
  }, { w: 2.5, h: 3.6, name: 'windmill' });
  return makeSprite(pts, paint, { pxPerUnit: 42, seed, glow: true });
}

// Compact evening town row with church/town spire & glowing amber windows
function artTownRow(seed = 68) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    // Ground sill tying all 3 town buildings continuously
    cx.fillStyle = ink('#7b6e6d');
    D.rect(cx, -2.36, 0, 4.72, 0.34, 0.04);
    // Left cream house
    cx.fillStyle = ink('#dfcab0'); D.rect(cx, -2.35, 0.22, 1.65, 1.85, 0.05);
    cx.fillStyle = ink('#5e4960'); D.poly(cx, [[-2.45, 2.02], [-0.65, 2.02], [-1.55, 2.95]]);
    // Right slate house
    cx.fillStyle = ink('#8795a6'); D.rect(cx, 0.70, 0.22, 1.65, 1.92, 0.05);
    cx.fillStyle = ink('#445363'); D.poly(cx, [[0.65, 2.10], [2.45, 2.10], [1.55, 3.00]]);
    // Center terracotta facade + slender evening town clock spire
    cx.fillStyle = ink('#c6887e'); D.rect(cx, -0.82, 0.22, 1.64, 2.22, 0.05);
    cx.fillStyle = ink('#733f47'); D.poly(cx, [[-0.90, 2.40], [0.90, 2.40], [0, 3.45]]);
    cx.fillStyle = ink('#f2d8a8', 'print'); D.ell(cx, 0, 2.66, 0.16, 0.16);
    // Glowing amber cottage windows across all 3 facades
    for (const [wx, wy, ww, wh] of [
      [-2.05, 0.72, 0.34, 0.44], [-1.38, 0.72, 0.34, 0.44], [-2.05, 1.38, 0.34, 0.40], [-1.38, 1.38, 0.34, 0.40],
      [-0.50, 0.85, 0.34, 0.46], [0.16, 0.85, 0.34, 0.46], [-0.50, 1.56, 0.34, 0.42], [0.16, 1.56, 0.34, 0.42],
      [1.02, 0.76, 0.34, 0.44], [1.70, 0.76, 0.34, 0.44], [1.02, 1.42, 0.34, 0.40], [1.70, 1.42, 0.34, 0.40],
    ]) {
      cx.fillStyle = ink('#2b1e23', 'print'); D.rect(cx, wx - 0.04, wy - 0.04, ww + 0.08, wh + 0.08, 0.02);
      cx.fillStyle = ink('#ffcf6e', 'print'); D.rect(cx, wx, wy, ww, wh, 0.02);
    }
  }, { w: 5.0, h: 3.6, name: 'town_row' });
  return makeSprite(pts, paint, { pxPerUnit: 40, seed, glow: true });
}

// Text-free rustic arrow signpost pointing right with a cut-paper crimson heart emblem
function artHomeSign(seed = 69) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#6d4b36'); D.rect(cx, -0.10, 0, 0.20, 1.88, 0.04);
    cx.fillStyle = ink('#f0dec0'); D.poly(cx, [[-0.46, 1.32], [0.34, 1.32], [0.68, 1.54], [0.34, 1.76], [-0.46, 1.76]]);
    cx.fillStyle = ink('#c64658', 'print');
    D.ell(cx, -0.05, 1.58, 0.08, 0.08);
    D.ell(cx, 0.06, 1.58, 0.08, 0.08);
    D.poly(cx, [[-0.12, 1.55], [0.13, 1.55], [0.005, 1.40]]);
  }, { w: 1.4, h: 2.0, name: 'home_sign' });
  return makeSprite(pts, paint, { pxPerUnit: 48, seed });
}

// Golden rolled hay bale in countryside wheat fields
function artHayBale(seed = 70) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#4c6544'); D.rect(cx, -0.58, 0, 1.16, 0.16, 0.06);
    cx.fillStyle = ink('#d6a952'); D.ell(cx, 0, 0.46, 0.56, 0.42);
    cx.fillStyle = ink('#b68638', 'print'); D.ell(cx, 0, 0.46, 0.36, 0.27);
    cx.fillStyle = ink('#ebd086', 'print'); D.ell(cx, 0, 0.46, 0.18, 0.14);
  }, { w: 1.45, h: 0.92, name: 'hay_bale' });
  return makeSprite(pts, paint, { pxPerUnit: 48, seed });
}

// Helmeted soldier trainee in olive pixel-camo, vest & carbine silhouette
function artSoldier({ seed = 77, scale = 1.02 } = {}) {
  const camoBase = '#566343', camoDark = '#3b4630', camoTan = '#8e8868', vestCol = '#404b33', skin = '#f2d7bc';
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink(camoBase);
    D.rect(cx, -0.23 * scale, 0.20 * scale, 0.20 * scale, 0.72 * scale, 0.05 * scale);
    D.rect(cx, 0.03 * scale, 0.20 * scale, 0.20 * scale, 0.72 * scale, 0.05 * scale);
    cx.fillStyle = ink(camoDark, 'print');
    D.rect(cx, -0.21 * scale, 0.44 * scale, 0.10 * scale, 0.14 * scale, 0.02 * scale);
    D.rect(cx, 0.08 * scale, 0.54 * scale, 0.10 * scale, 0.14 * scale, 0.02 * scale);
    cx.fillStyle = ink('#322921');
    D.rect(cx, -0.25 * scale, 0, 0.23 * scale, 0.24 * scale, 0.05 * scale);
    D.rect(cx, 0.02 * scale, 0, 0.23 * scale, 0.24 * scale, 0.05 * scale);

    cx.fillStyle = ink(camoBase);
    D.rect(cx, -0.37 * scale, 0.80 * scale, 0.74 * scale, 1.12 * scale, 0.16 * scale);
    D.rect(cx, -0.51 * scale, 1.10 * scale, 0.18 * scale, 0.70 * scale, 0.07 * scale);
    D.rect(cx, 0.33 * scale, 1.10 * scale, 0.18 * scale, 0.70 * scale, 0.07 * scale);
    cx.fillStyle = ink(camoTan, 'print');
    D.rect(cx, -0.49 * scale, 1.24 * scale, 0.11 * scale, 0.14 * scale, 0.02 * scale);
    D.rect(cx, 0.36 * scale, 1.44 * scale, 0.11 * scale, 0.14 * scale, 0.02 * scale);
    cx.fillStyle = ink(vestCol, 'print');
    D.rect(cx, -0.28 * scale, 1.04 * scale, 0.56 * scale, 0.78 * scale, 0.08 * scale);
    cx.fillStyle = ink('#515d41', 'print');
    D.rect(cx, -0.22 * scale, 1.12 * scale, 0.19 * scale, 0.20 * scale, 0.03 * scale);
    cx.fillStyle = ink('#2b6cb8', 'print'); D.rect(cx, -0.47 * scale, 1.62 * scale, 0.11 * scale, 0.05 * scale, 0.01 * scale);
    cx.fillStyle = ink('#f0c846', 'print'); D.rect(cx, -0.47 * scale, 1.57 * scale, 0.11 * scale, 0.05 * scale, 0.01 * scale);

    // Compact carbine held across chest + gloved hands
    cx.fillStyle = ink('#282a30', 'print');
    D.poly(cx, [[-0.44 * scale, 1.14 * scale], [0.46 * scale, 1.38 * scale], [0.49 * scale, 1.48 * scale], [-0.41 * scale, 1.24 * scale]]);
    D.rect(cx, 0.34 * scale, 1.41 * scale, 0.30 * scale, 0.06 * scale, 0.02 * scale);
    cx.fillStyle = ink(skin);
    D.ell(cx, -0.18 * scale, 1.22 * scale, 0.075 * scale, 0.075 * scale);
    D.ell(cx, 0.20 * scale, 1.34 * scale, 0.075 * scale, 0.075 * scale);

    // Head + rounded ballistic helmet + goggle strap
    cx.fillStyle = ink(skin); D.ell(cx, 0, 2.20 * scale, 0.31 * scale, 0.32 * scale);
    cx.fillStyle = ink('#261510', 'print');
    D.ell(cx, -0.10 * scale, 2.18 * scale, 0.035 * scale, 0.042 * scale);
    D.ell(cx, 0.10 * scale, 2.18 * scale, 0.035 * scale, 0.042 * scale);
    cx.fillStyle = ink('#424d35'); D.ell(cx, 0, 2.42 * scale, 0.38 * scale, 0.26 * scale);
    cx.fillStyle = ink('#2a3126', 'print'); D.rect(cx, -0.35 * scale, 2.34 * scale, 0.70 * scale, 0.10 * scale, 0.03 * scale);
    cx.fillStyle = ink('#68745a', 'print'); D.rect(cx, -0.18 * scale, 2.35 * scale, 0.36 * scale, 0.08 * scale, 0.02 * scale);
  }, { w: 1.55 * scale, h: 3.0 * scale, name: 'soldier' });
  return makeSprite(pts, paint, { pxPerUnit: 54, seed });
}

// Olive military field command tent with glowing lantern doorway & antenna mast
function artCommandTent(seed = 78) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#3e4833');
    D.rect(cx, 1.22, 1.35, 0.09, 1.25, 0.03);
    cx.fillStyle = ink('#d85d55', 'print');
    D.poly(cx, [[1.29, 2.55], [1.72, 2.40], [1.29, 2.25]]);
    cx.fillStyle = ink('#525e43');
    D.poly(cx, [[-1.85, 0], [1.85, 0], [1.65, 1.45], [0, 2.32], [-1.65, 1.45]]);
    cx.fillStyle = ink('#3e4833', 'print');
    D.poly(cx, [[-1.92, 1.38], [0, 2.38], [1.92, 1.38], [1.78, 1.26], [0, 2.18], [-1.78, 1.26]]);
    cx.fillStyle = ink('#2a2422', 'print');
    D.poly(cx, [[-0.55, 0], [0.55, 0], [0.32, 1.42], [-0.32, 1.42]]);
    cx.fillStyle = ink('#ffcf6e', 'print');
    D.poly(cx, [[-0.36, 0.08], [0.36, 0.08], [0.22, 1.22], [-0.22, 1.22]]);
  }, { w: 4.1, h: 2.7, name: 'tent' });
  return makeSprite(pts, paint, { pxPerUnit: 42, seed, glow: true });
}

// Tactical burlap sandbag barricade (overlapping sacks on solid base)
function artSandbags(seed = 79) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#6d5c46'); D.rect(cx, -1.06, 0, 2.12, 0.24, 0.06);
    for (const [bx, by, rx, ry, col] of [
      [-0.72, 0.22, 0.40, 0.19, '#a99472'], [0, 0.22, 0.42, 0.19, '#8b7657'], [0.72, 0.22, 0.40, 0.19, '#a99472'],
      [-0.40, 0.48, 0.40, 0.18, '#9a8464'], [0.40, 0.48, 0.40, 0.18, '#b49f7b'],
      [0, 0.72, 0.38, 0.17, '#a99472'],
    ]) {
      cx.fillStyle = ink(col); D.ell(cx, bx, by, rx, ry);
    }
  }, { w: 2.4, h: 1.0, name: 'sandbags' });
  return makeSprite(pts, paint, { pxPerUnit: 48, seed });
}

// Firing-range bullseye target post
function artTargetStand(seed = 85) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#6d4c37');
    D.rect(cx, -0.34, 0, 0.14, 1.38, 0.03);
    D.rect(cx, 0.20, 0, 0.14, 1.38, 0.03);
    D.rect(cx, -0.44, 0.95, 0.88, 0.16, 0.03);
    cx.fillStyle = ink('#efe2cd'); D.ell(cx, 0, 1.52, 0.54, 0.54);
    cx.fillStyle = ink('#c64658', 'print'); D.ell(cx, 0, 1.52, 0.37, 0.37);
    cx.fillStyle = ink('#efe2cd', 'print'); D.ell(cx, 0, 1.52, 0.21, 0.21);
    cx.fillStyle = ink('#362229', 'print'); D.ell(cx, 0, 1.52, 0.09, 0.09);
  }, { w: 1.35, h: 2.15, name: 'target' });
  return makeSprite(pts, paint, { pxPerUnit: 48, seed });
}

// Dramatic layered cut-paper explosion burst + billowing smoke plume
function artExplosion(seed = 86) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    // Solid crater mound at y=0 & rising smoky plumes overlapping starburst
    cx.fillStyle = ink('#48424e');
    D.rect(cx, -1.02, 0, 2.04, 0.34, 0.12);
    D.ell(cx, -0.48, 1.48, 0.56, 0.48);
    D.ell(cx, 0.52, 1.62, 0.52, 0.46);
    D.ell(cx, 0.02, 2.05, 0.64, 0.56);
    D.ell(cx, -0.22, 2.58, 0.44, 0.38);
    D.ell(cx, 0.30, 2.52, 0.38, 0.34);
    cx.fillStyle = ink('#67606e', 'print');
    D.ell(cx, -0.34, 1.82, 0.42, 0.36);
    D.ell(cx, 0.36, 1.92, 0.40, 0.34);
    D.ell(cx, 0.0, 2.28, 0.46, 0.38);
    // Jagged crimson-orange starburst flame crown
    cx.fillStyle = ink('#c9442e');
    D.poly(cx, [
      [-1.18, 0.36], [-0.92, 0.88], [-1.24, 1.24], [-0.66, 1.34], [-0.52, 1.92],
      [0, 1.56], [0.56, 1.94], [0.68, 1.32], [1.26, 1.20], [0.90, 0.84], [1.16, 0.34],
    ]);
    cx.fillStyle = ink('#f08432');
    D.poly(cx, [
      [-0.86, 0.34], [-0.66, 0.82], [-0.88, 1.12], [-0.42, 1.18], [-0.28, 1.62],
      [0, 1.30], [0.32, 1.64], [0.44, 1.16], [0.90, 1.08], [0.64, 0.78], [0.84, 0.32],
    ]);
    cx.fillStyle = ink('#ffe37a', 'print');
    D.ell(cx, 0, 0.86, 0.48, 0.44);
    D.ell(cx, 0, 1.14, 0.24, 0.26);
  }, { w: 2.9, h: 3.2, name: 'explosion' });
  return makeSprite(pts, paint, { pxPerUnit: 46, seed, glow: true });
}

// Athletic gym figure pressing a heavy barbell or flexing dumbbells
function artGymLifter({ shirtCol, shortsCol, hairCol, barbell = false, dumbbells = false, accentUa = false, seed = 92, scale = 1.05 } = {}) {
  const skin = '#f2d7bc';
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    // Sneakers + muscular legs + gym shorts
    cx.fillStyle = ink('#262932');
    D.rect(cx, -0.26 * scale, 0, 0.22 * scale, 0.22 * scale, 0.06 * scale);
    D.rect(cx, 0.04 * scale, 0, 0.22 * scale, 0.22 * scale, 0.06 * scale);
    cx.fillStyle = ink('#ebe3d5', 'print');
    D.rect(cx, -0.26 * scale, 0, 0.22 * scale, 0.06 * scale, 0.02 * scale);
    D.rect(cx, 0.04 * scale, 0, 0.22 * scale, 0.06 * scale, 0.02 * scale);
    cx.fillStyle = ink(skin);
    D.rect(cx, -0.24 * scale, 0.20 * scale, 0.19 * scale, 0.68 * scale, 0.05 * scale);
    D.rect(cx, 0.05 * scale, 0.20 * scale, 0.19 * scale, 0.68 * scale, 0.05 * scale);
    cx.fillStyle = ink(shortsCol);
    D.rect(cx, -0.34 * scale, 0.72 * scale, 0.32 * scale, 0.50 * scale, 0.07 * scale);
    D.rect(cx, 0.02 * scale, 0.72 * scale, 0.32 * scale, 0.50 * scale, 0.07 * scale);

    // Athletic torso & fitted t-shirt
    cx.fillStyle = ink(shirtCol);
    D.poly(cx, [
      [-0.36 * scale, 1.14 * scale], [0.36 * scale, 1.14 * scale],
      [0.44 * scale, 1.98 * scale], [-0.44 * scale, 1.98 * scale],
    ]);
    if (accentUa) {
      cx.fillStyle = ink('#2b6cb8', 'print'); D.rect(cx, 0.07 * scale, 1.72 * scale, 0.17 * scale, 0.055 * scale, 0.01 * scale);
      cx.fillStyle = ink('#f0c846', 'print'); D.rect(cx, 0.07 * scale, 1.665 * scale, 0.17 * scale, 0.055 * scale, 0.01 * scale);
    }

    if (barbell) {
      // Raised muscular arms gripping overhead Olympic barbell + crimson/iron weight plates
      cx.fillStyle = ink(shirtCol);
      D.poly(cx, [[-0.44 * scale, 1.98 * scale], [-0.30 * scale, 1.80 * scale], [-0.62 * scale, 2.02 * scale], [-0.52 * scale, 2.22 * scale]]);
      D.poly(cx, [[0.44 * scale, 1.98 * scale], [0.30 * scale, 1.80 * scale], [0.62 * scale, 2.02 * scale], [0.52 * scale, 2.22 * scale]]);
      cx.fillStyle = ink(skin);
      D.rect(cx, -0.60 * scale, 2.04 * scale, 0.16 * scale, 0.70 * scale, 0.07 * scale);
      D.rect(cx, 0.44 * scale, 2.04 * scale, 0.16 * scale, 0.70 * scale, 0.07 * scale);
      cx.fillStyle = ink('#cfd8e3');
      D.rect(cx, -1.24 * scale, 2.66 * scale, 2.48 * scale, 0.08 * scale, 0.03 * scale);
      cx.fillStyle = ink(skin);
      D.ell(cx, -0.52 * scale, 2.70 * scale, 0.095 * scale, 0.095 * scale);
      D.ell(cx, 0.52 * scale, 2.70 * scale, 0.095 * scale, 0.095 * scale);
      for (const side of [-1, 1]) {
        cx.fillStyle = ink('#282c34');
        D.rect(cx, side * 0.90 * scale - 0.09 * scale, 2.34 * scale, 0.18 * scale, 0.72 * scale, 0.05 * scale);
        cx.fillStyle = ink('#b8434a');
        D.rect(cx, side * 1.07 * scale - 0.07 * scale, 2.42 * scale, 0.14 * scale, 0.56 * scale, 0.04 * scale);
      }
    } else if (dumbbells) {
      // Flexed bicep curl stance holding heavy iron dumbbells
      cx.fillStyle = ink(shirtCol);
      D.rect(cx, -0.58 * scale, 1.56 * scale, 0.22 * scale, 0.42 * scale, 0.08 * scale);
      D.rect(cx, 0.36 * scale, 1.56 * scale, 0.22 * scale, 0.42 * scale, 0.08 * scale);
      cx.fillStyle = ink(skin);
      D.rect(cx, -0.66 * scale, 1.48 * scale, 0.26 * scale, 0.18 * scale, 0.07 * scale);
      D.rect(cx, 0.40 * scale, 1.48 * scale, 0.26 * scale, 0.18 * scale, 0.07 * scale);
      D.rect(cx, -0.68 * scale, 1.52 * scale, 0.17 * scale, 0.52 * scale, 0.07 * scale);
      D.rect(cx, 0.51 * scale, 1.52 * scale, 0.17 * scale, 0.52 * scale, 0.07 * scale);
      for (const sx of [-0.60, 0.60]) {
        cx.fillStyle = ink('#cfd8e3');
        D.rect(cx, (sx - 0.14) * scale, 2.00 * scale, 0.28 * scale, 0.07 * scale, 0.02 * scale);
        cx.fillStyle = ink('#282c34');
        D.rect(cx, (sx - 0.22) * scale, 1.84 * scale, 0.12 * scale, 0.38 * scale, 0.04 * scale);
        D.rect(cx, (sx + 0.10) * scale, 1.84 * scale, 0.12 * scale, 0.38 * scale, 0.04 * scale);
        cx.fillStyle = ink(skin);
        D.ell(cx, sx * scale, 2.03 * scale, 0.085 * scale, 0.085 * scale);
      }
    }

    // Athletic face & hair
    cx.fillStyle = ink(skin); D.ell(cx, 0, 2.24 * scale, 0.32 * scale, 0.33 * scale);
    cx.fillStyle = ink(hairCol, 'print'); D.rect(cx, -0.28 * scale, 2.36 * scale, 0.56 * scale, 0.15 * scale, 0.06 * scale);
    cx.fillStyle = ink('#261510', 'print');
    D.ell(cx, -0.10 * scale, 2.22 * scale, 0.038 * scale, 0.046 * scale);
    D.ell(cx, 0.10 * scale, 2.22 * scale, 0.038 * scale, 0.046 * scale);
    cx.fillStyle = ink('#d88c74', 'print');
    D.ell(cx, -0.17 * scale, 2.13 * scale, 0.05 * scale, 0.03 * scale);
    D.ell(cx, 0.17 * scale, 2.13 * scale, 0.05 * scale, 0.03 * scale);
    cx.fillStyle = ink('#8d4133', 'print'); D.rect(cx, -0.06 * scale, 2.05 * scale, 0.12 * scale, 0.028 * scale, 0.014 * scale);
  }, { w: (barbell ? 2.68 : dumbbells ? 1.98 : 1.55) * scale, h: (barbell ? 3.35 : 3.05) * scale, name: barbell ? 'sasha_gym' : 'friend_gym' });
  return makeSprite(pts, paint, { pxPerUnit: 52, seed });
}

// Industrial power squat rack with pull-up bar & racked barbell
function artSquatRack(seed = 94) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#2b2f38');
    D.rect(cx, -1.38, 0, 2.76, 0.16, 0.04);
    D.rect(cx, -1.16, 0.12, 0.18, 3.04, 0.03);
    D.rect(cx, 0.98, 0.12, 0.18, 3.04, 0.03);
    D.rect(cx, -1.24, 2.98, 2.48, 0.18, 0.04);
    cx.fillStyle = ink('#444a58', 'print');
    D.rect(cx, -1.04, 1.24, 2.08, 0.11, 0.02);
    cx.fillStyle = ink('#cfd8e3');
    D.rect(cx, -1.56, 2.12, 3.12, 0.09, 0.03);
    for (const sx of [-1.42, 1.28]) {
      cx.fillStyle = ink('#252930'); D.rect(cx, sx, 1.72, 0.15, 0.88, 0.04);
      cx.fillStyle = ink('#b8434a'); D.rect(cx, sx < 0 ? sx - 0.11 : sx + 0.11, 1.80, 0.11, 0.72, 0.03);
    }
  }, { w: 3.5, h: 3.4, name: 'squat_rack' });
  return makeSprite(pts, paint, { pxPerUnit: 42, seed });
}

// Bench press station with burgundy leather pad & loaded barbell
function artWeightBench(seed = 95) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#2d313b');
    D.rect(cx, -1.24, 0, 2.48, 0.15, 0.04);
    D.rect(cx, -0.84, 0.12, 0.16, 1.38, 0.03);
    D.rect(cx, 0.68, 0.12, 0.16, 1.38, 0.03);
    D.rect(cx, -0.30, 0.12, 0.16, 0.58, 0.03);
    D.rect(cx, 0.20, 0.12, 0.16, 0.58, 0.03);
    cx.fillStyle = ink('#7c3940');
    D.rect(cx, -1.06, 0.62, 2.12, 0.24, 0.07);
    cx.fillStyle = ink('#cfd8e3');
    D.rect(cx, -1.36, 1.36, 2.72, 0.08, 0.03);
    for (const sx of [-1.24, 1.12]) {
      cx.fillStyle = ink('#252930'); D.rect(cx, sx, 1.04, 0.14, 0.72, 0.04);
      cx.fillStyle = ink('#d89b46'); D.rect(cx, sx < 0 ? sx - 0.09 : sx + 0.09, 1.12, 0.10, 0.56, 0.03);
    }
  }, { w: 3.1, h: 2.0, name: 'weight_bench' });
  return makeSprite(pts, paint, { pxPerUnit: 46, seed });
}

// Two-tier steel dumbbell rack loaded with iron dumbbells
function artDumbbellRack(seed = 96) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#303440');
    D.rect(cx, -1.12, 0, 2.24, 0.14, 0.04);
    D.rect(cx, -1.04, 0.12, 0.16, 0.94, 0.03);
    D.rect(cx, 0.88, 0.12, 0.16, 0.94, 0.03);
    D.rect(cx, -1.14, 0.44, 2.28, 0.12, 0.03);
    D.rect(cx, -1.14, 0.88, 2.28, 0.12, 0.03);
    for (const ry of [0.64, 1.08]) {
      for (const rx of [-0.72, 0.0, 0.72]) {
        cx.fillStyle = ink('#242730');
        D.ell(cx, rx - 0.16, ry, 0.11, 0.14);
        D.ell(cx, rx + 0.16, ry, 0.11, 0.14);
        cx.fillStyle = ink('#cfd8e3', 'print');
        D.rect(cx, rx - 0.14, ry - 0.04, 0.28, 0.08, 0.02);
      }
    }
  }, { w: 2.6, h: 1.4, name: 'dumbbell_rack' });
  return makeSprite(pts, paint, { pxPerUnit: 48, seed });
}

// Standing heavy boxing punching bag frame
function artPunchBag(seed = 97) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#2c303a');
    D.rect(cx, -0.74, 0, 1.48, 0.16, 0.04);
    D.rect(cx, -0.66, 0.14, 0.16, 3.04, 0.03);
    D.rect(cx, -0.66, 3.04, 0.96, 0.16, 0.04);
    D.rect(cx, 0.08, 2.66, 0.10, 0.42, 0.02);
    cx.fillStyle = ink('#8a3640');
    D.rect(cx, -0.24, 0.92, 0.74, 1.82, 0.22);
    cx.fillStyle = ink('#2b2226', 'print');
    D.rect(cx, -0.24, 2.48, 0.74, 0.14, 0.03);
    D.rect(cx, -0.24, 1.12, 0.74, 0.12, 0.03);
  }, { w: 1.75, h: 3.35, name: 'punch_bag' });
  return makeSprite(pts, paint, { pxPerUnit: 44, seed });
}

// Cluster of cast-iron kettlebells resting on a dark rubber mat
function artKettlebells(seed = 98) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink('#2b2f38'); D.rect(cx, -0.86, 0, 1.72, 0.16, 0.05);
    for (const [kx, r, col] of [[-0.50, 0.24, '#2d313a'], [0.02, 0.28, '#b8434a'], [0.54, 0.22, '#d89b46']]) {
      cx.fillStyle = ink('#22262e');
      D.ell(cx, kx, 0.14 + r + 0.14, r * 0.65, r * 0.58);
      cx.fillStyle = ink(col);
      D.ell(cx, kx, 0.12 + r * 0.85, r, r * 0.92);
    }
  }, { w: 1.9, h: 0.96, name: 'kettlebells' });
  return makeSprite(pts, paint, { pxPerUnit: 48, seed });
}

// Warm grandmother / Mom figure in floral headscarf (khustka), plum cardigan & embroidered folk apron
function artMama(seed = 99, scale = 0.94) {
  const skin = '#f2d7bc', skirt = '#4c6375', cardigan = '#8c4a5e', shawl = '#72394b', apron = '#f4e7d2', scarf = '#c44d56';
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    cx.fillStyle = ink(skin);
    D.rect(cx, -0.17 * scale, 0.18 * scale, 0.12 * scale, 0.42 * scale, 0.04 * scale);
    D.rect(cx, 0.05 * scale, 0.18 * scale, 0.12 * scale, 0.42 * scale, 0.04 * scale);
    cx.fillStyle = ink('#4c332c');
    D.rect(cx, -0.20 * scale, 0, 0.17 * scale, 0.22 * scale, 0.05 * scale);
    D.rect(cx, 0.03 * scale, 0, 0.17 * scale, 0.22 * scale, 0.05 * scale);

    // Graceful midi skirt & crisp cream folk apron with red-gold border
    cx.fillStyle = ink(skirt);
    D.poly(cx, [[-0.25 * scale, 1.44 * scale], [0.25 * scale, 1.44 * scale], [0.56 * scale, 0.48 * scale], [-0.56 * scale, 0.48 * scale]]);
    cx.fillStyle = ink(apron);
    D.poly(cx, [[-0.22 * scale, 1.42 * scale], [0.22 * scale, 1.42 * scale], [0.36 * scale, 0.52 * scale], [-0.36 * scale, 0.52 * scale]]);
    cx.fillStyle = ink('#c64658', 'print');
    D.rect(cx, -0.32 * scale, 0.56 * scale, 0.64 * scale, 0.05 * scale, 0.01 * scale);
    cx.fillStyle = ink('#e6ba64', 'print');
    D.rect(cx, -0.30 * scale, 0.63 * scale, 0.60 * scale, 0.035 * scale, 0.01 * scale);

    // Warm cardigan, shoulder shawl & welcoming outstretched arms
    cx.fillStyle = ink(cardigan);
    D.poly(cx, [[-0.31 * scale, 1.94 * scale], [0.31 * scale, 1.94 * scale], [0.25 * scale, 1.40 * scale], [-0.25 * scale, 1.40 * scale]]);
    D.rect(cx, -0.50 * scale, 1.24 * scale, 0.22 * scale, 0.62 * scale, 0.09 * scale);
    D.rect(cx, 0.28 * scale, 1.24 * scale, 0.22 * scale, 0.62 * scale, 0.09 * scale);
    cx.fillStyle = ink(skin);
    D.ell(cx, -0.42 * scale, 1.21 * scale, 0.08 * scale, 0.08 * scale);
    D.ell(cx, 0.42 * scale, 1.21 * scale, 0.08 * scale, 0.08 * scale);
    cx.fillStyle = ink(shawl, 'print');
    D.poly(cx, [[-0.34 * scale, 1.96 * scale], [0.34 * scale, 1.96 * scale], [0.22 * scale, 1.56 * scale], [-0.22 * scale, 1.56 * scale]]);

    // Floral Ukrainian headscarf framing silver hair + kind smiling spectacled face
    cx.fillStyle = ink(scarf);
    D.ell(cx, 0, 2.24 * scale, 0.42 * scale, 0.40 * scale);
    D.poly(cx, [[-0.30 * scale, 2.02 * scale], [0.30 * scale, 2.02 * scale], [0.06 * scale, 1.78 * scale], [-0.06 * scale, 1.78 * scale]]);
    cx.fillStyle = ink(skin); D.ell(cx, 0, 2.21 * scale, 0.29 * scale, 0.30 * scale);
    cx.fillStyle = ink('#d4d0ce', 'print');
    D.ell(cx, -0.14 * scale, 2.43 * scale, 0.16 * scale, 0.09 * scale, -0.2);
    D.ell(cx, 0.14 * scale, 2.43 * scale, 0.16 * scale, 0.09 * scale, 0.2);
    // Warm spectacles, eyes, rosy cheeks & kind smile
    cx.fillStyle = ink('#261510', 'print');
    D.ell(cx, -0.10 * scale, 2.21 * scale, 0.032 * scale, 0.038 * scale);
    D.ell(cx, 0.10 * scale, 2.21 * scale, 0.032 * scale, 0.038 * scale);
    cx.fillStyle = ink('#6e503d', 'print');
    D.rect(cx, -0.19 * scale, 2.26 * scale, 0.38 * scale, 0.02 * scale, 0.01 * scale);
    cx.fillStyle = ink('#e59488', 'print');
    D.ell(cx, -0.16 * scale, 2.13 * scale, 0.05 * scale, 0.03 * scale);
    D.ell(cx, 0.16 * scale, 2.13 * scale, 0.05 * scale, 0.03 * scale);
    cx.fillStyle = ink('#b8525d', 'print');
    D.ell(cx, 0, 2.04 * scale, 0.065 * scale, 0.025 * scale);
    // Tiny folk floral dots on headscarf
    for (const [fx, fy, fc] of [[-0.32, 2.28, '#f5d98a'], [0.32, 2.28, '#f5e6cf'], [-0.26, 2.06, '#f5e6cf'], [0.26, 2.06, '#f5d98a']]) {
      cx.fillStyle = ink(fc, 'print'); D.ell(cx, fx * scale, fy * scale, 0.045 * scale, 0.045 * scale);
    }
  }, { w: 1.55 * scale, h: 3.0 * scale, name: 'mama' });
  return makeSprite(pts, paint, { pxPerUnit: 54, seed });
}

// Long abundant festive feast table (embroidered tablecloth, korovai, platters, jugs, toast glasses & glowing candles)
function artFeastTable(seed = 100) {
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    // Timber legs anchored to y=0 + cream folk-embroidered tablecloth
    cx.fillStyle = ink('#5c3a28');
    D.rect(cx, -3.90, 0, 0.24, 0.96, 0.04);
    D.rect(cx, 3.66, 0, 0.24, 0.96, 0.04);
    D.rect(cx, -0.16, 0, 0.32, 0.56, 0.04);
    cx.fillStyle = ink('#f6ead5');
    D.rect(cx, -4.08, 0.34, 8.16, 0.76, 0.08);
    // Embroidered Ukrainian crimson & gold trim skirt along tablecloth bottom
    cx.fillStyle = ink('#c64658', 'print'); D.rect(cx, -4.02, 0.40, 8.04, 0.075, 0.02);
    cx.fillStyle = ink('#e6ba64', 'print'); D.rect(cx, -4.02, 0.50, 8.04, 0.045, 0.01);
    cx.fillStyle = ink('#e8d5b8', 'print'); D.rect(cx, -4.12, 1.00, 8.24, 0.11, 0.04);

    // Platters, bowls, braided central korovai bread & ceramic jugs anchored on tabletop (y=1.04)
    for (const [px, prx, pry, pcol] of [
      [-3.15, 0.42, 0.14, '#e69b7b'], [-1.85, 0.46, 0.15, '#6d915c'],
      [1.85, 0.46, 0.15, '#b8434a'], [3.15, 0.42, 0.14, '#f0ca78'],
    ]) {
      cx.fillStyle = ink('#dfd2be'); D.rect(cx, px - prx, 1.05, prx * 2, 0.09, 0.03);
      cx.fillStyle = ink(pcol); D.ell(cx, px, 1.15, prx * 0.82, pry);
    }
    // Central golden braided korovai pie
    cx.fillStyle = ink('#dfd2be'); D.rect(cx, -0.62, 1.05, 1.24, 0.10, 0.03);
    cx.fillStyle = ink('#d99c4e'); D.ell(cx, 0, 1.23, 0.54, 0.25);
    cx.fillStyle = ink('#f2ca78', 'print'); D.ell(cx, 0, 1.29, 0.36, 0.12);

    // Ceramic jugs & golden toast glasses
    for (const jx of [-1.05, 1.05]) {
      cx.fillStyle = ink('#52758a'); D.rect(cx, jx - 0.14, 1.05, 0.28, 0.40, 0.08);
    }
    for (const gx of [-3.65, -2.55, -1.42, 1.42, 2.55, 3.65]) {
      cx.fillStyle = ink('#f5df96'); D.rect(cx, gx - 0.06, 1.05, 0.12, 0.22, 0.03);
    }

    // Three warm glowing brass celebration candles
    for (const cxPos of [-2.40, 0.0, 2.40]) {
      cx.fillStyle = ink('#d49a42'); D.rect(cx, cxPos - 0.09, 1.05, 0.18, 0.14, 0.03);
      cx.fillStyle = ink('#fff4dc'); D.rect(cx, cxPos - 0.05, 1.16, 0.10, 0.30, 0.02);
      cx.fillStyle = ink('#fff1b0', 'print'); D.ell(cx, cxPos, 1.54, 0.08, 0.13);
    }
  }, { w: 8.6, h: 1.95, name: 'feast_table' });
  return makeSprite(pts, paint, { pxPerUnit: 46, seed, glow: true });
}

// Celebratory family/friend guest raising a golden toast glass
function artGuest({ coat, scarf, hair, dress = false, mustache = false, seed = 101, scale = 0.98 } = {}) {
  const skin = '#f2d7bc';
  const [pts, paint] = P2.drawnPiece((cx, ink) => {
    if (dress) {
      cx.fillStyle = ink(P2.shade(hair, -0.08));
      D.ell(cx, -0.24 * scale, 1.98 * scale, 0.18 * scale, 0.40 * scale, -0.14);
      D.ell(cx, 0.24 * scale, 1.98 * scale, 0.18 * scale, 0.40 * scale, 0.14);
      cx.fillStyle = ink(skin);
      D.rect(cx, -0.16 * scale, 0.18 * scale, 0.11 * scale, 0.52 * scale, 0.04 * scale);
      D.rect(cx, 0.05 * scale, 0.18 * scale, 0.11 * scale, 0.52 * scale, 0.04 * scale);
      cx.fillStyle = ink('#4c2630');
      D.rect(cx, -0.19 * scale, 0, 0.15 * scale, 0.21 * scale, 0.05 * scale);
      D.rect(cx, 0.04 * scale, 0, 0.15 * scale, 0.21 * scale, 0.05 * scale);
      cx.fillStyle = ink(coat);
      D.poly(cx, [[-0.22 * scale, 1.46 * scale], [0.22 * scale, 1.46 * scale], [0.58 * scale, 0.54 * scale], [-0.58 * scale, 0.54 * scale]]);
      D.poly(cx, [[-0.27 * scale, 1.92 * scale], [0.27 * scale, 1.92 * scale], [0.22 * scale, 1.42 * scale], [-0.22 * scale, 1.42 * scale]]);
      cx.fillStyle = ink(scarf, 'print'); D.rect(cx, -0.23 * scale, 1.40 * scale, 0.46 * scale, 0.10 * scale, 0.03 * scale);
    } else {
      cx.fillStyle = ink('#2d313d');
      D.rect(cx, -0.22 * scale, 0.16 * scale, 0.18 * scale, 0.68 * scale, 0.05 * scale);
      D.rect(cx, 0.04 * scale, 0.16 * scale, 0.18 * scale, 0.68 * scale, 0.05 * scale);
      cx.fillStyle = ink('#3a251d');
      D.rect(cx, -0.24 * scale, 0, 0.22 * scale, 0.18 * scale, 0.05 * scale);
      D.rect(cx, 0.02 * scale, 0, 0.22 * scale, 0.18 * scale, 0.05 * scale);
      cx.fillStyle = ink(coat); D.rect(cx, -0.37 * scale, 0.72 * scale, 0.74 * scale, 1.20 * scale, 0.18 * scale);
      cx.fillStyle = ink(scarf, 'print'); D.poly(cx, [[-0.24 * scale, 1.92 * scale], [0.24 * scale, 1.92 * scale], [0.16 * scale, 1.66 * scale], [-0.16 * scale, 1.66 * scale]]);
    }
    // Left arm down, right arm raised in festive toast holding golden glass
    cx.fillStyle = ink(coat);
    D.rect(cx, -0.50 * scale, 1.12 * scale, 0.18 * scale, 0.64 * scale, 0.07 * scale);
    D.poly(cx, [[0.24 * scale, 1.90 * scale], [0.36 * scale, 1.72 * scale], [0.64 * scale, 2.02 * scale], [0.50 * scale, 2.18 * scale]]);
    cx.fillStyle = ink(skin);
    D.ell(cx, -0.42 * scale, 1.08 * scale, 0.08 * scale, 0.08 * scale);
    D.ell(cx, 0.56 * scale, 2.08 * scale, 0.08 * scale, 0.08 * scale);
    cx.fillStyle = ink('#f5df96');
    D.rect(cx, 0.49 * scale, 2.06 * scale, 0.15 * scale, 0.26 * scale, 0.04 * scale);

    cx.fillStyle = ink(skin); D.ell(cx, 0, 2.24 * scale, 0.31 * scale, 0.32 * scale);
    cx.fillStyle = ink(hair, 'print'); D.rect(cx, -0.27 * scale, 2.36 * scale, 0.54 * scale, 0.13 * scale, 0.05 * scale);
    cx.fillStyle = ink('#261510', 'print');
    D.ell(cx, -0.10 * scale, 2.22 * scale, 0.036 * scale, 0.044 * scale);
    D.ell(cx, 0.10 * scale, 2.22 * scale, 0.036 * scale, 0.044 * scale);
    cx.fillStyle = ink('#d89378', 'print');
    D.ell(cx, -0.17 * scale, 2.13 * scale, 0.048 * scale, 0.028 * scale);
    D.ell(cx, 0.17 * scale, 2.13 * scale, 0.048 * scale, 0.028 * scale);
    cx.fillStyle = ink('#8d4133', 'print'); D.rect(cx, -0.06 * scale, 2.05 * scale, 0.12 * scale, 0.026 * scale, 0.012 * scale);
    if (mustache) {
      cx.fillStyle = ink(hair, 'print');
      D.ell(cx, -0.085 * scale, 2.09 * scale, 0.11 * scale, 0.044 * scale, -0.25);
      D.ell(cx, 0.085 * scale, 2.09 * scale, 0.11 * scale, 0.044 * scale, 0.25);
    }
  }, { w: 1.65 * scale, h: 3.05 * scale, name: 'guest' });
  return makeSprite(pts, paint, { pxPerUnit: 52, seed });
}

function artHeartLayer(w, h, baseH, col, accent, glowCenter, seed) {
  // Sweep smoothly from bottom-left flank (-0.84*PI) up left lobe, over top cleft, down right lobe to bottom-right flank (+0.84*PI), anchored flat to y=0
  const pts = [[-w * 0.08, 0]];
  for (let i = 0; i <= 40; i++) {
    const t = -0.84 * Math.PI + (1.68 * Math.PI * i) / 40;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push([(x / 16) * (w / 2), baseH + ((y + 17) / 30) * (h - baseH)]);
  }
  pts.push([w * 0.08, 0]);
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
      gg.fillStyle = P2.rgba('#fff3d6', 0.65);
      for (let i = 0; i < 12; i++) D.ell(gg, (r() - 0.5) * box.w * 0.62, box.y0 + box.h * (0.3 + r() * 0.52), box.w * 0.022, box.w * 0.022);
    });
    P.innerShade('#2a0d16', { alpha: 0.34, blurPx: 9 });
  };
  return makeSprite(pts, paint, { pxPerUnit: 42, seed, glow: glowCenter });
}

// Pre-bake shared sprites once at boot
const SPR = {
  houseA: artHouse({ w: 4.6, wallH: 2.9, roofH: 1.9, wall: C.wallCream, roof: C.roofPlum, seed: 11 }),
  houseCafe: artHouse({ w: 4.9, wallH: 3.1, roofH: 2.0, wall: C.wallRose, roof: C.roofWine, cafe: true, seed: 12 }),
  houseSlate: artHouse({ w: 4.4, wallH: 3.0, roofH: 2.0, wall: C.wallSlate, roof: '#425363', seed: 13 }),
  treeA: artTree(21, C.leafA, { fairyLights: true }),
  treeB: artTree(22, C.leafC, { fairyLights: true }),
  bushA: artBush(31, C.leafA, 3.0),
  bushB: artBush(32, C.leafB, 2.8),
  lamp: artLamp(41, { double: false }),
  lampDouble: artLamp(42, { double: true }),
  bollard: artBollard(43),
  fence: artFence(45),
  bistro: artBistro(47),
  arch: artRoseArch(49),
  flowersA: artFlowerBed(53),
  flowersB: artFlowerBed(54),
  bench: artBench(51),
  milasha: artMilasha(61),
  kia: artKiaSorento(65),
  kiaDriving: artKiaSorento(66, { withDriver: true }),
  wheatA: artWheatSunflowers(67),
  wheatB: artWheatSunflowers(68),
  windmill: artWindmill(69),
  townRow: artTownRow(70),
  homeSign: artHomeSign(75),
  hayBale: artHayBale(76),
  soldierA: artSoldier({ seed: 77, scale: 1.02 }),
  soldierB: artSoldier({ seed: 78, scale: 0.99 }),
  tent: artCommandTent(87),
  sandbags: artSandbags(88),
  target: artTargetStand(89),
  boomA: artExplosion(90),
  boomB: artExplosion(91),
  sashaGym: artGymLifter({ shirtCol: '#5b6847', shortsCol: '#2e323c', hairCol: '#3b2421', barbell: true, accentUa: true, seed: 92, scale: 1.05 }),
  friendGym: artGymLifter({ shirtCol: '#415c78', shortsCol: '#2b2e38', hairCol: '#4e2f22', dumbbells: true, seed: 93, scale: 1.04 }),
  squatRack: artSquatRack(94),
  weightBench: artWeightBench(95),
  dumbbellRack: artDumbbellRack(96),
  punchBag: artPunchBag(97),
  kettlebells: artKettlebells(98),
  sasha: artPerson({ hair: '#3b2421', military: true, seed: 71, scale: 1.05 }),
  lesya: artPerson({ coat: '#a84558', scarf: '#f0ca78', hair: '#693424', hat: '#f0dec0', dress: true, trimCol: '#f6e7cf', seed: 72, scale: 0.98 }),
  son1: artPerson({ coat: '#466c82', scarf: '#e9cc84', trousers: '#2c3242', hair: '#4a2b20', seed: 73, scale: 1.01 }),
  son2: artPerson({ coat: '#547353', scarf: '#e6b89c', trousers: '#2b313b', hair: '#5d3524', seed: 74, scale: 0.97 }),
  mama: artMama(99, 0.94),
  feastTable: artFeastTable(100),
  guestA: artGuest({ coat: '#c4834b', scarf: '#f2e0be', hair: '#452b21', dress: false, mustache: true, seed: 101, scale: 1.01 }),
  guestB: artGuest({ coat: '#4c7b7e', scarf: '#f3d284', hair: '#5a3222', dress: true, seed: 102, scale: 0.96 }),
  guestC: artGuest({ coat: '#8a3e4d', scarf: '#eed8b6', hair: '#382520', dress: false, seed: 103, scale: 1.00 }),
  guestD: artGuest({ coat: '#8c628a', scarf: '#f4d992', hair: '#6b3e28', dress: true, seed: 104, scale: 0.95 }),
  guestE: artGuest({ coat: '#546b84', scarf: '#e6b88e', hair: '#4d3626', dress: false, seed: 105, scale: 0.99 }),
  heart: [
    artHeartLayer(5.6, 5.2, 0.35, C.heartDeep, '#b64a5b', false, 81),
    artHeartLayer(4.6, 4.3, 0.52, C.heartMid, '#eba1a1', false, 82),
    artHeartLayer(3.5, 3.3, 0.72, C.heartLight, '#f9e1bc', false, 83),
    artHeartLayer(2.1, 2.0, 1.05, C.heartGold, '#fff3d6', true, 84),
  ],
};

// Baked softly blurred foreground bushes for macro tilt-shift depth along bottom book margin
function bakeForegroundCluster(seed, col1, col2) {
  const src = mk(340, 170), cx = src.getContext('2d'), r = P2.rng(seed);
  cx.fillStyle = P2.shade(col1, -0.18);
  for (let i = 0; i < 6; i++) {
    cx.beginPath(); cx.ellipse(45 + i * 50, 130 - (i % 2) * 18, 48, 42, 0, 0, Math.PI * 2); cx.fill();
  }
  cx.fillStyle = col2;
  for (let i = 0; i < 5; i++) {
    cx.beginPath(); cx.ellipse(60 + i * 54, 145 - (i % 2) * 14, 38, 34, 0, 0, Math.PI * 2); cx.fill();
  }
  const flowerCols = ['#f4b59a', '#f7da8a', '#e88a92'];
  for (let i = 0; i < 12; i++) {
    cx.fillStyle = flowerCols[i % flowerCols.length];
    cx.beginPath(); cx.arc(40 + r() * 260, 100 + r() * 55, 6 + r() * 4, 0, Math.PI * 2); cx.fill();
  }
  const out = mk(360, 190), ox = out.getContext('2d');
  ox.filter = 'blur(4.5px)';
  ox.drawImage(src, 10, 10);
  return out;
}
const FG_LEFT = bakeForegroundCluster(901, C.leafA, '#3d5443');
const FG_RIGHT = bakeForegroundCluster(902, C.leafB, '#4a5a42');

// ---- Flying Paper Balloons (Procedural Cut-Outs Floating Across Cover & All Pages) --------------------------------
const BALLOON_COLORS = ['#d8656b', '#e8aa5d', '#6f9ea8', '#b87aa0', '#f0cf82'];
const balloons = Array.from({ length: 12 }, (_, i) => ({
  u: (i * 0.13 + 0.08) % 1,
  r: 13 + (i % 4) * 3.8,
  col: BALLOON_COLORS[i % BALLOON_COLORS.length],
  speed: 0.019 + (i % 3) * 0.007,
  phase: i * 1.4,
  swayAmp: 10 + (i % 3) * 5,
}));

function drawBalloons(time, bookBox, count = 8, refScale = 1) {
  for (let i = 0; i < count; i++) {
    const b = balloons[i];
    const progress = (b.u + time * b.speed) % 1.15 - 0.08;
    const x = bookBox.x + bookBox.w * (0.08 + ((i * 0.17 + 0.07) % 0.84)) + Math.sin(time * 1.1 + b.phase) * b.swayAmp;
    const y = bookBox.y + bookBox.h * (0.90 - progress * 0.84);
    const tilt = Math.sin(time * 1.6 + b.phase) * 0.14;
    const sc = refScale * (b.r / 15);

    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(sc, sc);

    g.strokeStyle = 'rgba(246, 232, 206, 0.7)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(0, 18);
    g.quadraticCurveTo(Math.sin(time * 2 + b.phase) * 5, 34, -2, 52);
    g.stroke();

    g.fillStyle = 'rgba(24, 12, 32, 0.25)';
    g.beginPath(); g.ellipse(3, 4, 14, 17, 0, 0, Math.PI * 2); g.fill();

    g.fillStyle = b.col;
    g.beginPath(); g.ellipse(0, 0, 14, 17, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(-3, 16); g.lineTo(3, 16); g.lineTo(0, 20); g.closePath(); g.fill();

    g.fillStyle = 'rgba(255, 245, 226, 0.42)';
    g.beginPath(); g.ellipse(-4.5, -5, 4, 6.5, -0.3, 0, Math.PI * 2); g.fill();

    g.strokeStyle = '#2b1922';
    g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(0, 0, 14, 17, 0, 0, Math.PI * 2); g.stroke();
    g.restore();
  }
}

// Patrolling cut-paper quadcopter/FPV drones sweeping overhead on Page 1
function drawDrones(time, bookBox, count = 5, refScale = 1) {
  for (let i = 0; i < count; i++) {
    const ph = i * 1.45;
    const speed = 0.22 + (i % 3) * 0.08;
    const sweep = (0.14 + ((i * 0.21 + 0.08) % 0.72)) + Math.sin(time * speed + ph) * 0.14;
    const dx = Math.cos(time * speed + ph) * speed;
    const x = bookBox.x + bookBox.w * sweep;
    const y = bookBox.y + bookBox.h * (0.16 + (i % 3) * 0.14) + Math.sin(time * 2.1 + ph) * 10;
    const tilt = Math.max(-0.26, Math.min(0.26, dx * 0.85));
    const sc = refScale * (0.78 + (i % 3) * 0.16);

    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(sc, sc);

    // Subtle downward recon searchlight cone
    const cone = g.createLinearGradient(0, 8, 0, 95);
    cone.addColorStop(0, 'rgba(255, 224, 150, 0.26)');
    cone.addColorStop(1, 'rgba(130, 190, 240, 0)');
    g.fillStyle = cone;
    g.beginPath(); g.moveTo(-4, 8); g.lineTo(-34, 95); g.lineTo(34, 95); g.lineTo(4, 8); g.closePath(); g.fill();

    // Soft cast drop shadow
    g.fillStyle = 'rgba(16, 10, 24, 0.28)';
    g.beginPath(); g.ellipse(3, 5, 22, 6, 0, 0, Math.PI * 2); g.fill();

    // Dark quadcopter arms & rotor motors
    g.strokeStyle = '#2b303a';
    g.lineWidth = 3.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-22, -4); g.lineTo(22, -4);
    g.moveTo(-18, -4); g.lineTo(-14, 7);
    g.moveTo(18, -4); g.lineTo(14, 7);
    g.stroke();

    // Fast-spinning translucent blurred paper rotor discs
    const spin = 0.7 + 0.3 * Math.sin(time * 26 + i);
    for (const rx of [-22, 22]) {
      g.fillStyle = `rgba(235, 242, 250, ${(0.55 * spin).toFixed(2)})`;
      g.beginPath(); g.ellipse(rx, -7, 13, 3.2, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3a414e';
      g.beginPath(); g.arc(rx, -5, 2.8, 0, Math.PI * 2); g.fill();
    }

    // Quadcopter chassis + camera gimbal + nav LED
    g.fillStyle = '#343b48';
    g.beginPath(); g.roundRect(-11, -7, 22, 10, 4); g.fill();
    g.strokeStyle = '#181b22'; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = '#1d222b';
    g.beginPath(); g.arc(0, 5, 4.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = Math.sin(time * 7 + i * 2) > 0 ? '#76f28a' : '#ff6b57';
    g.beginPath(); g.arc(-6, -1, 1.8, 0, Math.PI * 2); g.fill();
    g.restore();
  }
}

// Helper: draw clean cut-paper crescent moon without any dark occluding circle
function drawCrescentMoon(ctx, mx, my, r) {
  const m = mk(r * 3, r * 3), mc = m.getContext('2d'), o = r * 1.5;
  mc.fillStyle = '#fae4ab';
  mc.beginPath(); mc.arc(o, o, r, 0, Math.PI * 2); mc.fill();
  mc.globalCompositeOperation = 'destination-out';
  mc.beginPath(); mc.arc(o + r * 0.42, o - r * 0.22, r * 0.85, 0, Math.PI * 2); mc.fill();
  ctx.save();
  ctx.fillStyle = 'rgba(18, 10, 28, 0.32)';
  ctx.drawImage(m, mx - o + 4, my - o + 4);
  ctx.drawImage(m, mx - o, my - o);
  ctx.restore();
}

// Helper: draw crisp smooth Bezier paper heart
function fillSmoothHeart(ctx, cx, cy, s) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.72);
  ctx.bezierCurveTo(cx - s * 1.35, cy - s * 0.1, cx - s * 0.72, cy - s * 1.15, cx, cy - s * 0.42);
  ctx.bezierCurveTo(cx + s * 0.72, cy - s * 1.15, cx + s * 1.35, cy - s * 0.1, cx, cy + s * 0.72);
  ctx.closePath();
  ctx.fill();
}

// ---- Portrait Page Backdrop + Cobblestone Ground + Evening Moon & Silhouette Skyline ------------------------------
function makePortraitSpread(mode, seed) {
  const W = 880, H = 1200;
  const c = mk(W, H), x = c.getContext('2d'), r = P2.rng(seed);
  const creaseY = H * 0.46;

  // 1. Upper Portrait Page Half: Velvety Twilight Dusk Sky + Stars + Crescent Moon + Cut-Paper Hills & Rooftops
  const sky = x.createLinearGradient(0, 0, 0, creaseY + 20);
  sky.addColorStop(0, '#1e1a36');
  sky.addColorStop(0.52, '#3a2d54');
  sky.addColorStop(0.84, '#6a4864');
  sky.addColorStop(1, '#a96e6b');
  x.fillStyle = sky; x.fillRect(0, 0, W, creaseY + 12);

  // Soft golden moon aura
  const moonX = mode === 2 ? W * 0.78 : mode === 3 ? W * 0.50 : W * 0.22;
  const moonY = H * 0.11;
  const ma = x.createRadialGradient(moonX, moonY, 8, moonX, moonY, 155);
  ma.addColorStop(0, 'rgba(255, 238, 178, 0.45)');
  ma.addColorStop(0.5, 'rgba(255, 214, 142, 0.15)');
  ma.addColorStop(1, 'rgba(255, 214, 142, 0)');
  x.fillStyle = ma; x.fillRect(moonX - 160, moonY - 160, 320, 320);

  // Paper stars & 4-point sparkles
  for (let i = 0; i < 46; i++) {
    const sx = r() * W, sy = 24 + r() * (creaseY - 120), sr = 1.2 + r() * 2.4;
    x.fillStyle = `rgba(255, 240, 200, ${0.42 + r() * 0.55})`;
    x.beginPath(); x.arc(sx, sy, sr, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 8; i++) {
    const sx = 60 + r() * (W - 120), sy = 40 + r() * (creaseY * 0.62), sr = 6 + r() * 5;
    x.fillStyle = 'rgba(255, 232, 172, 0.88)';
    x.beginPath();
    x.moveTo(sx, sy - sr); x.lineTo(sx + sr * 0.25, sy - sr * 0.25);
    x.lineTo(sx + sr, sy); x.lineTo(sx + sr * 0.25, sy + sr * 0.25);
    x.lineTo(sx, sy + sr); x.lineTo(sx - sr * 0.25, sy + sr * 0.25);
    x.lineTo(sx - sr, sy); x.lineTo(sx - sr * 0.25, sy - sr * 0.25);
    x.closePath(); x.fill();
  }

  // Clean cut-paper crescent moon (destination-out cutout preserves moon halo glow behind it!)
  drawCrescentMoon(x, moonX, moonY, 34);

  // Layered silhouette paper hills & distant cozy roofs with pinpoint glowing windows along the horizon crease
  const drawHill = (pts, col, litRim) => {
    x.fillStyle = col;
    x.beginPath(); x.moveTo(0, creaseY + 10);
    for (const [hx, hy] of pts) x.lineTo(hx, hy);
    x.lineTo(W, creaseY + 10); x.closePath(); x.fill();
    x.strokeStyle = litRim; x.lineWidth = 2; x.beginPath();
    for (let i = 0; i < pts.length; i++) (i ? x.lineTo : x.moveTo).call(x, pts[i][0], pts[i][1]);
    x.stroke();
  };
  drawHill([[0, creaseY - 125], [140, creaseY - 155], [320, creaseY - 115], [510, creaseY - 165], [700, creaseY - 110], [880, creaseY - 140]], '#48385c', 'rgba(232,196,178,0.22)');
  drawHill([[0, creaseY - 75], [110, creaseY - 96], [260, creaseY - 62], [440, creaseY - 102], [650, creaseY - 68], [880, creaseY - 88]], '#372b47', 'rgba(232,196,178,0.26)');

  const skyBuildings = [
    [35, 62, 54], [105, 52, 74], [168, 70, 50], [270, 56, 66], [560, 62, 68], [635, 52, 54], [705, 68, 76], [790, 58, 56],
  ];
  for (const [bx, bw, bh] of skyBuildings) {
    x.fillStyle = '#2d223b';
    x.fillRect(bx, creaseY - bh, bw, bh + 6);
    x.beginPath(); x.moveTo(bx - 6, creaseY - bh); x.lineTo(bx + bw / 2, creaseY - bh - 26); x.lineTo(bx + bw + 6, creaseY - bh); x.fill();
    x.fillStyle = '#ffd57b';
    x.fillRect(bx + bw * 0.25, creaseY - bh * 0.72, 9, 12);
    x.fillRect(bx + bw * 0.58, creaseY - bh * 0.72, 9, 12);
    x.fillRect(bx + bw * 0.42, creaseY - bh * 0.40, 9, 12);
  }

  // 2. Lower Portrait Page Half: Rich Watercolor Cobblestone Plaza + Forefront Stone Walkway + Garden Borders
  x.save();
  x.beginPath(); x.rect(0, creaseY, W, H - creaseY); x.clip();
  const grd = x.createLinearGradient(0, creaseY, 0, H);
  grd.addColorStop(0, '#6c6074'); grd.addColorStop(1, '#584c60');
  x.fillStyle = grd; x.fillRect(0, creaseY, W, H - creaseY);

  for (const [n, r0, r1, a, col] of [[28, 70, 170, 0.26, '#5c5064'], [45, 30, 85, 0.18, '#8a7c8f'], [90, 12, 32, 0.14, '#4e4358']]) {
    for (let i = 0; i < n; i++) {
      const px = r() * W, py = creaseY + r() * (H - creaseY), rr = r0 + r() * (r1 - r0);
      const gg = x.createRadialGradient(px, py, 0, px, py, rr);
      gg.addColorStop(0, P2.rgba(col, a * 0.6)); gg.addColorStop(0.8, P2.rgba(col, a)); gg.addColorStop(1, P2.rgba(col, 0));
      x.fillStyle = gg; x.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
  }

  // Sculpted upper gardens + front park lawn edged with cream curbstones
  x.fillStyle = P2.rgba(C.garden, 0.78);
  x.beginPath(); x.roundRect(-20, creaseY + 45, 290, 290, 48); x.fill();
  x.beginPath(); x.roundRect(610, creaseY + 55, 290, 290, 48); x.fill();
  x.beginPath(); x.roundRect(24, H - 230, 325, 250, 62); x.fill();
  x.beginPath(); x.roundRect(530, H - 230, 325, 250, 62); x.fill();

  // Front garden stone edging & cozy floral clusters in the foreground lawns so bottom third feels rich
  x.strokeStyle = 'rgba(227, 213, 194, 0.42)'; x.lineWidth = 5;
  x.beginPath(); x.roundRect(24, H - 230, 325, 250, 62); x.stroke();
  x.beginPath(); x.roundRect(530, H - 230, 325, 250, 62); x.stroke();

  // Winding main cobblestone plaza + welcoming foreground stone walkway leading down toward viewer
  x.lineCap = 'round'; x.lineJoin = 'round';
  const drawLane = (w, col, foreOnly = false) => {
    x.strokeStyle = col; x.lineWidth = w;
    if (!foreOnly) {
      x.beginPath();
      if (mode === 1) { x.moveTo(80, H + 40); x.bezierCurveTo(260, creaseY + 340, 560, creaseY + 250, 740, creaseY + 10); }
      else if (mode === 2) { x.moveTo(-40, creaseY + 330); x.bezierCurveTo(260, creaseY + 250, 620, creaseY + 250, W + 40, creaseY + 320); }
      else { x.moveTo(-30, creaseY + 380); x.bezierCurveTo(250, creaseY + 240, 630, creaseY + 240, W + 30, creaseY + 380); }
      x.stroke();
    } else {
      x.beginPath();
      x.moveTo(W * 0.5, creaseY + 255);
      x.bezierCurveTo(W * 0.45, H - 240, W * 0.55, H - 120, W * 0.48, H + 20);
      x.stroke();
    }
  };
  drawLane(240, C.sidewalk);
  drawLane(185, C.cobble);
  drawLane(136, '#dcd0bf');
  drawLane(175, C.sidewalk, true);
  drawLane(132, '#dcd0bf', true);

  // Subtle hand-cut stone cobble ovals across plaza & walkway + fallen golden paper leaves
  x.fillStyle = 'rgba(130, 114, 102, 0.25)';
  for (let i = 0; i < 82; i++) {
    const px = 80 + r() * (W - 160), py = creaseY + 110 + r() * (H - creaseY - 120);
    x.beginPath(); x.ellipse(px, py, 10 + r() * 12, 4 + r() * 4, 0, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 24; i++) {
    x.fillStyle = i % 3 === 0 ? '#d88e56' : i % 3 === 1 ? '#e2b86c' : '#c96868';
    x.beginPath(); x.ellipse(40 + r() * (W - 80), creaseY + 150 + r() * (H - creaseY - 160), 7, 4, r() * Math.PI, 0, Math.PI * 2); x.fill();
  }

  // Baked warm amber lamp light pools on the street & front walkway
  const pools = mode === 1 ? [[250, creaseY + 220], [590, creaseY + 210], [440, creaseY + 350], [440, H - 140]]
    : mode === 2 ? [[200, creaseY + 250], [440, creaseY + 220], [680, creaseY + 250], [440, H - 140]]
      : [[210, creaseY + 240], [440, creaseY + 210], [670, creaseY + 240], [440, H - 140]];
  for (const [px, py] of pools) {
    const gr = x.createRadialGradient(px, py, 12, px, py, 195);
    gr.addColorStop(0, 'rgba(255, 214, 120, 0.44)');
    gr.addColorStop(0.55, 'rgba(255, 192, 100, 0.16)');
    gr.addColorStop(1, 'rgba(255, 192, 100, 0)');
    x.fillStyle = gr; x.fillRect(px - 200, py - 200, 400, 400);
  }
  x.restore();

  // Horizontal center hinge crease shadow + paper rim highlight
  const crease = x.createLinearGradient(0, creaseY - 26, 0, creaseY + 26);
  crease.addColorStop(0, 'rgba(22, 12, 30, 0)');
  crease.addColorStop(0.5, 'rgba(16, 8, 24, 0.42)');
  crease.addColorStop(1, 'rgba(22, 12, 30, 0)');
  x.fillStyle = crease; x.fillRect(0, creaseY - 26, W, 52);

  x.strokeStyle = 'rgba(233, 200, 124, 0.36)';
  x.lineWidth = 2;
  x.strokeRect(18, 18, W - 36, H - 36);

  x.globalCompositeOperation = 'multiply';
  x.fillStyle = x.createPattern(sheet, 'repeat');
  x.fillRect(0, 0, W, H);
  return c;
}

// Journey spread backdrop for Page 1: twilight sky, rolling golden wheat fields, winding highway & evening towns
function makeJourneySpread(seed) {
  const W = 880, H = 1200;
  const c = mk(W, H), x = c.getContext('2d'), r = P2.rng(seed);
  const creaseY = H * 0.46;

  // 1. Upper Half: Dusk Sky transitioning to Warm Sunset Apricot over fields & distant towns
  const sky = x.createLinearGradient(0, 0, 0, creaseY + 20);
  sky.addColorStop(0, '#1e1a36');
  sky.addColorStop(0.50, '#3e2f56');
  sky.addColorStop(0.82, '#7e4f64');
  sky.addColorStop(1, '#cf8762');
  x.fillStyle = sky; x.fillRect(0, 0, W, creaseY + 12);

  const moonX = W * 0.22, moonY = H * 0.11;
  const ma = x.createRadialGradient(moonX, moonY, 8, moonX, moonY, 155);
  ma.addColorStop(0, 'rgba(255, 238, 178, 0.45)');
  ma.addColorStop(0.5, 'rgba(255, 214, 142, 0.15)');
  ma.addColorStop(1, 'rgba(255, 214, 142, 0)');
  x.fillStyle = ma; x.fillRect(moonX - 160, moonY - 160, 320, 320);

  for (let i = 0; i < 42; i++) {
    const sx = r() * W, sy = 24 + r() * (creaseY - 130), sr = 1.2 + r() * 2.3;
    x.fillStyle = `rgba(255, 240, 200, ${0.40 + r() * 0.55})`;
    x.beginPath(); x.arc(sx, sy, sr, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 7; i++) {
    const sx = 60 + r() * (W - 120), sy = 40 + r() * (creaseY * 0.58), sr = 6 + r() * 5;
    x.fillStyle = 'rgba(255, 232, 172, 0.86)';
    x.beginPath();
    x.moveTo(sx, sy - sr); x.lineTo(sx + sr * 0.25, sy - sr * 0.25);
    x.lineTo(sx + sr, sy); x.lineTo(sx + sr * 0.25, sy + sr * 0.25);
    x.lineTo(sx, sy + sr); x.lineTo(sx - sr * 0.25, sy + sr * 0.25);
    x.lineTo(sx - sr, sy); x.lineTo(sx - sr * 0.25, sy - sr * 0.25);
    x.closePath(); x.fill();
  }
  drawCrescentMoon(x, moonX, moonY, 34);

  const drawHill = (pts, col, litRim) => {
    x.fillStyle = col;
    x.beginPath(); x.moveTo(0, creaseY + 10);
    for (const [hx, hy] of pts) x.lineTo(hx, hy);
    x.lineTo(W, creaseY + 10); x.closePath(); x.fill();
    x.strokeStyle = litRim; x.lineWidth = 2; x.beginPath();
    for (let i = 0; i < pts.length; i++) (i ? x.lineTo : x.moveTo).call(x, pts[i][0], pts[i][1]);
    x.stroke();
  };
  drawHill([[0, creaseY - 120], [160, creaseY - 155], [360, creaseY - 115], [560, creaseY - 158], [760, creaseY - 112], [880, creaseY - 135]], '#48385c', 'rgba(232,196,178,0.22)');
  drawHill([[0, creaseY - 68], [150, creaseY - 96], [340, creaseY - 58], [520, creaseY - 88], [710, creaseY - 52], [880, creaseY - 78]], '#8a684a', 'rgba(246,216,158,0.28)');

  for (const [bx, bw, bh] of [[240, 48, 52], [298, 54, 64], [362, 46, 48], [670, 56, 62], [738, 62, 74]]) {
    x.fillStyle = '#2d223b';
    x.fillRect(bx, creaseY - bh, bw, bh + 6);
    x.beginPath(); x.moveTo(bx - 5, creaseY - bh); x.lineTo(bx + bw / 2, creaseY - bh - 22); x.lineTo(bx + bw + 5, creaseY - bh); x.fill();
    x.fillStyle = '#ffd57b';
    x.fillRect(bx + bw * 0.25, creaseY - bh * 0.70, 8, 11);
    x.fillRect(bx + bw * 0.58, creaseY - bh * 0.70, 8, 11);
  }

  // 2. Lower Half: Golden Wheat Fields (Left) -> Evening Meadows (Right) & Winding Highway Home
  x.save();
  x.beginPath(); x.rect(0, creaseY, W, H - creaseY); x.clip();
  const grd = x.createLinearGradient(0, creaseY, W, H);
  grd.addColorStop(0, '#726356'); grd.addColorStop(0.55, '#625663'); grd.addColorStop(1, '#544a5e');
  x.fillStyle = grd; x.fillRect(0, creaseY, W, H - creaseY);

  // Golden wheat field patches on left & foreground
  x.fillStyle = P2.rgba('#b98e48', 0.82);
  x.beginPath(); x.roundRect(-30, creaseY + 35, 420, 275, 52); x.fill();
  x.fillStyle = P2.rgba('#a3783b', 0.78);
  x.beginPath(); x.roundRect(-20, H - 250, 390, 270, 56); x.fill();
  x.strokeStyle = 'rgba(242, 206, 128, 0.25)'; x.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    x.beginPath();
    x.moveTo(10, creaseY + 85 + i * 34);
    x.quadraticCurveTo(180, creaseY + 65 + i * 34, 360, creaseY + 95 + i * 34);
    x.stroke();
  }

  // Green evening meadow patches leading toward home on right
  x.fillStyle = P2.rgba(C.garden, 0.80);
  x.beginPath(); x.roundRect(500, creaseY + 45, 410, 270, 48); x.fill();
  x.beginPath(); x.roundRect(505, H - 245, 395, 265, 56); x.fill();
  x.strokeStyle = 'rgba(227, 213, 194, 0.36)'; x.lineWidth = 4;
  x.beginPath(); x.roundRect(-20, H - 250, 390, 270, 56); x.stroke();
  x.beginPath(); x.roundRect(505, H - 245, 395, 265, 56); x.stroke();

  // Winding Twilight Highway & Front Country Fork
  x.lineCap = 'round'; x.lineJoin = 'round';
  const drawRoad = (w, col, dashed = false) => {
    x.save();
    x.strokeStyle = col; x.lineWidth = w;
    if (dashed) x.setLineDash([28, 22]);
    x.beginPath();
    x.moveTo(-40, creaseY + 335);
    x.bezierCurveTo(260, creaseY + 265, 600, creaseY + 285, W + 40, creaseY + 245);
    x.stroke();
    x.restore();
  };
  drawRoad(215, C.sidewalk);
  drawRoad(170, '#535061');
  drawRoad(8, '#f5d888', true);

  // Subtle foreground country lane meeting the highway
  x.strokeStyle = C.sidewalk; x.lineWidth = 148;
  x.beginPath(); x.moveTo(W * 0.48, creaseY + 305); x.quadraticCurveTo(W * 0.45, H - 140, W * 0.48, H + 25); x.stroke();
  x.strokeStyle = '#d4c6b4'; x.lineWidth = 108;
  x.beginPath(); x.moveTo(W * 0.48, creaseY + 305); x.quadraticCurveTo(W * 0.45, H - 140, W * 0.48, H + 25); x.stroke();

  // Warm road light pools near lamps and home cottage
  for (const [px, py] of [[210, creaseY + 275], [460, creaseY + 265], [730, creaseY + 235], [430, H - 145]]) {
    const gr = x.createRadialGradient(px, py, 12, px, py, 185);
    gr.addColorStop(0, 'rgba(255, 214, 120, 0.36)');
    gr.addColorStop(0.55, 'rgba(255, 192, 100, 0.13)');
    gr.addColorStop(1, 'rgba(255, 192, 100, 0)');
    x.fillStyle = gr; x.fillRect(px - 190, py - 190, 380, 380);
  }
  x.restore();

  const crease = x.createLinearGradient(0, creaseY - 26, 0, creaseY + 26);
  crease.addColorStop(0, 'rgba(22, 12, 30, 0)');
  crease.addColorStop(0.5, 'rgba(16, 8, 24, 0.42)');
  crease.addColorStop(1, 'rgba(22, 12, 30, 0)');
  x.fillStyle = crease; x.fillRect(0, creaseY - 26, W, 52);

  x.strokeStyle = 'rgba(233, 200, 124, 0.36)';
  x.lineWidth = 2;
  x.strokeRect(18, 18, W - 36, H - 36);

  x.globalCompositeOperation = 'multiply';
  x.fillStyle = x.createPattern(sheet, 'repeat');
  x.fillRect(0, 0, W, H);
  return c;
}

// Training range spread backdrop for Page 1: fiery dusk sky, range watchtower, earth tracks & crater light pools
function makeTrainingSpread(seed) {
  const W = 880, H = 1200;
  const c = mk(W, H), x = c.getContext('2d'), r = P2.rng(seed);
  const creaseY = H * 0.46;

  // 1. Upper Half: Fiery Dusk Sky + Stars + Crescent Moon + Smoky Silhouette Hills & Watchtower
  const sky = x.createLinearGradient(0, 0, 0, creaseY + 20);
  sky.addColorStop(0, '#1b1b2e');
  sky.addColorStop(0.48, '#382e46');
  sky.addColorStop(0.80, '#744a4c');
  sky.addColorStop(1, '#bf6f4b');
  x.fillStyle = sky; x.fillRect(0, 0, W, creaseY + 12);

  // Warm distant training-blast glow haze along the right-center horizon
  const hGlow = x.createRadialGradient(W * 0.64, creaseY - 24, 14, W * 0.64, creaseY - 24, 240);
  hGlow.addColorStop(0, 'rgba(255, 194, 96, 0.34)');
  hGlow.addColorStop(0.55, 'rgba(232, 118, 66, 0.14)');
  hGlow.addColorStop(1, 'rgba(232, 118, 66, 0)');
  x.fillStyle = hGlow; x.fillRect(W * 0.35, creaseY - 270, 500, 280);

  const moonX = W * 0.20, moonY = H * 0.11;
  const ma = x.createRadialGradient(moonX, moonY, 8, moonX, moonY, 145);
  ma.addColorStop(0, 'rgba(255, 238, 178, 0.42)');
  ma.addColorStop(0.5, 'rgba(255, 214, 142, 0.14)');
  ma.addColorStop(1, 'rgba(255, 214, 142, 0)');
  x.fillStyle = ma; x.fillRect(moonX - 150, moonY - 150, 300, 300);

  for (let i = 0; i < 36; i++) {
    const sx = r() * W, sy = 24 + r() * (creaseY - 130), sr = 1.1 + r() * 2.1;
    x.fillStyle = `rgba(255, 238, 198, ${0.38 + r() * 0.5})`;
    x.beginPath(); x.arc(sx, sy, sr, 0, Math.PI * 2); x.fill();
  }
  drawCrescentMoon(x, moonX, moonY, 32);

  const drawHill = (pts, col, litRim) => {
    x.fillStyle = col;
    x.beginPath(); x.moveTo(0, creaseY + 10);
    for (const [hx, hy] of pts) x.lineTo(hx, hy);
    x.lineTo(W, creaseY + 10); x.closePath(); x.fill();
    x.strokeStyle = litRim; x.lineWidth = 2; x.beginPath();
    for (let i = 0; i < pts.length; i++) (i ? x.lineTo : x.moveTo).call(x, pts[i][0], pts[i][1]);
    x.stroke();
  };
  drawHill([[0, creaseY - 115], [160, creaseY - 148], [360, creaseY - 108], [560, creaseY - 150], [740, creaseY - 102], [880, creaseY - 128]], '#3d3544', 'rgba(242,190,148,0.22)');
  drawHill([[0, creaseY - 62], [180, creaseY - 82], [380, creaseY - 48], [620, creaseY - 76], [880, creaseY - 54]], '#4c4146', 'rgba(242,190,148,0.25)');

  // Distant pine ridge silhouettes & range observation watchtower
  x.fillStyle = '#2d2633';
  for (let px = 30; px < W; px += 44) {
    if (px > 380 && px < 560) continue;
    const ph = 28 + (px % 3) * 10;
    x.beginPath(); x.moveTo(px - 14, creaseY + 2); x.lineTo(px, creaseY - ph); x.lineTo(px + 14, creaseY + 2); x.fill();
  }
  x.fillRect(390, creaseY - 82, 8, 86);
  x.fillRect(422, creaseY - 82, 8, 86);
  x.fillRect(382, creaseY - 96, 56, 22);
  x.beginPath(); x.moveTo(376, creaseY - 96); x.lineTo(410, creaseY - 118); x.lineTo(444, creaseY - 96); x.fill();
  x.fillStyle = '#ffd57b'; x.fillRect(394, creaseY - 90, 32, 9);

  // 2. Lower Half: Rugged Olive-Earth Tactical Training Ground & Range Dirt Track
  x.save();
  x.beginPath(); x.rect(0, creaseY, W, H - creaseY); x.clip();
  const grd = x.createLinearGradient(0, creaseY, 0, H);
  grd.addColorStop(0, '#595849'); grd.addColorStop(1, '#4a473b');
  x.fillStyle = grd; x.fillRect(0, creaseY, W, H - creaseY);

  // Subtle range berm patches & craters
  x.fillStyle = 'rgba(56, 52, 42, 0.55)';
  x.beginPath(); x.roundRect(-20, creaseY + 24, 340, 220, 44); x.fill();
  x.beginPath(); x.roundRect(540, creaseY + 28, 360, 230, 44); x.fill();
  x.beginPath(); x.roundRect(22, H - 235, 315, 255, 58); x.fill();
  x.beginPath(); x.roundRect(545, H - 235, 315, 255, 58); x.fill();

  for (const [cx, cy, rx, ry] of [[490, creaseY + 125, 42, 16], [680, creaseY + 110, 48, 18]]) {
    x.fillStyle = 'rgba(42, 34, 30, 0.52)';
    x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fill();
  }

  // Curved tactical earth training ground & dirt road
  x.lineCap = 'round'; x.lineJoin = 'round';
  const drawDirt = (w, col) => {
    x.strokeStyle = col; x.lineWidth = w;
    x.beginPath();
    x.moveTo(-40, creaseY + 340);
    x.bezierCurveTo(260, creaseY + 245, 620, creaseY + 245, W + 40, creaseY + 335);
    x.stroke();
    x.beginPath();
    x.moveTo(W * 0.50, creaseY + 265);
    x.bezierCurveTo(W * 0.46, H - 220, W * 0.54, H - 110, W * 0.49, H + 20);
    x.stroke();
  };
  drawDirt(205, '#8c7a62');
  drawDirt(152, '#786852');

  // Warm orange-amber light pools under blasts & field lamp
  for (const [px, py, col] of [[340, creaseY + 215, 'rgba(255, 214, 120, 0.34)'], [520, creaseY + 140, 'rgba(255, 168, 86, 0.40)'], [710, creaseY + 125, 'rgba(255, 168, 86, 0.38)']]) {
    const gr = x.createRadialGradient(px, py, 10, px, py, 185);
    gr.addColorStop(0, col);
    gr.addColorStop(1, 'rgba(255, 168, 86, 0)');
    x.fillStyle = gr; x.fillRect(px - 190, py - 190, 380, 380);
  }
  x.restore();

  const crease = x.createLinearGradient(0, creaseY - 26, 0, creaseY + 26);
  crease.addColorStop(0, 'rgba(22, 12, 30, 0)');
  crease.addColorStop(0.5, 'rgba(16, 8, 24, 0.42)');
  crease.addColorStop(1, 'rgba(22, 12, 30, 0)');
  x.fillStyle = crease; x.fillRect(0, creaseY - 26, W, 52);

  x.strokeStyle = 'rgba(233, 200, 124, 0.36)';
  x.lineWidth = 2;
  x.strokeRect(18, 18, W - 36, H - 36);

  x.globalCompositeOperation = 'multiply';
  x.fillStyle = x.createPattern(sheet, 'repeat');
  x.fillRect(0, 0, W, H);
  return c;
}

// Loft Brick Gym spread backdrop for Page 1: brick wall, wall mirror, arched evening windows, pendant lamps & oak platform
function makeGymSpread(seed) {
  const W = 880, H = 1200;
  const c = mk(W, H), x = c.getContext('2d'), r = P2.rng(seed);
  const creaseY = H * 0.46;

  // 1. Upper Wall Half: Industrial Loft Brick Wall + Arched Dusk Windows + Center Mirror + Pendant Lamps
  const wall = x.createLinearGradient(0, 0, 0, creaseY + 12);
  wall.addColorStop(0, '#322b38');
  wall.addColorStop(0.65, '#463b4b');
  wall.addColorStop(1, '#584858');
  x.fillStyle = wall; x.fillRect(0, 0, W, creaseY + 12);

  // Subtle staggered brick courses
  x.strokeStyle = 'rgba(28, 20, 32, 0.24)'; x.lineWidth = 2;
  for (let row = 0; row < 18; row++) {
    const y = row * 30;
    x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke();
    const off = (row % 2) * 42;
    for (let bx = off; bx < W; bx += 84) {
      x.beginPath(); x.moveTo(bx, y); x.lineTo(bx, y + 30); x.stroke();
    }
  }

  // Two arched loft windows looking out into starry dusk sky (left & right)
  for (const [wx, hasMoon] of [[110, true], [770, false]]) {
    x.save();
    x.fillStyle = '#251e2c';
    x.beginPath(); x.roundRect(wx - 74, 118, 148, 252, [74, 74, 8, 8]); x.fill();
    x.beginPath(); x.roundRect(wx - 64, 128, 128, 232, [64, 64, 6, 6]); x.clip();
    const wSky = x.createLinearGradient(0, 128, 0, 360);
    wSky.addColorStop(0, '#1c1934'); wSky.addColorStop(1, '#5d4360');
    x.fillStyle = wSky; x.fillRect(wx - 64, 128, 128, 232);
    for (let i = 0; i < 14; i++) {
      x.fillStyle = 'rgba(255, 240, 198, 0.72)';
      x.beginPath(); x.arc(wx - 50 + r() * 100, 145 + r() * 140, 1.3 + r() * 1.6, 0, Math.PI * 2); x.fill();
    }
    if (hasMoon) drawCrescentMoon(x, wx - 16, 194, 20);
    x.strokeStyle = '#251e2c'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(wx, 128); x.lineTo(wx, 360); x.moveTo(wx - 64, 245); x.lineTo(wx + 64, 245); x.stroke();
    x.restore();
  }

  // Large central framed studio gym mirror with crisp paper shine
  x.fillStyle = '#292430';
  x.beginPath(); x.roundRect(235, 130, 410, 340, 10); x.fill();
  x.save();
  x.beginPath(); x.roundRect(247, 142, 386, 316, 6); x.clip();
  const mir = x.createLinearGradient(247, 142, 633, 458);
  mir.addColorStop(0, '#5a6679'); mir.addColorStop(0.5, '#768499'); mir.addColorStop(1, '#4f5a6b');
  x.fillStyle = mir; x.fillRect(247, 142, 386, 316);
  x.fillStyle = 'rgba(235, 244, 255, 0.20)';
  x.beginPath(); x.moveTo(285, 142); x.lineTo(355, 142); x.lineTo(270, 458); x.lineTo(247, 458); x.fill();
  x.beginPath(); x.moveTo(465, 142); x.lineTo(505, 142); x.lineTo(420, 458); x.lineTo(380, 458); x.fill();
  x.restore();

  // Warm industrial ceiling pendant lamps + soft downward spotlight cones
  for (const lx of [200, 440, 680]) {
    x.strokeStyle = '#1f1a24'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(lx, 0); x.lineTo(lx, 74); x.stroke();
    const cone = x.createRadialGradient(lx, 108, 6, lx, 220, 220);
    cone.addColorStop(0, 'rgba(255, 228, 152, 0.42)');
    cone.addColorStop(0.6, 'rgba(255, 200, 118, 0.12)');
    cone.addColorStop(1, 'rgba(255, 200, 118, 0)');
    x.fillStyle = cone; x.fillRect(lx - 220, 74, 440, 380);
    x.fillStyle = '#29222e';
    x.beginPath(); x.moveTo(lx - 32, 98); x.lineTo(lx + 32, 98); x.lineTo(lx + 14, 72); x.lineTo(lx - 14, 72); x.closePath(); x.fill();
    x.fillStyle = '#ffea9e';
    x.beginPath(); x.arc(lx, 100, 10, 0, Math.PI); x.fill();
  }

  // Baseboard trim separating wall & rubber floor
  x.fillStyle = '#29242f'; x.fillRect(0, creaseY - 12, W, 16);

  // 2. Lower Half: Dark Rubber Gym Floor Tiles + Centered Oak Lifting Platform + Warm Floor Glow Pools
  x.save();
  x.beginPath(); x.rect(0, creaseY, W, H - creaseY); x.clip();
  const flr = x.createLinearGradient(0, creaseY, 0, H);
  flr.addColorStop(0, '#413e4a'); flr.addColorStop(1, '#312d39');
  x.fillStyle = flr; x.fillRect(0, creaseY, W, H - creaseY);

  x.strokeStyle = 'rgba(24, 20, 30, 0.34)'; x.lineWidth = 2;
  for (let gx = 40; gx < W; gx += 110) {
    x.beginPath(); x.moveTo(gx, creaseY); x.lineTo(gx + (gx - W / 2) * 0.22, H); x.stroke();
  }
  for (let gy = creaseY + 55; gy < H; gy += 85) {
    x.beginPath(); x.moveTo(0, gy); x.lineTo(W, gy); x.stroke();
  }

  // Oak Olympic Lifting Platform in center foreground
  x.fillStyle = '#26232d';
  x.beginPath(); x.roundRect(140, creaseY + 195, 600, 290, 14); x.fill();
  x.fillStyle = '#b68d62';
  x.beginPath(); x.roundRect(225, creaseY + 210, 430, 260, 8); x.fill();
  x.strokeStyle = 'rgba(116, 78, 46, 0.36)'; x.lineWidth = 3;
  for (let px = 260; px < 640; px += 44) {
    x.beginPath(); x.moveTo(px, creaseY + 212); x.lineTo(px, creaseY + 468); x.stroke();
  }

  for (const [px, py] of [[210, creaseY + 170], [440, creaseY + 320], [670, creaseY + 170]]) {
    const gr = x.createRadialGradient(px, py, 12, px, py, 210);
    gr.addColorStop(0, 'rgba(255, 224, 150, 0.30)');
    gr.addColorStop(1, 'rgba(255, 224, 150, 0)');
    x.fillStyle = gr; x.fillRect(px - 220, py - 220, 440, 440);
  }
  x.restore();

  const crease = x.createLinearGradient(0, creaseY - 26, 0, creaseY + 26);
  crease.addColorStop(0, 'rgba(22, 12, 30, 0)');
  crease.addColorStop(0.5, 'rgba(16, 8, 24, 0.42)');
  crease.addColorStop(1, 'rgba(22, 12, 30, 0)');
  x.fillStyle = crease; x.fillRect(0, creaseY - 26, W, 52);

  x.strokeStyle = 'rgba(233, 200, 124, 0.36)';
  x.lineWidth = 2;
  x.strokeRect(18, 18, W - 36, H - 36);

  x.globalCompositeOperation = 'multiply';
  x.fillStyle = x.createPattern(sheet, 'repeat');
  x.fillRect(0, 0, W, H);
  return c;
}

const SPREAD_GROUNDS = {
  1: makeGymSpread(198),
  2: makeTrainingSpread(199),
  3: makeJourneySpread(200),
  4: makePortraitSpread(1, 201),
  5: makePortraitSpread(2, 202),
  6: makePortraitSpread(3, 203),
  7: makePortraitSpread(3, 204),
  8: makePortraitSpread(1, 205),
  9: makePortraitSpread(3, 206),
};

// ---- Storyboard Pages Definition (Purely Visual Cover + 9 Rich Pop-Up Pages) -----------------------------------
const PAGES = [
  { id: 0, kind: 'cover', items: [], garlands: [] },
  {
    id: 1,
    kind: 'gym',
    garlands: [],
    items: [
      { id: 'rack1', spr: SPR.squatRack, x: -3.85, z: -2.85, sway: 0.02, delay: 0.18, glows: [[-3.85, 4.3, 2.3]] },
      { id: 'benchGym', spr: SPR.weightBench, x: 0.05, z: -2.65, sway: 0.02, delay: 0.26, glows: [[0.05, 4.4, 2.6]] },
      { id: 'punch1', spr: SPR.punchBag, x: 4.35, z: -2.75, sway: 0.16, delay: 0.34, glows: [[4.1, 4.3, 2.2]] },
      { id: 'dbRackL', spr: SPR.dumbbellRack, x: -4.45, z: -0.65, sway: 0.02, delay: 0.42 },
      { id: 'dbRackR', spr: SPR.dumbbellRack, x: 4.45, z: -0.65, flip: -1, sway: 0.02, delay: 0.48 },
      { id: 'sashaGym', spr: SPR.sashaGym, x: -1.55, z: 1.32, sway: 0.06, delay: 0.62, role: 'gym_press' },
      { id: 'friendGym', spr: SPR.friendGym, x: 1.55, z: 1.36, flip: -1, sway: 0.06, delay: 0.72, role: 'gym_curl' },
      { id: 'kbL', spr: SPR.kettlebells, x: -3.7, z: 2.85, sway: 0.02, delay: 0.80 },
      { id: 'kbR', spr: SPR.kettlebells, x: 3.7, z: 2.85, flip: -1, sway: 0.02, delay: 0.84 },
    ],
  },
  {
    id: 2,
    kind: 'training',
    garlands: [],
    items: [
      { id: 'treeT1', spr: SPR.treeA, x: -5.6, z: -4.2, sway: 0.65, delay: 0.16 },
      { id: 'treeT2', spr: SPR.treeB, x: 5.5, z: -4.1, sway: 0.65, delay: 0.20 },
      { id: 'tent1', spr: SPR.tent, x: -3.7, z: -2.9, sway: 0.04, delay: 0.28, glows: [[-3.7, 1.05, 1.5]] },
      { id: 'boom1', spr: SPR.boomA, x: 1.0, z: -2.85, sway: 0.12, delay: 0.36, smoke: [1.0, 2.8, -2.85], glows: [[1.0, 1.4, 2.8]], role: 'boom_pulse' },
      { id: 'boom2', spr: SPR.boomB, x: 4.3, z: -3.15, sway: 0.12, delay: 0.44, smoke: [4.3, 2.8, -3.15], glows: [[4.3, 1.4, 2.6]], role: 'boom_pulse' },
      { id: 'target1', spr: SPR.target, x: 2.75, z: -1.75, sway: 0.05, delay: 0.48 },
      { id: 'target2', spr: SPR.target, x: 5.1, z: -1.25, sway: 0.05, delay: 0.52 },
      { id: 'kiaT1', spr: SPR.kia, x: -4.2, z: -1.45, sway: 0.03, delay: 0.42, glows: [[-2.65, 0.85, 1.6]] },
      { id: 'lampT1', spr: SPR.lamp, x: -1.5, z: -1.55, sway: 0.08, delay: 0.50, glows: [[-1.5, 3.0, 2.2]] },
      { id: 'sand1', spr: SPR.sandbags, x: -4.6, z: 0.35, sway: 0.02, delay: 0.56 },
      { id: 'sand2', spr: SPR.sandbags, x: 0.5, z: -0.55, sway: 0.02, delay: 0.58 },
      { id: 'sand3', spr: SPR.sandbags, x: 4.5, z: 0.35, sway: 0.02, delay: 0.60 },
      { id: 'sashaTrain', spr: SPR.sasha, x: -2.6, z: 1.45, sway: 0.12, delay: 0.72, role: 'sasha_instruct' },
      { id: 'sold1', spr: SPR.soldierA, x: 0.25, z: 1.38, flip: -1, sway: 0.12, delay: 0.82, role: 'soldier_drill' },
      { id: 'sold2', spr: SPR.soldierB, x: 1.95, z: 1.62, flip: -1, sway: 0.12, delay: 0.90, role: 'soldier_drill' },
      { id: 'sold3', spr: SPR.soldierA, x: 3.60, z: 1.32, flip: -1, sway: 0.12, delay: 0.98, role: 'soldier_drill' },
      { id: 'sandFgL', spr: SPR.sandbags, x: -4.1, z: 2.85, sway: 0.02, delay: 0.86 },
      { id: 'sandFgR', spr: SPR.sandbags, x: 4.1, z: 2.85, sway: 0.02, delay: 0.90 },
      { id: 'bolT1', spr: SPR.bollard, x: -1.6, z: 3.35, sway: 0.04, delay: 0.94, glows: [[-1.6, 1.05, 1.1]] },
      { id: 'bolT2', spr: SPR.bollard, x: 1.6, z: 3.35, sway: 0.04, delay: 0.96, glows: [[1.6, 1.05, 1.1]] },
    ],
  },
  {
    id: 3,
    garlands: [[1.9, 3.0, 5.2, 3.2]],
    items: [
      { id: 'tree0a', spr: SPR.treeB, x: -5.6, z: -4.2, sway: 0.7, delay: 0.16 },
      { id: 'windmill1', spr: SPR.windmill, x: -4.4, z: -3.2, sway: 0.18, delay: 0.24, glows: [[-4.4, 2.3, 0.9]] },
      { id: 'town1', spr: SPR.townRow, x: -0.3, z: -3.4, sway: 0.04, delay: 0.30, glows: [[-1.6, 1.5, 1.3], [-0.3, 2.1, 1.4], [1.0, 1.5, 1.3]] },
      { id: 'tree0b', spr: SPR.treeA, x: 2.3, z: -3.9, sway: 0.7, delay: 0.22 },
      { id: 'home1', spr: SPR.houseA, x: 4.4, z: -2.9, sway: 0.05, delay: 0.36, smoke: [3.4, 4.8, -2.9], glows: [[4.9, 1.3, 1.5], [3.8, 2.2, 1.3], [4.9, 2.2, 1.3]] },
      { id: 'hay1', spr: SPR.hayBale, x: -3.4, z: -1.7, sway: 0.05, delay: 0.42 },
      { id: 'wheat1m', spr: SPR.wheatA, x: -5.1, z: -1.3, sway: 0.45, delay: 0.46 },
      { id: 'lamp0a', spr: SPR.lamp, x: -2.4, z: -1.5, sway: 0.1, delay: 0.48, glows: [[-2.4, 3.0, 2.2]] },
      { id: 'lamp0b', spr: SPR.lamp, x: 2.1, z: -1.5, sway: 0.1, delay: 0.54, glows: [[2.1, 3.0, 2.2]] },
      { id: 'lamp0c', spr: SPR.lamp, x: 5.2, z: -0.5, sway: 0.1, delay: 0.58, glows: [[5.2, 3.0, 2.1]] },
      { id: 'homeSign1', spr: SPR.homeSign, x: 3.1, z: -0.4, sway: 0.06, delay: 0.62 },
      { id: 'bush0b', spr: SPR.bushB, x: 5.5, z: 0.5, sway: 0.45, delay: 0.64 },
      { id: 'kiaDrive1', spr: SPR.kiaDriving, x: -4.2, z: 1.05, sway: 0.03, delay: 0.72, role: 'kia_drive', relGlows: [[1.75, 0.85, 2.1], [2.75, 0.55, 2.5]] },
      { id: 'wheat1a', spr: SPR.wheatB, x: -4.7, z: 2.35, sway: 0.45, delay: 0.78 },
      { id: 'wheat1b', spr: SPR.wheatA, x: -2.4, z: 3.1, sway: 0.45, delay: 0.82 },
      { id: 'bol0a', spr: SPR.bollard, x: -1.0, z: 3.35, sway: 0.04, delay: 0.86, glows: [[-1.0, 1.05, 1.1]] },
      { id: 'bol0b', spr: SPR.bollard, x: 1.5, z: 3.35, sway: 0.04, delay: 0.90, glows: [[1.5, 1.05, 1.1]] },
      { id: 'wheat1c', spr: SPR.wheatB, x: 3.3, z: 2.95, sway: 0.45, delay: 0.94 },
      { id: 'flw0d', spr: SPR.flowersA, x: 5.0, z: 1.95, sway: 0.2, delay: 0.96 },
    ],
  },
  {
    id: 4,
    garlands: [[-4.8, 3.3, 4.9, 3.0]],
    items: [
      { id: 'tree1a', spr: SPR.treeB, x: -5.4, z: -4.2, sway: 0.7, delay: 0.18 },
      { id: 'tree1b', spr: SPR.treeA, x: 5.5, z: -4.0, sway: 0.7, delay: 0.24 },
      { id: 'house1', spr: SPR.houseA, x: -2.5, z: -2.9, sway: 0.05, delay: 0.34, smoke: [-3.5, 4.8, -2.9], glows: [[-2.0, 1.3, 1.4], [-3.1, 2.2, 1.2], [-2.0, 2.2, 1.2]] },
      { id: 'house1b', spr: SPR.houseCafe, x: 3.1, z: -3.2, sway: 0.05, delay: 0.42, smoke: [2.0, 5.0, -3.2], glows: [[3.6, 1.4, 1.4], [2.4, 2.3, 1.2], [3.6, 2.3, 1.2]] },
      { id: 'kia1', spr: SPR.kia, x: -3.9, z: -1.45, sway: 0.03, delay: 0.46, glows: [[-2.35, 0.85, 1.75]] },
      { id: 'fence1a', spr: SPR.fence, x: 4.9, z: -1.35, sway: 0.05, delay: 0.48 },
      { id: 'lamp1a', spr: SPR.lampDouble, x: 0.3, z: -1.7, sway: 0.1, delay: 0.52, glows: [[-0.25, 2.9, 2.4], [0.85, 2.9, 2.4]] },
      { id: 'lamp1b', spr: SPR.lamp, x: -4.6, z: -0.4, sway: 0.1, delay: 0.58, glows: [[-4.6, 3.0, 2.2]] },
      { id: 'lamp1c', spr: SPR.lamp, x: 4.8, z: -0.4, sway: 0.1, delay: 0.64, glows: [[4.8, 3.0, 2.2]] },
      { id: 'bench1', spr: SPR.bench, x: -2.1, z: -0.1, sway: 0.04, delay: 0.70 },
      { id: 'bistro1', spr: SPR.bistro, x: 3.0, z: 0.1, sway: 0.06, delay: 0.76, glows: [[3.0, 1.35, 1.2]] },
      { id: 'bol1a', spr: SPR.bollard, x: -3.6, z: 1.5, sway: 0.05, delay: 0.80, glows: [[-3.6, 1.05, 1.0]] },
      { id: 'bol1b', spr: SPR.bollard, x: 3.8, z: 1.5, sway: 0.05, delay: 0.84, glows: [[3.8, 1.05, 1.0]] },
      { id: 'flw1a', spr: SPR.flowersA, x: -4.9, z: 1.9, sway: 0.2, delay: 0.88 },
      { id: 'flw1b', spr: SPR.flowersB, x: 5.0, z: 1.9, sway: 0.2, delay: 0.92 },
      { id: 'flw1c', spr: SPR.flowersB, x: -2.5, z: 3.1, sway: 0.2, delay: 0.96 },
      { id: 'flw1d', spr: SPR.flowersA, x: 2.5, z: 3.1, sway: 0.2, delay: 0.99 },
      { id: 'bol1c', spr: SPR.bollard, x: -1.6, z: 3.4, sway: 0.04, delay: 1.02, glows: [[-1.6, 1.05, 1.1]] },
      { id: 'bol1d', spr: SPR.bollard, x: 1.6, z: 3.4, sway: 0.04, delay: 1.04, glows: [[1.6, 1.05, 1.1]] },
      { id: 'bush1a', spr: SPR.bushA, x: -5.4, z: 0.6, sway: 0.45, delay: 0.62 },
      { id: 'bush1b', spr: SPR.bushB, x: 5.4, z: 0.7, sway: 0.45, delay: 0.66 },
      { id: 'milasha1', spr: SPR.milasha, x: 0.35, z: 1.55, sway: 0.15, delay: 1.08, role: 'milasha_hop' },
    ],
  },
  {
    id: 5,
    garlands: [[-5.1, 3.4, 0.0, 3.0], [0.0, 3.0, 5.1, 3.4]],
    items: [
      { id: 'tree2a', spr: SPR.treeA, x: -5.5, z: -4.2, sway: 0.7, delay: 0.18 },
      { id: 'tree2b', spr: SPR.treeB, x: 5.5, z: -4.1, sway: 0.7, delay: 0.24 },
      { id: 'cafe2', spr: SPR.houseCafe, x: -2.8, z: -3.1, sway: 0.05, delay: 0.32, smoke: [-3.9, 5.0, -3.1], glows: [[-2.3, 1.4, 1.5], [-3.4, 2.3, 1.2]] },
      { id: 'house2', spr: SPR.houseSlate, x: 2.9, z: -3.1, sway: 0.05, delay: 0.38, smoke: [1.9, 4.9, -3.1], glows: [[3.3, 1.3, 1.4], [2.2, 2.2, 1.2], [3.3, 2.2, 1.2]] },
      { id: 'kia2', spr: SPR.kia, x: 3.95, z: -1.55, flip: -1, sway: 0.03, delay: 0.42, glows: [[2.4, 0.85, 1.75]] },
      { id: 'lamp2m', spr: SPR.lampDouble, x: 0.0, z: -2.1, sway: 0.08, delay: 0.44, glows: [[-0.55, 2.9, 2.3], [0.55, 2.9, 2.3]] },
      { id: 'lamp2a', spr: SPR.lamp, x: -4.7, z: -0.7, sway: 0.1, delay: 0.50, glows: [[-4.7, 3.0, 2.2]] },
      { id: 'lamp2b', spr: SPR.lamp, x: 4.7, z: -0.7, sway: 0.1, delay: 0.56, glows: [[4.7, 3.0, 2.2]] },
      { id: 'fence2', spr: SPR.fence, x: -5.1, z: -1.4, sway: 0.04, delay: 0.52 },
      { id: 'bench2', spr: SPR.bench, x: -2.2, z: -0.8, sway: 0.04, delay: 0.62 },
      { id: 'bistro2', spr: SPR.bistro, x: 2.4, z: -0.7, sway: 0.05, delay: 0.68, glows: [[2.4, 1.35, 1.2]] },
      { id: 'bol2a', spr: SPR.bollard, x: -4.2, z: 1.9, sway: 0.05, delay: 0.72, glows: [[-4.2, 1.05, 1.0]] },
      { id: 'bol2b', spr: SPR.bollard, x: 4.2, z: 1.9, sway: 0.05, delay: 0.76, glows: [[4.2, 1.05, 1.0]] },
      { id: 'flw2a', spr: SPR.flowersB, x: -5.1, z: 1.2, sway: 0.2, delay: 0.78 },
      { id: 'flw2b', spr: SPR.flowersA, x: 5.1, z: 1.2, sway: 0.2, delay: 0.82 },
      { id: 'flw2c', spr: SPR.flowersA, x: -2.6, z: 3.1, sway: 0.2, delay: 0.86 },
      { id: 'flw2d', spr: SPR.flowersB, x: 2.6, z: 3.1, sway: 0.2, delay: 0.90 },
      { id: 'bol2c', spr: SPR.bollard, x: -1.6, z: 3.4, sway: 0.04, delay: 0.92, glows: [[-1.6, 1.05, 1.1]] },
      { id: 'bol2d', spr: SPR.bollard, x: 1.6, z: 3.4, sway: 0.04, delay: 0.94, glows: [[1.6, 1.05, 1.1]] },
      { id: 'bush2a', spr: SPR.bushA, x: -5.5, z: 0.4, sway: 0.45, delay: 0.64 },
      { id: 'bush2b', spr: SPR.bushB, x: 5.5, z: 0.5, sway: 0.45, delay: 0.68 },
      { id: 'sasha2', spr: SPR.sasha, x: -4.3, z: 1.45, sway: 0.14, delay: 1.05, role: 'sasha_walk' },
      { id: 'lesya2', spr: SPR.lesya, x: 4.3, z: 1.45, sway: 0.14, delay: 1.15, role: 'lesya_walk' },
      { id: 'milasha2', spr: SPR.milasha, x: -2.2, z: 2.1, sway: 0.15, delay: 0.95, role: 'milasha_trot' },
    ],
  },
  {
    id: 6,
    garlands: [[-5.0, 3.2, -1.8, 3.5], [1.8, 3.5, 5.0, 3.2]],
    items: [
      { id: 'tree3a', spr: SPR.treeB, x: -5.5, z: -4.3, sway: 0.7, delay: 0.18 },
      { id: 'tree3b', spr: SPR.treeA, x: 5.5, z: -4.2, sway: 0.7, delay: 0.22 },
      { id: 'house3a', spr: SPR.houseA, x: -4.4, z: -3.2, sway: 0.05, delay: 0.30, smoke: [-5.2, 4.7, -3.2], glows: [[-3.9, 1.4, 1.4], [-4.9, 2.2, 1.2]] },
      { id: 'house3b', spr: SPR.houseCafe, x: 4.4, z: -3.1, sway: 0.05, delay: 0.35, smoke: [3.3, 5.0, -3.1], glows: [[4.8, 1.4, 1.4], [3.8, 2.3, 1.2]] },
      { id: 'kia3', spr: SPR.kia, x: -4.3, z: -1.55, sway: 0.03, delay: 0.39, glows: [[-2.75, 0.85, 1.65]] },
      { id: 'arch3', spr: SPR.arch, x: 0.0, z: -2.9, sway: 0.05, delay: 0.42, glows: [[-2.0, 4.9, 1.4], [0, 5.9, 1.6], [2.0, 4.9, 1.4]] },
      { id: 'heart0', spr: SPR.heart[0], x: 0.0, z: -2.35, sway: 0.08, delay: 1.65 },
      { id: 'heart1', spr: SPR.heart[1], x: 0.0, z: -2.05, sway: 0.10, delay: 1.82 },
      { id: 'heart2', spr: SPR.heart[2], x: 0.0, z: -1.75, sway: 0.12, delay: 1.98 },
      { id: 'heart3', spr: SPR.heart[3], x: 0.0, z: -1.45, sway: 0.14, delay: 2.15, glows: [[0, 2.4, 3.8]] },
      { id: 'lamp3a', spr: SPR.lamp, x: -3.7, z: -0.7, sway: 0.1, delay: 0.48, glows: [[-3.7, 3.0, 2.4]] },
      { id: 'lamp3b', spr: SPR.lamp, x: 3.7, z: -0.7, sway: 0.1, delay: 0.52, glows: [[3.7, 3.0, 2.4]] },
      { id: 'bench3', spr: SPR.bench, x: -3.5, z: 0.35, sway: 0.04, delay: 0.58 },
      { id: 'bistro3', spr: SPR.bistro, x: 3.7, z: 0.45, sway: 0.05, delay: 0.62, glows: [[3.7, 1.35, 1.2]] },
      { id: 'bol3a', spr: SPR.bollard, x: -2.6, z: 2.0, sway: 0.04, delay: 0.68, glows: [[-2.6, 1.05, 1.0]] },
      { id: 'bol3b', spr: SPR.bollard, x: 2.6, z: 2.0, sway: 0.04, delay: 0.72, glows: [[2.6, 1.05, 1.0]] },
      { id: 'flw3a', spr: SPR.flowersA, x: -4.8, z: 1.7, sway: 0.2, delay: 0.74 },
      { id: 'flw3b', spr: SPR.flowersB, x: 4.8, z: 1.7, sway: 0.2, delay: 0.78 },
      { id: 'flw3c', spr: SPR.flowersB, x: -2.5, z: 3.1, sway: 0.2, delay: 0.82 },
      { id: 'flw3d', spr: SPR.flowersA, x: 2.5, z: 3.1, sway: 0.2, delay: 0.86 },
      { id: 'bol3c', spr: SPR.bollard, x: -1.6, z: 3.4, sway: 0.04, delay: 0.88, glows: [[-1.6, 1.05, 1.1]] },
      { id: 'bol3d', spr: SPR.bollard, x: 1.6, z: 3.4, sway: 0.04, delay: 0.90, glows: [[1.6, 1.05, 1.1]] },
      { id: 'bush3a', spr: SPR.bushB, x: -5.4, z: 0.5, sway: 0.45, delay: 0.64 },
      { id: 'bush3b', spr: SPR.bushA, x: 5.4, z: 0.6, sway: 0.45, delay: 0.68 },
      { id: 'sasha3', spr: SPR.sasha, x: -0.72, z: 1.4, sway: 0.12, delay: 0.92 },
      { id: 'lesya3', spr: SPR.lesya, x: 0.72, z: 1.4, sway: 0.12, delay: 1.02, flip: -1 },
      { id: 'milasha3', spr: SPR.milasha, x: 1.95, z: 1.95, sway: 0.12, delay: 1.18, role: 'milasha_hop' },
    ],
  },
  {
    id: 7,
    garlands: [[-5.0, 3.2, -1.7, 3.5], [1.7, 3.5, 5.0, 3.2]],
    items: [
      { id: 'tree4a', spr: SPR.treeA, x: -5.5, z: -4.3, sway: 0.7, delay: 0.18 },
      { id: 'tree4b', spr: SPR.treeB, x: 5.5, z: -4.2, sway: 0.7, delay: 0.24 },
      { id: 'house4a', spr: SPR.houseCafe, x: -4.4, z: -3.2, sway: 0.05, delay: 0.32, smoke: [-5.4, 5.0, -3.2], glows: [[-3.9, 1.4, 1.4], [-4.9, 2.3, 1.2]] },
      { id: 'house4b', spr: SPR.houseSlate, x: 4.4, z: -3.2, sway: 0.05, delay: 0.36, smoke: [3.4, 4.9, -3.2], glows: [[4.8, 1.4, 1.4], [3.7, 2.2, 1.2]] },
      { id: 'kia4', spr: SPR.kia, x: -4.3, z: -1.55, sway: 0.03, delay: 0.40, glows: [[-2.75, 0.85, 1.65]] },
      { id: 'arch4', spr: SPR.arch, x: 0.0, z: -2.9, sway: 0.05, delay: 0.42, glows: [[-2.0, 4.9, 1.4], [0, 5.9, 1.6], [2.0, 4.9, 1.4]] },
      { id: 'heart4a', spr: SPR.heart[1], x: 0.0, z: -2.35, sway: 0.08, delay: 0.48 },
      { id: 'heart4b', spr: SPR.heart[2], x: 0.0, z: -2.05, sway: 0.10, delay: 0.58 },
      { id: 'heart4c', spr: SPR.heart[3], x: 0.0, z: -1.75, sway: 0.12, delay: 0.68, glows: [[0, 2.4, 3.6]] },
      { id: 'lamp4a', spr: SPR.lamp, x: -3.7, z: -0.7, sway: 0.1, delay: 0.50, glows: [[-3.7, 3.0, 2.4]] },
      { id: 'lamp4b', spr: SPR.lamp, x: 3.7, z: -0.7, sway: 0.1, delay: 0.56, glows: [[3.7, 3.0, 2.4]] },
      { id: 'bench4', spr: SPR.bench, x: -3.6, z: 0.35, sway: 0.04, delay: 0.60 },
      { id: 'bistro4', spr: SPR.bistro, x: 3.7, z: 0.45, sway: 0.05, delay: 0.64, glows: [[3.7, 1.35, 1.2]] },
      { id: 'flw4a', spr: SPR.flowersB, x: -4.8, z: 1.75, sway: 0.2, delay: 0.72 },
      { id: 'flw4b', spr: SPR.flowersA, x: 4.8, z: 1.75, sway: 0.2, delay: 0.76 },
      { id: 'flw4c', spr: SPR.flowersA, x: -2.5, z: 3.1, sway: 0.2, delay: 0.80 },
      { id: 'flw4d', spr: SPR.flowersB, x: 2.5, z: 3.1, sway: 0.2, delay: 0.84 },
      { id: 'bol4c', spr: SPR.bollard, x: -1.6, z: 3.4, sway: 0.04, delay: 0.86, glows: [[-1.6, 1.05, 1.1]] },
      { id: 'bol4d', spr: SPR.bollard, x: 1.6, z: 3.4, sway: 0.04, delay: 0.88, glows: [[1.6, 1.05, 1.1]] },
      { id: 'bush4a', spr: SPR.bushA, x: -5.4, z: 0.5, sway: 0.45, delay: 0.66 },
      { id: 'bush4b', spr: SPR.bushB, x: 5.4, z: 0.6, sway: 0.45, delay: 0.70 },
      { id: 'sasha4', spr: SPR.sasha, x: -2.75, z: 1.38, sway: 0.12, delay: 0.88 },
      { id: 'son1', spr: SPR.son1, x: -0.95, z: 1.48, sway: 0.12, delay: 1.15 },
      { id: 'son2', spr: SPR.son2, x: 0.85, z: 1.48, sway: 0.12, delay: 1.25, flip: -1 },
      { id: 'lesya4', spr: SPR.lesya, x: 2.60, z: 1.38, sway: 0.12, delay: 0.96, flip: -1 },
      { id: 'milasha4', spr: SPR.milasha, x: 3.90, z: 1.95, sway: 0.12, delay: 1.12, role: 'milasha_hop' },
    ],
  },
  {
    id: 8,
    garlands: [[-4.4, 3.2, 4.6, 3.2]],
    items: [
      { id: 'tree8a', spr: SPR.treeA, x: -5.1, z: -4.1, sway: 0.7, delay: 0.18 },
      { id: 'tree8b', spr: SPR.treeB, x: 5.2, z: -4.0, sway: 0.7, delay: 0.24 },
      { id: 'house8', spr: SPR.houseA, x: 0.2, z: -2.9, sway: 0.05, delay: 0.32, smoke: [-0.8, 4.8, -2.9], glows: [[0.7, 1.3, 1.6], [-0.4, 2.2, 1.3], [0.7, 2.2, 1.3]] },
      { id: 'kia8', spr: SPR.kia, x: -4.1, z: -1.35, sway: 0.03, delay: 0.40, glows: [[-2.55, 0.85, 1.65]] },
      { id: 'fence8a', spr: SPR.fence, x: -4.8, z: -2.4, sway: 0.04, delay: 0.44 },
      { id: 'fence8b', spr: SPR.fence, x: 4.5, z: -1.8, sway: 0.04, delay: 0.46 },
      { id: 'lamp8a', spr: SPR.lamp, x: -2.6, z: -1.1, sway: 0.08, delay: 0.50, glows: [[-2.6, 3.0, 2.3]] },
      { id: 'lamp8b', spr: SPR.lamp, x: 3.1, z: -1.1, sway: 0.08, delay: 0.54, glows: [[3.1, 3.0, 2.3]] },
      { id: 'bench8', spr: SPR.bench, x: 3.7, z: 0.15, sway: 0.04, delay: 0.60 },
      { id: 'wheat8a', spr: SPR.wheatA, x: -5.0, z: 0.55, sway: 0.45, delay: 0.64 },
      { id: 'bush8b', spr: SPR.bushB, x: 5.2, z: 0.75, sway: 0.45, delay: 0.68 },
      { id: 'sasha8', spr: SPR.sasha, x: -2.6, z: 1.42, sway: 0.10, delay: 0.85, role: 'sasha_greet_mama' },
      { id: 'mama8', spr: SPR.mama, x: 0.85, z: 1.42, flip: -1, sway: 0.10, delay: 0.92, role: 'mama_greet' },
      { id: 'milasha8', spr: SPR.milasha, x: 2.35, z: 1.95, sway: 0.12, delay: 1.05, role: 'milasha_hop' },
      { id: 'flw8a', spr: SPR.flowersA, x: -4.5, z: 2.15, sway: 0.2, delay: 0.74 },
      { id: 'flw8b', spr: SPR.flowersB, x: 4.6, z: 2.15, sway: 0.2, delay: 0.78 },
      { id: 'flw8c', spr: SPR.flowersB, x: -2.5, z: 3.1, sway: 0.2, delay: 0.82 },
      { id: 'flw8d', spr: SPR.flowersA, x: 2.5, z: 3.1, sway: 0.2, delay: 0.86 },
      { id: 'bol8a', spr: SPR.bollard, x: -1.6, z: 3.4, sway: 0.04, delay: 0.88, glows: [[-1.6, 1.05, 1.1]] },
      { id: 'bol8b', spr: SPR.bollard, x: 1.6, z: 3.4, sway: 0.04, delay: 0.90, glows: [[1.6, 1.05, 1.1]] },
    ],
  },
  {
    id: 9,
    garlands: [[-5.2, 3.6, 5.2, 3.4], [-4.8, 3.0, 4.8, 3.7]],
    items: [
      { id: 'tree9a', spr: SPR.treeA, x: -5.5, z: -4.3, sway: 0.7, delay: 0.16 },
      { id: 'tree9b', spr: SPR.treeB, x: 5.5, z: -4.2, sway: 0.7, delay: 0.20 },
      { id: 'house9a', spr: SPR.houseCafe, x: -4.4, z: -3.2, sway: 0.05, delay: 0.26, smoke: [-5.4, 5.0, -3.2], glows: [[-3.9, 1.4, 1.4], [-4.9, 2.3, 1.2]] },
      { id: 'house9b', spr: SPR.houseSlate, x: 4.4, z: -3.2, sway: 0.05, delay: 0.30, smoke: [3.4, 4.9, -3.2], glows: [[4.8, 1.4, 1.4], [3.7, 2.2, 1.2]] },
      { id: 'arch9', spr: SPR.arch, x: 0.0, z: -2.9, sway: 0.05, delay: 0.34, glows: [[-2.0, 4.9, 1.5], [0, 5.9, 1.8], [2.0, 4.9, 1.5]] },
      { id: 'kia9', spr: SPR.kia, x: -4.3, z: -1.65, sway: 0.03, delay: 0.38, glows: [[-2.75, 0.85, 1.6]] },
      { id: 'lamp9a', spr: SPR.lamp, x: -3.6, z: -0.9, sway: 0.08, delay: 0.42, glows: [[-3.6, 3.0, 2.4]] },
      { id: 'lamp9b', spr: SPR.lamp, x: 3.6, z: -0.9, sway: 0.08, delay: 0.46, glows: [[3.6, 3.0, 2.4]] },
      { id: 'bush9a', spr: SPR.bushA, x: -5.5, z: 0.2, sway: 0.45, delay: 0.50 },
      { id: 'bush9b', spr: SPR.bushB, x: 5.5, z: 0.2, sway: 0.45, delay: 0.52 },
      { id: 'guest9b', spr: SPR.guestB, x: -3.55, z: 0.96, sway: 0.12, delay: 0.64, role: 'toast_bob' },
      { id: 'son9a', spr: SPR.son1, x: -2.25, z: 0.92, sway: 0.12, delay: 0.68, role: 'toast_bob' },
      { id: 'sasha9', spr: SPR.sasha, x: -0.95, z: 0.90, sway: 0.12, delay: 0.72, role: 'toast_bob' },
      { id: 'lesya9', spr: SPR.lesya, x: 0.35, z: 0.90, flip: -1, sway: 0.12, delay: 0.76, role: 'toast_bob' },
      { id: 'mama9', spr: SPR.mama, x: 1.65, z: 0.92, flip: -1, sway: 0.12, delay: 0.80, role: 'mama_greet' },
      { id: 'son9b', spr: SPR.son2, x: 2.95, z: 0.96, flip: -1, sway: 0.12, delay: 0.84, role: 'toast_bob' },
      { id: 'feastTable9', spr: SPR.feastTable, x: 0.0, z: 1.48, sway: 0.02, delay: 0.88, glows: [[-2.4, 1.55, 1.5], [0.0, 1.62, 1.7], [2.4, 1.55, 1.5]] },
      { id: 'guest9a', spr: SPR.guestA, x: -4.55, z: 1.68, sway: 0.12, delay: 0.94, role: 'toast_bob' },
      { id: 'guest9c', spr: SPR.guestC, x: 4.55, z: 1.68, flip: -1, sway: 0.12, delay: 0.98, role: 'toast_bob' },
      { id: 'guest9d', spr: SPR.guestD, x: -2.45, z: 2.35, sway: 0.12, delay: 1.02, role: 'toast_bob' },
      { id: 'guest9e', spr: SPR.guestE, x: 2.25, z: 2.35, flip: -1, sway: 0.12, delay: 1.06, role: 'toast_bob' },
      { id: 'milasha9', spr: SPR.milasha, x: 0.0, z: 2.45, sway: 0.12, delay: 1.12, role: 'milasha_hop' },
      { id: 'flw9a', spr: SPR.flowersA, x: -4.6, z: 2.75, sway: 0.2, delay: 0.90 },
      { id: 'flw9b', spr: SPR.flowersB, x: 4.6, z: 2.75, sway: 0.2, delay: 0.92 },
      { id: 'bol9a', spr: SPR.bollard, x: -1.6, z: 3.45, sway: 0.04, delay: 1.14, glows: [[-1.6, 1.05, 1.1]] },
      { id: 'bol9b', spr: SPR.bollard, x: 1.6, z: 3.45, sway: 0.04, delay: 1.16, glows: [[1.6, 1.05, 1.1]] },
    ],
  },
];

// ---- Runtime State & Navigation Controls -------------------------------------------------------------------------
const sound = new PaperSound({ volume: 0.95 });
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => sound.unlock());

let currentPage = Math.max(0, Math.min(PAGES.length - 1, Number(Q_.get('page')) || 0));
let targetPage = currentPage;
let turnPhase = 0;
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

const dotBtns = Array.from(document.querySelectorAll('#dots .dot'));
const autoBtn = document.getElementById('autoBtn');
const foldBtn = document.getElementById('foldBtn');

function updateHud() {
  for (const d of dotBtns) {
    const p = Number(d.dataset.page);
    const active = p === currentPage;
    d.classList.toggle('active', active);
    if (active) d.setAttribute('aria-current', 'page');
    else d.removeAttribute('aria-current');
  }
  if (autoBtn) {
    autoBtn.classList.toggle('active', autoPlay);
    autoBtn.setAttribute('aria-pressed', String(autoPlay));
  }
  if (foldBtn) {
    foldBtn.classList.toggle('folded', !openState);
    foldBtn.setAttribute('aria-pressed', String(!openState));
  }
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
for (const d of dotBtns) d.addEventListener('click', () => { autoPlay = false; goToPage(Number(d.dataset.page)); updateHud(); });
autoBtn?.addEventListener('click', () => { autoPlay = !autoPlay; updateHud(); });
foldBtn?.addEventListener('click', () => { autoPlay = false; toggleFold(); });

addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') { autoPlay = false; goToPage(currentPage + 1); updateHud(); }
  else if (e.key === 'ArrowLeft') { autoPlay = false; goToPage(currentPage - 1); updateHud(); }
  else if (e.key === ' ') { e.preventDefault(); autoPlay = false; toggleFold(); }
});

let swipeStartX = null;
cv.addEventListener('pointerdown', (e) => { swipeStartX = e.clientX; });
cv.addEventListener('pointerup', (e) => {
  const dx = swipeStartX == null ? 0 : e.clientX - swipeStartX;
  swipeStartX = null;
  if (Math.abs(dx) > 42) {
    autoPlay = false;
    goToPage(dx < 0 ? currentPage + 1 : currentPage - 1);
    updateHud();
    return;
  }
  if (currentPage === 0) { autoPlay = false; goToPage(1); updateHud(); return; }
  if (e.clientX > innerWidth * 0.70) { autoPlay = false; goToPage(currentPage + 1); }
  else if (e.clientX < innerWidth * 0.30) { autoPlay = false; goToPage(currentPage - 1); }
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
    const waitLimit = currentPage === 0 ? 4.0 : currentPage === 6 ? 8.0 : 7.0;
    if (pageTime >= waitLimit && currentPage < PAGES.length - 1) goToPage(currentPage + 1);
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

    const moveT = Math.max(0, pageTime - (p.delay ?? 0.5) - 0.5);
    if (p.role === 'gym_press') {
      p.y = Math.max(0, Math.sin(pageTime * 2.8)) * 0.14;
      p.flip = 1;
    } else if (p.role === 'gym_curl') {
      p.y = Math.max(0, Math.sin(pageTime * 3.1 + 1.1)) * 0.11;
    } else if (p.role === 'sasha_instruct') {
      p.y = Math.max(0, Math.sin(pageTime * 3.0)) * 0.05;
      p.flip = 1;
    } else if (p.role === 'soldier_drill') {
      p.y = Math.abs(Math.sin(pageTime * 3.2 + p.idNum)) * 0.08;
    } else if (p.role === 'boom_pulse') {
      p.y = Math.max(0, Math.sin(pageTime * 5.5 + p.baseX)) * 0.12;
    } else if (p.role === 'sasha_greet_mama') {
      const k = Math.min(1, moveT / 2.6);
      p.x = -2.6 + k * 1.82;
      p.y = Math.abs(Math.sin(moveT * 6.0)) * 0.11 * (k < 0.99 ? 1 : 0);
      p.flip = 1;
    } else if (p.role === 'mama_greet') {
      p.y = Math.max(0, Math.sin(pageTime * 2.8)) * 0.06;
      p.flip = -1;
    } else if (p.role === 'toast_bob') {
      p.y = Math.max(0, Math.sin(pageTime * 3.4 + p.idNum)) * 0.09;
    } else if (p.role === 'kia_drive') {
      const k = Math.min(1, moveT / 4.8);
      const ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      p.x = -4.2 + ease * 5.8;
      p.z = 1.05 - Math.sin(ease * Math.PI) * 0.28;
      p.y = Math.abs(Math.sin(moveT * 11)) * 0.045 * (k < 0.99 ? 1 : 0);
      p.flip = 1;
    } else if (p.role === 'sasha_walk') {
      const k = Math.min(1, moveT / 4.0);
      p.x = -4.3 + k * 3.4;
      p.y = Math.abs(Math.sin(moveT * 6.5)) * 0.14 * (k < 0.99 ? 1 : 0);
      p.flip = 1;
    } else if (p.role === 'lesya_walk') {
      const k = Math.min(1, moveT / 4.0);
      p.x = 4.3 - k * 3.4;
      p.y = Math.abs(Math.sin(moveT * 6.5 + 1.2)) * 0.14 * (k < 0.99 ? 1 : 0);
      p.flip = -1;
    } else if (p.role === 'milasha_trot') {
      const k = Math.min(1, moveT / 4.0);
      p.x = -2.2 + k * 2.2 + Math.sin(moveT * 2.6) * 0.42;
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

// ---- Render Purely-Visual Portrait Collector's Cover ------------------------------------------------------------
function drawCover(W, H) {
  const aspect = 0.72;
  const hudReserve = Q_.has('capture') ? 24 : 88;
  const availH = Math.max(220, H - hudReserve);
  const bh = Math.min(availH * 0.90, (W * 0.88) / aspect);
  const bw = bh * aspect;
  const bx = (W - bw) / 2, by = Math.max(16, (H - hudReserve * 0.7 - bh) * 0.5);

  // Soft cast shadow on dusk tabletop + stacked cream pages
  g.save();
  g.fillStyle = 'rgba(6, 3, 14, 0.58)';
  g.beginPath(); g.roundRect(bx + bw * 0.03, by + bh * 0.025, bw, bh, 14); g.fill();
  g.fillStyle = '#e7d7bc';
  g.beginPath(); g.roundRect(bx + bw * 0.02, by + bh * 0.012, bw - 2, bh - 2, 10); g.fill();
  g.strokeStyle = '#baa386'; g.lineWidth = 1.5;
  for (let i = 1; i <= 3; i++) {
    g.beginPath(); g.moveTo(bx + bw + i * 2.5, by + 12); g.lineTo(bx + bw + i * 2.5, by + bh - 6); g.stroke();
  }

  // Hardcover burgundy cloth binding + spine groove + gold foil double border
  const gr = g.createLinearGradient(bx, by, bx + bw, by + bh);
  gr.addColorStop(0, '#723246'); gr.addColorStop(0.55, C.cover); gr.addColorStop(1, C.coverRim);
  g.fillStyle = gr;
  g.beginPath(); g.roundRect(bx, by, bw, bh, 14); g.fill();

  g.fillStyle = 'rgba(18, 6, 14, 0.38)';
  g.fillRect(bx + bw * 0.045, by + 4, bw * 0.028, bh - 8);
  g.strokeStyle = C.coverGold; g.lineWidth = Math.max(2, bw * 0.0045);
  g.beginPath(); g.roundRect(bx + bw * 0.09, by + bh * 0.036, bw * 0.85, bh * 0.928, 10); g.stroke();
  g.strokeStyle = 'rgba(233, 200, 124, 0.48)'; g.lineWidth = 1.2;
  g.beginPath(); g.roundRect(bx + bw * 0.115, by + bh * 0.056, bw * 0.80, bh * 0.888, 7); g.stroke();

  // Four ornamental gold corner flourishes
  for (const [cx, cy] of [
    [bx + bw * 0.15, by + bh * 0.09], [bx + bw * 0.88, by + bh * 0.09],
    [bx + bw * 0.15, by + bh * 0.91], [bx + bw * 0.88, by + bh * 0.91],
  ]) {
    g.fillStyle = C.coverGold;
    g.beginPath(); g.arc(cx, cy, bw * 0.015, 0, Math.PI * 2); g.fill();
  }

  // Central Oval Twilight Cameo Medallion featuring visual miniature scene (Heart + Moon + Sasha + Lesya + Milasha)
  const ox = bx + bw * 0.525, oy = by + bh * 0.45;
  const rx = bw * 0.34, ry = bh * 0.31;

  g.fillStyle = 'rgba(14, 5, 12, 0.38)';
  g.beginPath(); g.ellipse(ox + 5, oy + 6, rx + 8, ry + 8, 0, 0, Math.PI * 2); g.fill();

  g.fillStyle = C.pageCream;
  g.beginPath(); g.ellipse(ox, oy, rx + 8, ry + 8, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = C.coverGold; g.lineWidth = 3;
  g.beginPath(); g.ellipse(ox, oy, rx + 3, ry + 3, 0, 0, Math.PI * 2); g.stroke();

  g.save();
  g.beginPath(); g.ellipse(ox, oy, rx - 3, ry - 3, 0, 0, Math.PI * 2); g.clip();

  // Twilight gradient + glowing moon inside cameo
  const cameoBg = g.createLinearGradient(0, oy - ry, 0, oy + ry);
  cameoBg.addColorStop(0, '#221c3c'); cameoBg.addColorStop(0.55, '#593e5d');
  cameoBg.addColorStop(0.68, '#a8726a'); cameoBg.addColorStop(1, '#5d4f63');
  g.fillStyle = cameoBg; g.fillRect(ox - rx, oy - ry, rx * 2, ry * 2);

  // Warm glow behind couple + cameo crescent moon + stars
  const glow = g.createRadialGradient(ox, oy + ry * 0.1, 4, ox, oy + ry * 0.1, rx * 0.88);
  glow.addColorStop(0, 'rgba(255, 224, 152, 0.55)'); glow.addColorStop(1, 'rgba(255, 224, 152, 0)');
  g.fillStyle = glow; g.fillRect(ox - rx, oy - ry, rx * 2, ry * 2);

  drawCrescentMoon(g, ox - rx * 0.48, oy - ry * 0.52, rx * 0.14);

  // Miniature cut-paper layered heart behind couple inside medallion
  const hs = rx * 0.0085;
  const drawMiniHeart = (spr, dx, dy, sc) => {
    const { box, q, pad, img } = spr;
    const u = hs * sc;
    g.drawImage(img, dx + u * box.x0 - pad * u / q, dy - u * box.y1 - pad * u / q, img.width * u / q, img.height * u / q);
  };
  drawMiniHeart(SPR.heart[0], ox, oy + ry * 0.30, 12.2);
  drawMiniHeart(SPR.heart[1], ox, oy + ry * 0.30, 12.2);
  drawMiniHeart(SPR.heart[2], ox, oy + ry * 0.30, 12.2);
  drawMiniHeart(SPR.heart[3], ox, oy + ry * 0.30, 12.2);

  // Miniature Sasha, Lesya in her flared dress, and Milasha inside cameo!
  const charScale = bw * 0.072;
  const drawCut = (spr, cx, cy, flip = 1) => {
    const { box, q, pad, img } = spr;
    g.save();
    g.translate(cx, cy);
    g.scale(flip * charScale / q, charScale / q);
    g.drawImage(img, box.x0 * q - pad, -box.y1 * q - pad);
    g.restore();
  };
  drawCut(SPR.sasha, ox - rx * 0.28, oy + ry * 0.62, 1);
  drawCut(SPR.lesya, ox + rx * 0.25, oy + ry * 0.62, -1);
  drawCut(SPR.milasha, ox + rx * 0.56, oy + ry * 0.72, -1);

  // Soft cobble oval ground band at cameo bottom
  g.fillStyle = 'rgba(227, 213, 194, 0.28)';
  g.fillRect(ox - rx, oy + ry * 0.62, rx * 2, ry * 0.4);
  g.restore();

  // Embossed ribbon & crisp sculpted heart seal beneath medallion (100% pure graphic, zero text)
  const sy = by + bh * 0.84;
  g.fillStyle = '#f3e3c6';
  g.beginPath(); g.roundRect(ox - bw * 0.14, sy - bw * 0.036, bw * 0.28, bw * 0.072, 999); g.fill();
  g.strokeStyle = C.coverGold; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#c44658';
  fillSmoothHeart(g, ox, sy + bw * 0.002, bw * 0.024);
  g.restore();

  drawBalloons(globalTime, { x: Math.max(0, bx - bw * 0.22), y: Math.max(0, by - bh * 0.05), w: Math.min(W, bw * 1.44), h: bh * 1.08 }, 8, bw / 520);
}

// ---- Render Additive Warm Lighting Halos + String Fairy Garlands -------------------------------------------------
function renderLightingAndGarlands(bookX, bookY, bookW, bookH, S, proj) {
  const spec = PAGES[currentPage];
  if (!spec) return;

  // Festive hanging fairy-light string garlands between houses/lamps
  if (spec.garlands && openState) {
    for (const [x0, y0, x1, y1] of spec.garlands) {
      const [sx0, sy0] = proj(x0, y0, -2.1);
      const [sx1, sy1] = proj(x1, y1, -2.1);
      const mx = (sx0 + sx1) / 2;
      const my = (sy0 + sy1) / 2 + S * 0.65 + Math.sin(globalTime * 1.5 + x0) * 3;
      g.save();
      g.beginPath(); g.roundRect(bookX, bookY, bookW, bookH, 6); g.clip();
      g.strokeStyle = 'rgba(40, 26, 36, 0.75)';
      g.lineWidth = Math.max(1.2, S * 0.045);
      g.beginPath(); g.moveTo(sx0, sy0); g.quadraticCurveTo(mx, my, sx1, sy1); g.stroke();
      for (let i = 1; i < 8; i++) {
        const t = i / 8, omt = 1 - t;
        const px = omt * omt * sx0 + 2 * omt * t * mx + t * t * sx1;
        const py = omt * omt * sy0 + 2 * omt * t * my + t * t * sy1;
        const pulse = 0.75 + 0.25 * Math.sin(globalTime * 2.6 + i * 0.9);
        g.save();
        g.globalCompositeOperation = 'lighter';
        const gr = g.createRadialGradient(px, py, 1, px, py, S * 0.55 * pulse);
        gr.addColorStop(0, 'rgba(255, 232, 152, 0.72)');
        gr.addColorStop(1, 'rgba(255, 200, 100, 0)');
        g.fillStyle = gr; g.beginPath(); g.arc(px, py, S * 0.55, 0, Math.PI * 2); g.fill();
        g.restore();
        g.fillStyle = '#fff3bf';
        g.beginPath(); g.arc(px, py + 2, Math.max(2, S * 0.09), 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }
  }

  // Additive golden glow halos around every popped-up lamp lantern, cottage window, bistro candle, moving car headlight, and heart center
  g.save();
  g.beginPath(); g.roundRect(bookX, bookY, bookW, bookH, 6); g.clip();
  g.globalCompositeOperation = 'lighter';
  for (const p of activePieces) {
    if ((!p.glows && !p.relGlows) || p.spring.p < 0.72) continue;
    const strength = Math.min(1, (p.spring.p - 0.72) / 0.28);
    if (p.glows) {
      for (const [gx, gy, grUnit] of p.glows) {
        const [px, py, k] = proj(gx, gy, p.z);
        const R = grUnit * S * k * (0.94 + 0.06 * Math.sin(globalTime * 2.2 + gx));
        const gr = g.createRadialGradient(px, py, 1, px, py, R);
        gr.addColorStop(0, `rgba(255, 218, 126, ${(0.34 * strength).toFixed(3)})`);
        gr.addColorStop(0.45, `rgba(255, 184, 86, ${(0.14 * strength).toFixed(3)})`);
        gr.addColorStop(1, 'rgba(255, 184, 86, 0)');
        g.fillStyle = gr;
        g.fillRect(px - R, py - R, R * 2, R * 2);
      }
    }
    if (p.relGlows) {
      for (const [dx, dy, grUnit] of p.relGlows) {
        const [px, py, k] = proj(p.x + dx * p.flip, p.y + dy, p.z);
        const R = grUnit * S * k * (0.94 + 0.06 * Math.sin(globalTime * 2.2 + p.x));
        const gr = g.createRadialGradient(px, py, 1, px, py, R);
        gr.addColorStop(0, `rgba(255, 232, 152, ${(0.38 * strength).toFixed(3)})`);
        gr.addColorStop(0.45, `rgba(255, 198, 108, ${(0.16 * strength).toFixed(3)})`);
        gr.addColorStop(1, 'rgba(255, 198, 108, 0)');
        g.fillStyle = gr;
        g.fillRect(px - R, py - R, R * 2, R * 2);
      }
    }
  }
  g.restore();
}

// ---- Main Canvas Frame Renderer (Portrait Folio Open View) -------------------------------------------------------
function render() {
  const W = cv.width, H = cv.height;
  g.setTransform(1, 0, 0, 1, 0, 0);

  const bg = g.createRadialGradient(W * 0.5, H * 0.45, W * 0.05, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
  bg.addColorStop(0, '#32253d'); bg.addColorStop(1, C.desk);
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  if (currentPage === 0 && turnPhase === 0) {
    drawCover(W, H);
    return;
  }

  // Portrait Pop-Up Book Frame (vertical folio ratio ~ 0.74 so upper sky page + lower street stage both breathe)
  const aspect = 0.74;
  const hudReserve = Q_.has('capture') ? 22 : 82;
  const availH = Math.max(240, H - hudReserve);
  const bookH = Math.min(availH * 0.91, (W * 0.90) / aspect);
  const bookW = bookH * aspect;
  const bookX = (W - bookW) / 2;
  const bookY = Math.max(14, (H - hudReserve * 0.7 - bookH) * 0.52);

  // Outer Burgundy Cloth Hardcover Rim & Stacked Cream Page Edges
  g.fillStyle = 'rgba(6, 3, 12, 0.58)';
  g.beginPath(); g.roundRect(bookX + 10, bookY + 14, bookW, bookH, 16); g.fill();
  g.fillStyle = C.cover;
  g.beginPath(); g.roundRect(bookX - 13, bookY - 10, bookW + 26, bookH + 20, 15); g.fill();
  g.strokeStyle = C.coverGold; g.lineWidth = 2;
  g.beginPath(); g.roundRect(bookX - 8, bookY - 6, bookW + 16, bookH + 12, 12); g.stroke();
  g.fillStyle = '#e7d9c2';
  g.beginPath(); g.roundRect(bookX - 3, bookY - 3, bookW + 6, bookH + 6, 8); g.fill();

  // Spread Watercolor Twilight Ground & Night Sky Backdrop
  g.save();
  g.beginPath(); g.roundRect(bookX, bookY, bookW, bookH, 6); g.clip();
  const groundImg = SPREAD_GROUNDS[currentPage] || SPREAD_GROUNDS[1];
  g.drawImage(groundImg, bookX, bookY, bookW, bookH);
  g.restore();

  // World-to-portrait projection (x in [-6.8 .. +6.8], z in [-4.5 .. +3.2])
  const S = bookW / 14.2;
  const CX = bookX + bookW * 0.5;
  const CY = bookY + bookH * 0.68;
  const DIST = 68;
  const proj = (wx, wy, wz) => {
    const k = DIST / (DIST - wz * cosP);
    return [CX + wx * S * k, CY + (wz * sinP - wy * cosP) * S * k, k];
  };

  const states = activePieces.map((p) => {
    const sway = p.sway ? windSway(globalTime, p.baseX, p.baseZ, { amp: 1.35 * p.sway, heroHeight: 3.0 }) : 0;
    const phi = (1 - p.spring.p) * Math.PI / 2 + sway * Math.min(1, p.spring.p);
    const [bx, by, k] = proj(p.x, p.y, p.z);
    return { p, phi, k: Math.cos(phi + (PITCH_DEG * Math.PI) / 180), bx, by, s: S * k };
  });

  // Twilight cast shadows on portrait cobblestones
  for (const st of states) {
    const open01 = Math.min(1, Math.max(0, st.p.spring.p));
    if (open01 < 0.03) continue;
    const { spr, flip } = st.p, { box, q, sp } = spr, Sk = st.s;
    const a = -Math.cos(st.phi) * L[0] / L[1], bz = Math.sin(st.phi) - Math.cos(st.phi) * L[2] / L[1], qs = q / 2;
    const A = Sk * flip / qs, Cc = -Sk * a / qs, Dd = -Sk * sinP * bz / qs;
    g.save();
    g.beginPath(); g.roundRect(bookX, bookY, bookW, bookH, 6); g.clip();
    g.globalAlpha = 0.42 * open01;
    g.setTransform(A, 0, Cc, Dd, st.bx + Sk * flip * box.x0 + Sk * a * box.y1 - sp * A - sp * Cc, st.by + Sk * sinP * bz * box.y1 - sp * Dd);
    g.drawImage(spr.shadow, 0, 0);
    g.restore();
  }

  // Stand-up papercraft sprites sorted back-to-front
  const flat = states.filter((s) => s.k <= 0).sort((a, b) => b.p.z - a.p.z);
  const up = states.filter((s) => s.k > 0).sort((a, b) => a.p.z - b.p.z);
  g.save();
  g.beginPath(); g.roundRect(bookX - 18, bookY - 24, bookW + 36, bookH + 30, 8); g.clip();
  for (const st of [...flat, ...up]) {
    if (Math.abs(st.k) < 0.004) continue;
    const { p, k, bx, by } = st, { spr, flip } = p, { box, q, pad } = spr, Sk = st.s;
    const front = k > 0, sx = Sk * flip;
    g.setTransform(sx / q, 0, 0, (k * Sk) / q, bx + sx * box.x0 - (pad * sx) / q, by - k * Sk * box.y1 - (k * pad * Sk) / q);
    g.drawImage(front ? spr.img : spr.back, 0, 0);
  }
  g.restore();

  g.setTransform(1, 0, 0, 1, 0, 0);

  // Warm Additive Lighting Halos & Hanging Garlands
  renderLightingAndGarlands(bookX, bookY, bookW, bookH, S, proj);

  // Chimney Spiral Smoke Puffs
  for (const p of activePieces) {
    if (!p.smoke || p.spring.p < 0.85) continue;
    const [sx, sy] = proj(p.smoke[0], p.smoke[1], p.smoke[2]);
    for (let k = 0; k < 3; k++) {
      const age = (globalTime * 0.25 + k * 0.33) % 1;
      const px = sx + age * 22 + Math.sin(age * 6 + k) * 5;
      const py = sy - age * 58;
      const r = (5 + age * 10) * (bookW / 800);
      g.save();
      g.globalAlpha = (1 - age) * 0.52;
      g.fillStyle = '#efe5ec';
      g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#b9a8bc'; g.lineWidth = 1.2;
      g.beginPath(); g.arc(px, py, r * 0.55, 0, Math.PI * 1.6); g.stroke();
      g.restore();
    }
  }

  const pageKind = PAGES[currentPage]?.kind;

  // Softly Blurred Foreground Bush Silhouette Framing along Bottom Margin (outdoor spreads only)
  g.save();
  g.beginPath(); g.roundRect(bookX, bookY, bookW, bookH, 6); g.clip();
  if (pageKind !== 'gym') {
    const fgW = bookW * 0.42, fgH = fgW * 0.52;
    const swayF = Math.sin(globalTime * 1.2) * 3;
    g.drawImage(FG_LEFT, bookX - fgW * 0.12 + swayF, bookY + bookH - fgH * 0.72, fgW, fgH);
    g.drawImage(FG_RIGHT, bookX + bookW - fgW * 0.88 - swayF, bookY + bookH - fgH * 0.72, fgW, fgH);
  }

  // Indoor Gym dust motes, Training embers & Drones, or Evening Fireflies & Paper Balloons
  g.globalCompositeOperation = 'lighter';
  if (pageKind === 'gym') {
    for (let i = 0; i < 12; i++) {
      const mx = bookX + bookW * (0.16 + ((i * 0.21 + 0.05) % 0.68)) + Math.sin(globalTime * 0.7 + i) * 10;
      const my = bookY + bookH * (0.18 + ((i * 0.27 + 0.08) % 0.58)) + Math.cos(globalTime * 0.9 + i * 1.3) * 8;
      const pulse = 0.35 + 0.45 * Math.max(0, Math.sin(globalTime * 1.8 + i * 1.4));
      const R = 7 * (bookW / 800);
      const fr = g.createRadialGradient(mx, my, 1, mx, my, R);
      fr.addColorStop(0, `rgba(255, 232, 185, ${(0.52 * pulse).toFixed(3)})`);
      fr.addColorStop(1, 'rgba(255, 220, 155, 0)');
      g.fillStyle = fr; g.beginPath(); g.arc(mx, my, R, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  } else if (pageKind === 'training') {
    for (let i = 0; i < 16; i++) {
      const ex = bookX + bookW * (0.14 + ((i * 0.19 + 0.06) % 0.72)) + Math.sin(globalTime * 1.4 + i) * 14;
      const ey = bookY + bookH * (0.52 - ((globalTime * 0.10 + i * 0.17) % 0.42));
      const pulse = 0.45 + 0.55 * Math.max(0, Math.sin(globalTime * 3.2 + i * 1.3));
      const R = (9 * (bookW / 800)) * (0.7 + 0.4 * pulse);
      const fr = g.createRadialGradient(ex, ey, 1, ex, ey, R);
      fr.addColorStop(0, `rgba(255, 165, 80, ${(0.88 * pulse).toFixed(3)})`);
      fr.addColorStop(1, 'rgba(255, 110, 40, 0)');
      g.fillStyle = fr; g.beginPath(); g.arc(ex, ey, R, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    drawDrones(globalTime, { x: bookX, y: bookY, w: bookW, h: bookH * 0.56 }, 5, bookW / 600);
  } else {
    const fireflyCount = currentPage >= 6 ? 18 : 11;
    for (let i = 0; i < fireflyCount; i++) {
      const fx = bookX + bookW * (0.10 + ((i * 0.23 + 0.05) % 0.80)) + Math.sin(globalTime * 0.9 + i * 2.1) * 20;
      const fy = bookY + bookH * (0.18 + ((i * 0.31 + 0.08) % 0.65)) + Math.cos(globalTime * 1.2 + i * 1.7) * 14;
      const pulse = 0.4 + 0.6 * Math.max(0, Math.sin(globalTime * 2.4 + i * 1.5));
      const R = (11 * (bookW / 800)) * (0.7 + 0.4 * pulse);
      const fr = g.createRadialGradient(fx, fy, 1, fx, fy, R);
      fr.addColorStop(0, `rgba(255, 240, 170, ${(0.85 * pulse).toFixed(3)})`);
      fr.addColorStop(1, 'rgba(255, 210, 110, 0)');
      g.fillStyle = fr; g.beginPath(); g.arc(fx, fy, R, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    drawBalloons(globalTime, { x: bookX, y: bookY - bookH * 0.06, w: bookW, h: bookH * 1.04 }, currentPage >= 6 ? 10 : 7, bookW / 600);
  }

  // Vertical-fold turning leaf transition overlay
  if (turnPhase > 0) {
    const dir = targetPage > currentPage ? 1 : -1;
    const u = turnPhase;
    const leafY = bookY + bookH * (dir > 0 ? (1 - u) : u);
    const leafH = Math.max(12, Math.abs(Math.cos(u * Math.PI)) * bookH * 0.45);
    g.fillStyle = 'rgba(20, 10, 26, 0.28)';
    g.fillRect(bookX + 4, leafY - leafH * 0.5 + 10, bookW - 8, leafH);
    g.fillStyle = C.pageCream;
    g.beginPath(); g.roundRect(bookX, leafY - leafH * 0.5, bookW, leafH, 4); g.fill();
    g.strokeStyle = '#bfa88a'; g.lineWidth = 1.5;
    g.strokeRect(bookX, leafY - leafH * 0.5, bookW, leafH);
  }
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
  get pages() { return PAGES.length; },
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
