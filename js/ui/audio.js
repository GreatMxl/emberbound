/* 零素材 WebAudio 音效与氛围低鸣 */
(function () {
  'use strict';
  const E = globalThis.Ember;
  const A = (E.Audio = { ctx: null, master: null, sfxOn: true, musicOn: true, ready: false });

  A.init = function () {
    if (A.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      A.ctx = new AC();
      A.master = A.ctx.createGain();
      A.master.gain.value = 0.55;
      A.master.connect(A.ctx.destination);
      A.ready = true;
      startAmbience();
    } catch (e) { A.ctx = null; }
  };
  A.unlock = function () {
    A.init();
    try { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); } catch (e) {}
  };
  A.applySettings = function (settings) {
    settings = settings || {};
    A.sfxOn = settings.sfx !== false;
    A.musicOn = settings.music !== false;
    if (A.ambGain) A.ambGain.gain.value = A.musicOn ? 0.045 : 0;
  };
  A.play = function (name) {
    if (!A.sfxOn) return;
    A.unlock();
    if (!A.ctx) return;
    try {
      const ctx = A.ctx, t = ctx.currentTime + 0.001;
      const osc = (freq, dur, type, vol, slide, delay) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t + (delay || 0));
        if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + (delay || 0) + dur);
        g.gain.setValueAtTime(0.0001, t + (delay || 0));
        g.gain.linearRampToValueAtTime(vol || 0.05, t + (delay || 0) + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (delay || 0) + dur);
        o.connect(g); g.connect(A.master);
        o.start(t + (delay || 0)); o.stop(t + (delay || 0) + dur + 0.03);
      };
      const noise = (dur, vol, cutoff, delay) => {
        const len = Math.floor(ctx.sampleRate * dur);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource(); src.buffer = buf;
        const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = cutoff || 800;
        const g = ctx.createGain(); g.gain.value = vol || 0.08;
        src.connect(filter); filter.connect(g); g.connect(A.master);
        src.start(t + (delay || 0));
      };
      switch (name) {
        case 'click': osc(560, 0.045, 'triangle', 0.035, 430); break;
        case 'card': osc(320, 0.07, 'triangle', 0.045, 210); noise(0.06, 0.035, 1700); break;
        case 'attack': noise(0.13, 0.12, 1000); osc(150, 0.14, 'sine', 0.12, 55); break;
        case 'hit': osc(120, 0.14, 'triangle', 0.12, 52); noise(0.08, 0.06, 600); break;
        case 'block': osc(520, 0.1, 'triangle', 0.055, 360); osc(780, 0.07, 'sine', 0.025, 500, 0.015); break;
        case 'gold': osc(920, 0.08, 'sine', 0.045); osc(1380, 0.1, 'sine', 0.04, 1380, 0.065); break;
        case 'heal': osc(392, 0.16, 'sine', 0.05); osc(523, 0.16, 'sine', 0.045, 523, 0.09); osc(659, 0.22, 'sine', 0.04, 659, 0.18); break;
        case 'buff': osc(300, 0.22, 'sine', 0.055, 640); break;
        case 'debuff': osc(340, 0.24, 'sine', 0.055, 150); break;
        case 'burn': noise(0.22, 0.09, 1400); osc(190, 0.2, 'sawtooth', 0.025, 70); break;
        case 'win': osc(392, 0.25, 'triangle', 0.06); osc(523, 0.25, 'triangle', 0.06, 523, 0.13); osc(659, 0.3, 'triangle', 0.06, 659, 0.26); osc(784, 0.6, 'triangle', 0.07, 784, 0.4); break;
        case 'lose': osc(196, 0.5, 'sawtooth', 0.035, 92); osc(147, 0.6, 'sine', 0.06, 62, 0.2); break;
        case 'rest': osc(196, 0.45, 'sine', 0.05); osc(294, 0.5, 'sine', 0.035, 294, 0.15); noise(0.5, 0.025, 500); break;
        case 'relic': osc(523, 0.16, 'sine', 0.05); osc(784, 0.22, 'sine', 0.045, 784, 0.1); osc(1046, 0.35, 'sine', 0.04, 1046, 0.2); break;
        case 'error': osc(170, 0.14, 'square', 0.025, 120); break;
        case 'turn': osc(196, 0.3, 'triangle', 0.05); osc(294, 0.35, 'triangle', 0.035, 294, 0.08); break;
        default: osc(500, 0.05, 'triangle', 0.03, 400);
      }
    } catch (e) { /* 音频失败不应中断游戏 */ }
  };

  let ambStarted = false;
  function startAmbience() {
    if (ambStarted || !A.ctx) return;
    ambStarted = true;
    try {
      const ctx = A.ctx;
      const g = ctx.createGain(); g.gain.value = A.musicOn ? 0.045 : 0;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 340;
      const o1 = ctx.createOscillator(); o1.type = 'sine'; o1.frequency.value = 55;
      const o2 = ctx.createOscillator(); o2.type = 'triangle'; o2.frequency.value = 82.6;
      const o3 = ctx.createOscillator(); o3.type = 'sine'; o3.frequency.value = 110.4;
      const g2 = ctx.createGain(); g2.gain.value = 0.32;
      const g3 = ctx.createGain(); g3.gain.value = 0.12;
      o1.connect(filter); o2.connect(g2); g2.connect(filter); o3.connect(g3); g3.connect(filter);
      filter.connect(g); g.connect(A.master);
      // 缓慢的呼吸
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
      const lg = ctx.createGain(); lg.gain.value = 0.022;
      lfo.connect(lg); lg.connect(g.gain);
      o1.start(); o2.start(); o3.start(); lfo.start();
      A.ambGain = g;
    } catch (e) { /* ignore */ }
  }
})();
