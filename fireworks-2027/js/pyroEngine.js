// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Project: 2027 跨年烟火大会 (flight-to-2027)
// Author: 吮指原味小p (cccwinp) — https://v.douyin.com/0xs1NcfouF0/
// Repo: https://github.com/cccwinp/flight-to-2027
// Non-commercial use only. Keep author attribution & LICENSE notice intact.

import * as THREE from 'three';
import { createSmokeTexture, createStarburstTexture } from './textures.js';
import { WATER_Y } from './skyHorizon.js';

export const PYRO_PALETTES = {
  kamuroGold: {
    core: new THREE.Color(0xfffef6),
    head: new THREE.Color(0xffe6a6),
    tail: new THREE.Color(0xe8751a),
    smoke: new THREE.Color(0xffc990),
  },
  titaniumWhite: {
    core: new THREE.Color(0xffffff),
    head: new THREE.Color(0xfff6e2),
    tail: new THREE.Color(0xdc9440),
    smoke: new THREE.Color(0xe8eefc),
  },
  amberCopper: {
    core: new THREE.Color(0xfff4d6),
    head: new THREE.Color(0xffa442),
    tail: new THREE.Color(0xc83d10),
    smoke: new THREE.Color(0xffa86a),
  },
  crimsonGold: {
    core: new THREE.Color(0xfff2ee),
    head: new THREE.Color(0xff4a5e),
    tail: new THREE.Color(0xd97706),
    smoke: new THREE.Color(0xff92a0),
  },
  sakuraRose: {
    core: new THREE.Color(0xfff2f8),
    head: new THREE.Color(0xff84bc),
    tail: new THREE.Color(0xe11d6e),
    smoke: new THREE.Color(0xffaad0),
  },
  sapphireCyan: {
    core: new THREE.Color(0xe8fffe),
    head: new THREE.Color(0x42eedc),
    tail: new THREE.Color(0x2563eb),
    smoke: new THREE.Color(0x80e8e4),
  },
  amethystGold: {
    core: new THREE.Color(0xfaf2ff),
    head: new THREE.Color(0xc27dfc),
    tail: new THREE.Color(0xee8e18),
    smoke: new THREE.Color(0xd6aeff),
  },
  emeraldGold: {
    core: new THREE.Color(0xecfdf5),
    head: new THREE.Color(0x4ee896),
    tail: new THREE.Color(0xee8e18),
    smoke: new THREE.Color(0x8ff0bc),
  },
};

// BOLD HEAVY SANS-SERIF (加粗黑体) PYROTECHNIC CLUSTER SAMPLER FOR `2027`
function sampleBoldHeitiDigit(ch) {
  const W = 512;
  const H = 560;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.clearRect(0, 0, W, H);
  g.fillStyle = '#ffffff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 450px "Microsoft YaHei", "PingFang SC", "Helvetica Neue", "Arial Black", sans-serif';
  g.fillText(ch, W / 2, H / 2 + 12);

  const data = g.getImageData(0, 0, W, H).data;
  const nodes = [];
  const step = 15;
  const scale = 0.088;
  for (let y = step; y < H - step; y += step) {
    for (let x = step; x < W - step; x += step) {
      if (data[(y * W + x) * 4 + 3] > 160) {
        const eL = data[(y * W + (x - step)) * 4 + 3];
        const eR = data[(y * W + (x + step)) * 4 + 3];
        const eU = data[((y - step) * W + x) * 4 + 3];
        const eD = data[((y + step) * W + x) * 4 + 3];
        const isEdge = eL < 120 || eR < 120 || eU < 120 || eD < 120;
        nodes.push({
          x: (x - W / 2) * scale,
          y: (H / 2 - y) * scale,
          z: (Math.random() - 0.5) * 1.4,
          isEdge,
        });
      }
    }
  }
  return nodes;
}

function buildBoldHeiti2027() {
  return [
    sampleBoldHeitiDigit('2'),
    sampleBoldHeitiDigit('0'),
    sampleBoldHeitiDigit('2'),
    sampleBoldHeitiDigit('7'),
  ];
}

// Encore dedication line (added 2026-12-26, CC BY-NC-SA 4.0 derivative):
// same bold-heiti cluster sampler as `2027`, seven characters in one row.
const LOVE_TEXT = '王玉婷我爱你';
function buildLoveStrokes() {
  return [...LOVE_TEXT].map((ch) => sampleBoldHeitiDigit(ch));
}

const TRAIL_NODES = 16;

function uploadRange(attr, start, count) {
  if (attr.clearUpdateRanges && attr.addUpdateRange) {
    attr.clearUpdateRanges();
    if (count > 0) attr.addUpdateRange(start, count);
  }
  attr.needsUpdate = true;
}

function packColorSqrt(arr, idx, c) {
  arr[idx] = Math.min(255, Math.max(0, Math.round(Math.sqrt(Math.max(0, c.r)) * 255)));
  arr[idx + 1] = Math.min(255, Math.max(0, Math.round(Math.sqrt(Math.max(0, c.g)) * 255)));
  arr[idx + 2] = Math.min(255, Math.max(0, Math.round(Math.sqrt(Math.max(0, c.b)) * 255)));
}

export class PhotorealPyroEngine {
  constructor(scene, onBoomAudio, onCityFlash, onLaunchAudio, isMobile = false) {
    this.scene = scene;
    this.onBoomAudio = onBoomAudio || (() => {});
    this.onCityFlash = onCityFlash || (() => {});
    this.onLaunchAudio = onLaunchAudio || (() => {});
    this.isMobile = !!isMobile;

    // Desktop & Mobile adaptive capacity (paired with O(1) active compaction + setDrawRange for 3-4x FPS!)
    // Headroom protects crisp foreground `2027` digits from overwrite during the massive edge-to-edge Shaku-dama!
    this.maxRays = this.isMobile ? 3200 : 6000;
    this.maxSparks = this.isMobile ? 48000 : 96000;
    this.maxSmoke = this.isMobile ? 64 : 120;
    this.maxFlashes = this.isMobile ? 28 : 44;
    this.densityScale = this.isMobile ? 0.56 : 1.0;
    this.sizeBoost = this.isMobile ? 1.18 : 1.0;

    this.smokeTextures = [createSmokeTexture(1), createSmokeTexture(2), createSmokeTexture(3)];
    this.starburstTex = createStarburstTexture();
    this.digitStrokes = buildBoldHeiti2027();
    this.loveStrokes = buildLoveStrokes();

    // Dynamic ambient flash memory so existing billowing smoke clouds get warmly re-illuminated by new explosions!
    this.lastFlashPos = new THREE.Vector3(0, 40, 0);
    this.lastFlashColor = new THREE.Color(0xffd28a);
    this.lastFlashEnergy = 0;

    this._initRibbonStreaks();
    this._initSparkField();
    this._initWandField();
    this._initSmokePool();
    this._initFlashPool();

    this.rockets = [];
    this.subBursts = [];
    this.ashReignites = [];
    this._sparkStaticMin = 0;
    this._sparkStaticMax = -1;
    this._rayStaticMin = 0;
    this._rayStaticMax = -1;
    this._wandC1 = new THREE.Color(0xffffff);
    this._wandC2 = new THREE.Color();
    this.bokehBoost = 0;
  }

