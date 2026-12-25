// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Project: 2027 跨年烟火大会 (flight-to-2027)
// Author: 吮指原味小p (cccwinp) — https://v.douyin.com/0xs1NcfouF0/
// Repo: https://github.com/cccwinp/flight-to-2027
// Non-commercial use only. Keep author attribution & LICENSE notice intact.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { PhotorealPyroEngine } from './pyroEngine.js';
import { NightSkyHorizon } from './skyHorizon.js';
import { FPVDroneDirector } from './fpvFlight.js';
import { CinemaPhotoMontage } from './photoMontage.js';
import { MusicBeatEngine } from './audio.js';
import { HandGestureController } from './gestures.js';

const SUBTITLES = [
  { t: 0.0, cn: '跨年的烟火', en: "New Year's fireworks" },
  { t: 4.2, cn: '绽放天空', en: 'Blooming in the sky' },
  { t: 8.0, cn: '我想起我们 最快乐时的笑容', en: 'I think of us, the smile of the happiest moment' },
  { t: 15.7, cn: '我曾经走过多遥远的路', en: 'What a long way to go' },
  { t: 19.5, cn: '跨越过多少海洋去看你', en: 'How many oceans have I crossed to see you?' },
  { t: 22.3, cn: '孤单的黑夜途中', en: 'On the way to the lonely night' },
  { t: 25.2, cn: '2027 · 只要想着你 我就不会惶恐', en: "2027 · Just think of you, I won't panic" },
  { t: 31.4, cn: '王玉婷我爱你', en: 'I love you, Wang Yuting' },
];

class FPVFireworksApp {
  constructor() {
    this.stage = document.getElementById('stage');
    this.isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);
    this.elapsed = 0;
    this.spaceHeld = false;
    this.shiftHeld = false;
    this.lastSubIdx = -1;
    this.particleScale = 1.0;
    this._wandRay = new THREE.Raycaster();
    this._wandNdc = new THREE.Vector2();
    this._wandPos = new THREE.Vector3();
    this._wandVel = new THREE.Vector3();
    this._wandSpPos = new THREE.Vector3();
    this._wandInward = new THREE.Vector3();
    this._wandPrev = null;
    this._wasPointing = false;
    this._avgFrameMs = 16.7;
    this._reflectInterval = this.isMobile ? 3 : 2;
    this._perfTier = 1; // 1 = FULL CINEMA | 2 = Balanced (auto on <34fps) | 3 = Smooth Rescue (auto on <22fps / software GPU)
    this._lowFpsSec = 0;
    this._highFpsSec = 0;

    this._initRenderer();
    this._initScene();
    this._initUI();
    this._initInputs();
    this._exposeDebug();

    this.director.seedOpeningVolley();
    this._tryStartMusic(false);

