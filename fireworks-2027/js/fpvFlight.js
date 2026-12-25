// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Project: 2027 跨年烟火大会 (flight-to-2027)
// Author: 吮指原味小p (cccwinp) — https://v.douyin.com/0xs1NcfouF0/
// Repo: https://github.com/cccwinp/flight-to-2027
// Non-commercial use only. Keep author attribution & LICENSE notice intact.

import * as THREE from 'three';
import { WATER_Y } from './skyHorizon.js';

// CINEMA-DIRECTED MULTI-ANGLE CONTINUOUS 30.025s FPV DRONE FLIGHT (HANDS-OFF MASTERPIECE!)
// Even with ZERO mouse or hand-gesture input, the drone executes 4 distinct, seamless FPV camera movements
// inspired by real championship FPV fireworks cinematography (ZERO hard cuts!):
//   1) `0.0s -> 3.4s`: Low-Water Skyward Launch Climb (贴水低空 -> 仰角拉升看焰尾冲天!)
//   2) `3.4s -> 7.0s`: Wide Sideways Harbor Crab-Orbit (侧飞横移环绕海湾与跨海大桥!)
//   3) `7.0s -> 10.8s`: Thrilling Dive-Swoop & Silky Shoulder Look-Back (俯冲掠过 + 丝滑回眸扫视!)
//   4) `10.8s -> 15.7s`: High Panoramic Harbor Overlook -> Weightless Vocal Slow-Mo Float (高空俯瞰全湾 -> 慢放悬停!)
//   5) `24.29s -> 30.025s`: Bold Heiti `2027` Climax framed by 6 rich, music-synced waves of flanking & skyline fireworks
//      (celebratory & abundant, NEVER blocking `2027`!) fading gracefully into warm falling embers!
//
// EVERY mid-bay & far-horizon firework is placed directly relative to `getChoreographedPoseAt(beatT)`
// so across ALL camera angles (skyward, sideways crab, shoulder look-back, high overlook) every bloom sits
// 100% WHOLE, BALANCED, AND THOUGHTFULLY COMPOSED INSIDE THE VIEWPORT!

// Encore extension (2026-12-26 derivative): +18 beats at 125.85 BPM after the
// original 30.025s loop so 「王玉婷我爱你」 can gather, hold, and close with a
// final shaku-dama. BGM still loops at 30.025s; main.js seeks it back to 0
// when the visual loop wraps so every cycle starts beat-aligned.
export const LOOP_DURATION = 38.606;
export const BGM_DURATION = 30.025;
export const VOCAL_SLOWMO_START = 14.28;
export const VOCAL_SLOWMO_END = 15.66;

const FPV_WAYPOINTS = [
  new THREE.Vector3(0, -18, 205),     // 0.00 Low dramatic skim right above the dark mirror bay water!
  new THREE.Vector3(82, 30, 128),     // 0.11 Sweeping climb banking around the harbor
  new THREE.Vector3(128, 24, 14),     // 0.22 Wide sideways crab-orbit across the bay & bridge
  new THREE.Vector3(76, -4, -108),    // 0.33 Exhilarating low dive past the 8.06s golden crown!
  new THREE.Vector3(-26, 36, -156),   // 0.44 Climbing sweep with silky shoulder look-back!
  new THREE.Vector3(-118, 66, -86),   // 0.55 High panoramic bird's-eye overlook across the entire glowing harbor!
  new THREE.Vector3(-114, 46, 36),    // 0.68 Starry sky cruise during exact-beat Photo Montage (`15.71s-24.29s`)
  new THREE.Vector3(-46, 34, 142),    // 0.80 Sweeping smoothly back toward open harbor & bridge
  new THREE.Vector3(0, 28, 186),      // 0.90 Poised level glide watching 4 beams -> GIANT BOLD HEITI `2027`!
];

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Smooth bell envelope: 0 outside [a, d], ramps up a->b, holds 1 b->c, ramps down c->d
function bell(t, a, b, c, d) {
  return smoothstep(a, b, t) * (1 - smoothstep(c, d, t));
}

