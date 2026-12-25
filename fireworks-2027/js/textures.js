import * as THREE from 'three';

function hash2(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x, y, octaves = 5) {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * valueNoise(x * freq, y * freq);
    freq *= 2.05;
    amp *= 0.5;
  }
  return v;
}

// 1. Billowing photographic pyrotechnic smoke puff (strict zero-alpha margin r >= 0.42 -> ZERO square edge ever!)
export function createSmokeTexture(seed = 1) {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S);
  const d = img.data;

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const nx = (x / S) * 2 - 1;
      const ny = (y / S) * 2 - 1;
      const r = Math.hypot(nx, ny);
      if (r >= 0.86) continue;
      const radial = Math.max(0, 1 - r / 0.86);

      const u = nx * 2.6 + seed * 17.3;
      const v = ny * 2.6 - seed * 11.7;
      const warpX = fbm(u + 4.1, v + 1.9, 4);
      const warpY = fbm(u - 2.3, v + 5.4, 4);
      const cloud = fbm(u + warpX * 1.45, v + warpY * 1.45, 5);

      const mask = Math.pow(radial, 2.0) * Math.max(0, (cloud - 0.20) * 1.45);
      const shade = 0.58 + 0.42 * cloud * Math.pow(radial, 0.55);
      const lum = Math.min(255, Math.round(shade * 255));
      const alpha = Math.min(255, Math.round(Math.min(1, mask) * 255));

      const idx = (y * S + x) * 4;
      d[idx] = lum;
      d[idx + 1] = lum;
      d[idx + 2] = lum;
      d[idx + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 2. Smooth circular detonation flash (strictly zero alpha beyond 0.40*S -> zero square clipping!)
export function createStarburstTexture() {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;

  const outer = g.createRadialGradient(cx, cy, 0, cx, cy, S * 0.40);
  outer.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  outer.addColorStop(0.09, 'rgba(255, 245, 220, 0.85)');
  outer.addColorStop(0.26, 'rgba(255, 200, 124, 0.34)');
  outer.addColorStop(0.58, 'rgba(255, 140, 60, 0.06)');
  outer.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  g.fillStyle = outer;
  g.fillRect(0, 0, S, S);

  g.save();
  g.translate(cx, cy);
  g.globalCompositeOperation = 'lighter';
  const spikes = 16;
  for (let i = 0; i < spikes; i++) {
    g.save();
    g.rotate((i / spikes) * Math.PI * 2);
    const len = i % 2 === 0 ? S * 0.38 : S * 0.24;
    const gr = g.createLinearGradient(0, 0, len, 0);
    gr.addColorStop(0, 'rgba(255, 252, 242, 0.42)');
    gr.addColorStop(0.4, 'rgba(255, 214, 148, 0.10)');
    gr.addColorStop(1, 'rgba(255, 160, 80, 0)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(0, -2.4);
    g.lineTo(len, 0);
    g.lineTo(0, 2.4);
    g.closePath();
    g.fill();
    g.restore();
  }
  g.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 3. Strictly circular soft optical spark sprite (hard 0.0 alpha outside 0.42 radius!)
export function createSparkTexture() {
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = S;
  cv.height = S;
  const g = cv.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;

  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, S * 0.42);
  gr.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  gr.addColorStop(0.18, 'rgba(255, 246, 224, 0.90)');
  gr.addColorStop(0.45, 'rgba(255, 198, 114, 0.28)');
  gr.addColorStop(0.78, 'rgba(255, 128, 44, 0.04)');
  gr.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
