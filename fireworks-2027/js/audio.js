// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Project: 2027 跨年烟火大会 (flight-to-2027)
// Author: 吮指原味小p (cccwinp) — https://v.douyin.com/0xs1NcfouF0/
// Repo: https://github.com/cccwinp/flight-to-2027
// Non-commercial use only. Keep author attribution & LICENSE notice intact.

// Real Reference Music Engine (assets/bgm.mp3) + Real-Time Bass Analyser + Cinema Spatial Pyrotechnic SFX!
// Tastefully layers realistic harbor firework booms, rising rocket air-whooshes, and Shaku-dama crackling gold rain
// beneath the song so explosions feel tactile, immersive & epic without ever muddying the music!

export class MusicBeatEngine {
  constructor(src = './assets/bgm.mp3') {
    this.src = src;
    this.audioEl = new Audio(src);
    this.audioEl.loop = true;
    this.audioEl.preload = 'auto';
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.volume = 0.88;

    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
    this.sfxGain = null;
    this.noiseBuf = null;

    this.isPlaying = false;
    this.muted = false;
    this.bassEnergy = 0;
    this.trebleEnergy = 0;
    this.beatPulse = 0;
    this._prevBass = 0;
    this._lastBoomTime = 0;
    this._lastLaunchTime = 0;
  }

  _ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    this.ctx = new AC();
    const mediaSrc = this.ctx.createMediaElementSource(this.audioEl);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.72;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.muted ? 0 : 0.94;

    mediaSrc.connect(this.analyser);
    this.analyser.connect(this.musicGain);
    this.musicGain.connect(this.ctx.destination);

    // Cinema pyrotechnic SFX bus (presence-calibrated to sit organically beside the soundtrack!)
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.muted ? 0 : 0.56;
    this.sfxGain.connect(this.ctx.destination);

    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * 2.0);
    this.noiseBuf = this.ctx.createBuffer(1, len, rate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
  }

  async play() {
    this._ensureContext();
    try {
      await this.audioEl.play();
      this.isPlaying = true;
      return true;
    } catch {
      this.isPlaying = false;
      return false;
    }
  }

  setMuted(m) {
    this.muted = m;
    this.audioEl.muted = m;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(m ? 0 : 0.94, this.ctx.currentTime, 0.05);
    }
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(m ? 0 : 0.56, this.ctx.currentTime, 0.05);
    }
  }

  getCurrentTime() {
    if (this.isPlaying && !this.audioEl.paused && Number.isFinite(this.audioEl.currentTime)) {
      return this.audioEl.currentTime;
    }
    return null;
  }

  seek(tSec) {
    if (Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 1) {
      this.audioEl.currentTime = ((tSec % this.audioEl.duration) + this.audioEl.duration) % this.audioEl.duration;
    }
  }

  // Delicate rising firework rocket air-whoosh (subtle spatial ascent sound from the harbor waterline!)
  playRocketLaunch(pan = 0, isHero = false) {
    if (!this.ctx || !this.sfxGain || this.muted || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    if (!isHero && now - this._lastLaunchTime < 0.28) return;
    this._lastLaunchTime = now;

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const out = panner || this.sfxGain;
    if (panner) {
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      panner.connect(this.sfxGain);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = isHero ? 2.4 : 3.2;
    bp.frequency.setValueAtTime(isHero ? 520 : 680, now);
    bp.frequency.exponentialRampToValueAtTime(isHero ? 1950 : 2200, now + (isHero ? 0.65 : 0.45));

    const g = this.ctx.createGain();
    const peak = isHero ? 0.22 : 0.11;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (isHero ? 0.72 : 0.48));

    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.6);
    src.stop(now + (isHero ? 0.75 : 0.52));
  }

  // Cinema 3-layer spatial firework explosion: Sub-Bass Harbor Thump + Gunpowder Air-Crack + Lingering Crackle Sizzle!
  playFireworkBoom(scale = 1.0, pan = 0, type = 'chrysanthemum') {
    if (!this.ctx || !this.sfxGain || this.muted || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const isMega = type === 'shakuCrackle' || scale >= 1.85;
    if (!isMega && now - this._lastBoomTime < 0.065) return;
    this._lastBoomTime = now;

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const out = panner || this.sfxGain;
    if (panner) {
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      panner.connect(this.sfxGain);
    }

    const s = Math.min(1.6, Math.max(0.4, scale));

    // 1) Deep chest-thump harbor sub-bass shockwave (78Hz -> 26Hz)
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isMega ? 86 : 74, now);
    sub.frequency.exponentialRampToValueAtTime(25, now + (isMega ? 0.55 : 0.36));
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(Math.min(0.55, (isMega ? 0.48 : 0.28) * s), now);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + (isMega ? 0.62 : 0.40));
    sub.connect(subG);
    subG.connect(out);
    sub.start(now);
    sub.stop(now + (isMega ? 0.65 : 0.44));

    // 2) Crisp mid-air gunpowder pop + harbor echo decay
    const pop = this.ctx.createBufferSource();
    pop.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(isMega ? 1100 : 760, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + (isMega ? 0.85 : 0.48));
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(Math.min(0.58, (isMega ? 0.50 : 0.34) * s), now);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + (isMega ? 0.95 : 0.54));
    pop.connect(lp);
    lp.connect(pg);
    pg.connect(out);
    pop.start(now, Math.random() * 0.5);
    pop.stop(now + (isMega ? 1.0 : 0.58));

    // 3) Sparkling high-frequency Hanabi crackle / golden rain sizzle!
    const crackleDur = type === 'shakuCrackle' ? 2.4 : type === 'kamuroWillow' || type === 'strobeWillow' ? 1.35 : 0.92;
    const crackle = this.ctx.createBufferSource();
    crackle.buffer = this.noiseBuf;
    crackle.loop = true;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.Q.value = 1.2;
    hp.frequency.setValueAtTime(type === 'shakuCrackle' ? 6200 : 5200, now + 0.04);
    const cg = this.ctx.createGain();
    const peakC = (type === 'shakuCrackle' ? 0.34 : 0.16) * Math.min(1.4, s);
    cg.gain.setValueAtTime(0.0001, now + 0.03);
    cg.gain.linearRampToValueAtTime(peakC, now + (type === 'shakuCrackle' ? 0.25 : 0.12));
    cg.gain.exponentialRampToValueAtTime(0.0001, now + crackleDur);
    crackle.connect(hp);
    hp.connect(cg);
    cg.connect(out);
    crackle.start(now + 0.03, Math.random() * 0.6);
    crackle.stop(now + crackleDur + 0.05);
  }

  update(dt) {
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3.8);

    if (!this.analyser || !this.freqData || !this.isPlaying || this.audioEl.paused) {
      this.bassEnergy *= 0.92;
      this.trebleEnergy *= 0.92;
      return;
    }

    this.analyser.getByteFrequencyData(this.freqData);

    let bassSum = 0;
    for (let i = 1; i <= 10; i++) bassSum += this.freqData[i];
    const bass = bassSum / (10 * 255);

    let trebSum = 0;
    for (let i = 40; i <= 120; i++) trebSum += this.freqData[i];
    const treb = trebSum / (81 * 255);

    const delta = bass - this._prevBass;
    if (delta > 0.065 && bass > 0.42) {
      this.beatPulse = Math.min(1.0, Math.max(this.beatPulse, delta * 6.5));
    }
    this._prevBass = bass;

    this.bassEnergy += (bass - this.bassEnergy) * Math.min(1, dt * 14);
    this.trebleEnergy += (treb - this.trebleEnergy) * Math.min(1, dt * 10);
  }
}