    this._clock = new THREE.Clock();
    this._animate();
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // EffectComposer renders offscreen; disabling default MSAA saves VRAM & boosts FPS!
      powerPreference: 'high-performance',
    });
    const maxDpr = this._computeSafeDpr();
    this._curDpr = maxDpr;
    this.renderer.setPixelRatio(maxDpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.stage.appendChild(this.renderer.domElement);

    // Detect pure software WebGL renderers (SwiftShader/llvmpipe) & integrated GPUs (Intel Iris Xe / UHD / Vega)
    this._gpuName = 'unknown';
    this._isIntegratedGpu = this.isMobile;
    try {
      const gl = this.renderer.getContext();
      const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) this._gpuName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || 'unknown');
      if (/intel|uhd|iris|hd graphics|vega|swiftshader|llvmpipe|mesa/i.test(this._gpuName)) {
        this._isIntegratedGpu = true;
      }
      if (/swiftshader|llvmpipe|software/i.test(this._gpuName)) {
        this._perfTier = 3;
        document.body.classList.add('perf-tier-3');
      }
    } catch {}
    this._curDpr = this._computeSafeDpr();
    this.renderer.setPixelRatio(this._curDpr);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x010207);

    this.camera = new THREE.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.4, 3400);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Keep crisp full-DPR scene buffer; run soft Gaussian bloom consistently at CSS viewport resolution
    // (fixes 2.25× oversized initial bloom pass on 1.5x HiDPI Chrome — identical silky glow, ZERO blocky mips!)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.38,
      0.72,
      0.60
    );
    // Wide silky knee (`0.32`) removes hard luminosity cutoff flicker.
    if (this.bloomPass.highPassUniforms && this.bloomPass.highPassUniforms.smoothWidth) {
      this.bloomPass.highPassUniforms.smoothWidth.value = 0.32;
    }
    // Fix Three.js UnrealBloomPass's truncated box-like blur kernel: default sigma = kernelRadius
    // leaves 0.80 weight at the kernel edge (±2 half-res texels = visible 10-14px square halos on
    // isolated fading embers!). Replace with true tapering Gaussian weights (< 0.045 at edge ->
    // < 0.2% corner energy) so every bloom halo is perfectly circular & silky at all brightness levels.
    const bloomKernelRadii = [3, 5, 7, 9, 11];
    this.bloomPass.separableBlurMaterials.forEach((mat, idx) => {
      const k = bloomKernelRadii[idx] || 5;
      const sigma = Math.max(0.85, (k - 0.5) * 0.36);
      const coeffs = [];
      for (let i = 0; i < k; i++) {
        const g = Math.exp((-0.5 * i * i) / (sigma * sigma));
        const taper = Math.cos((i / k) * Math.PI * 0.5);
        coeffs.push(g * taper);
      }
      mat.uniforms.gaussianCoefficients.value = coeffs;
    });
    this.composer.addPass(this.bloomPass);
    this.bloomPass.setSize(window.innerWidth, window.innerHeight);
    this.composer.addPass(new OutputPass());
  }

  // Universal pixel-budget DPR cap: keeps 720p/1080p razor sharp while protecting 2K/4K/HiDPI Chrome & iGPUs
  // from rendering 4M–8M pixels per frame!
  // Full-quality default DPR (`1.5` desktop / `1.25` mobile); only eases down silently when a real device drops FPS!
  _computeSafeDpr() {
    const native = window.devicePixelRatio || 1;
    const hardCap = this.isMobile ? 1.25 : 1.5;
    if (this._perfTier === 3) return Math.min(native, this.isMobile ? 0.85 : 0.90);
    if (this._perfTier === 2) return Math.min(native, this.isMobile ? 1.0 : 1.1);
    return Math.min(native, hardCap);
  }

  _applyPerfTier(tier) {
    if (this._perfTier === tier) return;
    this._perfTier = tier;
    document.body.classList.toggle('perf-tier-2', tier === 2);
    document.body.classList.toggle('perf-tier-3', tier === 3);
    if (this.renderer && this.composer && this.bloomPass) {
      this._curDpr = this._computeSafeDpr();
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.renderer.setPixelRatio(this._curDpr);
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(w, h);
    }
    if (this.horizon) {
      this.horizon.uniforms.uPixelRatio.value = this._curDpr;
    }
    if (this.pyro && this.pyro.sparkMat) {
      this.pyro.sparkMat.uniforms.uPixelRatio.value = this._curDpr;
      if (this.pyro.wandMat) this.pyro.wandMat.uniforms.uPixelRatio.value = this._curDpr;
    }
  }

  _initScene() {
    this.music = new MusicBeatEngine('https://cccwinp.github.io/flight-to-2027/assets/bgm.mp3');
    this.horizon = new NightSkyHorizon(this.scene, this.isMobile, this.renderer, !this._isIntegratedGpu);

    this.pyro = new PhotorealPyroEngine(
      this.scene,
      (pos, scale, type) => {
        if (!this.montage || !this.montage.active) {
          const dx = pos.x - this.camera.position.x;
          const pan = THREE.MathUtils.clamp(dx / 85, -0.85, 0.85);
          this.music.playFireworkBoom(scale, pan, type);
        }
        const dist = pos.distanceTo(this.camera.position);
        if (!this.montage || !this.montage.active) {
          if (dist < 145 || type === 'shakuCrackle') {
            const proximity = type === 'shakuCrackle' ? 1.0 : 1 - dist / 145;
            this.director.addShake(proximity * (type === 'flyThroughCrown' || type === 'shakuCrackle' ? 0.78 : 0.42));
          }
        }
      },
      (pos, col, intensity) => this.horizon.setFlash(pos, col, intensity),
      (pos, isHero) => {
        if (!this.montage || !this.montage.active) {
          const dx = pos.x - this.camera.position.x;
          const pan = THREE.MathUtils.clamp(dx / 85, -0.85, 0.85);
          this.music.playRocketLaunch(pan, isHero);
        }
      },
      this.isMobile
    );

    this.montage = new CinemaPhotoMontage();

    this.director = new FPVDroneDirector(this.camera, this.pyro, (strength) => {
      if (this.el && this.el.beatPulse) {
        this.el.beatPulse.style.opacity = String(Math.min(0.36, 0.20 * strength));
        clearTimeout(this._beatFlashTimer);
        this._beatFlashTimer = setTimeout(() => {
          this.el.beatPulse.style.opacity = '0';
        }, 120);
      }
    });
    this.director.jumpTo(0);

    this.gestures = new HandGestureController({
      videoEl: document.getElementById('gesture-video'),
      canvasEl: document.getElementById('gesture-canvas'),
      preferCpuWorker: () => this._isIntegratedGpu,
      onStatus: (msg) => this._showStatus(msg),
      onGestureEvent: (type, coords) => {
        this._tryStartMusic(true);
        if (type === 'pinch') {
          this.director.fireRapidBurst(coords.x, coords.y);
          this._showStatus('捏合连射');
        } else if (type === 'fistRelease') {
          this.director.fireWaterfrontWave();
          this._showStatus('跨海齐射');
        }
      },
    });
  }

  _initUI() {
    this.el = {
      subCn: document.getElementById('sub-cn'),
      subEn: document.getElementById('sub-en'),
      beatPulse: document.getElementById('beat-pulse'),
      musicPrompt: document.getElementById('music-prompt'),
      btnMode: document.getElementById('btn-mode'),
      btnSalvo: document.getElementById('btn-salvo'),
      btn2027: document.getElementById('btn-2027'),
      btnPhotos: document.getElementById('btn-photos'),
      inpPhotos: document.getElementById('inp-photos'),
      btnGesture: document.getElementById('btn-gesture'),
      btnMute: document.getElementById('btn-mute'),
      btnPure: document.getElementById('btn-pure'),
      btnPipPure: document.getElementById('btn-pip-pure'),
      btnRestore: document.getElementById('hud-restore'),
      gesturePip: document.getElementById('gesture-pip'),
      gestureBadge: document.getElementById('gesture-badge'),
      statusToast: document.getElementById('status-toast'),
    };

    this.el.musicPrompt.addEventListener('click', (e) => {
      e.stopPropagation();
      this._tryStartMusic(true);
    });

    this.el.btnMode.addEventListener('click', () => {
      const next = this.director.mode === 'auto' ? 'free' : 'auto';
      this.director.setMode(next);
      this.el.btnMode.classList.toggle('active', next === 'free');
      this.el.btnMode.textContent = next === 'free' ? '自由飞' : '巡航';
      this._showStatus(next === 'free' ? '已切到自由飞' : '已切回巡航');
    });

    this.el.btnSalvo.addEventListener('click', () => {
      this._tryStartMusic(true);
      this.director.fireWaterfrontWave();
      this._showStatus('跨海齐射');
    });

    this.el.btn2027.addEventListener('click', () => {
      this._tryStartMusic(true);
      this.director.launch2027Climax(0.86, true);
      this._showStatus('2027');
    });

    this.el.btnPhotos.addEventListener('click', () => this.el.inpPhotos.click());
    this.el.inpPhotos.addEventListener('change', async (e) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        await this.montage.replaceAllPhotos(files);
        this._showStatus(`已替换为 ${Math.min(24, files.length)} 张照片`);
      }
    });

    this.el.btnGesture.addEventListener('click', async () => {
      this._tryStartMusic(true);
      const ok = await this.gestures.toggle();
      this.el.btnGesture.classList.toggle('active', ok);
      this.el.gesturePip.classList.toggle('active', ok);
      document.body.classList.toggle('gesture-active', ok);
      if (!ok) {
        document.body.classList.remove('pure-pip-on');
        if (this.el.btnPipPure) this.el.btnPipPure.classList.remove('active');
      }
    });

    this.el.btnMute.addEventListener('click', async () => {
      if (!this.music.isPlaying) {
        await this._tryStartMusic(true);
        return;
      }
      this.music.setMuted(!this.music.muted);
      this._syncMuteUI();
    });

    const togglePure = () => document.body.classList.toggle('pure-mode');
    this.el.btnPure.addEventListener('click', togglePure);
    this.el.btnRestore.addEventListener('click', togglePure);

    if (this.el.btnPipPure) {
      this.el.btnPipPure.addEventListener('click', () => {
        if (!document.body.classList.contains('gesture-active')) return;
        const on = document.body.classList.toggle('pure-pip-on');
        this.el.btnPipPure.classList.toggle('active', on);
      });
    }
  }

  async _tryStartMusic(fromUserGesture = false) {
    if (this.music.isPlaying && !this.music.audioEl.paused) {
      this.el.musicPrompt.classList.add('hidden');
      this._syncMuteUI();
      return true;
    }
    const ok = await this.music.play();
    if (ok) {
      if (fromUserGesture && this.music.audioEl.currentTime < 0.35) {
        this.director.jumpTo(0);
        this.montage.reset();
      }
      this.el.musicPrompt.classList.add('hidden');
      this._syncMuteUI();
      if (fromUserGesture) this._showStatus('已开启音乐');
      return true;
    } else {
      this.el.musicPrompt.classList.remove('hidden');
      this._syncMuteUI();
      return false;
    }
  }

  _syncMuteUI() {
    const on = this.music.isPlaying && !this.music.muted;
    this.el.btnMute.textContent = on ? '音乐' : '静音';
    this.el.btnMute.classList.toggle('active', on);
  }

  _showStatus(msg) {
    this.el.statusToast.textContent = msg;
    this.el.statusToast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      this.el.statusToast.classList.remove('show');
    }, 2800);
  }

  _initInputs() {
    const dom = this.renderer.domElement;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let dragMoved = 0;

    window.addEventListener('pointermove', (e) => {
      if (dragging) {
        const dx = (e.clientX - lastX) / window.innerWidth;
        const dy = (e.clientY - lastY) / window.innerHeight;
        dragMoved += Math.hypot(e.clientX - lastX, e.clientY - lastY);
        lastX = e.clientX;
        lastY = e.clientY;
        this.director.addLookAroundDelta(dx, dy);
        return;
      }
      if (this.gestures.active && this.gestures.state.detected) return;
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -((e.clientY / window.innerHeight) * 2 - 1);
      this.director.setSteer(nx * 0.78, ny * 0.62);
    });

    dom.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      dragMoved = 0;
      this._tryStartMusic(true);
    });

    window.addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      // Clean click launches a rising waterline firework to the cursor; dragging looks around / glances back!
      if (dragMoved < 8) {
        const nx = (e.clientX / window.innerWidth) * 2 - 1;
        const ny = -((e.clientY / window.innerHeight) * 2 - 1);
        this.director.fireAhead(nx, ny, false);
      }
    });

    dom.addEventListener('dblclick', () => {
      this.director.resetLookAround();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        this._tryStartMusic(true);
        this.spaceHeld = true;
      } else if (e.key === 'Shift') {
        this.shiftHeld = true;
      } else if (['w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        this.director.setKey(e.key, true);
      } else if (e.key === 'v' || e.key === 'V') {
        this.el.btnMode.click();
      } else if (e.key === '2') {
        this.el.btn2027.click();
      } else if (e.key === 'h' || e.key === 'H') {
        document.body.classList.toggle('pure-mode');
      } else if (e.key === 'p' || e.key === 'P') {
        if (document.body.classList.contains('pure-mode') && this.el.btnPipPure) {
          this.el.btnPipPure.click();
        }
      } else if (e.key === 'm' || e.key === 'M') {
        this.el.btnMute.click();
      } else if (e.key === 'g' || e.key === 'G') {
        this.el.btnGesture.click();
      } else if (e.key === 'f' || e.key === 'F') {
        this.el.btnSalvo.click();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') this.spaceHeld = false;
      if (e.key === 'Shift') this.shiftHeld = false;
      if (['w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(e.key)) {
        this.director.setKey(e.key, false);
      }
    });

    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this._curDpr = this._computeSafeDpr();
      this.renderer.setPixelRatio(this._curDpr);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(w, h);
      this.pyro.onResize(this._curDpr);
      this.horizon.onResize(this._curDpr);
    });
  }

  _exposeDebug() {
    window.__FPV_PYRO__ = {
      salvo: () => this.el.btnSalvo.click(),
      fire2027: () => this.el.btn2027.click(),
      toggleFree: () => this.el.btnMode.click(),
      jump: (t) => {
        this.music.seek(t);
        this.director.jumpTo(t);
        this.montage.reset();
        this._forceReflect = true;
      },
      focalInfo: () => this.montage.focalInfo,
      stats: () => ({
        loopTime: Math.round(this.director.loopTime * 100) / 100,
        gpu: this._gpuName,
        tier: this._perfTier,
        fps: Math.round(1000 / Math.max(1, this._avgFrameMs)),
        avgFrameMs: Math.round(this._avgFrameMs * 10) / 10,
        dpr: Math.round(this._curDpr * 100) / 100,
        renderW: this.renderer.domElement.width,
        renderH: this.renderer.domElement.height,
        sparks: this.pyro.activeSparks,
        rays: this.pyro.activeRays,
        reflectInterval: this._reflectInterval,
        gestureMode: this.gestures.detector ? this.gestures.detector.mode : 'off',
        gestureDelegate: this.gestures.detector ? this.gestures.detector.delegate : 'off',
      }),
      playMusic: () => this._tryStartMusic(true),
    };
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const realDelta = this._clock.getDelta();
    const rawDt = Math.min(0.05, realDelta);
    const rocketDt = Math.min(0.25, realDelta);
    this.elapsed += rawDt;

    // Universal Auto-FPS Quality Governor (keeps Chrome, Edge, Safari, iGPUs, 2K/4K & phones buttery smooth!):
    // Silent 3-Tier Auto-FPS Governor (zero user settings! Full MAX cinema beauty on fast GPUs,
    // automatically rescues integrated GPUs / 2.5K-4K Chrome / older phones without cutting a single firework!)
    if (!document.hidden && realDelta > 0.002 && realDelta < 0.15) {
      this._avgFrameMs = this._avgFrameMs * 0.92 + (realDelta * 1000) * 0.08;
      if (this._avgFrameMs > 29) {
        this._lowFpsSec += realDelta;
        this._highFpsSec = 0;
        if (this._perfTier === 1 && this._lowFpsSec > 1.8) {
          this._applyPerfTier(2);
          this._lowFpsSec = 0;
        } else if (this._perfTier === 2 && this._avgFrameMs > 44 && this._lowFpsSec > 2.0) {
          this._applyPerfTier(3);
          this._lowFpsSec = 0;
        }
      } else if (this._avgFrameMs < 19) {
        this._highFpsSec += realDelta;
        this._lowFpsSec = 0;
        if (this._perfTier > 1 && this._highFpsSec > 4.0) {
          this._applyPerfTier(this._perfTier - 1);
          this._highFpsSec = 0;
        }
      } else {
        this._lowFpsSec = Math.max(0, this._lowFpsSec - realDelta * 0.5);
      }
    }
    // Keep reflection camera tightly locked to FPV rolls (ZERO 4-5 frame stale double-edge ghosting!).
    // dGPU updates every frame (`1`); iGPU / mobile caps at `2` frames max (never 4-5 during flight!).
    if (this.isMobile) {
      this._reflectInterval = this._perfTier === 3 ? 3 : 2;
    } else if (!this._isIntegratedGpu && this._perfTier === 1) {
      this._reflectInterval = 1;
    } else {
      this._reflectInterval = 2;
    }

    this.music.update(rawDt);

    let userParticleSlowMo = this.spaceHeld;
    let turbo = this.shiftHeld;

    if (this.gestures.active && this.gestures.state.detected) {
      const gs = this.gestures.state;

      if (gs.gesture === 'point') {
        // ☝️ Single Index Finger -> directly steer FPV camera gaze azimuth & pitch toward fingertip!
        this._wasPointing = true;
        this.director.setGestureLookTarget(gs.tipX, gs.tipY);
        this.director.setSteer(gs.tipX * 0.85, gs.tipY * 0.65);
      } else {
        if (this._wasPointing) {
          this._wasPointing = false;
          this.director.resetLookAround();
        }
        this.director.setSteer(gs.x * 0.92, gs.y * 0.74);
      }

      if (gs.gesture === 'fist' && this.director.mode === 'free') turbo = true;

      if (!this.montage.active) {
        const aimX = gs.gesture === 'point' || gs.gesture === 'pinch' ? gs.tipX : gs.x;
        const aimY = gs.gesture === 'point' || gs.gesture === 'pinch' ? gs.tipY : gs.y;
        this._wandNdc.set(aimX * 0.85, aimY * 0.78);
        this._wandRay.setFromCamera(this._wandNdc, this.camera);
        this._wandPos.copy(this._wandRay.ray.origin).addScaledVector(this._wandRay.ray.direction, 42);
        if (this._wandPrev) {
          this._wandVel.copy(this._wandPos).sub(this._wandPrev).multiplyScalar(Math.min(12, 0.35 / Math.max(0.008, rawDt)));
        } else {
          this._wandVel.set(0, 0, 0);
          this._wandPrev = new THREE.Vector3();
        }
        this._wandPrev.copy(this._wandPos);

        if (gs.gesture === 'fist') {
          for (let k = 0; k < 8; k++) {
            const ang = this.elapsed * 9 + k * (Math.PI / 4);
            const rad = 3.5 + (1 - gs.charge) * 7.5;
            this._wandSpPos.set(
              this._wandPos.x + Math.cos(ang) * rad,
              this._wandPos.y + Math.sin(ang) * rad,
              this._wandPos.z + (Math.random() - 0.5) * 3
            );
            this._wandInward.copy(this._wandPos).sub(this._wandSpPos).multiplyScalar(3.6);
            this.pyro.spawnWandSpark(this._wandSpPos, this._wandInward, gs.charge > 0.6 ? 0x62f6ff : 0xffdf94, 3.6 + gs.charge * 1.8);
          }
        } else {
          const wandCol = gs.gesture === 'point' ? 0xffe9a6 : gs.gesture === 'pinch' ? 0xff9ec8 : 0xffcf70;
          for (let k = 0; k < 6; k++) {
            this.pyro.spawnWandSpark(this._wandPos, this._wandVel, wandCol, gs.gesture === 'point' ? 3.4 : 3.6);
          }
        }
      }

      const labels = {
        idle: '等待识别手掌',
        point: '食指 · 指哪看哪',
        steer: this.director.mode === 'free' ? '自由飞行 · 星尘' : '星尘指挥 · 微调',
        fist: gs.charge >= 0.58 ? '蓄力满 · 松手齐射' : '握拳蓄力中...',
        pinch: '捏合 · 炫彩连射',
      };
      this.el.gestureBadge.textContent = labels[gs.gesture] || '手势追踪中';
    } else {
      if (this._wasPointing) {
        this._wasPointing = false;
        this.director.resetLookAround();
      }
      this._wandPrev = null;
    }

    const isFree = this.director.mode === 'free';
    const audioTime = !isFree ? this.music.getCurrentTime() : null;
    this.director.update(this.elapsed, rawDt, 1.0, turbo, userParticleSlowMo, audioTime, false);
    if (this.director.justWrapped) {
      // Visual loop (38.606s incl. encore) wrapped: restart BGM with the show
      // so flight acts stay aligned with the song sections every cycle.
      this.director.justWrapped = false;
      this.director._audioBase = 0;
      this.director._lastAudioT = null;
      if (this.music.isPlaying && !this.music.audioEl.paused) this.music.seek(0);
    }

    const isParticleSlowMo = this.director.inVocalSlowMo || userParticleSlowMo;
    document.body.classList.toggle('slowmo-glow', isParticleSlowMo && !this.montage.active);
    this.particleScale = THREE.MathUtils.lerp(this.particleScale, isParticleSlowMo ? 0.22 : 1.0, Math.min(1, rawDt * 7.5));
    this.pyro.bokehBoost = isParticleSlowMo ? 1.0 : 0.0;

    this.montage.update(this.director.loopTime, isFree);
    this.pyro.update(this.elapsed, rawDt * this.particleScale, rocketDt);
    this.horizon.update(this.elapsed, rawDt, this.camera.position);

    const musicKick = Math.max(this.music.beatPulse, this.director.beatFlash);
    if (this.music.beatPulse > 0.35 && !this.montage.active && !this.director.inVocalSlowMo) {
      this.director.addShake(this.music.beatPulse * 0.16);
    }
    // Calm, razor-sharp non-glaring bloom during Acts 1-4 flight (`~0.34-0.48`, threshold `0.62`),
    // then smoothly swells into lush, radiant molten-gold bloom across the entire `25.0s-30.0s` `2027` + waterfall finale!
    const tLoop = this.director.loopTime;
    const isFinaleBloom = tLoop >= 25.0;
    // Ease glow smoothly down during late 28.5s-30.0s fadeout so dying golden embers stay silky round!
    const lateFade = tLoop > 37.1 ? Math.max(0, 1 - (tLoop - 37.1) / 1.45) : 1.0;
    const climaxBoost =
      (tLoop >= 27.0 && tLoop <= 29.8) || (tLoop >= 35.4 && tLoop <= 38.4)
        ? 0.14 + 0.14 * lateFade
        : isFinaleBloom
          ? 0.18
          : 0.0;
    const slowMoWarmth = isParticleSlowMo ? 0.06 : 0.0;
    const targetBloom = (isFinaleBloom ? 0.42 : 0.34) + climaxBoost + slowMoWarmth + this.music.bassEnergy * 0.06 + musicKick * 0.08;
    // Never drop threshold below 0.58 (prevents UnrealBloomPass finite-kernel square halos on pinpoint sparks!)
    const targetThreshold = isFinaleBloom ? 0.58 : 0.64;
    this.bloomPass.strength = THREE.MathUtils.lerp(this.bloomPass.strength, targetBloom, Math.min(1, rawDt * 10));
    this.bloomPass.threshold = THREE.MathUtils.lerp(this.bloomPass.threshold, targetThreshold, Math.min(1, rawDt * 8));
    // Smoothly ramp firework shader glow ONLY during the 25.0s-30.0s finale (easing gently on late fadeout)
    const targetGlowMul = isFinaleBloom ? 1.08 + 0.34 * lateFade : 1.0;
    if (this.pyro.ribbonMat && this.pyro.ribbonMat.uniforms.uGlowMul) {
      const gCur = this.pyro.ribbonMat.uniforms.uGlowMul.value;
      const gNext = THREE.MathUtils.lerp(gCur, targetGlowMul, Math.min(1, rawDt * 6));
      this.pyro.ribbonMat.uniforms.uGlowMul.value = gNext;
      this.pyro.sparkMat.uniforms.uGlowMul.value = gNext;
    }

    const tStr = this.director.loopTime.toFixed(1).padStart(4, '0');
    if (this.el.telemetry) {
      this.el.telemetry.textContent = isFree ? `${tStr}s · 自由飞` : `${tStr}s`;
    }

    let sIdx = 0;
    for (let i = SUBTITLES.length - 1; i >= 0; i--) {
      if (this.director.loopTime >= SUBTITLES[i].t) {
        sIdx = i;
        break;
      }
    }
    if (sIdx !== this.lastSubIdx) {
      this.lastSubIdx = sIdx;
      this.el.subCn.textContent = SUBTITLES[sIdx].cn;
      this.el.subEn.textContent = SUBTITLES[sIdx].en;
    }

    // Adaptive Planar Mirror Reflection pass (Tier 3 skips redraw behind photos to keep beat-cuts locked on-time!)
    if (!(this._perfTier === 3 && this.montage.active)) {
      const reflStep = this.montage.active ? this._reflectInterval * 2 : this._reflectInterval;
      this.horizon.renderReflection(this.renderer, this.camera, !!this._forceReflect, [this.pyro.smokeGroup], reflStep);
      this._forceReflect = false;
    }
    this.composer.render();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new FPVFireworksApp();
});
