/* XO Neon — synthesized audio (Web Audio API, no files). Plain script, no modules. */
(function () {
  'use strict';
  window.XO = window.XO || {};

  var Ctor = window.AudioContext || window.webkitAudioContext;

  // ---------- persistence ----------
  function readBool(key, def) {
    try {
      var v = window.localStorage.getItem(key);
      if (v === null || v === undefined) return def;
      return v !== '0' && v !== 'false';
    } catch (e) { return def; }
  }
  function writeBool(key, b) {
    try { window.localStorage.setItem(key, b ? '1' : '0'); } catch (e) { /* ignore */ }
  }

  // ---------- constants ----------
  var MUSIC_LEVEL = 0.22;
  var SFX_LEVEL = 0.55;
  var FADE = 0.6;
  var CHORD_DUR = 4.4;          // seconds per chord (Neon Space Pad)
  var ATTACK = 0.55;
  var RELEASE = 1.8;
  var LOOKAHEAD = 1.5;        // seconds scheduled ahead
  var TICK_MS = 200;

  // Neon Space Pad: Cmaj7 → Am → Dm9 → G/B (frequencies in Hz)
  var CHORDS = [
    [130.81, 196.0, 246.94, 329.63],
    [110.0, 164.81, 220.0, 261.63],
    [146.83, 220.0, 261.63, 329.63],
    [123.47, 196.0, 246.94, 293.66]
  ];

  // ---------- state ----------
  var ctx = null, master = null, musicGain = null, musicBus = null, sfxGain = null;
  var musicEnabled = readBool('xo.music', true);
  var sfxEnabled = readBool('xo.sfx', true);
  var musicRequested = false;
  var musicPlaying = false;
  var timer = null;
  var chordIndex = 0, nextChordTime = 0;
  var session = null;         // { gain, voices } — one per music start, so stop/restart never overlaps
  var wasRunning = false;

  function isRunning() { return !!ctx && ctx.state === 'running'; }

  // ---------- graph ----------
  function buildGraph() {
    master = ctx.createGain();
    master.gain.value = 1;
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.005;
    comp.release.value = 0.25;
    master.connect(comp);
    comp.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = MUSIC_LEVEL;
    musicGain.connect(master);

    musicBus = ctx.createGain();
    musicBus.gain.value = 1;
    musicBus.connect(musicGain);

    // light feedback-delay "reverb"
    var send = ctx.createGain(); send.gain.value = 0.4;
    var delay = ctx.createDelay(2); delay.delayTime.value = 0.4;
    var fbFilter = ctx.createBiquadFilter(); fbFilter.type = 'lowpass'; fbFilter.frequency.value = 1800;
    var feedback = ctx.createGain(); feedback.gain.value = 0.32;
    var wet = ctx.createGain(); wet.gain.value = 0.55;
    musicBus.connect(send);
    send.connect(delay);
    delay.connect(fbFilter);
    fbFilter.connect(feedback);
    feedback.connect(delay);
    fbFilter.connect(wet);
    wet.connect(musicGain);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = SFX_LEVEL;
    sfxGain.connect(master);
  }

  function ensureContext() {
    if (ctx || !Ctor) return ctx;
    try {
      ctx = new Ctor();
      buildGraph();
      ctx.onstatechange = function () {
        if (ctx.state === 'running') updateMusic();
      };
    } catch (e) {
      ctx = null;
    }
    return ctx;
  }

  // ---------- music voices ----------
  function track(osc, extra) {
    var voices = session.voices;
    voices.add(osc);
    osc.onended = function () {
      voices.delete(osc);
      try { osc.disconnect(); } catch (e) { /* ignore */ }
      if (extra) for (var i = 0; i < extra.length; i++) {
        try { extra[i].disconnect(); } catch (e2) { /* ignore */ }
      }
    };
  }

  function scheduleChord(t, freqs) {
    for (var i = 0; i < freqs.length; i++) {
      var start = t + i * 0.15;
      var stopAt = start + CHORD_DUR + RELEASE;
      var freq = freqs[i];

      var osc1 = ctx.createOscillator();
      var osc2 = ctx.createOscillator();
      var filter = ctx.createBiquadFilter();
      var env = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(freq, start);
      osc2.frequency.setValueAtTime(freq * 1.0025, start);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(850, start);

      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.16, start + ATTACK);
      env.gain.exponentialRampToValueAtTime(0.0001, stopAt);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(env);
      env.connect(session.gain);

      track(osc1, [filter, env]);
      track(osc2);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(stopAt + 0.05);
      osc2.stop(stopAt + 0.05);
    }
  }

  function tick() {
    if (!musicPlaying || !isRunning()) return;
    var now = ctx.currentTime;
    var horizon = now + LOOKAHEAD;
    if (nextChordTime < now - 0.25) nextChordTime = now + 0.05;

    while (nextChordTime < horizon) {
      scheduleChord(nextChordTime, CHORDS[chordIndex]);
      chordIndex = (chordIndex + 1) % CHORDS.length;
      nextChordTime += CHORD_DUR;
    }
  }

  function fadeTo(param, value, dur) {
    var now = ctx.currentTime;
    param.cancelScheduledValues(now);
    param.setValueAtTime(param.value, now);
    param.linearRampToValueAtTime(value, now + dur);
  }

  function beginMusic() {
    musicPlaying = true;
    var now = ctx.currentTime;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(1, now + FADE);
    g.connect(musicBus);
    session = { gain: g, voices: new Set() };
    nextChordTime = now + 0.1;
    tick();
    if (!timer) timer = setInterval(tick, TICK_MS);
  }

  function endMusic() {
    musicPlaying = false;
    if (timer) { clearInterval(timer); timer = null; }
    var s = session;
    session = null;
    if (!ctx || !s) return;
    fadeTo(s.gain.gain, 0, FADE);
    var stopAt = ctx.currentTime + FADE + 0.05;
    s.voices.forEach(function (osc) {
      try { osc.stop(stopAt); } catch (e) { /* older engines: let it end naturally (muted) */ }
    });
    setTimeout(function () {
      if (!s.voices.size) { try { s.gain.disconnect(); } catch (e) { /* ignore */ } }
    }, (FADE + 1.5) * 1000);
  }

  function updateMusic() {
    if (!ctx) return;
    var should = musicEnabled && musicRequested;
    if (should && !musicPlaying && isRunning()) beginMusic();
    else if (!should && musicPlaying) endMusic();
  }

  // ---------- SFX ----------
  function tone(freq, start, dur, opts) {
    opts = opts || {};
    var osc = ctx.createOscillator();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (opts.glideTo) osc.frequency.exponentialRampToValueAtTime(opts.glideTo, start + (opts.glideTime || dur * 0.6));
    var g = ctx.createGain();
    var peak = opts.peak || 0.3;
    var atk = opts.attack || 0.005;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(peak, start + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    var last = g;
    osc.connect(g);
    var nodes = [g];
    if (opts.lowpass) {
      var f = ctx.createBiquadFilter();
      f.type = 'lowpass'; f.frequency.value = opts.lowpass;
      g.connect(f); last = f; nodes.push(f);
    }
    last.connect(sfxGain);
    osc.onended = function () {
      try { osc.disconnect(); } catch (e) { /* ignore */ }
      for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e2) { /* ignore */ } }
    };
    osc.start(start);
    osc.stop(start + dur + 0.05);
  }

  var SFX = {
    moveX: function (t) {
      tone(1320, t, 0.13, { type: 'triangle', glideTo: 880, glideTime: 0.07, peak: 0.28, lowpass: 4000 });
      tone(2640, t, 0.04, { peak: 0.05 });
    },
    moveO: function (t) {
      tone(520, t, 0.18, { glideTo: 420, glideTime: 0.09, peak: 0.42 });
      tone(1040, t, 0.06, { peak: 0.05 });
    },
    win: function (t) {
      var notes = [523.25, 659.25, 783.99, 1046.5];
      for (var i = 0; i < notes.length; i++) {
        var last = i === notes.length - 1;
        tone(notes[i], t + i * 0.11, last ? 0.9 : 0.45, { type: 'triangle', peak: 0.22, lowpass: 3500 });
        tone(notes[i] * 2, t + i * 0.11, last ? 0.6 : 0.25, { peak: 0.04 });
      }
    },
    lose: function (t) {
      var notes = [659.25, 523.25, 440];
      for (var i = 0; i < notes.length; i++) {
        tone(notes[i], t + i * 0.18, i === notes.length - 1 ? 0.8 : 0.45, { peak: 0.24, attack: 0.012, lowpass: 2200 });
      }
    },
    draw: function (t) {
      tone(440, t, 0.4, { type: 'triangle', peak: 0.18, attack: 0.01, lowpass: 2500 });
      tone(659.25, t + 0.16, 0.55, { type: 'triangle', peak: 0.16, attack: 0.01, lowpass: 2500 });
    },
    click: function (t) {
      tone(1100, t, 0.045, { glideTo: 900, glideTime: 0.03, peak: 0.12 });
    }
  };

  function play(name) {
    if (!sfxEnabled || !isRunning() || !SFX[name]) return;
    try { SFX[name](ctx.currentTime + 0.005); } catch (e) { /* ignore */ }
  }

  // ---------- public API ----------
  function unlock() {
    if (!Ctor) return Promise.resolve(false);
    if (!ensureContext()) return Promise.resolve(false);
    if (isRunning()) { updateMusic(); return Promise.resolve(true); }
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        if (isRunning()) updateMusic();
        resolve(isRunning());
      }
      try {
        // iOS/WebKit: play a silent buffer within the gesture
        var buf = ctx.createBuffer(1, 1, 22050);
        var src = ctx.createBufferSource();
        src.buffer = buf; src.connect(ctx.destination); src.start(0);
      } catch (e) { /* ignore */ }
      try {
        var p = ctx.resume();
        if (p && typeof p.then === 'function') p.then(finish, finish);
      } catch (e) { /* ignore */ }
      // resume() may stay pending without a user gesture; don't hang
      setTimeout(finish, 350);
    });
  }

  function startMusic() {
    musicRequested = true;
    updateMusic();
  }

  function setMusicEnabled(b) {
    musicEnabled = !!b;
    writeBool('xo.music', musicEnabled);
    updateMusic();
  }

  function setSfxEnabled(b) {
    sfxEnabled = !!b;
    writeBool('xo.sfx', sfxEnabled);
  }

  // ---------- lifecycle ----------
  function onHide() {
    if (ctx && ctx.state === 'running') {
      wasRunning = true;
      try { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* ignore */ }
    }
  }
  function onShow() {
    if (ctx && wasRunning) {
      wasRunning = false;
      try { var p = ctx.resume(); if (p && p.catch) p.catch(function () {}); } catch (e) { /* ignore */ }
    }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) onHide(); else onShow();
  });
  window.addEventListener('pagehide', onHide);
  window.addEventListener('pageshow', function () { if (!document.hidden) onShow(); });

  window.XO.audio = {
    unlock: unlock,
    isRunning: isRunning,
    startMusic: startMusic,
    setMusicEnabled: setMusicEnabled,
    isMusicEnabled: function () { return musicEnabled; },
    setSfxEnabled: setSfxEnabled,
    isSfxEnabled: function () { return sfxEnabled; },
    play: play
  };
})();