// CAMERA-RELATIVE CHOREOGRAPHED BEAT CUES (`dist`, `lat`, `up` are strictly in the camera's view frame at `beatT`!)
// Guarantees 100% composed, un-clipped framing across EVERY camera angle change + rich finale celebration around `2027`!
const BEAT_CUES = [
  // === ACT 1 (0.0s - 3.4s): LOW-WATER SKYWARD CLIMB — Curated 2-Tone Palette: Imperial Gold + Crimson ===
  { beatT: 0.44, flight: 0.42, dist: 126, lat: -42, up: 12, type: 'chrysanthemum', pal: 'crimsonGold', scale: 1.30, startShift: -14,
    far: { dist: 280, lat: 70, up: 30, type: 'kamuroWillow', pal: 'kamuroGold', scale: 1.66 } },
  { beatT: 0.95, flight: 0.56, allowLow: true, dist: 112, lat: -18, up: -30, type: 'peonyRing', pal: 'kamuroGold', scale: 1.24, startShift: -8 },
  { beatT: 1.39, flight: 0.72, isDistant: true, dist: 290, lat: -72, up: 30, type: 'peonyRing', pal: 'kamuroGold', scale: 1.68 },
  { beatT: 2.10, flight: 0.74, dist: 132, lat: 44, up: 10, type: 'strobeWillow', pal: 'kamuroGold', scale: 1.34, heavy: true, punch: 0.72, startShift: 16,
    twinType: 'chrysanthemum', twinPal: 'crimsonGold', twinLat: -44,
    far: { dist: 300, lat: 0, up: 38, type: 'chrysanthemum', pal: 'kamuroGold', scale: 1.72 } },
  { beatT: 2.46, flight: 0.58, allowLow: true, dist: 108, lat: 18, up: -34, type: 'chrysanthemum', pal: 'crimsonGold', scale: 1.26, startShift: 8 },
  // 2.82s: FPV FLIES RIGHT THROUGH THE HEART OF THIS COLOSSAL GOLDEN WILLOW
  { beatT: 2.82, flight: 0.78, dist: 88, lat: 0, up: 4, type: 'flyThroughCrown', pal: 'kamuroGold', scale: 1.48, heavy: true, punch: 0.96, startShift: 0,
    far: { dist: 290, lat: 78, up: 34, type: 'kamuroWillow', pal: 'amberCopper', scale: 1.68 } },

  // === ACT 2 (3.4s - 7.0s): SIDEWAYS HARBOR CRAB-ORBIT — Balanced Left/Right + 2-Tone Harmony (Gold+Cyan -> Gold+Sakura) ===
  { beatT: 3.56, flight: 0.72, isDistant: true, dist: 300, lat: -72, up: 30, type: 'chrysanthemum', pal: 'sapphireCyan', scale: 1.68 },
  // 4.25s: 5-SHELL WATERFRONT FAN WAVE viewed broadside from crab-orbit
  { beatT: 4.25, flight: 0.54, waterfrontWave: true, dist: 152, up: 8, scale: 1.28, heavy: true, punch: 0.94 },
  // Low under-belly golden willow on LEFT side balancing the broadside sweep!
  { beatT: 4.78, flight: 0.60, allowLow: true, dist: 120, lat: -28, up: -36, type: 'kamuroWillow', pal: 'kamuroGold', scale: 1.32, startShift: -10 },
  { beatT: 5.20, flight: 0.74, isDistant: true, dist: 305, lat: 76, up: 32, type: 'chrysanthemum', pal: 'sapphireCyan', scale: 1.70 },
  // 5.93s: Symmetrical Left Cyan Spiral + Right Amber Willow (wide breathing room, zero pile-up!)
  { beatT: 5.93, flight: 0.74, dist: 136, lat: -46, up: 12, type: 'spiralGalaxy', pal: 'sapphireCyan', scale: 1.32, heavy: true, punch: 0.78, startShift: -16,
    twinType: 'kamuroWillow', twinPal: 'amberCopper', twinLat: 46,
    far: { dist: 300, lat: 0, up: 36, type: 'chrysanthemum', pal: 'kamuroGold', scale: 1.70 } },
  // Under-belly Sakura ring anchored LEFT so 06.8s stays balanced left-to-right!
  { beatT: 6.28, flight: 0.58, allowLow: true, dist: 116, lat: -52, up: -38, type: 'peonyRing', pal: 'sakuraRose', scale: 1.28, startShift: -12 },
  // 6.63s: Restrained 2-Tone Gold + Sakura Heart symmetry (balanced cleanly across Act 2's crab-orbit!)
  { beatT: 6.63, flight: 0.74, dist: 134, lat: -56, up: 14, type: 'heartBurst', pal: 'sakuraRose', scale: 1.36, heavy: true, punch: 0.84, startShift: -16,
    twinType: 'peonyRing', twinPal: 'kamuroGold', twinLat: 34,
    far: { dist: 310, lat: -12, up: 36, type: 'kamuroWillow', pal: 'kamuroGold', scale: 1.70 } },

  // === ACT 3 (7.0s - 10.8s): THRILLING DIVE-SWOOP & LOOK-BACK — Imperial Gold + Diamond White / Crimson ===
  { beatT: 7.36, flight: 0.72, isDistant: true, dist: 295, lat: -72, up: 30, type: 'kamuroWillow', pal: 'kamuroGold', scale: 1.66 },
  // 8.06s: FPV DIVES STRAIGHT THROUGH THE CENTER GOLDEN CROWN with symmetrical wings!
  { beatT: 8.06, flight: 0.78, dist: 90, lat: 0, up: 2, type: 'flyThroughCrown', pal: 'kamuroGold', scale: 1.48, heavy: true, punch: 1.06, startShift: 0,
    twinType: 'peonyRing', twinPal: 'sapphireCyan', twinLat: -48,
    thirdType: 'kamuroWillow', thirdPal: 'kamuroGold', thirdLat: 48,
    far: { dist: 310, lat: 72, up: 34, type: 'chrysanthemum', pal: 'titaniumWhite', scale: 1.72 } },
  { beatT: 8.55, flight: 0.60, allowLow: true, dist: 124, lat: -24, up: -40, type: 'chrysanthemum', pal: 'kamuroGold', scale: 1.32, startShift: -8 },
  { beatT: 9.02, flight: 0.74, isDistant: true, dist: 295, lat: -72, up: 32, type: 'chrysanthemum', pal: 'titaniumWhite', scale: 1.68 },
  { beatT: 9.73, flight: 0.74, dist: 136, lat: 44, up: 12, type: 'chrysanthemum', pal: 'titaniumWhite', scale: 1.36, heavy: true, punch: 0.82, startShift: 14,
    twinType: 'kamuroWillow', twinPal: 'crimsonGold', twinLat: -44 },
  // 10.45s: Grand Symmetrical Trio framing the climb-out!
  { beatT: 10.45, flight: 0.78, dist: 134, lat: 0, up: 10, type: 'chrysanthemum', pal: 'titaniumWhite', scale: 1.44, heavy: true, punch: 1.06, startShift: 0,
    twinType: 'heartBurst', twinPal: 'sakuraRose', twinLat: -50,
    thirdType: 'kamuroWillow', thirdPal: 'kamuroGold', thirdLat: 50,
    far: { dist: 315, lat: -74, up: 36, type: 'kamuroWillow', pal: 'kamuroGold', scale: 1.74 } },

  // === ACT 4 (10.8s - 15.7s): HIGH PANORAMIC HARBOR OVERLOOK -> VOCAL SLOW-MO — Gold + Ice Cyan ===
  { beatT: 11.15, flight: 0.64, allowLow: true, dist: 132, lat: -22, up: -54, type: 'kamuroWillow', pal: 'kamuroGold', scale: 1.46, startShift: -8 },
  { beatT: 11.87, flight: 0.76, dist: 138, lat: 46, up: 6, type: 'peonyRing', pal: 'sapphireCyan', scale: 1.38, heavy: true, punch: 0.90, startShift: 14,
    twinType: 'strobeWillow', twinPal: 'kamuroGold', twinLat: -46,
    far: { dist: 305, lat: 0, up: 28, type: 'chrysanthemum', pal: 'sapphireCyan', scale: 1.72 } },
  { beatT: 12.58, flight: 0.72, dist: 136, lat: -46, up: 6, type: 'kamuroWillow', pal: 'amberCopper', scale: 1.38, heavy: true, punch: 0.86, startShift: -14,
    twinType: 'heartBurst', twinPal: 'sakuraRose', twinLat: 46 },
  { beatT: 13.18, flight: 0.64, allowLow: true, dist: 128, lat: 22, up: -50, type: 'peonyRing', pal: 'sapphireCyan', scale: 1.42, startShift: 8 },
  // 13.78s: Emotional crest leading smoothly into 14.28s-15.66s Vocal Slow-Mo float!
  { beatT: 13.78, flight: 0.74, dist: 94, lat: 0, up: 3, type: 'kamuroWillow', pal: 'kamuroGold', scale: 1.48, heavy: true, punch: 0.96, startShift: 0,
    twinType: 'heartBurst', twinPal: 'sakuraRose', twinLat: -46,
    far: { dist: 300, lat: 72, up: 30, type: 'chrysanthemum', pal: 'kamuroGold', scale: 1.70 } },

  // === PHOTO MONTAGE AMBIENT FLANKING FIREWORKS (15.71s - 24.29s) ===
  // Continuously blooms bright colorful fireworks left, right, above & below the softly feathered gold-rimmed frame
  // so photos feel suspended right INSIDE the live New Year's fireworks festival (NO punch shake during montage)!
  { beatT: 15.71, flight: 0.68, dist: 162, lat: -68, up: 12, type: 'kamuroWillow', pal: 'kamuroGold', scale: 1.56, startShift: -18,
    twinType: 'heartBurst', twinPal: 'sakuraRose', twinLat: 68 },
  { beatT: 16.66, flight: 0.68, dist: 170, lat: 74, up: 22, type: 'chrysanthemum', pal: 'crimsonGold', scale: 1.48, startShift: 18,
    twinType: 'peonyRing', twinPal: 'sapphireCyan', twinLat: -72 },
  { beatT: 17.62, flight: 0.72, dist: 172, lat: 70, up: 14, type: 'peonyRing', pal: 'sapphireCyan', scale: 1.56, startShift: 18,
    twinType: 'chrysanthemum', twinPal: 'emeraldGold', twinLat: -70 },
  { beatT: 18.57, flight: 0.70, dist: 168, lat: -74, up: 20, type: 'kamuroWillow', pal: 'amberCopper', scale: 1.52, startShift: -18,
    twinType: 'heartBurst', twinPal: 'sakuraRose', twinLat: 74 },
  { beatT: 19.52, flight: 0.70, dist: 164, lat: -66, up: 16, type: 'strobeWillow', pal: 'kamuroGold', scale: 1.58, startShift: -16,
    twinType: 'kamuroWillow', twinPal: 'amberCopper', twinLat: 66 },
  { beatT: 20.48, flight: 0.70, dist: 172, lat: 72, up: 18, type: 'chrysanthemum', pal: 'emeraldGold', scale: 1.52, startShift: 18,
    twinType: 'spiralGalaxy', twinPal: 'amethystGold', twinLat: -72 },
  { beatT: 21.43, flight: 0.72, dist: 168, lat: 70, up: 12, type: 'chrysanthemum', pal: 'crimsonGold', scale: 1.56, startShift: 18,
    twinType: 'spiralGalaxy', twinPal: 'amethystGold', twinLat: -68 },
  { beatT: 22.38, flight: 0.70, dist: 174, lat: -76, up: 22, type: 'peonyRing', pal: 'sapphireCyan', scale: 1.54, startShift: -18,
    twinType: 'kamuroWillow', twinPal: 'kamuroGold', twinLat: 76 },
  { beatT: 22.86, flight: 0.72, dist: 178, lat: -72, up: 16, type: 'kamuroWillow', pal: 'kamuroGold', scale: 1.60, startShift: -18,
    twinType: 'chrysanthemum', twinPal: 'titaniumWhite', twinLat: 72 },

  // === ACT 5 (24.29s - 30.025s): BOLD HEITI `2027` + FULL-SCREEN JAPANESE SHAKU-DAMA (假消散 -> 满屏金雨二次点亮整个天空!) ===
  // Beat #50 (24.29s): 4 blazing curved golden-white beams climb from the bay waterline -> Beat #52 (`25.24s`) BOLD `2027`!
  { beatT: 25.20, flight: 0.91, launch4Beams2027: true },
  { beatT: 25.24, flight: 0.0, beat2027PunchOnly: true, heavy: true, punch: 1.15 },

  // 25.60s: COLOSSAL Stage-1 Shaku-dama (`dist = 185u, scale = 1.78`) expands slowly & dims (`26.6–27.08s`),
  // THEN ON BEAT #56 (`27.14s` HUGE KICK!), 96 (mobile 56) HUGE FULL-SCREEN JITTERED CLUSTERS + 12,500 CRACKLE CLOUD
  // ERUPT SIMULTANEOUSLY EDGE-TO-EDGE IN BREATHTAKING ROMANTIC LIQUID GOLD (ZERO visible grid, ZERO whiteout over `2027`!)
  // 25.60s: Stage-1 Shaku-dama (`dist = 184, scale = 1.48`) cleanly BEHIND `2027` (`dist = 118`),
  // gathering ALL secondary golden rain tightly INSIDE both portrait phone & 16:9/4K viewports!
  { beatT: 25.60, flight: 0.72, finaleShaku: true, dist: 184, lat: 0, up: 6, scale: 1.48 },
  { beatT: 27.14, flight: 0.0, beat2027PunchOnly: true, heavy: true, punch: 1.15 },

  // === ENCORE (30.025s - 38.606s): 「王玉婷我爱你」 dedication line ===
  // 2027 embers peel away, seven beams rise on the beat grid (31.43s = 27.14 + 9 beats),
  // the line holds ~4-5s flanked by sakura hearts, then a final golden shaku-dama
  // rains behind it (35.72s) and embers settle into the loop restart.
  { beatT: 31.43, flight: 0.91, launchLoveBeams: true },
  { beatT: 31.43, flight: 0.0, beat2027PunchOnly: true, heavy: true, punch: 1.05 },
  { beatT: 33.34, flight: 0.72, finaleFlank: true, dist: 250, lat: -104, up: 34, type: 'heartBurst', pal: 'sakuraRose', scale: 1.30,
    mirrorLat: 104, mirrorType: 'heartBurst', mirrorPal: 'sakuraRose' },
  { beatT: 35.72, flight: 0.72, finaleShaku: true, dist: 196, lat: 0, up: 8, scale: 1.42 },
  { beatT: 35.72, flight: 0.0, beat2027PunchOnly: true, heavy: true, punch: 1.15 },
];

