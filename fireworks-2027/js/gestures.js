// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Project: 2027 跨年烟火大会 (flight-to-2027)
// Author: 吮指原味小p (cccwinp) — https://v.douyin.com/0xs1NcfouF0/
// Repo: https://github.com/cccwinp/flight-to-2027
// Non-commercial use only. Keep author attribution & LICENSE notice intact.

// High-Performance Off-Main-Thread MediaPipe HandLandmarker Controller (Local Offline + Web Worker CPU Delegate)
// Runs 100% locally via `vendor/hand_landmarker.task` & `vendor/mediapipe/` in a dedicated CPU Web Worker:
//   - Zero CDN loading, zero GPU/WebGL contention with Three.js fireworks, zero main-thread stutter!
//   - Zero-copy `createImageBitmap(video)` transfer, frame-deduplicated (`video.currentTime !== lastVideo`), ~33fps!
//   - Predictive `createPalmMotion()` latency compensation for buttery hand-wand tracking!
// Preserves only the crisp core fireworks gestures (zero accidental triggers!):
//   ☝️ point (single index finger) | 👌 pinch (4-shot rapid burst) | ✊→🖐 fistRelease (waterfront wave)

import { openDetector } from './hand-detector.js';
import { createPalmMotion } from './palm-motion.js';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export class HandGestureController {
  constructor({ videoEl, canvasEl, onStatus, onGestureEvent, preferCpuWorker }) {
    this.videoEl = videoEl;
    this.canvasEl = canvasEl;
    this.ctx = canvasEl ? canvasEl.getContext('2d') : null;
    this.onStatus = onStatus || (() => {});
    this.onGestureEvent = onGestureEvent || (() => {});
    this.preferCpuWorker = typeof preferCpuWorker === 'function' ? preferCpuWorker : () => !!preferCpuWorker;

    this.active = false;
    this.loading = false;
    this.stream = null;
    this.detector = null;
    this.rafId = 0;
    this._token = 0;
    this._pausedForMontage = false;
    this._palmMotion = createPalmMotion();

    this.state = {
      detected: false,
      x: 0,
      y: 0,
      tipX: 0,      // Mirrored index fingertip (-1..1) for intuitive single-finger FPV gaze pointing!
      tipY: 0,
      openness: 0.5,
      charge: 0,
      gesture: 'idle', // 'idle' | 'point' | 'steer' | 'open' | 'fist' | 'pinch' | 'victory'
    };

    this._lastFireworkTime = 0;
    this._lastWaveTime = 0;
    this._fistStartTime = 0;
    this._fistCharged = false;
    this._targetLm = null;
    this._smoothLm = null;

    window.addEventListener('pagehide', () => this.stop(true));
    window.addEventListener('beforeunload', () => this.stop(true));
  }

  setPaused(paused) {
    this._pausedForMontage = !!paused;
  }

  async toggle() {
    if (this.active || this.loading) {
      this.stop();
      return false;
    }
    return this.start();
  }

  async start() {
    if (this.loading || this.active) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.onStatus('当前环境不支持摄像头（请使用 localhost 或 HTTPS 打开）', 'warn');
      return false;
    }

    const token = ++this._token;
    this.loading = true;
    this.onStatus('正在请求摄像头权限...', 'info');

    try {
      // 1) Open webcam immediately inside user click gesture (graceful constraint fallback!)
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'user' },
            width: { ideal: 320 },
            height: { ideal: 240 },
            frameRate: { ideal: 60 },
          },
          audio: false,
        });
      } catch (firstErr) {
        if (firstErr && (firstErr.name === 'OverconstrainedError' || firstErr.name === 'ConstraintNotSatisfiedError')) {
          this.stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } else {
          throw firstErr;
        }
      }

      if (token !== this._token) {
        this.stream.getTracks().forEach((t) => t.stop());
        this.stream = null;
        return false;
      }

      const track = this.stream.getVideoTracks()[0];
      if (track) {
        track.onended = () => {
          if (token === this._token) this.stop(false);
        };
      }

      this.videoEl.srcObject = this.stream;
      this.videoEl.muted = true;
      this.videoEl.playsInline = true;
      await this.videoEl.play();
      if (token !== this._token) return false;

      this.onStatus('摄像头已开启，正在启动后台本地手势引擎...', 'info');

      // 2) Launch local offline Web Worker HandLandmarker (discrete GPU -> GPU; iGPU/mobile -> CPU worker to eliminate WebGL2 contention!)
      const detector = await openDetector({ preferCpu: this.preferCpuWorker() });
      if (token !== this._token) {
        detector.close();
        return false;
      }

      this.detector = detector;
      this._palmMotion.reset();
      this.active = true;
      this.loading = false;
      this.onStatus(
        detector.mode === 'worker'
          ? `手势已就绪 (${detector.delegate})`
          : `手势已就绪 (主线程 ${detector.delegate})`,
        detector.mode === 'worker' ? 'ok' : 'warn'
      );
      this._runPredictLoop(token);
      return true;
    } catch (err) {
      if (token !== this._token) return false;
      this.loading = false;
      this.stop(true);
      const name = err && err.name ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        this.onStatus('摄像头权限被拒绝 · 请在地址栏左侧允许摄像头后重试', 'warn');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        this.onStatus('摄像头正被其他标签页或软件占用 · 关闭旧页签后重试', 'warn');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        this.onStatus('未检测到可用摄像头设备 · 可继续使用鼠标/键盘交互', 'warn');
      } else {
        this.onStatus(`手势启动失败 (${err?.message || '未知错误'}) · 可继续使用鼠标交互`, 'warn');
      }
      return false;
    }
  }

  stop(silent = false) {
    this._token++;
    this.active = false;
    this.loading = false;
    this._pausedForMontage = false;
    this._palmMotion.reset();
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = 0;

    if (this.detector) {
      try {
        this.detector.close();
      } catch {}
      this.detector = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => {
        t.onended = null;
        t.stop();
      });
      this.stream = null;
    }
    if (this.videoEl) {
      try {
        this.videoEl.pause();
      } catch {}
      this.videoEl.srcObject = null;
    }

    this.state.detected = false;
    this.state.gesture = 'idle';
    this.state.charge = 0;
    this._fistStartTime = 0;
    this._fistCharged = false;
    this._targetLm = null;
    this._smoothLm = null;
    if (this.ctx && this.canvasEl) {
      this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    }
    if (!silent) this.onStatus('手势识别已关闭', 'idle');
  }

  _runPredictLoop(token) {
    let lastVideoTime = -1;
    let lastScan = 0;
    let busy = false;

    const predict = async (now) => {
      if (token !== this._token || !this.active || !this.detector) return;

      // Render smooth 60fps interpolated hand skeleton overlay on top of hardware-accelerated <video>!
      this._drawSmoothSkeleton();

      if (
        !this._pausedForMontage &&
        !busy &&
        this.videoEl &&
        this.videoEl.readyState >= 2 &&
        this.videoEl.currentTime !== lastVideoTime &&
        now - lastScan >= this.detector.interval
      ) {
        lastVideoTime = this.videoEl.currentTime;
        lastScan = now;
        busy = true;
        try {
          const landmarks = await this.detector.scan(this.videoEl, now);
          if (token !== this._token || !this.active) return;
          this._onResults(landmarks || [], now);
        } catch {
          // Ignore transient single-frame decode glitches without tearing down camera
        } finally {
          busy = false;
        }
      }

      if (token === this._token && this.active) {
        this.rafId = requestAnimationFrame(predict);
      }
    };

    this.rafId = requestAnimationFrame(predict);
  }

  _drawSmoothSkeleton() {
    if (!this.ctx || !this.canvasEl) return;
    const cw = this.canvasEl.width;
    const ch = this.canvasEl.height;
    this.ctx.clearRect(0, 0, cw, ch);
    if (!this._targetLm) return;

    // Raise skeleton interpolation responsiveness so rapid hand sweeps snap with zero mush!
    if (!this._smoothLm) {
      this._smoothLm = this._targetLm.map((p) => ({ x: p.x, y: p.y }));
    } else {
      for (let i = 0; i < 21; i++) {
        this._smoothLm[i].x += (this._targetLm[i].x - this._smoothLm[i].x) * 0.65;
        this._smoothLm[i].y += (this._targetLm[i].y - this._smoothLm[i].y) * 0.65;
      }
    }

    const lm = this._smoothLm;
    this.ctx.strokeStyle = 'rgba(247, 213, 148, 0.94)';
    this.ctx.lineWidth = 1.7;
    for (const [a, b] of HAND_CONNECTIONS) {
      this.ctx.beginPath();
      this.ctx.moveTo((1 - lm[a].x) * cw, lm[a].y * ch);
      this.ctx.lineTo((1 - lm[b].x) * cw, lm[b].y * ch);
      this.ctx.stroke();
    }
    for (let i = 0; i < lm.length; i++) {
      const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      this.ctx.fillStyle = isTip ? '#5eead4' : '#fff4d6';
      this.ctx.beginPath();
      this.ctx.arc((1 - lm[i].x) * cw, lm[i].y * ch, isTip ? 3.2 : 1.8, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }

  _onResults(lmList, sampledAt = performance.now()) {
    const now = performance.now();

    if (lmList.length === 0) {
      this._targetLm = null;
      this._smoothLm = null;
      this._palmMotion.observe(null, now, sampledAt);
      this.state.detected = false;
      this.state.gesture = 'idle';
      this.state.charge = 0;
      this._fistStartTime = 0;
      this._fistCharged = false;
      this.state.x *= 0.92;
      this.state.y *= 0.92;
      this.state.openness += (0.5 - this.state.openness) * 0.08;
      return;
    }

    const lm = lmList[0];
    this._targetLm = lm;
    this.state.detected = true;

    const aspect = (this.videoEl.videoWidth || 4) / (this.videoEl.videoHeight || 3);
    const palmScale = Math.hypot((lm[9].x - lm[0].x) * aspect, lm[9].y - lm[0].y) + 1e-4;
    const rawX = (1 - (lm[0].x + lm[9].x) * 0.5) * 2 - 1;
    const rawY = -(((lm[0].y + lm[9].y) * 0.5) * 2 - 1);

    // Feed palm motion predictor for silky zero-jitter latency compensation!
    this._palmMotion.observe({ x: rawX, y: rawY, span: palmScale }, now, sampledAt);
    const predicted = this._palmMotion.read(now);
    const targetX = predicted ? predicted.x : rawX;
    const targetY = predicted ? predicted.y : rawY;
    this.state.x += (targetX - this.state.x) * 0.36;
    this.state.y += (targetY - this.state.y) * 0.36;

    // Track index fingertip (landmark #8) for intuitive single-finger FPV gaze pointing!
    const rawTipX = (1 - lm[8].x) * 2 - 1;
    const rawTipY = -(lm[8].y * 2 - 1);
    this.state.tipX += (rawTipX - this.state.tipX) * 0.36;
    this.state.tipY += (rawTipY - this.state.tipY) * 0.36;

    // Exact original gesture actions & thresholds (with aspect-ratio-safe measurement!)
    const dist = (a, b) => Math.hypot((lm[a].x - lm[b].x) * aspect, lm[a].y - lm[b].y) / palmScale;

    const thumbTip = dist(4, 0);
    const indexExt = dist(8, 0);
    const middleExt = dist(12, 0);
    const ringExt = dist(16, 0);
    const pinkyExt = dist(20, 0);
    const pinchDist = dist(4, 8);

    const avgExt = (indexExt + middleExt + ringExt + pinkyExt) * 0.25;
    const normOpen = Math.max(0, Math.min(1, (avgExt - 0.92) / 0.95));
    this.state.openness += (normOpen - this.state.openness) * 0.24;

    let gesture = 'steer';
    if (pinchDist < 0.35 && middleExt > 1.05) {
      // 👌 Pinch -> rapid-fire multi-burst fireworks (single pinch = 4-shot burst; hold = continuous rapid fire!)
      gesture = 'pinch';
      this._fistStartTime = 0;
      this._fistCharged = false;
      this.state.charge = 0;
      if (now - this._lastFireworkTime > 580) {
        this._lastFireworkTime = now;
        this.onGestureEvent('pinch', { x: this.state.tipX, y: this.state.tipY });
      }
    } else if (indexExt > 1.48 && middleExt < 1.26 && ringExt < 1.20 && pinkyExt < 1.18) {
      // ☝️ Single Extended Index Finger ONLY -> smooth directional FPV camera look-around!
      gesture = 'point';
      this._fistStartTime = 0;
      this._fistCharged = false;
      this.state.charge = 0;
    } else if (avgExt > 1.62 && thumbTip > 1.1) {
      // Opening a charged fist fires the waterfront wave (open-palm slow-mo disabled for cleaner UX)
      gesture = 'steer';
      if (this._fistCharged && now - this._lastWaveTime > 1600) {
        this._lastWaveTime = now;
        this._fistCharged = false;
        this._fistStartTime = 0;
        this.state.charge = 0;
        this.onGestureEvent('fistRelease', { x: this.state.x, y: this.state.y });
      } else {
        this._fistStartTime = 0;
        this._fistCharged = false;
        this.state.charge = Math.max(0, this.state.charge - 0.15);
      }
    } else if (avgExt < 1.08) {
      // ✊ Fist -> charge beam ring!
      gesture = 'fist';
      if (!this._fistStartTime) this._fistStartTime = now;
      const held = now - this._fistStartTime;
      this.state.charge = Math.min(1, held / 550);
      if (held >= 320) this._fistCharged = true;
    } else {
      this.state.charge = Math.max(0, this.state.charge - 0.08);
      if (this.state.charge <= 0.01) {
        this._fistStartTime = 0;
        this._fistCharged = false;
      }
    }

    this.state.gesture = gesture;
  }
}
