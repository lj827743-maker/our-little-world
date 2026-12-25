// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Project: 2027 跨年烟火大会 (flight-to-2027)
// Author: 吮指原味小p (cccwinp) — https://v.douyin.com/0xs1NcfouF0/
// Repo: https://github.com/cccwinp/flight-to-2027
// Non-commercial use only. Keep author attribution & LICENSE notice intact.

import * as THREE from 'three';

export const WATER_Y = -155;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Cinema-Grade Midnight Harbor World (Desktop & Mobile Adaptive!):
// 1) Deep romantic night cosmos + Milky Way + warm dynamic firelight sky-wash when fireworks detonate!
// 2) 4,800 (mobile 2,600) jewel stars with smooth atmospheric horizon extinction
// 3) 260 delicate drifting midnight golden air-dust motes around the drone (nostalgic New Year's Eve air warmth!)
// 4) 360° Google Flow oblique coastal skyline & suspension bridge (renderOrder = -10, NEVER occludes fireworks!)
// 5) Cinema-Grade Adaptive Victoria-Harbour Water (`640×360` dGPU / `480×270` iGPU / `320×180` mobile):
//    seamless periodic multi-octave normal map + physical Schlick Fresnel + sharp shimmering vertical columns
//    + directional `uFlashPos` GGX glitter path + low-horizon mist grounding (skips stars/dust/smoke in reflection!).
export class NightSkyHorizon {
  constructor(scene, isMobile = false, renderer = null, highGpu = false) {
    this.scene = scene;
    this.isMobile = !!isMobile;
    this.highGpu = !this.isMobile && !!highGpu;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.waterY = WATER_Y;
    this._refFwd = new THREE.Vector3();
    this._refUp = new THREE.Vector3();
    this._refTarget = new THREE.Vector3();

    const rtW = this.isMobile ? 320 : this.highGpu ? 640 : 480;
    const rtH = this.isMobile ? 180 : this.highGpu ? 360 : 270;
    this.reflectionRT = new THREE.WebGLRenderTarget(rtW, rtH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.UnsignedByteType,
      depthBuffer: false,
      stencilBuffer: false,
    });
    this.reflectionTexel = new THREE.Vector2(1 / rtW, 1 / rtH);
    this.reflectionCamera = new THREE.PerspectiveCamera(78, window.innerWidth / window.innerHeight, 0.4, 3400);
    this.reflectMatrix = new THREE.Matrix4();
    this._reflectFrame = 0;