const RANDOM_TYPES = ['chrysanthemum', 'kamuroWillow', 'strobeWillow', 'peonyRing', 'heartBurst', 'spiralGalaxy', 'flyThroughCrown'];
const RANDOM_PALS = ['kamuroGold', 'crimsonGold', 'titaniumWhite', 'sakuraRose', 'sapphireCyan', 'amethystGold', 'emeraldGold', 'amberCopper'];

export class FPVDroneDirector {
  constructor(camera, pyro, onBeatHit) {
    this.camera = camera;
    this.pyro = pyro;
    this.onBeatHit = onBeatHit || (() => {});
    this.spline = new THREE.CatmullRomCurve3(FPV_WAYPOINTS, true, 'centripetal', 0.45);

    this.mode = 'auto';
    this.loopTime = 0;
    this.prevLoopTime = 0;
    this.inVocalSlowMo = false;

    this.curPos = this.spline.getPointAt(0);
    this.curLook = this.spline.getPointAt(0.05);
    this.curRoll = 0;
    this.curFov = 78;

    this.lookYawOffset = 0;
    this.targetLookYawOffset = 0;
    this.lookPitchOffset = 0;
    this.targetLookPitchOffset = 0;

    this.freeYaw = 0;
    this.freePitch = 0.12;
    this.freeSpeed = 44;
    this.keys = { w: false, s: false, a: false, d: false };

    this.shake = 0;
    this.fovKick = 0;
    this.rollKick = 0;
    this.beatFlash = 0;
    this._rollKickSign = 1;

    this.steerX = 0;
    this.steerY = 0;
    this.targetSteerX = 0;
    this.targetSteerY = 0;

    this.cues = BEAT_CUES.map((c) => ({
      ...c,
      launchT: Math.max(0.0, c.beatT - (c.flight || 0)),
    }));
    this.firedInCycle = new Set();
    this.finaleAnchor = null;
    this.finaleBasis = null; // Stores exact level right/up/fwd basis of `2027` for symmetrical flanking fireworks!
    this.manual2027Timer = 0;
    this._audioBase = 0; // accumulates BGM_DURATION each time the 30.025s BGM loops (encore sync)
    this._lastAudioT = null;
    this.justWrapped = false;

    this._p = new THREE.Vector3();
    this._pNext = new THREE.Vector3();
    this._tan = new THREE.Vector3();
    this._tanAhead = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._mat = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
  }