  _initRibbonStreaks() {
    this.activeRays = 0;
    this.rayOverwriteCursor = 0;
    this.rays = new Array(this.maxRays);
    for (let i = 0; i < this.maxRays; i++) {
      this.rays[i] = {
        active: false,
        staticDirty: true,
        life: 0,
        maxLife: 1,
        vx: 0, vy: 0, vz: 0,
        drag: 0.96,
        grav: 9.0,
        swirl: 0,
        cx: 0, cy: 0, cz: 0,
        width: 0.36,
        sparkRate: 0.42,
        flickerSeed: Math.random() * 100,
        cHead: new THREE.Color(0xffe6a6),
        cTail: new THREE.Color(0xe8751a),
        hx: new Float32Array(TRAIL_NODES),
        hy: new Float32Array(TRAIL_NODES),
        hz: new Float32Array(TRAIL_NODES),
        sampleAcc: 0,
        sampleInterval: 0.019,
      };
    }

    const vertsPerRay = TRAIL_NODES * 2;
    const totalVerts = this.maxRays * vertsPerRay;
    const quadsPerRay = TRAIL_NODES - 1;
    const indices = new Uint32Array(this.maxRays * quadsPerRay * 6);

    this.rPos = new Float32Array(totalVerts * 3);
    this.rNext = new Float32Array(totalVerts * 3);
    this.rSide = new Float32Array(totalVerts);
    this.rU = new Float32Array(totalVerts);
    this.rWidth = new Float32Array(totalVerts);
    this.rLife = new Float32Array(totalVerts);
    this.rColorHead = new Uint8Array(totalVerts * 3);
    this.rColorTail = new Uint8Array(totalVerts * 3);
    this.rSeed = new Float32Array(totalVerts);

    let idxOff = 0;
    for (let r = 0; r < this.maxRays; r++) {
      const baseV = r * vertsPerRay;
      for (let n = 0; n < TRAIL_NODES; n++) {
        const u = n / (TRAIL_NODES - 1);
        const vL = baseV + n * 2;
        const vR = vL + 1;
        this.rSide[vL] = -1;
        this.rSide[vR] = 1;
        this.rU[vL] = u;
        this.rU[vR] = u;
      }
      for (let q = 0; q < quadsPerRay; q++) {
        const a = baseV + q * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices[idxOff++] = a; indices[idxOff++] = b; indices[idxOff++] = c;
        indices[idxOff++] = b; indices[idxOff++] = d; indices[idxOff++] = c;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    geo.setAttribute('position', new THREE.BufferAttribute(this.rPos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aNext', new THREE.BufferAttribute(this.rNext, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSide', new THREE.BufferAttribute(this.rSide, 1));
    geo.setAttribute('aU', new THREE.BufferAttribute(this.rU, 1));
    geo.setAttribute('aWidth', new THREE.BufferAttribute(this.rWidth, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aLife', new THREE.BufferAttribute(this.rLife, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColorHead', new THREE.BufferAttribute(this.rColorHead, 3, true).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColorTail', new THREE.BufferAttribute(this.rColorTail, 3, true).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(this.rSeed, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);

    this.ribbonMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uAspect: { value: window.innerWidth / window.innerHeight },
        uGlowMul: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aNext;
        attribute float aSide;
        attribute float aU;
        attribute float aWidth;
        attribute float aLife;
        attribute vec3 aColorHead;
        attribute vec3 aColorTail;
        attribute float aSeed;

        uniform float uAspect;
        varying float vSide;
        varying float vU;
        varying float vLife;
        varying vec3 vColorHead;
        varying vec3 vColorTail;
        varying float vSeed;

        void main() {
          vSide = aSide;
          vU = aU;
          vLife = aLife;
          vColorHead = aColorHead * aColorHead;
          vColorTail = aColorTail * aColorTail;
          vSeed = aSeed;

          if (aLife <= 0.001) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }

          vec4 clipCur = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          vec4 clipNext = projectionMatrix * modelViewMatrix * vec4(aNext, 1.0);

          vec2 ndcCur = clipCur.xy / max(0.001, abs(clipCur.w));
          vec2 ndcNext = clipNext.xy / max(0.001, abs(clipNext.w));

          vec2 dir = ndcNext - ndcCur;
          dir.x *= uAspect;
          float len = length(dir);
          vec2 perp = len > 0.00001 ? vec2(-dir.y, dir.x) / len : vec2(0.0, 1.0);
          perp.x /= uAspect;

          float nose = smoothstep(0.0, 0.08, aU);
          float taper = nose * mix(1.0, 0.14, pow(aU, 0.70));
          float lifeWidth = smoothstep(0.0, 0.22, aLife) * (0.48 + 0.52 * aLife);

          float worldPx = aWidth * 0.78 * taper * lifeWidth;
          vec2 screenOff = perp * aSide * worldPx;

          vec4 outClip = clipCur;
          outClip.xy += screenOff * max(0.55, clipCur.w * 0.020);
          gl_Position = outClip;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uGlowMul;
        varying float vSide;
        varying float vU;
        varying float vLife;
        varying vec3 vColorHead;
        varying vec3 vColorTail;
        varying float vSeed;

        void main() {
          if (vLife <= 0.001) discard;
          float edgeDist = abs(vSide);
          float edgeMask = 1.0 - smoothstep(0.25, 1.0, edgeDist);
          float core = exp(-edgeDist * edgeDist * 6.8) * edgeMask;
          float glow = exp(-edgeDist * edgeDist * 2.2) * 0.44 * edgeMask;

          float grain = 0.56 + 0.44 * sin(vU * 66.0 - uTime * 36.0 + vSeed * 21.0);
          float sparkMod = mix(1.0, grain, smoothstep(0.06, 0.50, vU));

          float ht = (vU - 0.06) * 14.0;
          float hotTip = exp(-ht * ht);
          float noseFade = smoothstep(0.0, 0.055, vU);
          vec3 col = mix(vColorHead, vColorTail, smoothstep(0.05, 0.80, vU));
          col = mix(col, vec3(1.0, 0.99, 0.95), hotTip * 0.86);

          float tailFade = noseFade * pow(1.0 - vU, 1.25);
          float lifeFade = smoothstep(0.0, 0.28, vLife) * (0.38 + 0.62 * vLife);
          float alpha = (core + glow) * tailFade * lifeFade * sparkMod;

          vec3 finalCol = min(col * (1.02 + hotTip * 0.52 + core * 0.22) * uGlowMul, vec3(1.62));
          gl_FragColor = vec4(finalCol, clamp(alpha, 0.0, 1.0));
        }
      `,
    });

    this.ribbonMesh = new THREE.Mesh(geo, this.ribbonMat);
    this.ribbonMesh.frustumCulled = false;
    this.ribbonMesh.renderOrder = 10;
    this.scene.add(this.ribbonMesh);
  }

  _initSparkField() {
    this.activeSparks = 0;
    this.sparkOverwriteCursor = 0;
    const N = this.maxSparks;
    this.sPos = new Float32Array(N * 3);
    this.sVel = new Float32Array(N * 3);
    this.sTarget = new Float32Array(N * 3);
    this.sGuided = new Uint8Array(N);
    this.sReleaseLife = new Float32Array(N);
    this.sStrobe = new Float32Array(N);
    this.sCol = new Uint8Array(N * 3);
    this.sColEnd = new Uint8Array(N * 3);
    this.sLife = new Float32Array(N);
    this.sMaxLife = new Float32Array(N);
    this.sSize = new Float32Array(N);
    this.sDrag = new Float32Array(N);
    this.sGrav = new Float32Array(N);
    this.sSeed = new Float32Array(N);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.sPos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aCol', new THREE.BufferAttribute(this.sCol, 3, true).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColEnd', new THREE.BufferAttribute(this.sColEnd, 3, true).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aLife', new THREE.BufferAttribute(this.sLife, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.sSize, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(this.sSeed, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aStrobe', new THREE.BufferAttribute(this.sStrobe, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);

    this.sparkMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.25 : 1.5) },
        uBokehBoost: { value: 0 },
        uGlowMul: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aCol;
        attribute vec3 aColEnd;
        attribute float aLife;
        attribute float aSize;
        attribute float aSeed;
        attribute float aStrobe;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uBokehBoost;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vSoftBlur;

        void main() {
          float l = clamp(aLife, 0.0, 1.0);
          float age = 1.0 - l;
          vColor = mix(aCol * aCol, aColEnd * aColEnd, pow(age, 0.78));

          float twk = 1.0;
          if (aStrobe > 0.5) {
            float pulse = pow(max(0.0, sin(uTime * 22.0 + aSeed * 90.0)), 3.2);
            twk = 0.42 + 0.78 * pulse;
            // Preserve the spark's rich saturated hue (jewel-like shimmer, zero blinding white glare!)
            vColor = mix(vColor, min(vColor * 1.38 + vec3(0.05, 0.035, 0.01), vec3(1.14)), pulse * 0.52);
          } else {
            float crackle = 0.58 + 0.42 * sin(uTime * 26.0 + aSeed * 80.0);
            twk = mix(1.0, crackle, smoothstep(0.32, 0.90, age));
          }

          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(6.0, -mv.z);

          // Wide-angle sharp optics + tasteful sparse soft Gaussian near-lens glow (ZERO soap-bubble rings!)
          float nearEdge = 34.0 + uBokehBoost * 16.0;
          float coc = 1.0 - smoothstep(9.0, nearEdge, dist);
          float isNearBokeh = step(0.89 - uBokehBoost * 0.06, fract(aSeed * 37.13));
          vSoftBlur = coc * isNearBokeh;

          // Minimum 4.2 * uPixelRatio quad guarantees circular corner discard (r > 0.45) even as dying sparks fade!
          float rawPx = aSize * uPixelRatio * (232.0 / dist) * (0.72 + 0.28 * l);
          float sharpPx = clamp(rawPx, 4.2 * uPixelRatio, 13.0 * uPixelRatio);
          if (vSoftBlur > 0.01) {
            float blurPx = (16.0 + fract(aSeed * 7.3) * 26.0) * uPixelRatio * (0.65 + 0.40 * coc);
            gl_PointSize = mix(sharpPx, clamp(blurPx, 14.0, 44.0 * uPixelRatio), vSoftBlur);
          } else {
            gl_PointSize = sharpPx;
          }

          float nearAtten = mix(1.0, smoothstep(8.5, 22.0, dist), 1.0 - isNearBokeh);
          float energy = mix(nearAtten, 0.17 + 0.08 * (1.0 - coc), vSoftBlur);
          float lifeFade = pow(l, 0.96) * smoothstep(0.0, 0.16, l);
          float nearClip = smoothstep(6.0, 12.0, dist);

          vAlpha = clamp(lifeFade * twk * energy * nearClip, 0.0, 1.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uGlowMul;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vSoftBlur;
        void main() {
          if (vAlpha <= 0.004) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float r = length(uv);
          if (r > 0.46) discard;

          vec3 finalCol;
          float finalMask;
          if (vSoftBlur < 0.01) {
            float core = exp(-r * r * 58.0);
            float halo = exp(-r * r * 14.0) * 0.26;
            float edge = 1.0 - smoothstep(0.08, 0.45, r);
            finalMask = (core + halo) * edge * edge;
            finalCol = min(vColor * (1.04 + core * 0.22) * uGlowMul, vec3(1.56));
          } else if (vSoftBlur > 0.99) {
            float edge = 1.0 - smoothstep(0.10, 0.45, r);
            finalMask = exp(-r * r * 11.0) * edge * edge;
            finalCol = min(vColor * 0.92 * uGlowMul, vec3(1.24));
          } else {
            float core = exp(-r * r * 58.0);
            float halo = exp(-r * r * 14.0) * 0.26;
            float edgeS = 1.0 - smoothstep(0.08, 0.45, r);
            float sharpMask = (core + halo) * edgeS * edgeS;
            vec3 sharpCol = min(vColor * (1.04 + core * 0.22) * uGlowMul, vec3(1.56));
            float edgeB = 1.0 - smoothstep(0.10, 0.45, r);
            float softDisc = exp(-r * r * 11.0) * edgeB * edgeB;
            vec3 blurCol = min(vColor * 0.92 * uGlowMul, vec3(1.24));
            finalCol = mix(sharpCol, blurCol, vSoftBlur);
            finalMask = mix(sharpMask, softDisc, vSoftBlur);
          }
          float a = clamp(finalMask * vAlpha * 0.90, 0.0, 0.94);
          if (a < 0.003) discard;
          gl_FragColor = vec4(finalCol, a);
        }
      `,
    });

    this.sparkPoints = new THREE.Points(geo, this.sparkMat);
    this.sparkPoints.frustumCulled = false;
    this.sparkPoints.renderOrder = 12;
    this.scene.add(this.sparkPoints);
  }

  // Completely independent hand-gesture particle trail pool & shader (NO extra orb head!):
  // decoupled from fireworks' anti-glare clamp so adjusting firework brightness NEVER dims the gesture trail!
  _initWandField() {
    this.maxWand = 1600;
    this.activeWand = 0;
    this.wandCursor = 0;
    const N = this.maxWand;
    this.wPos = new Float32Array(N * 3);
    this.wVel = new Float32Array(N * 3);
    this.wCol = new Uint8Array(N * 3);
    this.wColEnd = new Uint8Array(N * 3);
    this.wLife = new Float32Array(N);
    this.wMaxLife = new Float32Array(N);
    this.wSize = new Float32Array(N);
    this.wSeed = new Float32Array(N);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.wPos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aCol', new THREE.BufferAttribute(this.wCol, 3, true).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColEnd', new THREE.BufferAttribute(this.wColEnd, 3, true).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aLife', new THREE.BufferAttribute(this.wLife, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.wSize, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(this.wSeed, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);

    this.wandMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.25 : 1.5) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aCol;
        attribute vec3 aColEnd;
        attribute float aLife;
        attribute float aSize;
        attribute float aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;

        void main() {
          float l = clamp(aLife, 0.0, 1.0);
          float age = 1.0 - l;
          vColor = mix(aCol * aCol, aColEnd * aColEnd, pow(age, 0.72));
          float pulse = 0.74 + 0.34 * sin(uTime * 18.0 + aSeed * 64.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(6.0, -mv.z);
          gl_PointSize = clamp(aSize * uPixelRatio * (240.0 / dist) * (0.45 + 0.55 * l), 3.0, 26.0 * uPixelRatio);
          vAlpha = clamp(pow(l, 0.72) * smoothstep(0.0, 0.08, l) * pulse, 0.0, 1.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.004) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float r = length(uv);
          if (r > 0.45) discard;
          float core = exp(-r * r * 42.0);
          float halo = exp(-r * r * 7.2) * 0.64;
          float edge = 1.0 - smoothstep(0.14, 0.46, r);
          float mask = (core + halo) * edge;
          vec3 col = min(vColor * (1.88 + core * 0.72), vec3(2.25));
          float a = clamp(mask * vAlpha, 0.0, 0.98);
          if (a < 0.003) discard;
          gl_FragColor = vec4(col, a);
        }
      `,
    });

    this.wandPoints = new THREE.Points(geo, this.wandMat);
    this.wandPoints.frustumCulled = false;
    this.wandPoints.renderOrder = 15;
    this.scene.add(this.wandPoints);
  }

  // Dedicated `smokeGroup` so reflection pass can skip smoke sprites while main view showcases lush lit plumes!
  _initSmokePool() {
    this.smokeGroup = new THREE.Group();
    this.scene.add(this.smokeGroup);
    this.smokePool = [];
    this.smokeCursor = 0;
    for (let i = 0; i < this.maxSmoke; i++) {
      const tex = this.smokeTextures[i % this.smokeTextures.length];
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        color: 0xffffff,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.renderOrder = 5;
      this.smokeGroup.add(sp);
      this.smokePool.push({
        sprite: sp,
        active: false,
        age: 0,
        maxAge: 6.8,
        baseScale: 28,
        growRate: 10,
        vx: 0, vy: 0, vz: 0,
        litColor: new THREE.Color(0xffcca0),
        rotSpeed: (Math.random() - 0.5) * 0.14,
      });
    }
  }

  _initFlashPool() {
    this.flashPool = [];
    this.flashCursor = 0;
    for (let i = 0; i < this.maxFlashes; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.starburstTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        color: 0xffffff,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.renderOrder = 14;
      this.scene.add(sp);
      this.flashPool.push({
        sprite: sp,
        active: false,
        age: 0,
        maxAge: 0.44,
        peakScale: 34,
      });
    }
  }

  _spawnSpark(x, y, z, vx, vy, vz, cStart, cEnd, maxLife, size, drag, grav, guidedTarget = null, strobe = 0, releaseLife = 0.55) {
    let i;
    if (this.activeSparks < this.maxSparks) {
      i = this.activeSparks++;
    } else {
      // NEVER overwrite active guided `2027` digit sparks when user pinches or triggers salvos!
      let found = -1;
      for (let tries = 0; tries < this.maxSparks; tries++) {
        const cand = this.sparkOverwriteCursor;
        this.sparkOverwriteCursor = (cand + 1) % this.maxSparks;
        if (this.sGuided[cand] !== 1) {
          found = cand;
          break;
        }
      }
      if (found < 0) return;
      i = found;
    }
    const i3 = i * 3;
    this.sPos[i3] = x; this.sPos[i3 + 1] = y; this.sPos[i3 + 2] = z;
    this.sVel[i3] = vx; this.sVel[i3 + 1] = vy; this.sVel[i3 + 2] = vz;
    packColorSqrt(this.sCol, i3, cStart);
    packColorSqrt(this.sColEnd, i3, cEnd);
    this.sLife[i] = 1.0;
    this.sMaxLife[i] = maxLife;
    this.sSize[i] = size * this.sizeBoost;
    this.sDrag[i] = drag;
    this.sGrav[i] = grav;
    this.sSeed[i] = Math.random();
    this.sStrobe[i] = strobe;
    if (this._sparkStaticMax < 0) {
      this._sparkStaticMin = i;
      this._sparkStaticMax = i;
    } else {
      if (i < this._sparkStaticMin) this._sparkStaticMin = i;
      if (i > this._sparkStaticMax) this._sparkStaticMax = i;
    }
    if (guidedTarget) {
      this.sGuided[i] = 1;
      this.sReleaseLife[i] = releaseLife;
      this.sTarget[i3] = guidedTarget.x;
      this.sTarget[i3 + 1] = guidedTarget.y;
      this.sTarget[i3 + 2] = guidedTarget.z;
    } else {
      this.sGuided[i] = 0;
    }
  }

  spawnWandSpark(pos, vel, colorHex = 0xffe4a0, size = 3.2) {
    this._wandC2.setHex(colorHex);
    let i;
    if (this.activeWand < this.maxWand) {
      i = this.activeWand++;
    } else {
      i = this.wandCursor;
      this.wandCursor = (this.wandCursor + 1) % this.maxWand;
    }
    const i3 = i * 3;
    this.wPos[i3] = pos.x + (Math.random() - 0.5) * 0.85;
    this.wPos[i3 + 1] = pos.y + (Math.random() - 0.5) * 0.85;
    this.wPos[i3 + 2] = pos.z + (Math.random() - 0.5) * 0.85;
    this.wVel[i3] = vel.x + (Math.random() - 0.5) * 2.4;
    this.wVel[i3 + 1] = vel.y + (Math.random() - 0.5) * 2.4;
    this.wVel[i3 + 2] = vel.z + (Math.random() - 0.5) * 2.4;
    packColorSqrt(this.wCol, i3, this._wandC1);
    packColorSqrt(this.wColEnd, i3, this._wandC2);
    this.wLife[i] = 1.0;
    this.wMaxLife[i] = 0.92 + Math.random() * 0.65;
    this.wSize[i] = size;
    this.wSeed[i] = Math.random();
  }

  _allocRay() {
    let r;
    if (this.activeRays < this.maxRays) {
      r = this.rays[this.activeRays++];
    } else {
      r = this.rays[this.rayOverwriteCursor];
      this.rayOverwriteCursor = (this.rayOverwriteCursor + 1) % this.maxRays;
    }
    r.active = true;
    r.staticDirty = true;
    return r;
  }

  _spawnRay(x, y, z, vx, vy, vz, cHead, cTail, maxLife, width, drag, grav, sparkRate, sampleInt = 0.019, swirl = 0, center = null) {
    const r = this._allocRay();
    r.life = 1.0;
    r.maxLife = maxLife;
    r.vx = vx; r.vy = vy; r.vz = vz;
    r.drag = drag;
    r.grav = grav;
    r.swirl = swirl;
    if (center) { r.cx = center.x; r.cy = center.y; r.cz = center.z; }
    r.width = width * (this.isMobile ? 1.15 : 1.0);
    r.sparkRate = sparkRate * this.densityScale;
    r.sampleInterval = sampleInt;
    r.sampleAcc = 0;
    r.flickerSeed = Math.random() * 100;
    r.cHead.copy(cHead);
    r.cTail.copy(cTail);
    for (let n = 0; n < TRAIL_NODES; n++) {
      r.hx[n] = x; r.hy[n] = y; r.hz[n] = z;
    }
    return r;
  }

  // RESTORED VOLUMETRIC LIT PYROTECHNIC SMOKE PLUMES (warmly illuminated by own burst & nearby explosions!)
  _spawnSmokeCloud(center, litColor, scale = 1.0, puffs = 6) {
    const nPuffs = Math.max(1, Math.round(puffs * (this.isMobile ? 0.65 : 1.0)));
    for (let k = 0; k < nPuffs; k++) {
      const s = this.smokePool[this.smokeCursor];
      this.smokeCursor = (this.smokeCursor + 1) % this.maxSmoke;
      s.active = true;
      s.age = 0;
      s.maxAge = 6.2 + Math.random() * 2.8;
      s.baseScale = (28 + Math.random() * 24) * scale;
      s.growRate = (10 + Math.random() * 7.5) * scale;
      s.litColor.copy(litColor);
      s.vx = (Math.random() - 0.5) * 5.2;
      s.vy = 2.0 + Math.random() * 3.0;
      s.vz = (Math.random() - 0.5) * 5.2;
      s.sprite.position.set(
        center.x + (Math.random() - 0.5) * 22 * scale,
        center.y + (Math.random() - 0.5) * 16 * scale,
        center.z + (Math.random() - 0.5) * 22 * scale
      );
      s.sprite.material.rotation = Math.random() * Math.PI * 2;
      s.sprite.visible = true;
    }
  }

  _spawnCoreFlash(center, color, scale = 1.0) {
    const f = this.flashPool[this.flashCursor];
    this.flashCursor = (this.flashCursor + 1) % this.maxFlashes;
    f.active = true;
    f.age = 0;
    f.maxAge = 0.42 + Math.random() * 0.14;
    f.peakScale = 34 * scale;
    f.sprite.position.copy(center);
    f.sprite.material.color.copy(color);
    f.sprite.material.rotation = Math.random() * Math.PI;
    f.sprite.visible = true;
  }

  _registerAmbientFlash(pos, col, energy) {
    this.lastFlashPos.copy(pos);
    this.lastFlashColor.copy(col);
    this.lastFlashEnergy = Math.max(this.lastFlashEnergy, energy);
    this.onCityFlash(pos, col, energy);
  }

  launchRocket(targetPos, opts = {}) {
    const type = opts.type || 'chrysanthemum';
    const scale = opts.scale || 1.38;
    const palette = opts.palette || 'kamuroGold';
    if (opts.instant) {
      this.detonate(targetPos, type, scale, palette, opts.facingQuat || null, !!opts.isDistant);
      return;
    }
    const start = opts.startPos
      ? opts.startPos.clone()
      : new THREE.Vector3(
          targetPos.x + (Math.random() - 0.5) * 24,
          WATER_Y + 4,
          targetPos.z + (Math.random() - 0.5) * 24
        );

    const pal = PYRO_PALETTES[palette] || PYRO_PALETTES.kamuroGold;
    // Rocket holds direct object reference `tailRay` -> 100% safe under O(1) active-ray compaction swaps!
    const tr = this._allocRay();
    tr.life = 1.0;
    tr.maxLife = (opts.flightTime || 0.74) + 0.35;
    tr.vx = 0; tr.vy = 0; tr.vz = 0;
    tr.drag = 1; tr.grav = 0; tr.swirl = 0;
    tr.width = (opts.isBeam2027 ? 0.62 : opts.isDistant ? 0.44 : 0.36) * (this.isMobile ? 1.15 : 1.0);
    tr.sparkRate = 0;
    tr.sampleInterval = 0.017;
    tr.sampleAcc = 0;
    tr.flickerSeed = Math.random() * 100;
    tr.cHead.copy(opts.isBeam2027 ? new THREE.Color(0xffffff) : pal.core);
    tr.cTail.copy(pal.tail);
    for (let n = 0; n < TRAIL_NODES; n++) {
      tr.hx[n] = start.x; tr.hy[n] = start.y; tr.hz[n] = start.z;
    }

    if (!opts.visualOnly && (!opts.isDistant || opts.isBeam2027)) {
      this.onLaunchAudio(start, !!opts.isBeam2027);
    }

    this.rockets.push({
      startPos: start.clone(),
      pos: start,
      target: targetPos.clone(),
      t: 0,
      dur: opts.flightTime || 0.74,
      type,
      scale,
      palette,
      visualOnly: !!opts.visualOnly,
      isDistant: !!opts.isDistant,
      facingQuat: opts.facingQuat || null,
      digitIndex: opts.digitIndex !== undefined ? opts.digitIndex : -1,
      loveIndex: opts.loveIndex !== undefined ? opts.loveIndex : -1,
      isBeam2027: !!opts.isBeam2027,
      curveArcX: opts.curveArcX !== undefined ? opts.curveArcX : (Math.random() - 0.5) * 14,
      tailRay: tr,
      onDetonate: opts.onDetonate || null,
    });
  }

  launchWaterfrontWave(center, rightVec, scale = 1.28) {
    const types = ['chrysanthemum', 'peonyRing', 'kamuroWillow', 'heartBurst', 'chrysanthemum'];
    const pals = ['crimsonGold', 'sapphireCyan', 'kamuroGold', 'sakuraRose', 'emeraldGold'];
    for (let i = 0; i < 5; i++) {
      const offset = (i - 2) * 28;
      const pos = center.clone().addScaledVector(rightVec, offset);
      pos.y += (2 - Math.abs(i - 2)) * 7 + (Math.random() - 0.5) * 4;
      const startPos = pos.clone();
      startPos.y = WATER_Y + 4;
      startPos.addScaledVector(rightVec, -offset * 0.20);
      this.launchRocket(pos, {
        startPos,
        type: types[i],
        scale: scale * (i === 2 ? 1.14 : 0.94),
        palette: pals[i],
        flightTime: 0.54 + i * 0.12,
        curveArcX: (i - 2) * 4,
      });
    }
  }

  launch2027FourBeams(center, facingQuat, scale = 1.48, baseFlightTime = 0.91) {
    const q = facingQuat || new THREE.Quaternion();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize();

    const xOffsets = [-42.0, -14.0, 14.0, 42.0];
    const yOffsets = [0.0, 0.0, 0.0, 0.0];
    const startOffsets = [-30, -10, 10, 30];
    const stagger = [0.0, 0.03, 0.06, 0.09];

    for (let d = 0; d < 4; d++) {
      const targetPos = center
        .clone()
        .addScaledVector(right, xOffsets[d] * scale)
        .addScaledVector(up, yOffsets[d] * scale);

      const startPos = center
        .clone()
        .addScaledVector(right, startOffsets[d] * scale);
      startPos.y = WATER_Y + 4;

      this.launchRocket(targetPos, {
        startPos,
        flightTime: baseFlightTime + stagger[d],
        scale,
        palette: 'kamuroGold',
        facingQuat: q.clone(),
        digitIndex: d,
        isBeam2027: true,
        curveArcX: (d - 1.5) * 11,
      });
    }
  }

  detonateSingle2027Digit(digitIndex, digitCenter, facingQuat, scale = 1.48) {
    const strokeNodes = this.digitStrokes[digitIndex];
    if (!strokeNodes) return;

    const isNarrow = (typeof window !== 'undefined' ? window.innerWidth : 1280) <= 760;
    // Cool diamond ice-platinum foreground `2027` creates instant, non-overexposed contrast
    // right in front of the continuous, full-density deep amber-gold Shaku-dama rain!
    const cCoreIce = new THREE.Color(isNarrow ? 0xe6f3ff : 0xf4faff);
    const cEdgeIce = new THREE.Color(isNarrow ? 0x7ac2ff : 0x8fd4ff);
    const cDyingIce = new THREE.Color(0x2d62ba);

    this._spawnCoreFlash(digitCenter, cCoreIce, (isNarrow ? 0.18 : 0.26) * scale);
    if (digitIndex === 0 || digitIndex === 2) {
      this.onBoomAudio(digitCenter, 1.95, 'kamuroWillow');
      this._registerAmbientFlash(digitCenter, cEdgeIce, isNarrow ? 0.48 : 0.65);
    }

    const q = facingQuat || new THREE.Quaternion();
    const nodeWorld = new THREE.Vector3();
    const sparkWorld = new THREE.Vector3();
    const dir = new THREE.Vector3();

    const targetSparks = isNarrow ? 1900 : Math.round(2900 * (this.isMobile ? 0.80 : 1.0));
    const perNode = Math.max(12, Math.min(34, Math.round(targetSparks / Math.max(1, strokeNodes.length))));
    for (let n = 0; n < strokeNodes.length; n++) {
      const nd = strokeNodes[n];
      nodeWorld.set(nd.x * scale, nd.y * scale, nd.z * scale).applyQuaternion(q).add(digitCenter);

      for (let k = 0; k < perNode; k++) {
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        const rad = Math.pow(Math.random(), 0.76) * (nd.isEdge ? 0.72 : 0.94) * scale;
        sparkWorld.set(
          nd.x * scale + Math.sin(ph) * Math.cos(th) * rad,
          nd.y * scale + Math.cos(ph) * rad,
          nd.z * scale + Math.sin(ph) * Math.sin(th) * rad * 0.68
        ).applyQuaternion(q).add(digitCenter);

        dir.copy(sparkWorld).sub(digitCenter);
        const initPos = digitCenter.clone().addScaledVector(dir, 0.14 + Math.random() * 0.14);
        const vel = dir.clone().multiplyScalar(3.4 + Math.random() * 0.9);

        // Hold RAZOR-SHARP right through the 27.14s-28.4s Shaku-dama climax, then peel away in an organic wind-swept wave!
        const heightBias = THREE.MathUtils.clamp((nd.y + 20) / 40, 0, 1);
        const waveSkew = Math.sin(nd.x * 0.13 + nd.y * 0.09) * 0.06;
        const releaseLife = THREE.MathUtils.clamp(0.40 + (1 - heightBias) * 0.05 + waveSkew + Math.random() * 0.19, 0.24, 0.64);
        const maxLife = 6.6 + Math.random() * 2.2;

        const isCore = !nd.isEdge || k % 2 === 0;
        const sz = isNarrow
          ? (isCore ? 2.15 + Math.random() * 0.45 : 1.58 + Math.random() * 0.36)
          : (isCore ? 3.15 + Math.random() * 0.65 : 2.35 + Math.random() * 0.55);
        this._spawnSpark(
          initPos.x, initPos.y, initPos.z,
          vel.x, vel.y, vel.z,
          isCore ? cCoreIce : cEdgeIce,
          cDyingIce,
          maxLife,
          sz,
          0.986,
          7.5 + Math.random() * 8.5,
          sparkWorld,
          k % 5 === 0 ? 1 : 0,
          releaseLife
        );
      }

      if (n % 2 === 0) {
        this.subBursts.push({
          pos: nodeWorld.clone(),
          delay: 2.25 + Math.random() * 1.45,
          is2027Weep: true,
        });
      }
    }

    const rayN = Math.round(28 * this.densityScale);
    for (let k = 0; k < rayN; k++) {
      const a = (k / rayN) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const sp = (24 + Math.random() * 18) * scale;
      dir.set(Math.cos(a) * sp, Math.sin(a) * sp, (Math.random() - 0.5) * 12 * scale).applyQuaternion(q);
      this._spawnRay(
        digitCenter.x + dir.x * 0.08, digitCenter.y + dir.y * 0.08, digitCenter.z + dir.z * 0.08,
        dir.x, dir.y + 2.0, dir.z,
        cCoreIce, cDyingIce,
        1.45 + Math.random() * 0.50,
        0.28, 0.945, 5.2, 0.36, 0.017
      );
    }
  }

  // Encore: seven beams rise from the waterline and gather into 「王玉婷我爱你」.
  // Char spacing/scale keep the whole line the same total width as the `2027` row.
  launchLoveBeams(center, facingQuat, scale = 1.48, baseFlightTime = 0.91) {
    const q = facingQuat || new THREE.Quaternion();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q).normalize();
    const charScale = scale * 0.50;
    for (let d = 0; d < 7; d++) {
      const xOff = (d - 3) * 17.0 * scale;
      const targetPos = center.clone().addScaledVector(right, xOff);
      const startPos = center.clone().addScaledVector(right, xOff * 0.72);
      startPos.y = WATER_Y + 4;
      this.launchRocket(targetPos, {
        startPos,
        flightTime: baseFlightTime + d * 0.035,
        scale: charScale,
        palette: 'sakuraRose',
        facingQuat: q.clone(),
        loveIndex: d,
        isBeam2027: true,
        curveArcX: (d - 3) * 5,
      });
    }
  }

  detonateLoveChar(charIndex, charCenter, facingQuat, scale = 0.74) {
    const strokeNodes = this.loveStrokes[charIndex];
    if (!strokeNodes) return;
    const isNarrow = (typeof window !== 'undefined' ? window.innerWidth : 1280) <= 760;
    // Warm gold (left) melting into rose pink (right), ivory core for legibility.
    const t = charIndex / 6;
    const cEdge = new THREE.Color(0xffc46b).lerp(new THREE.Color(0xff7fae), t);
    const cCore = new THREE.Color(0xfff6e0).lerp(new THREE.Color(0xffe3ee), t);
    if (isNarrow) cCore.lerp(cEdge, 0.45); // keep small portrait glyphs from blooming into blobs
    const cDying = new THREE.Color(0xb84a6e);
    this._spawnCoreFlash(charCenter, cCore, (isNarrow ? 0.07 : 0.18) * scale * 2);
    if (charIndex === 0 || charIndex === 3 || charIndex === 6) {
      this.onBoomAudio(charCenter, 1.55, 'kamuroWillow');
      this._registerAmbientFlash(charCenter, cEdge, isNarrow ? 0.40 : 0.55);
    }
    const q = facingQuat || new THREE.Quaternion();
    const sparkWorld = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const targetSparks = isNarrow ? 780 : Math.round(1750 * (this.isMobile ? 0.80 : 1.0));
    const perNode = Math.max(6, Math.min(22, Math.round(targetSparks / Math.max(1, strokeNodes.length))));
    for (let n = 0; n < strokeNodes.length; n++) {
      const nd = strokeNodes[n];
      for (let k = 0; k < perNode; k++) {
        const th = Math.random() * Math.PI * 2;
        const ph = Math.acos(2 * Math.random() - 1);
        const rad = Math.pow(Math.random(), 0.76) * (nd.isEdge ? 0.55 : 0.72) * scale;
        sparkWorld.set(
          nd.x * scale + Math.sin(ph) * Math.cos(th) * rad,
          nd.y * scale + Math.cos(ph) * rad,
          nd.z * scale + Math.sin(ph) * Math.sin(th) * rad * 0.68
        ).applyQuaternion(q).add(charCenter);
        dir.copy(sparkWorld).sub(charCenter);
        const initPos = charCenter.clone().addScaledVector(dir, 0.14 + Math.random() * 0.14);
        const vel = dir.clone().multiplyScalar(3.2 + Math.random() * 0.9);
        // Hold razor-sharp ~4-5s (guided while life > releaseLife), then peel away.
        const heightBias = THREE.MathUtils.clamp((nd.y + 20) / 40, 0, 1);
        const releaseLife = THREE.MathUtils.clamp(0.34 + (1 - heightBias) * 0.05 + Math.random() * 0.14, 0.26, 0.53);
        const maxLife = 7.6 + Math.random() * 1.8;
        const isCore = !nd.isEdge || k % 2 === 0;
        const sz = isNarrow
          ? (isCore ? 1.12 + Math.random() * 0.26 : 0.88 + Math.random() * 0.20)
          : (isCore ? 2.55 + Math.random() * 0.55 : 1.92 + Math.random() * 0.45);
        this._spawnSpark(
          initPos.x, initPos.y, initPos.z,
          vel.x, vel.y, vel.z,
          isCore ? cCore : cEdge,
          cDying,
          maxLife,
          sz,
          0.986,
          7.5 + Math.random() * 8.5,
          sparkWorld,
          k % 5 === 0 ? 1 : 0,
          releaseLife
        );
      }
    }
    const rayN = Math.round(18 * this.densityScale);
    for (let k = 0; k < rayN; k++) {
      const a = (k / rayN) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const sp = (17 + Math.random() * 13) * scale * 2;
      dir.set(Math.cos(a) * sp, Math.sin(a) * sp, (Math.random() - 0.5) * 10 * scale).applyQuaternion(q);
      this._spawnRay(
        charCenter.x + dir.x * 0.08, charCenter.y + dir.y * 0.08, charCenter.z + dir.z * 0.08,
        dir.x, dir.y + 2.0, dir.z,
        cCore, cDying,
        1.30 + Math.random() * 0.45,
        0.24, 0.945, 5.2, 0.36, 0.017
      );
    }
  }

  detonate(center, type = 'chrysanthemum', scale = 1.38, paletteKey = 'kamuroGold', facingQuat = null, isDistant = false) {
    const pal = PYRO_PALETTES[paletteKey] || PYRO_PALETTES.kamuroGold;
    const densityMul = (isDistant ? 0.68 : 1.15) * this.densityScale;

    this._spawnCoreFlash(center, pal.core, scale * (type === 'shakuDama' ? 0.24 : isDistant ? 0.22 : 0.36));
    // Warmly lit volumetric pyrotechnic smoke clouds (skip right behind `2027` during Shaku-dama so digits stay crisp!)
    if (type !== 'shakuDama') {
      this._spawnSmokeCloud(center, pal.smoke, scale * (isDistant ? 0.95 : 1.05), isDistant ? 2 : 6);
    }
    if (!isDistant) this.onBoomAudio(center, scale, type);
    else this.onBoomAudio(center, scale * 0.45, type);
    this._registerAmbientFlash(center, pal.head, type === 'shakuDama' ? 0.38 : Math.min(0.65, (isDistant ? 0.34 : 0.54) * scale));

    const coreSparks = Math.floor((isDistant ? 130 : 310) * scale * densityMul);
    for (let i = 0; i < coreSparks; i++) {
      const u = Math.random() * 2 - 1;
      const th = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const dx = r * Math.cos(th), dy = u, dz = r * Math.sin(th);
      const initR = (isDistant ? 6.5 + Math.random() * 7.5 : 2.6 + Math.random() * 4.5) * scale;
      const sp = (6 + Math.pow(Math.random(), 0.7) * 24) * scale;
      this._spawnSpark(
        center.x + dx * initR, center.y + dy * initR, center.z + dz * initR,
        dx * sp, dy * sp, dz * sp,
        pal.core, pal.tail,
        0.85 + Math.random() * 1.15,
        1.6 + Math.random() * 1.1,
        0.928, 5.2
      );
    }

    const goldenRatio = (1 + Math.sqrt(5)) / 2;

    if (type === 'shakuDama') {
      // Viewport-adaptive Japanese 「四尺玉 / 满天流金二次点亮」:
      // Computes REAL screen half-width/height so ALL 96 (mobile 56) clusters & golden rain gather lushly
      // INSIDE BOTH portrait phones & widescreen desktops while carving a velvet clear window behind `2027`!
      const cWarmGold = new THREE.Color(0xffbe42);
      const cDimAmber = new THREE.Color(0x6b1a04);
      const viewAspect = Math.max(0.42, (typeof window !== 'undefined' ? window.innerWidth / Math.max(1, window.innerHeight) : 1.778));
      const isPortrait = viewAspect < 0.85;
      const p1VelMul = isPortrait ? 0.72 : 0.96;
      const visHalfH = 228 * Math.tan(THREE.MathUtils.degToRad(38)); // ~178u at depth ~228
      const visHalfW = visHalfH * viewAspect;
      // Full edge-to-edge explosive coverage across 100% of BOTH portrait phones & widescreen desktops!
      const spanX = isPortrait ? Math.max(88, visHalfW * 1.12) : Math.min(295, visHalfW * 0.96);
      const spanY = isPortrait ? visHalfH * 0.86 : Math.min(168, visHalfH * 0.88);

      const q = facingQuat || new THREE.Quaternion();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q).normalize();
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize();
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(q).normalize();

      const primaryRays = Math.round(540 * this.densityScale);
      for (let i = 0; i < primaryRays; i++) {
        const y = 1 - (i / (primaryRays - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = (2 * Math.PI * i) / goldenRatio + (Math.random() - 0.5) * 0.08;
        const dx = Math.cos(theta) * rad, dy = y, dz = Math.sin(theta) * rad;
        const sp = (118 + Math.random() * 68) * scale * p1VelMul;
        this._spawnRay(
          center.x + dx * 5.0, center.y + dy * 5.0, center.z + dz * 5.0,
          dx * sp, dy * sp + 12.0, dz * sp * 0.40,
          cWarmGold, cDimAmber, 1.80 + Math.random() * 0.34,
          0.44, 0.962, 12.8, 0.50, 0.018
        );
      }
      const p1Sparks = Math.round(5800 * this.densityScale);
      for (let i = 0; i < p1Sparks; i++) {
        const u = Math.random() * 2 - 1;
        const th = Math.random() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u);
        const sp = (48 + Math.random() * 116) * scale * p1VelMul;
        this._spawnSpark(
          center.x + r * Math.cos(th) * 7, center.y + u * 7, center.z + r * Math.sin(th) * 7,
          r * Math.cos(th) * sp, u * sp + 8.0, r * Math.sin(th) * sp * 0.40,
          i % 5 === 0 ? new THREE.Color(0xfff2cc) : cWarmGold, cDimAmber,
          1.35 + Math.random() * 0.40, 2.2 + Math.random() * 1.5, 0.958, 10.5, null, i % 5 === 0 ? 1 : 0
        );
      }

      // Stage 2: EXPLOSIVE edge-to-edge 150 (mobile 90) molten-gold clusters — ZERO fake hole behind `2027`!
      // Deep saturated amber-gold contrasts effortlessly against cool diamond ice-platinum `2027` in front!
      const cols = this.isMobile ? 10 : 15;
      const rows = this.isMobile ? 9 : 10;
      const stepX = 2 / (cols - 1);
      const stepY = 2 / (rows - 1);
      for (let rIdx = 0; rIdx < rows; rIdx++) {
        for (let cIdx = 0; cIdx < cols; cIdx++) {
          const isHero = cIdx === Math.floor(cols / 2) && rIdx === Math.floor(rows / 2);
          const nx = (cIdx / (cols - 1)) * 2 - 1 + (Math.random() - 0.5) * stepX * 1.25;
          const ny = (rIdx / (rows - 1)) * 2 - 1 + (Math.random() - 0.5) * stepY * 1.25;
          const radial = Math.min(1.4, Math.hypot(nx, ny));

          const wx = nx * spanX;
          const wy = ny * spanY + 10;
          const wz = 34 + Math.random() * 58;

          const subPos = center
            .clone()
            .addScaledVector(right, wx)
            .addScaledVector(up, wy)
            .addScaledVector(fwd, wz);
          subPos.y = Math.max(subPos.y, -72);

          const outDir = new THREE.Vector3()
            .addScaledVector(right, nx * 0.68 + (Math.random() - 0.5) * 0.44)
            .addScaledVector(up, ny * 0.46 + 0.16 + (Math.random() - 0.5) * 0.34)
            .normalize();

          this.subBursts.push({
            pos: subPos,
            outDir,
            delay: 1.44 + radial * 0.20 + Math.random() * 0.16,
            pal: PYRO_PALETTES.kamuroGold,
            scale: (isPortrait ? 0.96 : 1.30) * (0.94 + Math.random() * 0.36),
            densityWeight: 1.0,
            strobe: 1,
            isShakuSecondary: true,
            isHeroFlash: isHero,
            basisRight: right.clone(),
            basisUp: up.clone(),
            basisFwd: fwd.clone(),
            skyCenter: center.clone(),
            spanX,
            spanY,
            isPortrait,
          });
        }
      }
    } else if (type === 'senrin') {
      const flowerPals = [
        PYRO_PALETTES.crimsonGold, PYRO_PALETTES.sapphireCyan, PYRO_PALETTES.kamuroGold,
        PYRO_PALETTES.sakuraRose, PYRO_PALETTES.emeraldGold, PYRO_PALETTES.amethystGold,
      ];
      const count = isDistant ? 8 : 12;
      for (let f = 0; f < count; f++) {
        const y = 1 - (f / (count - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = (2 * Math.PI * f) / goldenRatio + Math.random() * 0.35;
        const dist = (26 + Math.random() * 28) * scale;
        const subPos = center.clone().add(new THREE.Vector3(Math.cos(theta) * rad * dist, y * dist * 0.78 + 5, Math.sin(theta) * rad * dist));
        this.subBursts.push({
          pos: subPos,
          delay: 0.14 + Math.random() * 0.36,
          pal: flowerPals[f % flowerPals.length],
          scale: scale * (0.85 + Math.random() * 0.35),
          strobe: f % 2,
          isFlowerette: true,
        });
      }
      for (let i = 0; i < Math.floor(420 * densityMul); i++) {
        const u = Math.random() * 2 - 1;
        const th = Math.random() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u);
        const sp = (20 + Math.random() * 34) * scale;
        this._spawnSpark(
          center.x, center.y, center.z,
          r * Math.cos(th) * sp, u * sp, r * Math.sin(th) * sp,
          pal.core, pal.tail, 1.3 + Math.random() * 0.9, 2.0 + Math.random() * 1.4, 0.94, 6.0
        );
      }
    } else if (type === 'chrysanthemum') {
      const outerRays = Math.floor(290 * Math.min(1.4, scale) * densityMul);
      const pistilPal =
        paletteKey === 'crimsonGold'
          ? PYRO_PALETTES.sapphireCyan
          : paletteKey === 'sapphireCyan'
            ? PYRO_PALETTES.sakuraRose
            : paletteKey === 'kamuroGold'
              ? PYRO_PALETTES.crimsonGold
              : PYRO_PALETTES.kamuroGold;

      for (let i = 0; i < outerRays; i++) {
        const y = 1 - (i / Math.max(1, outerRays - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = (2 * Math.PI * i) / goldenRatio + (Math.random() - 0.5) * 0.08;
        const dx = Math.cos(theta) * rad, dy = y, dz = Math.sin(theta) * rad;
        const sp = (48 + Math.random() * 5.5) * scale;
        this._spawnRay(
          center.x + dx * 2.8, center.y + dy * 2.8, center.z + dz * 2.8,
          dx * sp, dy * sp + 3.5, dz * sp,
          pal.head, pal.tail, 2.7 + Math.random() * 0.9,
          0.30 * Math.min(1.25, scale), 0.958, 9.2, 0.55, 0.018
        );
      }
      const innerSparks = Math.floor((isDistant ? 720 : 1550) * scale * densityMul);
      const innerInitR = isDistant ? 6.5 * scale : 3.2 * scale;
      for (let i = 0; i < innerSparks; i++) {
        const u = Math.random() * 2 - 1;
        const th = Math.random() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u);
        const sp = (21 + Math.random() * 4.5) * scale;
        this._spawnSpark(
          center.x + r * Math.cos(th) * innerInitR, center.y + u * innerInitR, center.z + r * Math.sin(th) * innerInitR,
          r * Math.cos(th) * sp, u * sp + 2.0, r * Math.sin(th) * sp,
          pistilPal.core, pistilPal.head, 2.2 + Math.random() * 1.1,
          1.65 + Math.random() * 1.05, 0.952, 7.5, null, i % 4 === 0 ? 1 : 0
        );
      }
    } else if (type === 'kamuroWillow' || type === 'strobeWillow') {
      const rayCount = Math.floor(295 * Math.min(1.4, scale) * densityMul);
      const isStrobe = type === 'strobeWillow';
      for (let i = 0; i < rayCount; i++) {
        const y = 1 - (i / Math.max(1, rayCount - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = (2 * Math.PI * i) / goldenRatio + (Math.random() - 0.5) * 0.14;
        const dx = Math.cos(theta) * rad, dy = y, dz = Math.sin(theta) * rad;
        const sp = (40 + Math.random() * 14) * scale;
        this._spawnRay(
          center.x + dx * 3, center.y + dy * 3, center.z + dz * 3,
          dx * sp, dy * sp + 6.5, dz * sp,
          pal.head, pal.tail, 3.8 + Math.random() * 1.4,
          0.29, 0.960, 11.8, 0.72, 0.019
        );
        if (isStrobe && !isDistant && i % 6 === 0) {
          this.subBursts.push({
            pos: center.clone().add(new THREE.Vector3(dx * sp * 0.92, dy * sp * 0.92 - 6.0, dz * sp * 0.92)),
            delay: 1.05 + Math.random() * 0.3,
            pal: PYRO_PALETTES.titaniumWhite,
            scale: scale * 0.50,
            strobe: 1,
          });
        }
      }
      for (let i = 0; i < Math.floor(1950 * densityMul); i++) {
        const u = Math.random() * 2 - 1;
        const th = Math.random() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u);
        const sp = (18 + Math.random() * 32) * scale;
        this._spawnSpark(
          center.x + r * Math.cos(th) * 3.5, center.y + u * 3.5, center.z + r * Math.sin(th) * 3.5,
          r * Math.cos(th) * sp, u * sp + 5, r * Math.sin(th) * sp,
          pal.core, pal.tail, 3.0 + Math.random() * 1.9,
          1.55 + Math.random() * 1.15, 0.955, 11.0, null, isStrobe && i % 2 === 0 ? 1 : 0
        );
      }
    } else if (type === 'heartBurst') {
      const q = facingQuat || new THREE.Quaternion();
      const v = new THREE.Vector3();
      const rc = Math.floor(155 * densityMul);
      for (let i = 0; i < rc; i++) {
        const t = (i / Math.max(1, rc)) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
        v.set(hx * 2.25, hy * 2.25, (Math.random() - 0.5) * 4.5).multiplyScalar(scale).applyQuaternion(q);
        const dir = v.clone().normalize();
        this._spawnRay(
          center.x + dir.x * 2.5, center.y + dir.y * 2.5, center.z + dir.z * 2.5,
          v.x, v.y + 3.0, v.z,
          pal.core, pal.tail, 2.5 + Math.random() * 0.9,
          0.31, 0.946, 5.2, 0.60, 0.018
        );
      }
      for (let i = 0; i < Math.floor(1550 * densityMul); i++) {
        const t = Math.random() * Math.PI * 2;
        const shell = 0.72 + Math.random() * 0.30;
        const hx = 16 * Math.pow(Math.sin(t), 3) * shell;
        const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * shell;
        v.set(hx * 2.2, hy * 2.2, (Math.random() - 0.5) * 6.5).multiplyScalar(scale).applyQuaternion(q);
        this._spawnSpark(
          center.x + v.x * 0.18, center.y + v.y * 0.18, center.z + v.z * 0.18,
          v.x * 0.92, v.y * 0.92 + 2.5, v.z * 0.92,
          i % 4 === 0 ? pal.core : pal.head, pal.tail, 2.2 + Math.random() * 1.2,
          1.55 + Math.random() * 1.05, 0.944, 5.4, null, i % 4 === 0 ? 1 : 0
        );
      }
    } else if (type === 'peonyRing' || type === 'doubleRing') {
      const tilt1 = new THREE.Quaternion().setFromEuler(new THREE.Euler((Math.random() - 0.5) * 0.9, Math.random(), (Math.random() - 0.5) * 0.9));
      const pal2 = paletteKey === 'sapphireCyan' ? PYRO_PALETTES.kamuroGold : PYRO_PALETTES.sapphireCyan;
      const v = new THREE.Vector3();

      const ringN = Math.floor(148 * densityMul);
      for (let i = 0; i < ringN; i++) {
        const a = (i / Math.max(1, ringN)) * Math.PI * 2;
        const sp = (48 + Math.random() * 2.5) * scale;
        v.set(Math.cos(a) * sp, (Math.random() - 0.5) * 1.6, Math.sin(a) * sp).applyQuaternion(tilt1);
        this._spawnRay(
          center.x + v.x * 0.06, center.y + v.y * 0.06, center.z + v.z * 0.06,
          v.x, v.y + 2.0, v.z,
          pal.head, pal.tail, 2.4 + Math.random() * 0.7,
          0.31, 0.956, 5.2, 0.48, 0.018
        );
      }
      // Inner Saturn planet core gets matching ribbon rays + synced lifespan so core & ring dissolve TOGETHER!
      const coreRayN = Math.floor(64 * densityMul);
      for (let i = 0; i < coreRayN; i++) {
        const y = 1 - (i / Math.max(1, coreRayN - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = (2 * Math.PI * i) / goldenRatio + (Math.random() - 0.5) * 0.14;
        const dx = Math.cos(theta) * rad, dy = y, dz = Math.sin(theta) * rad;
        const sp = (23 + Math.random() * 5.0) * scale;
        this._spawnRay(
          center.x + dx * 2.2, center.y + dy * 2.2, center.z + dz * 2.2,
          dx * sp, dy * sp + 2.0, dz * sp,
          pal2.core, pal2.tail, 2.55 + Math.random() * 0.70,
          0.26, 0.954, 5.4, 0.36, 0.018
        );
      }
      for (let i = 0; i < Math.floor(1400 * densityMul); i++) {
        const u = Math.random() * 2 - 1;
        const th = Math.random() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u);
        const sp = (21 + Math.random() * 6.5) * scale;
        this._spawnSpark(
          center.x + r * Math.cos(th) * 2.5, center.y + u * 2.5, center.z + r * Math.sin(th) * 2.5,
          r * Math.cos(th) * sp, u * sp + 2, r * Math.sin(th) * sp,
          pal2.core, pal2.tail, 2.6 + Math.random() * 0.85,
          1.85 + Math.random() * 1.05, 0.952, 5.6, null, i % 4 === 0 ? 1 : 0
        );
      }
    } else if (type === 'flyThroughCrown') {
      const rayCount = Math.floor(320 * densityMul);
      for (let i = 0; i < rayCount; i++) {
        const y = 1 - (i / Math.max(1, rayCount - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = (2 * Math.PI * i) / goldenRatio + (Math.random() - 0.5) * 0.16;
        const dx = Math.cos(theta) * rad, dy = y, dz = Math.sin(theta) * rad;
        const sp = (44 + Math.random() * 22) * scale;
        this._spawnRay(
          center.x + dx * 3.2, center.y + dy * 3.2, center.z + dz * 3.2,
          dx * sp, dy * sp + 3.0, dz * sp,
          i % 3 === 0 ? pal.core : pal.head, pal.tail,
          3.1 + Math.random() * 1.4, 0.31, 0.958, 10.2, 0.65, 0.018
        );
      }
      for (let i = 0; i < Math.floor(2750 * densityMul); i++) {
        const u = Math.random() * 2 - 1;
        const th = Math.random() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u);
        const sp = (14 + Math.random() * 44) * scale;
        this._spawnSpark(
          center.x + r * Math.cos(th) * 3.8, center.y + u * 3.8, center.z + r * Math.sin(th) * 3.8,
          r * Math.cos(th) * sp, u * sp + 2.0, r * Math.sin(th) * sp,
          i % 3 === 0 ? pal.core : pal.head, pal.tail,
          2.4 + Math.random() * 1.9, 1.55 + Math.random() * 1.20, 0.952, 8.8, null, i % 4 === 0 ? 1 : 0
        );
      }
    } else {
      const rayCount = Math.floor(165 * densityMul);
      for (let i = 0; i < rayCount; i++) {
        const y = 1 - (i / Math.max(1, rayCount - 1)) * 2;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = (2 * Math.PI * i) / goldenRatio;
        const dx = Math.cos(theta) * rad, dy = y, dz = Math.sin(theta) * rad;
        const sp = (40 + Math.random() * 14) * scale;
        this._spawnRay(
          center.x + dx * 2.8, center.y + dy * 2.8, center.z + dz * 2.8,
          dx * sp, dy * sp + 3.0, dz * sp,
          pal.head, pal.tail, 2.7 + Math.random() * 1.0,
          0.38, 0.956, 6.8, 0.58, 0.018, 15.0, center
        );
      }
      for (let i = 0; i < Math.floor(1050 * densityMul); i++) {
        const u = Math.random() * 2 - 1;
        const th = Math.random() * Math.PI * 2;
        const r = Math.sqrt(1 - u * u);
        const sp = (18 + Math.random() * 26) * scale;
        this._spawnSpark(
          center.x + r * Math.cos(th) * 3, center.y + u * 3, center.z + r * Math.sin(th) * 3,
          r * Math.cos(th) * sp, u * sp + 2, r * Math.sin(th) * sp,
          pal.core, pal.tail, 2.1 + Math.random() * 1.3,
          2.1 + Math.random() * 1.7, 0.948, 6.8, null, i % 3 === 0 ? 1 : 0
        );
      }
    }
  }

  onResize(dprOverride = null) {
    this.ribbonMat.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
    this.sparkMat.uniforms.uPixelRatio.value = dprOverride !== null ? dprOverride : Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.25 : 1.5);
  }

  update(elapsed, particleDt, rocketDt = particleDt) {
    this.ribbonMat.uniforms.uTime.value = elapsed;
    this.sparkMat.uniforms.uTime.value = elapsed;
    this.sparkMat.uniforms.uBokehBoost.value = THREE.MathUtils.lerp(
      this.sparkMat.uniforms.uBokehBoost.value,
      this.bokehBoost,
      Math.min(1, rocketDt * 6.0)
    );
    this.lastFlashEnergy = Math.max(0, this.lastFlashEnergy - rocketDt * 1.35);

    const dt = particleDt;
    const dt60 = dt * 60;

    // 1. Rising rockets (strictly 1.0x musical clock `rocketDt`)
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const rk = this.rockets[i];
      rk.t += rocketDt;
      const p = Math.min(1, rk.t / rk.dur);
      const ease = 1 - Math.pow(1 - p, 1.72);
      const prevX = rk.pos.x, prevY = rk.pos.y, prevZ = rk.pos.z;

      rk.pos.lerpVectors(rk.startPos, rk.target, ease);
      if (rk.curveArcX) {
        rk.pos.x += Math.sin(p * Math.PI) * rk.curveArcX;
      }

      const tr = rk.tailRay;
      if (tr && tr.active) {
        tr.hx[0] = rk.pos.x; tr.hy[0] = rk.pos.y; tr.hz[0] = rk.pos.z;
        tr.sampleAcc += rocketDt;
        if (tr.sampleAcc >= tr.sampleInterval) {
          tr.sampleAcc -= tr.sampleInterval;
          for (let n = TRAIL_NODES - 1; n >= 1; n--) {
            tr.hx[n] = tr.hx[n - 1];
            tr.hy[n] = tr.hy[n - 1];
            tr.hz[n] = tr.hz[n - 1];
          }
        }
      }

      const pal = PYRO_PALETTES[rk.palette] || PYRO_PALETTES.kamuroGold;
      const sparkCount = rk.isBeam2027 ? (this.isMobile ? 4 : 6) : rk.isDistant ? 2 : 3;
      for (let k = 0; k < sparkCount; k++) {
        const f = k / sparkCount;
        const jitter = rk.isBeam2027 ? 0.65 : 0.85;
        this._spawnSpark(
          THREE.MathUtils.lerp(prevX, rk.pos.x, f) + (Math.random() - 0.5) * jitter,
          THREE.MathUtils.lerp(prevY, rk.pos.y, f) + (Math.random() - 0.5) * 0.5,
          THREE.MathUtils.lerp(prevZ, rk.pos.z, f) + (Math.random() - 0.5) * jitter,
          (Math.random() - 0.5) * 2.4,
          -5.2 - Math.random() * 4.0,
          (Math.random() - 0.5) * 2.4,
          rk.isBeam2027 ? new THREE.Color(0xffffff) : pal.core,
          pal.tail,
          rk.isBeam2027 ? 0.65 + Math.random() * 0.35 : 0.44 + Math.random() * 0.32,
          rk.isBeam2027 ? 2.8 + Math.random() * 1.1 : 2.0 + Math.random() * 0.8,
          0.93, 4.2
        );
      }

      if (p >= 1) {
        if (rk.loveIndex >= 0) {
          this.detonateLoveChar(rk.loveIndex, rk.target, rk.facingQuat, rk.scale);
        } else if (rk.digitIndex >= 0) {
          this.detonateSingle2027Digit(rk.digitIndex, rk.target, rk.facingQuat, rk.scale);
        } else if (!rk.visualOnly) {
          this.detonate(rk.target, rk.type, rk.scale, rk.palette, rk.facingQuat, rk.isDistant);
        }
        if (rk.onDetonate) rk.onDetonate();
        this.rockets.splice(i, 1);
      }
    }

    // 2B. BEAT-SYNCED 3-WAVE 「時差千輪菊」 ASH RE-IGNITION OCEAN:
    // Each drifting ember from the dying round mother sphere ignites dead-on Beats #56/#57/#58 (`27.14/27.62/28.10s`)
    // into ~156 REAL miniature bursting golden chrysanthemums + ~4,800 glowing ash-bed sparkles!
    if (this.ashReignites.length > 0) {
      const goldenRatio = (1 + Math.sqrt(5)) / 2;
      const cIvoryGold = new THREE.Color(0xfff2cc);
      const cChampGold = new THREE.Color(0xffe08a);
      const cHoneyGold = new THREE.Color(0xffb547);
      const cWarmRose = new THREE.Color(0xffa478);
      const cCopper = new THREE.Color(0x5c1a04);
      const rdt60 = rocketDt * 60;

      for (let aIdx = this.ashReignites.length - 1; aIdx >= 0; aIdx--) {
        const sh = this.ashReignites[aIdx];
        sh.age += rocketDt;
        const dr = Math.pow(sh.drag, rdt60);

        // Beat-synced audio & warm firelight pulses on Waves 1, 2, 3 (`27.14s`, `27.62s`, `28.10s`)!
        if (!sh.waveAudioFired[0] && sh.age >= 1.40) {
          sh.waveAudioFired[0] = true;
          this._registerAmbientFlash(sh.center, cChampGold, 0.92);
          this.onBoomAudio(sh.center, 2.2, 'shakuCrackle');
          this._spawnSmokeCloud(sh.center, cHoneyGold, 2.0, 5);
        }
        if (!sh.waveAudioFired[1] && sh.age >= 1.88) {
          sh.waveAudioFired[1] = true;
          this._registerAmbientFlash(sh.center, cHoneyGold, 0.65);
          this.onBoomAudio(sh.center, 1.45, 'kamuroWillow');
        }
        if (!sh.waveAudioFired[2] && sh.age >= 2.36) {
          sh.waveAudioFired[2] = true;
          this._registerAmbientFlash(sh.center, cChampGold, 0.78);
          this.onBoomAudio(sh.center, 1.85, 'shakuCrackle');
        }

        for (let k = 0; k < sh.count; k++) {
          if (sh.lit[k]) continue;
          sh.vx[k] *= dr;
          sh.vy[k] = sh.vy[k] * dr - sh.grav * rocketDt;
          sh.vz[k] *= dr;
          sh.px[k] += sh.vx[k] * rocketDt;
          sh.py[k] += sh.vy[k] * rocketDt;
          sh.pz[k] += sh.vz[k] * rocketDt;

          if (sh.age >= sh.trigT[k]) {
            sh.lit[k] = 1;
            sh.remaining--;

            const x = sh.px[k], y = sh.py[k], z = sh.pz[k];
            const relX = x - sh.center.x, relY = y - sh.center.y, relZ = z - sh.center.z;
            const projR = relX * sh.right.x + relY * sh.right.y + relZ * sh.right.z;
            const projU = relX * sh.up.x + relY * sh.up.y + relZ * sh.up.z;
            const in2027Heart = Math.hypot(projR / 118, (projU - 2) / 46) < 1.0;

            if (sh.kind[k] === 1) {
              // === REAL MINIATURE BURSTING CHRYSANTHEMUM (`小千輪`) right at the dying ash coordinate! ===
              if (in2027Heart && Math.random() < 0.66) continue;
              const fSc = sh.flowerScale[k] * (in2027Heart ? 0.56 : 1.0);
              const isIvoryAccent = k % 6 === 0;
              const isRoseAccent = k % 7 === 0;
              const headCol = isIvoryAccent ? cIvoryGold : isRoseAccent ? cWarmRose : cChampGold;

              // Tiny crisp popping core flash (tiny scale so it reads like a delicate mini-firework!)
              if (!in2027Heart && k % 3 === 0) {
                this._spawnCoreFlash({ x, y, z }, headCol, 0.28 * fSc);
              }

              // 12 radial silky golden curved rays per mini-firework!
              const raysPerFlower = in2027Heart ? 6 : 12;
              for (let r = 0; r < raysPerFlower; r++) {
                const ru = 1 - (r / Math.max(1, raysPerFlower - 1)) * 2;
                const rRad = Math.sqrt(Math.max(0, 1 - ru * ru));
                const rTh = (2 * Math.PI * r) / goldenRatio + k * 0.7;
                const rSp = (34 + Math.random() * 14) * fSc;
                this._spawnRay(
                  x, y, z,
                  rRad * Math.cos(rTh) * rSp + sh.vx[k] * 0.22,
                  ru * rSp + sh.vy[k] * 0.18 + 3.0,
                  rRad * Math.sin(rTh) * rSp * 0.55 + sh.vz[k] * 0.18,
                  r % 4 === 0 ? cIvoryGold : headCol, cCopper,
                  1.75 + Math.random() * 0.75,
                  0.32 + 0.08 * fSc, 0.958, 12.2, 0.36, 0.020
                );
              }

              // ~48 crisp spherical golden spark-tips finishing each mini-firework!
              const spPerFlower = in2027Heart ? 16 : 48;
              for (let s = 0; s < spPerFlower; s++) {
                const su = Math.random() * 2 - 1;
                const sRad = Math.sqrt(Math.max(0, 1 - su * su));
                const sTh = Math.random() * Math.PI * 2;
                const sSp = (22 + Math.random() * 28) * fSc;
                this._spawnSpark(
                  x + (Math.random() - 0.5) * 1.6,
                  y + (Math.random() - 0.5) * 1.6,
                  z + (Math.random() - 0.5) * 1.6,
                  sRad * Math.cos(sTh) * sSp + sh.vx[k] * 0.22,
                  su * sSp + sh.vy[k] * 0.18 + 2.5,
                  sRad * Math.sin(sTh) * sSp * 0.55 + sh.vz[k] * 0.18,
                  s % 4 === 0 ? cIvoryGold : s % 3 === 0 ? headCol : cHoneyGold, cCopper,
                  2.1 + Math.random() * 1.6,
                  1.85 + Math.random() * 1.25,
                  0.964, 11.4 + Math.random() * 4.5,
                  null, s % 2 === 0 ? 1 : 0
                );
              }
            } else {
              // === CONTINUOUS ASH-BED SPARKLE filling every gap between the mini flowers -> ONE OCEAN OF GOLD! ===
              if (in2027Heart && Math.random() < 0.68) continue;
              const scCol = k % 4 === 0 ? cIvoryGold : k % 5 === 0 ? cWarmRose : k % 3 === 0 ? cChampGold : cHoneyGold;
              this._spawnSpark(
                x, y, z,
                sh.vx[k] * 0.28 + (Math.random() - 0.5) * 12,
                sh.vy[k] * 0.25 + (Math.random() - 0.35) * 10,
                sh.vz[k] * 0.24 + (Math.random() - 0.5) * 10,
                scCol, cCopper,
                2.2 + Math.random() * 1.8,
                1.9 + Math.random() * 1.4,
                0.974, 10.6 + Math.random() * 5.0,
                null, 1
              );
            }
          }
        }

        if (sh.remaining <= 0) {
          this.ashReignites.splice(aIdx, 1);
        }
      }
    }

    // 2. Secondary strobe, Senrin, `2027` weeping filaments, & Full-Screen Shaku-dama Golden Re-Ignition!
    for (let i = this.subBursts.length - 1; i >= 0; i--) {
      const sb = this.subBursts[i];
      sb.delay -= (sb.isShakuSecondary || sb.is2027Weep) ? rocketDt : dt;
      if (sb.delay <= 0) {
        if (sb.is2027Weep) {
          const cIceWeep = new THREE.Color(0xd8eeff);
          const cGoldDust = new THREE.Color(0xffc96b);
          const cBlueEmber = new THREE.Color(0x2856a8);
          const gust = Math.sin(sb.pos.x * 0.06 + sb.pos.y * 0.05) * 11.0;
          this._spawnRay(
            sb.pos.x, sb.pos.y, sb.pos.z,
            gust + (Math.random() - 0.35) * 12.0,
            -1.0 - Math.random() * 5.5,
            (Math.random() - 0.5) * 9.0,
            cIceWeep, cBlueEmber, 2.8 + Math.random() * 1.4,
            0.28, 0.982, 8.5 + Math.random() * 4.0, 0.48, 0.020
          );
          const dustN = this.isMobile ? 7 : 12;
          for (let d = 0; d < dustN; d++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 8 + Math.random() * 18;
            this._spawnSpark(
              sb.pos.x + (Math.random() - 0.5) * 3.0,
              sb.pos.y + (Math.random() - 0.5) * 3.0,
              sb.pos.z + (Math.random() - 0.5) * 3.0,
              Math.cos(ang) * spd + gust * 0.7,
              Math.sin(ang) * spd * 0.65 - 2.0,
              (Math.random() - 0.5) * 12.0,
              d % 3 === 0 ? cGoldDust : cIceWeep,
              cBlueEmber,
              2.6 + Math.random() * 1.6,
              1.6 + Math.random() * 1.3,
              0.980,
              6.5 + Math.random() * 5.5,
              null,
              d % 2 === 0 ? 1 : 0
            );
          }
          this.subBursts.splice(i, 1);
          continue;
        }
        if (sb.isShakuSecondary) {
          // Dazzling luminous flowing molten-gold & warm amber-copper (rich, brilliant & non-chalky!)
          const cGoldHighlight = new THREE.Color(0xffe285);
          const cRichAmber = new THREE.Color(0xffa62e);
          const cDeepGold = new THREE.Color(0xdc6210);
          const cCopper = new THREE.Color(0x7a2004);
          const od = sb.outDir || new THREE.Vector3(0, 1, 0);
          const wMul = (sb.densityWeight !== undefined ? sb.densityWeight : 1.0) * this.densityScale;

          if (sb.isHeroFlash) {
            this._registerAmbientFlash(sb.pos, cRichAmber, 0.72);
            this.onBoomAudio(sb.pos, 2.2, 'shakuCrackle');
            // ROARING EDGE-TO-EDGE LIQUID-GOLD RAIN WALL (26,000 desktop / 15,500 mobile sparks, ZERO fake hole!)
            const sc = sb.skyCenter || sb.pos;
            const br = sb.basisRight || new THREE.Vector3(1, 0, 0);
            const bu = sb.basisUp || new THREE.Vector3(0, 1, 0);
            const bf = sb.basisFwd || new THREE.Vector3(0, 0, -1);
            const clSpanX = (sb.spanX || 280) * 1.12;
            const clSpanY = (sb.spanY || 160) * 1.14;
            const tmpP = new THREE.Vector3();
            const cloudCount = Math.round((sb.isPortrait ? 15500 : 26000) * (this.isMobile ? 0.72 : 1.0));
            for (let g = 0; g < cloudCount; g++) {
              const gx = (Math.random() * 2 - 1) * clSpanX;
              const gy = (Math.random() * 2 - 1) * clSpanY + 12;
              const gz = 34 + Math.random() * 68;
              tmpP.copy(sc).addScaledVector(br, gx).addScaledVector(bu, gy).addScaledVector(bf, gz);
              if (tmpP.y < -76) tmpP.y = -76 + Math.random() * 90;
              const stC = g % 4 === 0 ? cGoldHighlight : g % 2 === 0 ? cRichAmber : cDeepGold;
              this._spawnSpark(
                tmpP.x, tmpP.y, tmpP.z,
                (Math.random() - 0.5) * (sb.isPortrait ? 24 : 34),
                (Math.random() - 0.35) * (sb.isPortrait ? 20 : 28),
                (Math.random() - 0.5) * 20,
                stC, cCopper,
                3.4 + Math.random() * 2.2,
                sb.isPortrait ? 2.25 + Math.random() * 1.4 : 3.1 + Math.random() * 2.0,
                0.976, 12.0 + Math.random() * 6.5,
                null, 1
              );
            }
          }

          const nRays = Math.max(8, Math.round((sb.isPortrait ? 17 : 22) * wMul));
          for (let r = 0; r < nRays; r++) {
            const u = Math.random() * 2 - 1;
            const th = Math.random() * Math.PI * 2;
            const rad = Math.sqrt(1 - u * u);
            const sp = (42 + Math.random() * 38) * sb.scale;
            const vx = (rad * Math.cos(th) * 0.90 + od.x * 0.40) * sp;
            const vy = (u * 0.82 + od.y * 0.34) * sp + 4.5;
            const vz = (rad * Math.sin(th) * 0.44) * sp;
            this._spawnRay(
              sb.pos.x, sb.pos.y, sb.pos.z,
              vx, vy, vz,
              r % 3 === 0 ? cGoldHighlight : cRichAmber, cCopper, 3.2 + Math.random() * 1.5,
              0.48, 0.964, 15.0, 0.56, 0.018
            );
          }
          const nSparks = Math.max(40, Math.round((sb.isPortrait ? 160 : 220) * wMul));
          for (let k = 0; k < nSparks; k++) {
            const u = Math.random() * 2 - 1;
            const th = Math.random() * Math.PI * 2;
            const rad = Math.sqrt(1 - u * u);
            const sp = (26 + Math.random() * 54) * sb.scale;
            const vx = (rad * Math.cos(th) * 0.92 + od.x * 0.36) * sp;
            const vy = (u * 0.86 + od.y * 0.30) * sp + 3.0;
            const vz = (rad * Math.sin(th) * 0.46) * sp;
            const startC = k % 4 === 0 ? cGoldHighlight : k % 2 === 0 ? cRichAmber : cDeepGold;
            this._spawnSpark(
              sb.pos.x + (Math.random() - 0.5) * 8,
              sb.pos.y + (Math.random() - 0.5) * 8,
              sb.pos.z + (Math.random() - 0.5) * 8,
              vx, vy, vz,
              startC, cCopper,
              3.0 + Math.random() * 1.9, sb.isPortrait ? 2.15 + Math.random() * 1.35 : 2.95 + Math.random() * 1.95, 0.974, 13.5, null, k % 2 === 0 ? 1 : 0
            );
          }
          this.subBursts.splice(i, 1);
          continue;
        }
        if (sb.isFlowerette) {
          const fr = Math.round(16 * this.densityScale);
          for (let r = 0; r < fr; r++) {
            const u = Math.random() * 2 - 1;
            const th = Math.random() * Math.PI * 2;
            const rad = Math.sqrt(1 - u * u);
            const sp = (16 + Math.random() * 8) * sb.scale;
            this._spawnRay(
              sb.pos.x, sb.pos.y, sb.pos.z,
              rad * Math.cos(th) * sp, u * sp + 1.5, rad * Math.sin(th) * sp,
              sb.pal.core, sb.pal.head, 1.35 + Math.random() * 0.5,
              0.30, 0.945, 7.2, 0.3, 0.019
            );
          }
        }
        const nSp = Math.round((sb.isFlowerette ? 90 : 44) * this.densityScale);
        for (let k = 0; k < nSp; k++) {
          const u = Math.random() * 2 - 1;
          const th = Math.random() * Math.PI * 2;
          const r = Math.sqrt(1 - u * u);
          const sp = (sb.isFlowerette ? 11 + Math.random() * 14 : 8 + Math.random() * 12) * sb.scale;
          this._spawnSpark(
            sb.pos.x, sb.pos.y, sb.pos.z,
            r * Math.cos(th) * sp, u * sp, r * Math.sin(th) * sp,
            sb.pal.core, sb.pal.tail,
            1.3 + Math.random() * 0.9, 2.2 + Math.random() * 1.4, 0.938, 6.2, null, sb.strobe || 0
          );
        }
        this.subBursts.splice(i, 1);
      }
    }

    // 3. O(1) ACTIVE-COMPACTED CURVED GPU RIBBONS (only updates & draws `[0 .. activeRays - 1]`!)
    const vertsPerRay = TRAIL_NODES * 2;

    for (let i = this.activeRays - 1; i >= 0; i--) {
      const r = this.rays[i];
      r.life -= dt / r.maxLife;
      if (r.life <= 0) {
        r.active = false;
        r.life = 0;
        const lastIdx = --this.activeRays;
        if (i !== lastIdx) {
          // O(1) swap ray object references so live rays remain contiguous `[0 .. activeRays - 1]`!
          const moved = this.rays[lastIdx];
          this.rays[lastIdx] = r;
          this.rays[i] = moved;
          moved.staticDirty = true;
        }
        continue;
      }

      if (r.drag < 1.0) {
        const dr = Math.pow(r.drag, dt60);
        if (r.swirl !== 0) {
          const dx = r.hx[0] - r.cx;
          const dz = r.hz[0] - r.cz;
          const inv = 1 / (Math.hypot(dx, dz) + 2.5);
          r.vx += -dz * inv * r.swirl * dt;
          r.vz += dx * inv * r.swirl * dt;
        }
        r.vx *= dr;
        r.vy = r.vy * dr - r.grav * dt;
        r.vz *= dr;

        r.hx[0] += r.vx * dt;
        r.hy[0] += r.vy * dt;
        r.hz[0] += r.vz * dt;

        r.sampleAcc += dt;
        if (r.sampleAcc >= r.sampleInterval) {
          r.sampleAcc -= r.sampleInterval;
          for (let n = TRAIL_NODES - 1; n >= 1; n--) {
            r.hx[n] = r.hx[n - 1];
            r.hy[n] = r.hy[n - 1];
            r.hz[n] = r.hz[n - 1];
          }
          if (Math.random() < r.sparkRate && r.life > 0.16) {
            this._spawnSpark(
              r.hx[0] + (Math.random() - 0.5) * 0.25,
              r.hy[0] + (Math.random() - 0.5) * 0.25,
              r.hz[0] + (Math.random() - 0.5) * 0.25,
              r.vx * 0.14 + (Math.random() - 0.5) * 3.2,
              r.vy * 0.14 - 1.5 + (Math.random() - 0.5) * 2.0,
              r.vz * 0.14 + (Math.random() - 0.5) * 3.2,
              r.cHead, r.cTail,
              0.62 + Math.random() * 0.78, 1.7 + Math.random() * 1.4, 0.94, 7.2
            );
          }
        }
      }
    }

    // Write ONLY active rays `[0 .. activeRays - 1]` to GPU buffers!
    const activeRayCount = this.activeRays;
    let rayDirtyMin = activeRayCount;
    let rayDirtyMax = -1;
    for (let i = 0; i < activeRayCount; i++) {
      const r = this.rays[i];
      const baseV = i * vertsPerRay;
      const writeStatic = r.staticDirty;
      if (writeStatic) {
        r.staticDirty = false;
        if (i < rayDirtyMin) rayDirtyMin = i;
        if (i > rayDirtyMax) rayDirtyMax = i;
      }

      const hR = writeStatic ? Math.min(255, Math.max(0, Math.round(Math.sqrt(Math.max(0, r.cHead.r)) * 255))) : 0;
      const hG = writeStatic ? Math.min(255, Math.max(0, Math.round(Math.sqrt(Math.max(0, r.cHead.g)) * 255))) : 0;
      const hB = writeStatic ? Math.min(255, Math.max(0, Math.round(Math.sqrt(Math.max(0, r.cHead.b)) * 255))) : 0;
      const tR = writeStatic ? Math.min(255, Math.max(0, Math.round(Math.sqrt(Math.max(0, r.cTail.r)) * 255))) : 0;
      const tG = writeStatic ? Math.min(255, Math.max(0, Math.round(Math.sqrt(Math.max(0, r.cTail.g)) * 255))) : 0;
      const tB = writeStatic ? Math.min(255, Math.max(0, Math.round(Math.sqrt(Math.max(0, r.cTail.b)) * 255))) : 0;

      for (let n = 0; n < TRAIL_NODES; n++) {
        const px = r.hx[n], py = r.hy[n], pz = r.hz[n];
        const nextN = n < TRAIL_NODES - 1 ? n + 1 : n - 1;
        const nx = n < TRAIL_NODES - 1 ? r.hx[nextN] : px + (px - r.hx[nextN]);
        const ny = n < TRAIL_NODES - 1 ? r.hy[nextN] : py + (py - r.hy[nextN]);
        const nz = n < TRAIL_NODES - 1 ? r.hz[nextN] : pz + (pz - r.hz[nextN]);

        const vL = baseV + n * 2;
        const vR = vL + 1;
        const vL3 = vL * 3;
        const vR3 = vR * 3;

        this.rPos[vL3] = px; this.rPos[vL3 + 1] = py; this.rPos[vL3 + 2] = pz;
        this.rPos[vR3] = px; this.rPos[vR3 + 1] = py; this.rPos[vR3 + 2] = pz;
        this.rNext[vL3] = nx; this.rNext[vL3 + 1] = ny; this.rNext[vL3 + 2] = nz;
        this.rNext[vR3] = nx; this.rNext[vR3 + 1] = ny; this.rNext[vR3 + 2] = nz;
        this.rLife[vL] = r.life;
        this.rLife[vR] = r.life;

        if (writeStatic) {
          this.rWidth[vL] = r.width; this.rWidth[vR] = r.width;
          this.rSeed[vL] = r.flickerSeed; this.rSeed[vR] = r.flickerSeed;
          this.rColorHead[vL3] = hR; this.rColorHead[vL3 + 1] = hG; this.rColorHead[vL3 + 2] = hB;
          this.rColorHead[vR3] = hR; this.rColorHead[vR3 + 1] = hG; this.rColorHead[vR3 + 2] = hB;
          this.rColorTail[vL3] = tR; this.rColorTail[vL3 + 1] = tG; this.rColorTail[vL3 + 2] = tB;
          this.rColorTail[vR3] = tR; this.rColorTail[vR3 + 1] = tG; this.rColorTail[vR3 + 2] = tB;
        }
      }
    }

    const rGeo = this.ribbonMesh.geometry;
    rGeo.setDrawRange(0, activeRayCount * (TRAIL_NODES - 1) * 6);
    if (activeRayCount > 0) {
      const vCount = activeRayCount * vertsPerRay;
      uploadRange(rGeo.attributes.position, 0, vCount * 3);
      uploadRange(rGeo.attributes.aNext, 0, vCount * 3);
      uploadRange(rGeo.attributes.aLife, 0, vCount);
      if (rayDirtyMax >= rayDirtyMin) {
        const sV = rayDirtyMin * vertsPerRay;
        const cV = (rayDirtyMax - rayDirtyMin + 1) * vertsPerRay;
        uploadRange(rGeo.attributes.aWidth, sV, cV);
        uploadRange(rGeo.attributes.aColorHead, sV * 3, cV * 3);
        uploadRange(rGeo.attributes.aColorTail, sV * 3, cV * 3);
        uploadRange(rGeo.attributes.aSeed, sV, cV);
      }
    }

    // 4. O(1) ACTIVE-COMPACTED SPARK FIELD (only updates, uploads & draws `[0 .. activeSparks - 1]`!)
    let spDirtyMin = this._sparkStaticMin;
    let spDirtyMax = this._sparkStaticMax;
    for (let i = this.activeSparks - 1; i >= 0; i--) {
      this.sLife[i] -= dt / this.sMaxLife[i];
      if (this.sLife[i] <= 0) {
        const last = --this.activeSparks;
        if (i !== last) {
          const i3 = i * 3;
          const l3 = last * 3;
          this.sPos[i3] = this.sPos[l3]; this.sPos[i3 + 1] = this.sPos[l3 + 1]; this.sPos[i3 + 2] = this.sPos[l3 + 2];
          this.sVel[i3] = this.sVel[l3]; this.sVel[i3 + 1] = this.sVel[l3 + 1]; this.sVel[i3 + 2] = this.sVel[l3 + 2];
          this.sTarget[i3] = this.sTarget[l3]; this.sTarget[i3 + 1] = this.sTarget[l3 + 1]; this.sTarget[i3 + 2] = this.sTarget[l3 + 2];
          this.sCol[i3] = this.sCol[l3]; this.sCol[i3 + 1] = this.sCol[l3 + 1]; this.sCol[i3 + 2] = this.sCol[l3 + 2];
          this.sColEnd[i3] = this.sColEnd[l3]; this.sColEnd[i3 + 1] = this.sColEnd[l3 + 1]; this.sColEnd[i3 + 2] = this.sColEnd[l3 + 2];
          this.sLife[i] = this.sLife[last];
          this.sMaxLife[i] = this.sMaxLife[last];
          this.sSize[i] = this.sSize[last];
          this.sDrag[i] = this.sDrag[last];
          this.sGrav[i] = this.sGrav[last];
          this.sSeed[i] = this.sSeed[last];
          this.sStrobe[i] = this.sStrobe[last];
          this.sGuided[i] = this.sGuided[last];
          this.sReleaseLife[i] = this.sReleaseLife[last];
          if (spDirtyMax < 0) {
            spDirtyMin = i;
            spDirtyMax = i;
          } else {
            if (i < spDirtyMin) spDirtyMin = i;
            if (i > spDirtyMax) spDirtyMax = i;
          }
        }
        continue;
      }

      const i3 = i * 3;
      if (this.sGuided[i] === 1 && this.sLife[i] > this.sReleaseLife[i]) {
        const spring = 6.8;
        const damp = Math.pow(0.84, dt60);
        const windX = Math.sin(elapsed * 1.6 + this.sSeed[i] * 6.28) * 0.72;
        const windY = Math.cos(elapsed * 1.2 + this.sSeed[i] * 9.0) * 0.35;
        this.sVel[i3] = (this.sVel[i3] + (this.sTarget[i3] + windX - this.sPos[i3]) * spring * dt) * damp;
        this.sVel[i3 + 1] = (this.sVel[i3 + 1] + (this.sTarget[i3 + 1] + windY - this.sPos[i3 + 1]) * spring * dt) * damp;
        this.sVel[i3 + 2] = (this.sVel[i3 + 2] + (this.sTarget[i3 + 2] - this.sPos[i3 + 2]) * spring * dt) * damp;
        this.sTarget[i3 + 1] -= 0.55 * dt;
        this.sPos[i3] += this.sVel[i3] * dt;
        this.sPos[i3 + 1] += this.sVel[i3 + 1] * dt;
        this.sPos[i3 + 2] += this.sVel[i3 + 2] * dt;
      } else {
        if (this.sGuided[i] === 1) {
          this.sGuided[i] = 0;
          // Organic wind-swept stardust curl instead of a stiff vertical curtain drop!
          const gust = Math.sin(this.sPos[i3] * 0.055 + this.sPos[i3 + 1] * 0.065) * 14.0;
          this.sVel[i3] += gust + (Math.random() - 0.35) * 18.0;
          this.sVel[i3 + 1] += -1.5 + (Math.random() - 0.35) * 10.0;
          this.sVel[i3 + 2] += (Math.random() - 0.5) * 14.0;
        }
        const dr = Math.pow(this.sDrag[i], dt60);
        this.sVel[i3] *= dr;
        this.sVel[i3 + 1] = this.sVel[i3 + 1] * dr - this.sGrav[i] * dt;
        this.sVel[i3 + 2] *= dr;
        this.sPos[i3] += this.sVel[i3] * dt;
        this.sPos[i3 + 1] += this.sVel[i3 + 1] * dt;
        this.sPos[i3 + 2] += this.sVel[i3 + 2] * dt;
      }
    }

    const sCount = this.activeSparks;
    const sg = this.sparkPoints.geometry;
    sg.setDrawRange(0, sCount);
    if (sCount > 0) {
      uploadRange(sg.attributes.position, 0, sCount * 3);
      uploadRange(sg.attributes.aLife, 0, sCount);
      if (spDirtyMax >= spDirtyMin && spDirtyMin < sCount) {
        const clampedMax = Math.min(spDirtyMax, sCount - 1);
        const span = clampedMax - spDirtyMin + 1;
        uploadRange(sg.attributes.aCol, spDirtyMin * 3, span * 3);
        uploadRange(sg.attributes.aColEnd, spDirtyMin * 3, span * 3);
        uploadRange(sg.attributes.aSize, spDirtyMin, span);
        uploadRange(sg.attributes.aSeed, spDirtyMin, span);
        uploadRange(sg.attributes.aStrobe, spDirtyMin, span);
      }
    }
    this._sparkStaticMin = 0;
    this._sparkStaticMax = -1;

    // 4b. Independent hand-gesture particle trail update (0 cost when gestures are off!)
    if (this.wandMat) this.wandMat.uniforms.uTime.value = elapsed;
    const wg = this.wandPoints.geometry;
    if (this.activeWand > 0) {
      const wDr = Math.pow(0.95, dt60);
      for (let i = this.activeWand - 1; i >= 0; i--) {
        this.wLife[i] -= dt / this.wMaxLife[i];
        if (this.wLife[i] <= 0) {
          const last = --this.activeWand;
          if (i !== last) {
            const i3 = i * 3;
            const l3 = last * 3;
            this.wPos[i3] = this.wPos[l3]; this.wPos[i3 + 1] = this.wPos[l3 + 1]; this.wPos[i3 + 2] = this.wPos[l3 + 2];
            this.wVel[i3] = this.wVel[l3]; this.wVel[i3 + 1] = this.wVel[l3 + 1]; this.wVel[i3 + 2] = this.wVel[l3 + 2];
            this.wCol[i3] = this.wCol[l3]; this.wCol[i3 + 1] = this.wCol[l3 + 1]; this.wCol[i3 + 2] = this.wCol[l3 + 2];
            this.wColEnd[i3] = this.wColEnd[l3]; this.wColEnd[i3 + 1] = this.wColEnd[l3 + 1]; this.wColEnd[i3 + 2] = this.wColEnd[l3 + 2];
            this.wLife[i] = this.wLife[last];
            this.wMaxLife[i] = this.wMaxLife[last];
            this.wSize[i] = this.wSize[last];
            this.wSeed[i] = this.wSeed[last];
          }
          continue;
        }
        const i3 = i * 3;
        this.wVel[i3] *= wDr;
        this.wVel[i3 + 1] = this.wVel[i3 + 1] * wDr - 1.1 * dt;
        this.wVel[i3 + 2] *= wDr;
        this.wPos[i3] += this.wVel[i3] * dt;
        this.wPos[i3 + 1] += this.wVel[i3 + 1] * dt;
        this.wPos[i3 + 2] += this.wVel[i3 + 2] * dt;
      }
      const wCount = this.activeWand;
      wg.setDrawRange(0, wCount);
      if (wCount > 0) {
        // Upload tiny 1600-point wand buffer directly (eliminates any WebGL2 partial-range quirk!)
        wg.attributes.position.needsUpdate = true;
        wg.attributes.aCol.needsUpdate = true;
        wg.attributes.aColEnd.needsUpdate = true;
        wg.attributes.aLife.needsUpdate = true;
        wg.attributes.aSize.needsUpdate = true;
        wg.attributes.aSeed.needsUpdate = true;
      }
    } else {
      wg.setDrawRange(0, 0);
    }

    // 5. Restored Lush, Warmly Re-Illuminated Volumetric Smoke Plumes!
    for (let i = 0; i < this.maxSmoke; i++) {
      const s = this.smokePool[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        s.sprite.visible = false;
        continue;
      }
      const p = s.age / s.maxAge;
      s.sprite.position.x += s.vx * dt;
      s.sprite.position.y += s.vy * dt;
      s.sprite.position.z += s.vz * dt;
      const sc = s.baseScale + s.growRate * Math.pow(s.age, 0.82);
      s.sprite.scale.set(sc, sc, 1);
      s.sprite.material.rotation += s.rotSpeed * dt;

      // Illuminated by its own burst AND dynamically re-lit by nearby new firework detonations!
      const selfLit = Math.exp(-s.age * 0.65);
      let reLit = 0;
      if (this.lastFlashEnergy > 0.05) {
        const dFlash = s.sprite.position.distanceTo(this.lastFlashPos);
        reLit = Math.max(0, 1 - dFlash / 260) * this.lastFlashEnergy * 0.72;
      }
      const totalLit = Math.min(1.0, selfLit + reLit);
      const rCol = THREE.MathUtils.lerp(s.litColor.r, this.lastFlashColor.r, reLit * 0.55);
      const gCol = THREE.MathUtils.lerp(s.litColor.g, this.lastFlashColor.g, reLit * 0.55);
      const bCol = THREE.MathUtils.lerp(s.litColor.b, this.lastFlashColor.b, reLit * 0.55);

      s.sprite.material.color.setRGB(
        THREE.MathUtils.lerp(0.28, rCol * 1.04, totalLit),
        THREE.MathUtils.lerp(0.24, gCol * 0.94, totalLit),
        THREE.MathUtils.lerp(0.30, bCol * 0.88, totalLit)
      );
      s.sprite.material.opacity = Math.min(1, s.age / 0.14) * Math.pow(1 - p, 1.18) * (0.36 + 0.36 * totalLit);
    }

    // 6. Core flashes
    for (let i = 0; i < this.maxFlashes; i++) {
      const f = this.flashPool[i];
      if (!f.active) continue;
      f.age += dt;
      if (f.age >= f.maxAge) {
        f.active = false;
        f.sprite.visible = false;
        continue;
      }
      const p = f.age / f.maxAge;
      const pulse = Math.sin(Math.min(1, p * 4.5) * Math.PI * 0.5) * Math.pow(1 - p, 2.2);
      f.sprite.scale.setScalar(f.peakScale * (0.35 + 0.80 * Math.pow(p, 0.35)));
      f.sprite.material.opacity = pulse * 0.60;
    }
  }
}