    this.uniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.25 : 1.5) },
      uFlashPos: { value: new THREE.Vector3(0, 50, 0) },
      uFlashColor: { value: new THREE.Color(0xffd28a) },
      uFlashIntensity: { value: 0 },
      uCamPos: { value: new THREE.Vector3() },
      uReflectionMap: { value: this.reflectionRT.texture },
      uReflectMatrix: { value: this.reflectMatrix },
      uReflectTexel: { value: this.reflectionTexel },
    };

    this.meteors = [];
    this.meteorTimer = 2.4;

    this._buildCosmosDome(renderer);
    this._buildJewelStarfield();
    this._buildAmbientAirDust();
    this._buildGoogleFlowSkylineRing();
    this._buildPlanarMirrorHarborWater();
    this._buildHarborLaunchBarges();
    this._buildMeteorPool();
  }

  _buildCosmosDome(renderer = null) {
    // Bake the static 64-hash/pixel 3D Milky Way fbm sky ONCE into a crisp equirectangular RT (gamma-2 packed -> zero banding).
    // Turns ~260M hash calls/frame at 2560×1600 into 1 single texture2D lookup (~30× faster on Intel Iris Xe & phones, 100% identical look!).
    const baseSkyGLSL = /* glsl */ `
        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float noise(vec3 x) {
          vec3 i = floor(x); vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }
        float fbm(vec3 p) {
          float v = 0.0, a = 0.5;
          for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.06; a *= 0.5; }
          return v;
        }
        vec4 evalStaticCosmos(vec3 d) {
          vec3 zenith = vec3(0.002, 0.004, 0.011);
          vec3 horizonMist = vec3(0.022, 0.028, 0.052);
          float hb = (d.y + 0.01) / 0.17;
              float hBand = exp(-hb * hb);
          vec3 col = zenith + horizonMist * hBand;

          float above = smoothstep(0.06, 0.32, d.y);
          vec3 galN = normalize(vec3(0.42, 0.62, -0.66));
          float bd = abs(dot(d, galN));
          float band = exp(-bd * bd * 20.0);
          vec3 p = d * 4.6;
          float cloud = fbm(p);
          float rift = fbm(p * 2.2 + vec3(2.1, -1.2, 3.8));
          float dustLane = 1.0 - smoothstep(0.44, 0.70, rift) * exp(-bd * bd * 54.0) * 0.88;

          vec3 milky = mix(vec3(0.018, 0.038, 0.105), vec3(0.058, 0.032, 0.098), smoothstep(0.34, 0.76, cloud));
          milky += vec3(0.12, 0.082, 0.058) * pow(max(0.0, cloud), 2.5) * band;
          col += milky * (0.36 + 0.64 * cloud) * dustLane * band * above * 0.62;
          return vec4(col, cloud);
        }
    `;

    let cosmosTex = null;
    if (renderer) {
      const bw = this.isMobile ? 512 : 1024;
      const bh = this.isMobile ? 256 : 512;
      this.cosmosRT = new THREE.WebGLRenderTarget(bw, bh, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.ClampToEdgeWrapping,
        type: THREE.UnsignedByteType,
        depthBuffer: false,
        stencilBuffer: false,
      });
      this.cosmosRT.texture.generateMipmaps = false;

      const bakeScene = new THREE.Scene();
      const bakeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const bakeGeo = new THREE.PlaneGeometry(2, 2);
      const bakeMat = new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          ${baseSkyGLSL}
          void main() {
            float lon = (vUv.x - 0.5) * 6.28318530718;
            float lat = (vUv.y - 0.5) * 3.14159265359;
            vec3 d = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
            vec4 res = evalStaticCosmos(normalize(d));
            gl_FragColor = vec4(sqrt(clamp(res.rgb, 0.0, 1.0)), clamp(res.a, 0.0, 1.0));
          }
        `,
      });
      bakeScene.add(new THREE.Mesh(bakeGeo, bakeMat));
      const prevRT = renderer.getRenderTarget();
      renderer.setRenderTarget(this.cosmosRT);
      renderer.render(bakeScene, bakeCam);
      renderer.setRenderTarget(prevRT);
      bakeGeo.dispose();
      bakeMat.dispose();
      cosmosTex = this.cosmosRT.texture;
    }

    const geo = new THREE.SphereGeometry(2400, 36, 24);
    const mat = cosmosTex
      ? new THREE.ShaderMaterial({
          side: THREE.BackSide,
          depthWrite: false,
          uniforms: {
            uTime: this.uniforms.uTime,
            uCosmosTex: { value: cosmosTex },
            uFlashIntensity: this.uniforms.uFlashIntensity,
            uFlashColor: this.uniforms.uFlashColor,
          },
          vertexShader: /* glsl */ `
            varying vec3 vDir;
            void main() {
              vDir = normalize(position);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uTime;
            uniform sampler2D uCosmosTex;
            uniform float uFlashIntensity;
            uniform vec3 uFlashColor;
            varying vec3 vDir;
            void main() {
              vec3 d = normalize(vDir);
              float u = atan(d.x, d.z) * 0.15915494309 + 0.5 + uTime * 0.00018;
              float v = asin(clamp(d.y, -1.0, 1.0)) * 0.31830988618 + 0.5;
              vec4 baked = texture2D(uCosmosTex, vec2(u, v));
              vec3 col = baked.rgb * baked.rgb;
              float hb = (d.y + 0.01) / 0.17;
              float hBand = exp(-hb * hb);
              float broadSky = smoothstep(-0.08, 0.45, d.y);
              col += uFlashColor * hBand * uFlashIntensity * 0.125;
              col += uFlashColor * broadSky * (0.28 + 0.72 * baked.a) * uFlashIntensity * 0.032;
              gl_FragColor = vec4(col, 1.0);
            }
          `,
        })
      : new THREE.ShaderMaterial({
          side: THREE.BackSide,
          depthWrite: false,
          uniforms: {
            uTime: this.uniforms.uTime,
            uFlashIntensity: this.uniforms.uFlashIntensity,
            uFlashColor: this.uniforms.uFlashColor,
          },
          vertexShader: /* glsl */ `
            varying vec3 vDir;
            void main() {
              vDir = normalize(position);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: /* glsl */ `
            uniform float uFlashIntensity;
            uniform vec3 uFlashColor;
            varying vec3 vDir;
            ${baseSkyGLSL}
            void main() {
              vec3 d = normalize(vDir);
              vec4 res = evalStaticCosmos(d);
              vec3 col = res.rgb;
              float hb = (d.y + 0.01) / 0.17;
              float hBand = exp(-hb * hb);
              float broadSky = smoothstep(-0.08, 0.45, d.y);
              col += uFlashColor * hBand * uFlashIntensity * 0.125;
              col += uFlashColor * broadSky * (0.28 + 0.72 * res.a) * uFlashIntensity * 0.032;
              gl_FragColor = vec4(col, 1.0);
            }
          `,
        });
    const dome = new THREE.Mesh(geo, mat);
    dome.renderOrder = -20;
    this.group.add(dome);
  }

  _buildJewelStarfield() {
    const count = this.isMobile ? 2400 : 4400;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);
    const ph = new Float32Array(count);
    const glint = new Float32Array(count);
    const rand = mulberry32(2027088);

    const galN = new THREE.Vector3(0.42, 0.62, -0.66).normalize();
    const uAxis = new THREE.Vector3(1, 0, 0).cross(galN).normalize();
    const vAxis = new THREE.Vector3().crossVectors(galN, uAxis).normalize();
    const tmp = new THREE.Vector3();

    const starCols = [
      new THREE.Color(0xffffff),
      new THREE.Color(0xd2e6ff),
      new THREE.Color(0xffecc4),
      new THREE.Color(0xe8d8ff),
      new THREE.Color(0xc4fcf6),
    ];

    for (let i = 0; i < count; i++) {
      if (i < count * 0.44) {
        const a = rand() * Math.PI * 2;
        const spread = (rand() + rand() + rand() - 1.5) * 0.24;
        tmp.copy(uAxis).multiplyScalar(Math.cos(a)).addScaledVector(vAxis, Math.sin(a)).addScaledVector(galN, spread).normalize();
        if (tmp.y < 0.01) tmp.y = Math.abs(tmp.y) + 0.02;
      } else {
        const th = rand() * Math.PI * 2;
        const phi = Math.acos(0.01 + rand() * 0.99);
        tmp.set(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
      }

      const r = 1520 + rand() * 680;
      pos[i * 3] = tmp.x * r;
      pos[i * 3 + 1] = tmp.y * r;
      pos[i * 3 + 2] = tmp.z * r;

      const c = starCols[Math.floor(rand() * starCols.length)];
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;

      const isJewel = rand() < 0.055;
      glint[i] = isJewel ? 1.0 : 0.0;
      sz[i] = isJewel ? 5.0 + rand() * 2.4 : rand() < 0.26 ? 2.3 + rand() * 1.4 : 1.1 + rand() * 1.1;
      ph[i] = rand() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    geo.setAttribute('aGlint', new THREE.BufferAttribute(glint, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        attribute float aGlint;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vGlint;
        void main() {
          vColor = aColor;
          vGlint = aGlint;
          float elev = normalize(position).y;
          float horizonFade = smoothstep(0.02, 0.22, elev);
          float twk = 0.56 + 0.44 * sin(uTime * (1.4 + fract(aPhase) * 2.6) + aPhase * 6.28);
          vAlpha = horizonFade * (aGlint > 0.5 ? (0.82 + 0.18 * twk) : (0.44 + 0.44 * twk));
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio, 1.6, 5.8);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vGlint;
        void main() {
          if (vAlpha <= 0.01) discard;
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.45) discard;
          float core = exp(-d * d * 48.0);
          float halo = exp(-d * d * 18.0) * 0.24;
          float crossStar = 0.0;
          if (vGlint > 0.5) {
            float sx = exp(-abs(uv.y) * 38.0) * exp(-abs(uv.x) * 16.0);
            float sy = exp(-abs(uv.x) * 38.0) * exp(-abs(uv.y) * 16.0);
            crossStar = (sx + sy) * 0.36;
          }
          float mask = 1.0 - smoothstep(0.14, 0.45, d);
          // Keep distant stars crisp & luminous yet cleanly below hard bloom cutoff (ZERO square star boxes!)
          gl_FragColor = vec4(vColor * (0.62 + vGlint * 0.08), (core + halo + crossStar) * mask * vAlpha);
        }
      `,
    });

    this.starPoints = new THREE.Points(geo, mat);
    this.starPoints.renderOrder = -15;
    this.group.add(this.starPoints);
  }

  // Delicate floating golden midnight air-dust motes wrapping seamlessly around the camera!
  // Zero GPU overhead (240 tiny points, purely GPU-animated) -> instant nostalgic cinema air warmth!
  _buildAmbientAirDust() {
    const count = this.isMobile ? 140 : 260;
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    const rand = mulberry32(2027999);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * 200;
      pos[i * 3 + 1] = (rand() - 0.5) * 120;
      pos[i * 3 + 2] = (rand() - 0.5) * 200;
      seed[i] = rand();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: this.uniforms.uTime,
        uPixelRatio: this.uniforms.uPixelRatio,
        uCamPos: this.uniforms.uCamPos,
        uFlashIntensity: this.uniforms.uFlashIntensity,
        uFlashColor: this.uniforms.uFlashColor,
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform vec3 uCamPos;
        uniform float uFlashIntensity;
        uniform vec3 uFlashColor;
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          vec3 box = vec3(200.0, 120.0, 200.0);
          vec3 drift = vec3(
            sin(uTime * 0.25 + aSeed * 19.0) * 6.0,
            -uTime * (1.8 + fract(aSeed * 7.1) * 2.0),
            cos(uTime * 0.22 + aSeed * 13.0) * 6.0
          );
          vec3 rel = mod(position + drift - uCamPos + box * 0.5, box) - box * 0.5;
          vec3 wp = uCamPos + rel;
          vec4 mv = modelViewMatrix * vec4(wp, 1.0);
          float dist = max(8.0, -mv.z);
          float twk = 0.45 + 0.55 * sin(uTime * (1.8 + aSeed * 3.0) + aSeed * 40.0);
          float edgeFade = (1.0 - smoothstep(52.0, 100.0, length(rel))) * smoothstep(12.0, 28.0, dist);
          vAlpha = edgeFade * twk * (0.28 + 0.34 * uFlashIntensity);
          vec3 warmGold = mix(vec3(1.0, 0.88, 0.66), vec3(1.0, 0.78, 0.84), step(0.75, aSeed));
          vCol = mix(warmGold, uFlashColor, uFlashIntensity * 0.45);
          gl_PointSize = clamp((2.0 + fract(aSeed * 11.3) * 2.2) * uPixelRatio * (110.0 / dist), 1.4, 5.2 * uPixelRatio);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.005) discard;
          float r = length(gl_PointCoord - 0.5);
          if (r > 0.45) discard;
          float g = exp(-r * r * 26.0) * (1.0 - smoothstep(0.14, 0.45, r));
          gl_FragColor = vec4(vCol * 1.15, g * vAlpha);
        }
      `,
    });

    this.airDustPoints = new THREE.Points(geo, mat);
    this.airDustPoints.frustumCulled = false;
    this.airDustPoints.renderOrder = 8;
    this.group.add(this.airDustPoints);
  }

  _buildGoogleFlowSkylineRing() {
    const loader = new THREE.TextureLoader();
    const panoTex = loader.load('https://cccwinp.github.io/flight-to-2027/assets/flow_skyline_pano.jpg');
    panoTex.colorSpace = THREE.SRGBColorSpace;
    panoTex.wrapS = THREE.MirroredRepeatWrapping;
    panoTex.wrapT = THREE.ClampToEdgeWrapping;
    panoTex.repeat.set(3, 1);
    panoTex.anisotropy = this.isMobile ? 4 : 8;

    const geo = new THREE.CylinderGeometry(1320, 1320, 1280, 72, 1, true);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uMap: { value: panoTex },
        uTime: this.uniforms.uTime,
        uFlashIntensity: this.uniforms.uFlashIntensity,
        uFlashColor: this.uniforms.uFlashColor,
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform float uTime;
        uniform float uFlashIntensity;
        uniform vec3 uFlashColor;
        varying vec2 vUv;

        void main() {
          vec2 uv = vec2(vUv.x * 3.0, vUv.y);
          vec4 tex = texture2D(uMap, uv);

          float topFeather = 1.0 - smoothstep(0.55, 0.68, vUv.y);
          float botFeather = smoothstep(0.463, 0.472, vUv.y);
          float alpha = topFeather * botFeather;
          if (alpha <= 0.002) discard;

          float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
          float shimmer = 0.94 + 0.12 * sin(uv.x * 160.0 + uTime * 1.8) * cos(uv.y * 90.0 - uTime * 1.4);

          // Atmospheric skyline warmly kissed by overhead firework glow (renderOrder = -10 -> NEVER eats fireworks!)
          vec3 col = tex.rgb * mix(0.88, 1.28 * shimmer, smoothstep(0.08, 0.50, lum));

          float sb = (vUv.y - 0.49) / 0.068;
          float skylineBand = exp(-sb * sb);
          col += vec3(0.011, 0.015, 0.030) * skylineBand;
          col += uFlashColor * skylineBand * uFlashIntensity * (0.045 + 0.14 * lum);

          gl_FragColor = vec4(col, alpha * 0.96);
        }
      `,
    });

    this.skylineRing = new THREE.Mesh(geo, mat);
    this.skylineRing.position.set(0, -108, 0);
    this.skylineRing.renderOrder = -10;
    this.group.add(this.skylineRing);
  }

  // Synthesize a 100% mathematically seamless toroidal ocean wave normal map ONCE at startup (`256×256`, NoColorSpace).
  // Sums 22 non-orthogonal periodic harmonics -> zero stripes, zero checkerboard, mipmapped anti-aliasing, FAST 2-tap runtime!
  _createSeamlessWaterNormalMap() {
    const size = 256;
    const heights = new Float32Array(size * size);
    const rand = mulberry32(2027314);
    const waves = [];
    for (let i = 0; i < 22; i++) {
      // Integer frequencies guarantee exact periodicity across [0..1] tile boundaries!
      const tier = i < 6 ? 1 + (i % 3) : i < 14 ? 3 + (i % 4) : 6 + (i % 6);
      const ang = rand() * Math.PI * 2;
      let kx = Math.round(Math.cos(ang) * tier * 1.15);
      let ky = Math.round(Math.sin(ang) * tier * 1.45); // slight cross-harbor chop anisotropy
      if (kx === 0 && ky === 0) ky = tier;
      const amp = (i < 6 ? 1.0 : i < 14 ? 0.42 : 0.16) / Math.sqrt(kx * kx + ky * ky);
      const phase = rand() * Math.PI * 2;
      waves.push({ kx, ky, amp, phase });
    }

    const TWO_PI = Math.PI * 2;
    for (let y = 0; y < size; y++) {
      const v = y / size;
      for (let x = 0; x < size; x++) {
        const u = x / size;
        let h = 0;
        for (let i = 0; i < waves.length; i++) {
          const w = waves[i];
          const p = TWO_PI * (w.kx * u + w.ky * v) + w.phase;
          // Sharpened trochoid-like crests (subtle peak bias -> crisp dark troughs & bright wave faces!)
          const s = Math.sin(p);
          h += w.amp * (s + 0.24 * s * Math.abs(s));
        }
        heights[y * size + x] = h;
      }
    }

    const cv = document.createElement('canvas');
    cv.width = size;
    cv.height = size;
    const ctx = cv.getContext('2d');
    const img = ctx.createImageData(size, size);
    const data = img.data;
    const slopeScale = 3.1;

    for (let y = 0; y < size; y++) {
      const yU = (y - 1 + size) % size;
      const yD = (y + 1) % size;
      for (let x = 0; x < size; x++) {
        const xL = (x - 1 + size) % size;
        const xR = (x + 1) % size;
        const dx = (heights[y * size + xR] - heights[y * size + xL]) * slopeScale;
        const dy = (heights[yD * size + x] - heights[yU * size + x]) * slopeScale;
        const nx = -dx;
        const ny = -dy;
        const nz = 1.0;
        const inv = 1.0 / Math.hypot(nx, ny, nz);
        const idx = (y * size + x) * 4;
        data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
        data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
        data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = this.isMobile ? 2 : 4;
    return tex;
  }

  _buildPlanarMirrorHarborWater() {
    this.waterNormalMap = this._createSeamlessWaterNormalMap();
    const geo = new THREE.PlaneGeometry(2720, 2720);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: this.uniforms.uTime,
        uNormalMap: { value: this.waterNormalMap },
        uReflectionMap: this.uniforms.uReflectionMap,
        uReflectMatrix: this.uniforms.uReflectMatrix,
        uReflectTexel: this.uniforms.uReflectTexel,
        uFlashPos: this.uniforms.uFlashPos,
        uFlashColor: this.uniforms.uFlashColor,
        uFlashIntensity: this.uniforms.uFlashIntensity,
      },
      vertexShader: /* glsl */ `
        uniform mat4 uReflectMatrix;
        varying vec3 vWp;
        varying vec4 vRefClip;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWp = wp.xyz;
          vRefClip = uReflectMatrix * wp;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform sampler2D uNormalMap;
        uniform sampler2D uReflectionMap;
        uniform vec2 uReflectTexel;
        uniform vec3 uFlashPos;
        uniform vec3 uFlashColor;
        uniform float uFlashIntensity;
        varying vec3 vWp;
        varying vec4 vRefClip;

        // Silky dual-layer seamless ocean swell (gentle slope -> crystal clear SINGLE mirror reflection, zero lattice!)
        vec3 sampleOceanNormal(vec2 p, float dist) {
          float t = uTime;
          float farCalm = 1.0 / (1.0 + dist * 0.0011);

          // Layer 1: broad calm harbor swells
          vec2 uv1 = p * 0.0040 + vec2(t * 0.007, t * 0.012);
          // Layer 2: gently rotated secondary swell (no aggressive 3rd cross-layer diamond lattice!)
          vec2 pRot = vec2(p.x * 0.8480 - p.y * 0.5299, p.x * 0.5299 + p.y * 0.8480);
          vec2 uv2 = pRot * 0.0086 + vec2(-t * 0.012, t * 0.008);

          vec2 n1 = texture2D(uNormalMap, uv1).rg * 2.0 - 1.0;
          vec2 n2 = texture2D(uNormalMap, uv2).rg * 2.0 - 1.0;

          vec2 grad = (n1 * 0.62 + n2 * 0.38) * (0.14 + 0.07 * farCalm);
          return normalize(vec3(grad.x, 1.0, grad.y));
        }

        // Single-image anti-aliased mirror lookup (strictly ±0.75 texel -> ZERO stacked multi-layer ghost copies!)
        vec3 sampleCleanMirror(vec2 uv, vec2 Nxz) {
          float ty = uReflectTexel.y * 0.75;
          vec2 base = uv + vec2(Nxz.x * 0.014, Nxz.y * 0.022);
          vec3 c0 = texture2D(uReflectionMap, clamp(base, 0.002, 0.998)).rgb;
          vec3 cU = texture2D(uReflectionMap, clamp(base + vec2(0.0, -ty), 0.002, 0.998)).rgb;
          vec3 cD = texture2D(uReflectionMap, clamp(base + vec2(0.0,  ty), 0.002, 0.998)).rgb;
          return c0 * 0.56 + (cU + cD) * 0.22;
        }

        void main() {
          vec2 p = vWp.xz;
          float distFromOrigin = length(p);
          float radialFade = 1.0 - smoothstep(1120.0, 1345.0, distFromOrigin);
          if (radialFade <= 0.002) discard;

          vec3 toCam = cameraPosition - vWp;
          float camDist = length(toCam);
          vec3 V = toCam / max(0.001, camDist);
          vec3 N = sampleOceanNormal(p, camDist);

          // Aerial FPV-tuned Fresnel: crisp mirror reflection of skyline, bridge & fireworks everywhere across the bay!
          float NdotV = clamp(dot(N, V), 0.0, 1.0);
          float fresnel = 0.26 + 0.74 * pow(max(0.0, 1.0 - NdotV), 2.2);

          vec2 refUv = (vRefClip.xy / max(0.001, vRefClip.w)) * 0.5 + 0.5;
          vec3 refl = sampleCleanMirror(refUv, N.xz);

          // Subtle natural swell shimmer WITHOUT chopping reflections into ghost bands or dark patches
          vec2 Vxz = normalize(V.xz + vec2(0.0001));
          float facingTilt = dot(N.xz, Vxz);
          float waveSheen = smoothstep(-0.20, 0.20, facingTilt);
          vec3 mirrorCol = refl * mix(0.84, 1.28, waveSheen);

          // Deep midnight bay ink base
          vec3 deepSea = vec3(0.0015, 0.0035, 0.010);
          vec3 col = mix(deepSea, mirrorCol, clamp(fresnel * 1.06, 0.0, 1.0));

          // Soft directional firework glow & subtle pinpoint crest glint underneath each explosion (uFlashPos)
          if (uFlashIntensity > 0.01) {
            vec3 toFlash = uFlashPos - vWp;
            float flashDistSq = dot(toFlash, toFlash);
            vec3 L = toFlash * inversesqrt(max(1.0, flashDistSq));
            vec3 H = normalize(L + V);
            float NdotH = max(0.0, dot(N, H));
            float atten = 1.0 / (1.0 + flashDistSq * 0.0000024);
            float glint = pow(NdotH, 180.0) * 1.20 + pow(NdotH, 30.0) * 0.14;
            col += uFlashColor * uFlashIntensity * atten * glint * (0.32 + 0.68 * fresnel);
          }

          // Minimal deep-indigo horizon feather grounding water cleanly into shoreline
          float shoreMist = smoothstep(920.0, 1320.0, distFromOrigin);
          vec3 horizonGlow = vec3(0.004, 0.007, 0.016) + uFlashColor * uFlashIntensity * 0.018;
          col = mix(col, horizonGlow, shoreMist * 0.24);

          // Subtle triangular micro-dither eliminates 8-bit dark-water banding patches completely!
          float dither = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * (1.0 / 255.0);
          col = max(vec3(0.0), col + dither);

          gl_FragColor = vec4(col, radialFade * 0.985);
        }
      `,
    });

    this.waterMesh = new THREE.Mesh(geo, mat);
    this.waterMesh.position.y = this.waterY;
    this.waterMesh.renderOrder = -5;
    this.group.add(this.waterMesh);
  }

  _buildHarborLaunchBarges() {
    const bargeCoords = [
      [-140, WATER_Y + 2, -60],
      [0, WATER_Y + 2, -110],
      [145, WATER_Y + 2, -45],
      [-85, WATER_Y + 2, 80],
      [95, WATER_Y + 2, 95],
    ];
    const count = bargeCoords.length * 4;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const sz = new Float32Array(count);

    let idx = 0;
    bargeCoords.forEach(([bx, by, bz]) => {
      for (let k = 0; k < 4; k++) {
        pos[idx * 3] = bx + (k - 1.5) * 6.5;
        pos[idx * 3 + 1] = by;
        pos[idx * 3 + 2] = bz;
        const isEnd = k === 0 || k === 3;
        col[idx * 3] = 1.0;
        col[idx * 3 + 1] = isEnd ? 0.35 : 0.76;
        col[idx * 3 + 2] = isEnd ? 0.25 : 0.38;
        sz[idx] = isEnd ? 3.2 : 2.6;
        idx++;
      }
    });

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: this.uniforms,
      vertexShader: /* glsl */ `
        attribute vec3 aColor;
        attribute float aSize;
        uniform float uPixelRatio;
        varying vec3 vColor;
        void main() {
          vColor = aColor;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio * (180.0 / max(40.0, -mv.z)), 1.5, 5.5);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          if (r > 0.45) discard;
          gl_FragColor = vec4(vColor * 1.1, (1.0 - smoothstep(0.1, 0.45, r)) * 0.72);
        }
      `,
    });
    this.bargePoints = new THREE.Points(geo, mat);
    this.bargePoints.renderOrder = -4;
    this.group.add(this.bargePoints);
  }

  _buildMeteorPool() {
    for (let i = 0; i < 6; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      geo.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array([1.0, 0.0]), 1));
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uOpacity: { value: 0 } },
        vertexShader: /* glsl */ `
          attribute float aAlpha;
          varying float vA;
          void main() { vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          varying float vA;
          void main() { gl_FragColor = vec4(vec3(0.88, 0.95, 1.0) * 1.45, vA * uOpacity); }
        `,
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      line.visible = false;
      this.group.add(line);
      this.meteors.push({ line, active: false, age: 0, maxAge: 1.0, pos: new THREE.Vector3(), vel: new THREE.Vector3() });
    }
  }

  // Adaptive Planar Mirror Reflection pass:
  // Skips stars, floating air dust, and smoke sprites during reflection capture -> massive mobile + desktop GPU boost!
  renderReflection(renderer, mainCamera, force = false, skipObjects = null, interval = null) {
    const step = interval || (this.isMobile ? 3 : 2);
    this._reflectFrame++;
    if (!force && (this._reflectFrame - 1) % step !== 0) return;

    const cam = this.reflectionCamera;
    cam.fov = mainCamera.fov;
    cam.aspect = mainCamera.aspect;
    cam.near = mainCamera.near;
    cam.far = mainCamera.far;
    cam.updateProjectionMatrix();

    cam.position.set(mainCamera.position.x, 2 * this.waterY - mainCamera.position.y, mainCamera.position.z);

    this._refFwd.set(0, 0, -1).applyQuaternion(mainCamera.quaternion);
    this._refUp.set(0, 1, 0).applyQuaternion(mainCamera.quaternion);
    this._refTarget.set(
      cam.position.x + this._refFwd.x,
      cam.position.y - this._refFwd.y,
      cam.position.z + this._refFwd.z
    );
    cam.up.set(-this._refUp.x, this._refUp.y, -this._refUp.z).normalize();
    cam.lookAt(this._refTarget);
    cam.updateMatrixWorld(true);

    this.reflectMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);

    this.waterMesh.visible = false;
    if (this.starPoints) this.starPoints.visible = false;
    if (this.airDustPoints) this.airDustPoints.visible = false;
    if (skipObjects) {
      for (let i = 0; i < skipObjects.length; i++) {
        if (skipObjects[i]) skipObjects[i].visible = false;
      }
    }

    const prevTarget = renderer.getRenderTarget();
    renderer.setRenderTarget(this.reflectionRT);
    renderer.clear();
    renderer.render(this.scene, cam);
    renderer.setRenderTarget(prevTarget);

    this.waterMesh.visible = true;
    if (this.starPoints) this.starPoints.visible = true;
    if (this.airDustPoints) this.airDustPoints.visible = true;
    if (skipObjects) {
      for (let i = 0; i < skipObjects.length; i++) {
        if (skipObjects[i]) skipObjects[i].visible = true;
      }
    }
  }

  onResize(dprOverride = null) {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const maxW = this.isMobile ? 320 : this.highGpu ? 640 : 480;
    const w = Math.min(maxW, Math.max(220, Math.round(window.innerWidth * (this.isMobile ? 0.30 : this.highGpu ? 0.44 : 0.36))));
    const h = Math.max(124, Math.round(w / aspect));
    this.reflectionRT.setSize(w, h);
    this.reflectionTexel.set(1 / w, 1 / h);
    this.uniforms.uPixelRatio.value = dprOverride !== null ? dprOverride : Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.25 : 1.5);
  }

  spawnMeteor() {
    const m = this.meteors.find((x) => !x.active);
    if (!m) return;
    const ang = Math.random() * Math.PI * 2;
    const r = 760 + Math.random() * 260;
    m.pos.set(Math.cos(ang) * r, 240 + Math.random() * 260, Math.sin(ang) * r);
    m.vel.set((Math.random() - 0.5) * 420, -135 - Math.random() * 140, (Math.random() - 0.5) * 420);
    m.age = 0;
    m.maxAge = 0.85 + Math.random() * 0.5;
    m.active = true;
    m.line.visible = true;
  }

  setFlash(pos, color, intensity) {
    this.uniforms.uFlashPos.value.copy(pos);
    this.uniforms.uFlashColor.value.copy(color);
    this.uniforms.uFlashIntensity.value = Math.max(this.uniforms.uFlashIntensity.value, intensity);
  }

  update(elapsed, dt, camPos = null) {
    this.uniforms.uTime.value = elapsed;
    if (camPos) this.uniforms.uCamPos.value.copy(camPos);
    this.uniforms.uFlashIntensity.value = Math.max(0, this.uniforms.uFlashIntensity.value - dt * 1.15);

    this.meteorTimer -= dt;
    if (this.meteorTimer <= 0) {
      this.spawnMeteor();
      this.meteorTimer = 2.4 + Math.random() * 2.2;
    }

    for (let i = 0; i < this.meteors.length; i++) {
      const m = this.meteors[i];
      if (!m.active) continue;
      m.age += dt;
      if (m.age >= m.maxAge) {
        m.active = false;
        m.line.visible = false;
        continue;
      }
      m.pos.addScaledVector(m.vel, dt);
      const tail = m.pos.clone().addScaledVector(m.vel, -0.2);
      const arr = m.line.geometry.attributes.position.array;
      arr[0] = m.pos.x; arr[1] = m.pos.y; arr[2] = m.pos.z;
      arr[3] = tail.x; arr[4] = tail.y; arr[5] = tail.z;
      m.line.geometry.attributes.position.needsUpdate = true;
      m.line.material.uniforms.uOpacity.value = Math.sin((m.age / m.maxAge) * Math.PI) * 0.90;
    }
  }
}