  // =========================================================================
  // DETERMINISTIC MULTI-ANGLE FPV CAMERA CHOREOGRAPHY AT ANY TIMESTAMP `tSec`
  // Used BOTH by the live camera AND by `_launchCue(beatT)` so EVERY firework
  // aligns dead-on with the drone's exact multi-angle perspective at detonation!
  // =========================================================================
  getChoreographedPoseAt(tSec) {
    const t = ((tSec % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION;
    const isFinale = t >= 24.25;
    const uFinaleBase = (24.25 / LOOP_DURATION) * 0.99;
    const u = isFinale ? uFinaleBase + ((t - 24.25) / 5.775) * 0.004 : (t / LOOP_DURATION) * 0.99;
    const uLook = (u + 0.06) % 1;
    const uCurv = (u + 0.032) % 1;

    const pos = this.spline.getPointAt(u % 1);
    const pNext = this.spline.getPointAt(uLook);
    const tan = this.spline.getTangentAt(u % 1).normalize();
    const tanAhead = this.spline.getTangentAt(uCurv).normalize();

    const baseFwd = pNext.clone().sub(pos).normalize();
    const baseRight = new THREE.Vector3().crossVectors(baseFwd, this._up).normalize();
    const baseUp = new THREE.Vector3().crossVectors(baseRight, baseFwd).normalize();

    // Smooth 4-Act Multi-Angle FPV Camera Choreography (ZERO cuts, pure cinema flight!)
    // Act 1 (0.0-3.4s): Low-water skyward launch climb (+14° skyward pitch!)
    const act1 = bell(t, -0.5, 0.2, 2.2, 3.8);
    // Act 2 (3.4-7.0s): Wide sideways crab-orbit across the harbor & bridge (-26° sideways yaw!)
    const act2 = bell(t, 2.9, 4.1, 6.0, 7.2);
    // Act 3 (7.0-10.8s): Low dive + silky shoulder look-back sweep (+32° reverse glance!)
    const act3Dive = bell(t, 6.8, 7.7, 8.3, 9.2);
    const act3LookBack = bell(t, 8.1, 9.1, 10.1, 11.2);
    // Act 4 (10.8-15.7s): High bird's-eye harbor overlook (-13° downward panoramic tilt -> levels into slow-mo!)
    const act4Overlook = bell(t, 10.4, 11.5, 13.4, 14.5);

    const choreoYaw = isFinale
      ? 0
      : act1 * 0.10 + act2 * -0.45 + act3Dive * -0.14 + act3LookBack * 0.56 + act4Overlook * -0.18;
    const choreoPitch = isFinale
      ? 0
      : act1 * 0.24 + act2 * 0.04 + act3Dive * -0.08 + act3LookBack * 0.12 + act4Overlook * -0.22;

    // Apply choreographed yaw (around world Y) & pitch (around local right) to compute true camera gaze!
    const gazeFwd = baseFwd.clone().applyAxisAngle(this._up, choreoYaw);
    const gazeRight = new THREE.Vector3().crossVectors(gazeFwd, this._up).normalize();
    gazeFwd.applyAxisAngle(gazeRight, choreoPitch).normalize();
    const gazeUp = new THREE.Vector3().crossVectors(gazeRight, gazeFwd).normalize();

    // Expressive yet comfortable cinema FPV roll (max ±18°, shifts naturally with crab-orbit & look-back!)
    const crossY = tan.z * tanAhead.x - tan.x * tanAhead.z;
    const splineBank = THREE.MathUtils.clamp(crossY * 1.85, -0.24, 0.24);
    const choreoRoll = isFinale
      ? 0
      : THREE.MathUtils.clamp(
          splineBank + act2 * -0.10 + act3Dive * 0.12 + act3LookBack * -0.15 + Math.sin(u * Math.PI * 4) * 0.03,
          -0.31,
          0.31
        );

    const baseFov = isFinale
      ? 76
      : 78 + act1 * 3.0 + act3Dive * 4.5 - act4Overlook * 2.5 + Math.abs(choreoRoll) * 4.0;

    return { pos, gazeFwd, gazeRight, gazeUp, choreoRoll, baseFov, baseRight, baseUp };
  }

  setMode(newMode) {
    if (newMode === this.mode) return;
    this.mode = newMode;
    if (newMode === 'free') {
      const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
      this.freeYaw = euler.y;
      this.freePitch = THREE.MathUtils.clamp(euler.x, -0.75, 0.75);
      this.curPos.copy(this.camera.position);
    }
  }

  seedOpeningVolley() {
    const pose0 = this.getChoreographedPoseAt(0.15);
    const pFar = pose0.pos.clone().addScaledVector(pose0.gazeFwd, 275).addScaledVector(pose0.gazeRight, 58).addScaledVector(pose0.gazeUp, 28);
    this.pyro.detonate(pFar, 'chrysanthemum', 1.70, 'crimsonGold', null, true);

    const pMid = pose0.pos.clone().addScaledVector(pose0.gazeFwd, 126).addScaledVector(pose0.gazeRight, 26).addScaledVector(pose0.gazeUp, 10);
    this.pyro.detonate(pMid, 'kamuroWillow', 1.38, 'kamuroGold');

    const poseRise = this.getChoreographedPoseAt(0.65);
    const pRise = poseRise.pos.clone().addScaledVector(poseRise.gazeFwd, 124).addScaledVector(poseRise.gazeRight, -28).addScaledVector(poseRise.gazeUp, 12);
    const s1 = pRise.clone();
    s1.y = WATER_Y + 4;
    this.pyro.launchRocket(pRise, { startPos: s1, type: 'peonyRing', palette: 'sapphireCyan', scale: 1.32, flightTime: 0.60 });
  }

  setSteer(nx, ny) {
    this.targetSteerX = THREE.MathUtils.clamp(nx, -1, 1);
    this.targetSteerY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  addLookAroundDelta(dx, dy) {
    this.targetLookYawOffset = THREE.MathUtils.clamp(this.targetLookYawOffset - dx * 2.6, -2.85, 2.85);
    this.targetLookPitchOffset = THREE.MathUtils.clamp(this.targetLookPitchOffset - dy * 1.4, -0.75, 0.85);
  }

  resetLookAround() {
    this.targetLookYawOffset = 0;
    this.targetLookPitchOffset = 0;
  }

  // ☝️ Single-Index-Finger Directional FPV Steering: smoothly rotates camera azimuth & elevation toward finger tip!
  setGestureLookTarget(tipX, tipY) {
    const nx = THREE.MathUtils.clamp(tipX, -1, 1);
    const ny = THREE.MathUtils.clamp(tipY, -1, 1);
    this.targetLookYawOffset = THREE.MathUtils.clamp(-nx * 1.75, -2.2, 2.2);
    this.targetLookPitchOffset = THREE.MathUtils.clamp(ny * 0.65, -0.68, 0.72);
  }

  setKey(key, down) {
    const k = key.toLowerCase();
    if (k in this.keys) this.keys[k] = down;
  }

  addShake(amount) {
    this.shake = Math.min(1.85, this.shake + amount);
  }

  triggerBeatPunch(strength = 1.0) {
    this.fovKick = Math.min(8.5, this.fovKick + 4.8 * strength);
    this.shake = Math.min(1.65, this.shake + 0.52 * strength);
    this.beatFlash = Math.min(1.0, Math.max(this.beatFlash, 0.78 * strength));
    this._rollKickSign *= -1;
    this.rollKick = THREE.MathUtils.clamp(this.rollKick + this._rollKickSign * 0.085 * strength, -0.15, 0.15);
    this.onBeatHit(strength);
  }

  fireAhead(ndcX = 0, ndcY = 0, instant = false, forcedType = null, forcedPal = null) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const target = ray.ray.origin.clone().addScaledVector(ray.ray.direction, 120 + Math.random() * 24);
    target.y = Math.max(target.y, -8);
    const type = forcedType || RANDOM_TYPES[Math.floor(Math.random() * RANDOM_TYPES.length)];
    const pal = forcedPal || RANDOM_PALS[Math.floor(Math.random() * RANDOM_PALS.length)];
    if (instant) {
      this.pyro.detonate(target, type, 1.38, pal, this.camera.quaternion.clone());
      this.triggerBeatPunch(0.55);
    } else {
      const startPos = target.clone();
      startPos.y = WATER_Y + 4;
      startPos.x += (Math.random() - 0.5) * 16;
      startPos.z += (Math.random() - 0.5) * 16;
      this.pyro.launchRocket(target, {
        startPos,
        type,
        scale: 1.40,
        palette: pal,
        flightTime: 0.48,
        facingQuat: this.camera.quaternion.clone(),
        onDetonate: () => this.triggerBeatPunch(0.50),
      });
    }
  }

  // 👌 Pinch Rapid-Fire Volley (连射): launches 4 rhythmic multi-color waterline rockets arcing around target!
  fireRapidBurst(ndcX = 0, ndcY = 0) {
    const offsets = [
      [0, 0.02],
      [-0.22, 0.10],
      [0.22, 0.08],
      [0.0, 0.16],
    ];
    const types = ['chrysanthemum', 'heartBurst', 'peonyRing', 'kamuroWillow'];
    const pals = ['kamuroGold', 'sakuraRose', 'sapphireCyan', 'crimsonGold'];
    offsets.forEach(([ox, oy], idx) => {
      setTimeout(() => {
        const tx = THREE.MathUtils.clamp(ndcX + ox, -0.82, 0.82);
        const ty = THREE.MathUtils.clamp(ndcY + oy, -0.55, 0.72);
        this.fireAhead(tx, ty, false, types[idx], pals[idx]);
      }, idx * 125);
    });
  }

  fireWaterfrontWave() {
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    const center = this.camera.position.clone().addScaledVector(forward, 146);
    center.y = Math.max(center.y + 12, 18);
    this.pyro.launchWaterfrontWave(center, right, 1.28);
    this.triggerBeatPunch(0.75);
  }

  // BOLD HEITI `2027` CLIMAX:
  // Placed along clean level forward axis (~72% viewport width, ZERO clipping!), saving `finaleBasis`
  // so all 6 waves of finale celebratory fireworks symmetrically frame `2027` without blocking it!
  launch2027Climax(flightTime = 0.91, isManual = false) {
    const rawFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const horizFwd = new THREE.Vector3(rawFwd.x, 0, rawFwd.z);
    if (horizFwd.lengthSq() < 0.001) horizFwd.set(0, 0, -1);
    horizFwd.normalize();
    const horizRight = new THREE.Vector3().crossVectors(horizFwd, this._up).normalize();

    const dist = 118;
    const vFovRad = THREE.MathUtils.degToRad(76);
    const visH = 2 * dist * Math.tan(vFovRad * 0.5);
    const visW = visH * Math.max(0.42, this.camera.aspect);
    const scaleByW = (visW * 0.84) / 112.0;
    const scaleByH = (visH * 0.54) / 42.0;
    const adaptiveScale = THREE.MathUtils.clamp(Math.min(scaleByW, scaleByH), 0.50, 1.80);

    const origin = this.camera.position.clone();
    const center = origin.clone().addScaledVector(horizFwd, dist);
    center.y = Math.max(origin.y + 10, 34);
    this.finaleAnchor = center.clone();
    this.finaleBasis = { origin, fwd: horizFwd.clone(), right: horizRight.clone(), up: this._up.clone() };
    if (isManual) this.manual2027Timer = 5.2;

    const levelLook = new THREE.Matrix4().lookAt(origin, center, this._up);
    const levelQuat = new THREE.Quaternion().setFromRotationMatrix(levelLook);
    this.pyro.launch2027FourBeams(center, levelQuat, adaptiveScale, flightTime);
  }

  // Encore dedication line, framed exactly where `2027` stood.
  launchLoveClimax(flightTime = 0.91) {
    if (!this.finaleAnchor || !this.finaleBasis) {
      // Fallback (e.g. debug jump straight into the encore): frame it like 2027.
      const rawFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      const horizFwd = new THREE.Vector3(rawFwd.x, 0, rawFwd.z);
      if (horizFwd.lengthSq() < 0.001) horizFwd.set(0, 0, -1);
      horizFwd.normalize();
      const horizRight = new THREE.Vector3().crossVectors(horizFwd, this._up).normalize();
      const origin = this.camera.position.clone();
      const center = origin.clone().addScaledVector(horizFwd, 118);
      center.y = Math.max(origin.y + 10, 34);
      this.finaleAnchor = center;
      this.finaleBasis = { origin, fwd: horizFwd, right: horizRight, up: this._up.clone() };
    }
    const dist = 118;
    const vFovRad = THREE.MathUtils.degToRad(76);
    const visH = 2 * dist * Math.tan(vFovRad * 0.5);
    const visW = visH * Math.max(0.42, this.camera.aspect);
    let adaptiveScale = THREE.MathUtils.clamp(Math.min((visW * 0.84) / 112.0, (visH * 0.54) / 42.0), 0.50, 1.80);
    // Seven characters need breathing room on portrait phones (camera also pushes in).
    if (this.camera.aspect < 0.85) adaptiveScale *= 0.80;
    const b = this.finaleBasis;
    const levelLook = new THREE.Matrix4().lookAt(b.origin, this.finaleAnchor, this._up);
    const levelQuat = new THREE.Quaternion().setFromRotationMatrix(levelLook);
    this.pyro.launchLoveBeams(this.finaleAnchor.clone(), levelQuat, adaptiveScale, flightTime);
  }

  _launchCue(c, customFlight = null) {
    const flight = customFlight !== null ? customFlight : c.flight;

    if (c.launch4Beams2027) {
      this.launch2027Climax(flight || 0.91, false);
      return;
    }
    if (c.launchLoveBeams) {
      this.launchLoveClimax(flight || 0.91);
      return;
    }
    if (c.beat2027PunchOnly) {
      this.triggerBeatPunch(c.punch || 1.15);
      return;
    }

    const onBeatDetonate = c.heavy ? () => this.triggerBeatPunch(c.punch || 0.85) : null;

    // JAPANESE SHAKU-DAMA (满屏尺玉二次点亮) blooming behind `2027` aligned squarely to the viewport!
    if (c.finaleShaku) {
      const b = this.finaleBasis || {
        origin: this.camera.position.clone(),
        fwd: new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).setY(0).normalize(),
        right: new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).setY(0).normalize(),
        up: this._up.clone(),
      };
      const pos = b.origin
        .clone()
        .addScaledVector(b.fwd, c.dist || 184)
        .addScaledVector(b.right, c.lat || 0)
        .add(new THREE.Vector3(0, (c.up || 6) + 12, 0));
      const facing = new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().lookAt(b.origin, b.origin.clone().addScaledVector(b.fwd, 235), this._up)
      );
      const startPos = pos.clone();
      startPos.y = WATER_Y + 4;
      this.pyro.launchRocket(pos, {
        startPos,
        type: 'shakuDama',
        scale: c.scale || 1.38,
        palette: 'kamuroGold',
        flightTime: flight || 0.72,
        facingQuat: facing,
        onDetonate: onBeatDetonate,
      });
      return;
    }

    // CELEBRATORY FINALE FIREWORKS AROUND `2027` (Left Flank + Right Mirror Flank + Distant Skyline Center!)
    if (c.finaleFlank) {
      const b = this.finaleBasis || {
        origin: this.camera.position.clone(),
        fwd: new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).setY(0).normalize(),
        right: new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).setY(0).normalize(),
        up: this._up.clone(),
      };
      const facing = new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().lookAt(b.origin, b.origin.clone().addScaledVector(b.fwd, 180), this._up)
      );

      const spawnFlank = (dist, lat, up, type, pal, scale, fDelay = 0, isDist = false, cb = null) => {
        const pos = b.origin
          .clone()
          .addScaledVector(b.fwd, dist)
          .addScaledVector(b.right, lat)
          .add(new THREE.Vector3(0, up + 26, 0));
        pos.y = Math.max(pos.y, -28);
        const startPos = pos.clone();
        startPos.y = WATER_Y + 4;
        startPos.addScaledVector(b.right, lat * 0.14);
        this.pyro.launchRocket(pos, {
          startPos,
          type,
          scale,
          palette: pal,
          flightTime: Math.max(0.15, (flight || 0.72) + fDelay),
          isDistant: isDist,
          facingQuat: facing.clone(),
          curveArcX: lat * 0.08,
          onDetonate: cb,
        });
      };

      const aspectSpan = THREE.MathUtils.clamp(this.camera.aspect, 0.90, 1.45);
      const flankLat = (c.lat || -94) * aspectSpan;
      spawnFlank(c.dist || 240, flankLat, c.up || 30, c.type || 'chrysanthemum', c.pal || 'kamuroGold', c.scale || 1.28, 0, true, onBeatDetonate);
      if (c.mirrorLat !== undefined) {
        spawnFlank(c.dist || 240, c.mirrorLat * aspectSpan, (c.up || 30) + 2, c.mirrorType || c.type || 'chrysanthemum', c.mirrorPal || 'titaniumWhite', c.scale || 1.28, 0.04, true, null);
      }
      if (c.centerFar) {
        spawnFlank(
          c.centerFar.dist || 305,
          c.centerFar.lat || 0,
          c.centerFar.up !== undefined ? c.centerFar.up : -16,
          c.centerFar.type || 'chrysanthemum',
          c.centerFar.pal || 'kamuroGold',
          c.centerFar.scale || 1.15,
          0.06,
          true,
          null
        );
      }
      return;
    }

    if (this.mode === 'free') {
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
      const pos = this.camera.position.clone().addScaledVector(forward, c.dist || 128).addScaledVector(right, c.lat || 0).addScaledVector(up, c.up || 10);
      pos.y = Math.max(pos.y, 12);
      if (c.waterfrontWave) {
        this.pyro.launchWaterfrontWave(pos, right, c.scale || 1.28);
      } else {
        const startPos = pos.clone();
        startPos.y = WATER_Y + 4;
        this.pyro.launchRocket(pos, {
          startPos,
          type: c.type || 'chrysanthemum',
          scale: c.scale || 1.38,
          palette: c.pal || 'kamuroGold',
          flightTime: flight || 0.74,
          isDistant: !!c.isDistant,
          facingQuat: this.camera.quaternion.clone(),
          onDetonate: onBeatDetonate,
        });
      }
      return;
    }

    // Place firework strictly inside the camera's CHOREOGRAPHED multi-angle frame AT `c.beatT`!
    const pose = this.getChoreographedPoseAt(c.beatT);
    const facing = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().lookAt(pose.pos, pose.pos.clone().addScaledVector(pose.gazeFwd, 120), this._up)
    );

    if (c.isDistant) {
      const farPos = pose.pos
        .clone()
        .addScaledVector(pose.gazeFwd, c.dist || 295)
        .addScaledVector(pose.gazeRight, c.lat || 0)
        .addScaledVector(pose.gazeUp, c.up || 32);
      farPos.y = Math.max(farPos.y, 12);
      const farStart = farPos.clone();
      farStart.y = WATER_Y + 4;
      this.pyro.launchRocket(farPos, {
        startPos: farStart,
        type: c.type || 'chrysanthemum',
        scale: c.scale || 1.72,
        palette: c.pal || 'kamuroGold',
        flightTime: flight || 0.74,
        isDistant: true,
        facingQuat: facing,
      });
      return;
    }

    const pos = pose.pos
      .clone()
      .addScaledVector(pose.gazeFwd, c.dist || 128)
      .addScaledVector(pose.gazeRight, c.lat || 0)
      .addScaledVector(pose.gazeUp, c.up !== undefined ? c.up : 10);
    pos.y = c.allowLow ? Math.max(pos.y, WATER_Y + 42) : Math.max(pos.y, 6);

    if (c.waterfrontWave) {
      this.pyro.launchWaterfrontWave(pos, pose.gazeRight, c.scale || 1.28);
      if (onBeatDetonate) {
        const punchStart = pos.clone();
        punchStart.y = WATER_Y + 4;
        this.pyro.launchRocket(pos, {
          startPos: punchStart,
          visualOnly: true,
          flightTime: flight || 0.54,
          onDetonate: onBeatDetonate,
        });
      }
      return;
    }

    const startPos = pos.clone();
    startPos.y = WATER_Y + 4;
    if (c.startShift) startPos.addScaledVector(pose.gazeRight, c.startShift);

    this.pyro.launchRocket(pos, {
      startPos,
      type: c.type,
      scale: c.scale,
      palette: c.pal,
      flightTime: flight || 0.74,
      facingQuat: facing.clone(),
      curveArcX: (c.lat || 0) * 0.14,
      onDetonate: onBeatDetonate,
    });

    if (c.twinType) {
      const twinLat = c.twinLat !== undefined ? c.twinLat : -(c.lat || 32);
      const twinPos = pose.pos
        .clone()
        .addScaledVector(pose.gazeFwd, (c.dist || 128) + 12)
        .addScaledVector(pose.gazeRight, twinLat)
        .addScaledVector(pose.gazeUp, (c.up || 10) + 4);
      twinPos.y = Math.max(twinPos.y, 8);
      const twinStart = twinPos.clone();
      twinStart.y = WATER_Y + 4;
      twinStart.addScaledVector(pose.gazeRight, twinLat > 0 ? 12 : -12);
      this.pyro.launchRocket(twinPos, {
        startPos: twinStart,
        type: c.twinType,
        scale: c.scale * 0.94,
        palette: c.twinPal || 'kamuroGold',
        flightTime: (flight || 0.74) + 0.03,
        facingQuat: facing.clone(),
        curveArcX: twinLat * 0.12,
      });
    }

    if (c.thirdType) {
      const thirdLat = c.thirdLat !== undefined ? c.thirdLat : 36;
      const thirdPos = pose.pos
        .clone()
        .addScaledVector(pose.gazeFwd, (c.dist || 128) + 16)
        .addScaledVector(pose.gazeRight, thirdLat)
        .addScaledVector(pose.gazeUp, (c.up || 10) + 5);
      thirdPos.y = Math.max(thirdPos.y, 8);
      const thirdStart = thirdPos.clone();
      thirdStart.y = WATER_Y + 4;
      thirdStart.addScaledVector(pose.gazeRight, thirdLat > 0 ? 14 : -14);
      this.pyro.launchRocket(thirdPos, {
        startPos: thirdStart,
        type: c.thirdType,
        scale: c.scale * 0.92,
        palette: c.thirdPal || 'sakuraRose',
        flightTime: (flight || 0.74) + 0.06,
        facingQuat: facing.clone(),
        curveArcX: thirdLat * 0.12,
      });
    }

    if (c.far) {
      const farPos = pose.pos
        .clone()
        .addScaledVector(pose.gazeFwd, c.far.dist || 295)
        .addScaledVector(pose.gazeRight, c.far.lat || 60)
        .addScaledVector(pose.gazeUp, c.far.up || 32);
      farPos.y = Math.max(farPos.y, 12);
      const farStart = farPos.clone();
      farStart.y = WATER_Y + 4;
      this.pyro.launchRocket(farPos, {
        startPos: farStart,
        type: c.far.type || 'chrysanthemum',
        scale: c.far.scale || 1.72,
        palette: c.far.pal || 'kamuroGold',
        flightTime: (flight || 0.74) + 0.04,
        isDistant: true,
        facingQuat: facing.clone(),
      });
    }
  }

  jumpTo(tSec) {
    this.loopTime = ((tSec % LOOP_DURATION) + LOOP_DURATION) % LOOP_DURATION;
    this.prevLoopTime = this.loopTime;
    this._audioBase = this.loopTime >= BGM_DURATION ? BGM_DURATION : 0;
    this._lastAudioT = null;
    this.justWrapped = false;
    this.firedInCycle.clear();
    this.manual2027Timer = 0;

    this.update(0, 0.016, 1.0, false, false, null, true, true);

    this.cues.forEach((c, idx) => {
      if (c.beatT < this.loopTime - 0.08) {
        this.firedInCycle.add(idx);
      } else if (c.launchT <= this.loopTime && c.beatT > this.loopTime) {
        this.firedInCycle.add(idx);
        const rem = Math.max(0.10, c.beatT - this.loopTime);
        this._launchCue(c, rem);
      }
    });
  }

  update(elapsed, dt, speedMul = 1.0, turbo = false, brake = false, syncedAudioTime = null, snap = false, skipCues = false) {
    this.prevLoopTime = this.loopTime;

    if (syncedAudioTime !== null && Number.isFinite(syncedAudioTime)) {
      // BGM is 30.025s; the visual loop runs 38.606s with the encore. Accumulate
      // one BGM duration per audio wrap so the encore stays on the beat grid.
      if (this._lastAudioT !== null && syncedAudioTime < this._lastAudioT - 1.0) {
        this._audioBase += BGM_DURATION;
      }
      this._lastAudioT = syncedAudioTime;
      const nextT = (this._audioBase + syncedAudioTime) % LOOP_DURATION;
      if (this.prevLoopTime > LOOP_DURATION - 1.5 && nextT < 1.5) {
        this.firedInCycle.clear();
        this.justWrapped = true; // main.js seeks BGM to 0 to realign the next cycle
      }
      this.loopTime = nextT;
    } else if (!snap) {
      this.loopTime += dt * speedMul;
      if (this.loopTime >= LOOP_DURATION) {
        this.loopTime -= LOOP_DURATION;
        this.firedInCycle.clear();
        this.justWrapped = true;
      }
    }

    if (this.manual2027Timer > 0) this.manual2027Timer = Math.max(0, this.manual2027Timer - dt);
    this.inVocalSlowMo = this.mode === 'auto' && this.loopTime >= VOCAL_SLOWMO_START && this.loopTime < VOCAL_SLOWMO_END;

    this.fovKick *= Math.pow(0.84, dt * 60);
    this.rollKick *= Math.pow(0.88, dt * 60);
    this.beatFlash = Math.max(0, this.beatFlash - dt * 3.4);
    this.shake = Math.max(0, this.shake - dt * 2.1);

    this.steerX = THREE.MathUtils.lerp(this.steerX, this.targetSteerX, Math.min(1, dt * 5.2));
    this.steerY = THREE.MathUtils.lerp(this.steerY, this.targetSteerY, Math.min(1, dt * 5.2));
    this.lookYawOffset = THREE.MathUtils.lerp(this.lookYawOffset, this.targetLookYawOffset, Math.min(1, dt * 6.5));
    this.lookPitchOffset = THREE.MathUtils.lerp(this.lookPitchOffset, this.targetLookPitchOffset, Math.min(1, dt * 6.5));

    // Authentic FPV racing-drone shockwave shake + subtle continuous high-speed wind buffeting!
    // Calms cleanly during Vocal Slow-Mo and late 2027 afterglow so emotion breathes while flight feels visceral!
    const isCalmFlight = this.inVocalSlowMo || this.loopTime >= 28.4;
    const windTremor = isCalmFlight ? 0.04 : this.loopTime >= 24.25 ? 0.08 : 0.22;
    const totalShake = this.shake * 1.15 + windTremor;
    const sx = (Math.sin(elapsed * 43.0) + Math.cos(elapsed * 67.0) * 0.55 + Math.sin(elapsed * 19.0) * 0.35) * totalShake;
    const sy = (Math.cos(elapsed * 49.0) + Math.sin(elapsed * 73.0) * 0.55 + Math.cos(elapsed * 23.0) * 0.35) * totalShake;
    const shakeRoll = Math.sin(elapsed * 31.0) * this.shake * 0.022;

    if (this.mode === 'free') {
      const keyYaw = (this.keys.a ? 1 : 0) - (this.keys.d ? 1 : 0);
      const keyPitch = (this.keys.w ? 1 : 0) - (this.keys.s ? 1 : 0);
      const yawInput = THREE.MathUtils.clamp(-this.steerX * 1.15 + keyYaw * 0.9, -1.2, 1.2);
      const pitchInput = THREE.MathUtils.clamp(this.steerY * 0.95 + keyPitch * 0.85, -1.0, 1.0);

      this.freeYaw += yawInput * 1.35 * dt;
      this.freePitch = THREE.MathUtils.clamp(this.freePitch + pitchInput * 0.95 * dt, -0.78, 0.78);

      const targetSpd = brake ? 8 : turbo ? 96 : 46;
      this.freeSpeed = THREE.MathUtils.lerp(this.freeSpeed, targetSpd, Math.min(1, dt * 4.5));

      const targetRoll = THREE.MathUtils.clamp(yawInput * 0.45, -0.55, 0.55) + this.rollKick;
      this.curRoll = THREE.MathUtils.lerp(this.curRoll, targetRoll, Math.min(1, dt * 6.0));

      const euler = new THREE.Euler(this.freePitch, this.freeYaw, this.curRoll, 'YXZ');
      this._q.setFromEuler(euler);
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this._q).normalize();

      this.curPos.addScaledVector(forward, this.freeSpeed * dt);
      this.curPos.y = THREE.MathUtils.clamp(this.curPos.y, -55, 220);
      const horizR = Math.hypot(this.curPos.x, this.curPos.z);
      if (horizR > 540) {
        this.curPos.x *= 540 / horizR;
        this.curPos.z *= 540 / horizR;
      }

      const desiredFov = (turbo ? 90 : brake ? 70 : 78) + this.fovKick;
      this.curFov = THREE.MathUtils.lerp(this.curFov, desiredFov, Math.min(1, dt * 8.0));

      this.camera.position.set(this.curPos.x + sx, this.curPos.y + sy, this.curPos.z);
      this.camera.quaternion.copy(this._q);
    } else {
      const isFinale = this.loopTime >= 24.25 || this.manual2027Timer > 0;
      if (!isFinale) {
        this.finaleAnchor = null;
        this.finaleBasis = null;
      }

      const pose = this.getChoreographedPoseAt(this.loopTime);

      let desiredPos;
      if (isFinale && this.finaleAnchor) {
        desiredPos = this.manual2027Timer > 0 ? this.curPos.clone() : pose.pos.clone();
        if (this.loopTime >= 24.25 && this.finaleBasis) {
          // Gentle emotional slow push-in toward `2027` (never shrinks away on 2K/4K screens!)
          const dtFin = Math.min(Math.max(0, this.loopTime - 24.29), 5.775);
          desiredPos.addScaledVector(this.finaleBasis.fwd, dtFin * 1.6);
          desiredPos.addScaledVector(this.finaleBasis.right, Math.sin((this.loopTime - 24.29) * 0.52) * 6.5);
        }
      } else {
        desiredPos = pose.pos.clone().addScaledVector(pose.baseRight, this.steerX * 6.0);
        desiredPos.y += this.steerY * 3.5;
      }

      const desiredLook = isFinale && this.finaleAnchor
        ? this.finaleAnchor.clone().add(new THREE.Vector3(0, -14.0, 0))
        : desiredPos
            .clone()
            .addScaledVector(pose.gazeFwd, 120)
            .addScaledVector(pose.gazeRight, this.steerX * 9.0)
            .addScaledVector(pose.gazeUp, this.steerY * 6.5);

      const desiredRoll = isFinale ? shakeRoll : pose.choreoRoll - this.steerX * 0.12 + this.rollKick + shakeRoll;
      const slowFovPull = this.inVocalSlowMo || brake ? -5.0 : 0;
      const desiredFov = (turbo ? 85 : pose.baseFov) + this.fovKick + slowFovPull;

      const k = snap ? 1 : Math.min(1, dt * 5.8);
      this.curPos.lerp(desiredPos, k);
      this.curLook.lerp(desiredLook, snap ? 1 : Math.min(1, dt * 6.5));
      this.curRoll = THREE.MathUtils.lerp(this.curRoll, desiredRoll, snap ? 1 : Math.min(1, dt * 5.8));
      this.curFov = THREE.MathUtils.lerp(this.curFov, desiredFov, snap ? 1 : Math.min(1, dt * 8.5));

      this.camera.position.set(this.curPos.x + sx, this.curPos.y + sy, this.curPos.z);
      this._mat.lookAt(this.camera.position, this.curLook, this._up);
      this._q.setFromRotationMatrix(this._mat);
      this.camera.quaternion.copy(this._q);

      if (!isFinale && (Math.abs(this.lookYawOffset) > 0.002 || Math.abs(this.lookPitchOffset) > 0.002)) {
        this.camera.rotateY(this.lookYawOffset);
        this.camera.rotateX(this.lookPitchOffset);
      }
      this.camera.rotateZ(this.curRoll);
    }

    if (Math.abs(this.camera.fov - this.curFov) > 0.04) {
      this.camera.fov = this.curFov;
      this.camera.updateProjectionMatrix();
    }

    if (skipCues) return;

    for (let i = 0; i < this.cues.length; i++) {
      const c = this.cues[i];
      if (!this.firedInCycle.has(i) && this.loopTime >= c.launchT && (this.loopTime - c.launchT < 0.40 || this.prevLoopTime <= c.launchT)) {
        this.firedInCycle.add(i);
        this._launchCue(c);
      }
    }
  }
}
