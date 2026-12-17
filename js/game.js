/* XO Neon — game controller (plain script, no modules) */
window.XO = window.XO || {};

(function (XO) {
  'use strict';

  var SCORES_KEY = 'xo.scores';
  var LOAD_MS = 2200;
  var FONT_TIMEOUT_MS = 3000;
  var TOAST_MS = 2000;
  var BACK_EXIT_MS = 2000;

  var MARK_X = '<svg class="mark mark-x" viewBox="0 0 100 100"><path class="mark-path" pathLength="100" d="M28 28 L72 72"/><path class="mark-path mark-path-2" pathLength="100" d="M72 28 L28 72"/></svg>';
  var MARK_O = '<svg class="mark mark-o" viewBox="0 0 100 100"><circle class="mark-path" pathLength="100" cx="50" cy="50" r="24"/></svg>';

  var state = {
    mode: 'ai',
    difficulty: 'easy',
    p1Symbol: 'X',
    board: emptyBoard(),
    current: 'X',
    starter: 'X',
    over: false,
    locked: false,
    scores: null
  };

  var el = {};
  var cells = [];
  var roundId = 0;
  var botTimer = null;
  var toastTimer = null;
  var lastResult = null;   // { winner, draw } of the finished round (for re-render on lang change)
  var lastBackAt = 0;
  var suppressPop = false;
  var booted = false;

  /* ---------- small helpers ---------- */

  function emptyBoard() { return [null, null, null, null, null, null, null, null, null]; }
  function other(sym) { return sym === 'X' ? 'O' : 'X'; }
  function $(id) { return document.getElementById(id); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function symClass(sym) { return sym === 'X' ? 'is-x' : 'is-o'; }
  function setSymClass(node, cls) {
    if (!node) return;
    node.classList.remove('is-x', 'is-o', 'is-draw');
    if (cls) node.classList.add(cls);
  }

  function t(key, params) {
    try { if (XO.i18n && XO.i18n.t) return XO.i18n.t(key, params); } catch (e) { /* noop */ }
    return key;
  }
  function num(n) {
    try { if (XO.i18n && XO.i18n.num) return XO.i18n.num(n); } catch (e) { /* noop */ }
    return String(n);
  }
  function applyI18n(root) {
    try { if (XO.i18n && XO.i18n.apply) XO.i18n.apply(root || document); } catch (e) { /* noop */ }
  }
  function getLang() {
    try { if (XO.i18n && XO.i18n.getLang) return XO.i18n.getLang(); } catch (e) { /* noop */ }
    return 'fa';
  }

  // Safe call into XO.audio; returns the method's result or `fallback`.
  function audio(method, arg, fallback) {
    try {
      if (XO.audio && typeof XO.audio[method] === 'function') return XO.audio[method](arg);
    } catch (e) { /* noop */ }
    return fallback;
  }
  function sfx(name) { audio('play', name); }
  function unlockAudio() {
    var p = audio('unlock', undefined, false);
    return (p && typeof p.then === 'function') ? p.then(function (v) { return !!v; }, function () { return false; }) : Promise.resolve(!!p);
  }
  function unlockAndStartMusic() {
    return unlockAudio().then(function (ok) { audio('startMusic'); return ok; });
  }

  /* ---------- scores ---------- */

  function defaultScores() {
    return {
      pvp: { p1: 0, p2: 0, draw: 0 },
      'ai-easy': { win: 0, loss: 0, draw: 0 },
      'ai-medium': { win: 0, loss: 0, draw: 0 },
      'ai-hard': { win: 0, loss: 0, draw: 0 }
    };
  }

  function loadScores() {
    var s = defaultScores();
    try {
      var raw = JSON.parse(localStorage.getItem(SCORES_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        Object.keys(s).forEach(function (k) {
          if (!raw[k] || typeof raw[k] !== 'object') return;
          Object.keys(s[k]).forEach(function (f) {
            var v = parseInt(raw[k][f], 10);
            if (v >= 0) s[k][f] = v;
          });
        });
      }
    } catch (e) { /* noop */ }
    return s;
  }

  function saveScores() {
    try { localStorage.setItem(SCORES_KEY, JSON.stringify(state.scores)); } catch (e) { /* noop */ }
  }

  function scoreKey() { return state.mode === 'pvp' ? 'pvp' : 'ai-' + state.difficulty; }

  /* ---------- screens / toast ---------- */

  function showScreen(id) {
    $$('.screen').forEach(function (s) { s.classList.toggle('is-active', s.id === id); });
  }
  function activeScreen() {
    var s = document.querySelector('.screen.is-active');
    return s ? s.id : '';
  }

  function toast(msg) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('is-visible'); }, TOAST_MS);
  }

  /* ---------- menu ---------- */

  function selectSeg(attr, value) {
    $$('.seg-btn[' + attr + ']').forEach(function (b) {
      var on = b.getAttribute(attr) === value;
      b.classList.toggle('is-selected', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function syncMenu() {
    selectSeg('data-mode', state.mode);
    selectSeg('data-difficulty', state.difficulty);
    selectSeg('data-symbol', state.p1Symbol);
    if (el.difficultyGroup) el.difficultyGroup.classList.toggle('is-hidden', state.mode === 'pvp');
    if (el.symbolLabel) {
      el.symbolLabel.setAttribute('data-i18n', state.mode === 'pvp' ? 'chooseSymbolP1' : 'chooseSymbol');
      applyI18n(el.symbolLabel.parentNode || el.symbolLabel);
    }
  }

  function onMenuClick(e) {
    var b = e.target.closest ? e.target.closest('.seg-btn') : null;
    if (!b) return;
    if (b.hasAttribute('data-mode')) state.mode = b.getAttribute('data-mode') === 'pvp' ? 'pvp' : 'ai';
    else if (b.hasAttribute('data-difficulty')) {
      var diff = b.getAttribute('data-difficulty');
      state.difficulty = (diff === 'hard' || diff === 'medium') ? diff : 'easy';
    }
    else if (b.hasAttribute('data-symbol')) state.p1Symbol = b.getAttribute('data-symbol') === 'O' ? 'O' : 'X';
    else return;
    syncMenu();
  }

  /* ---------- game rendering ---------- */

  function cardParts(card) {
    return card ? {
      sym: card.querySelector('.player-symbol'),
      name: card.querySelector('.player-name'),
      score: card.querySelector('.player-score')
    } : {};
  }

  function renderCards() {
    var pvp = state.mode === 'pvp';
    var defs = [
      { card: el.card1, sym: state.p1Symbol, name: pvp ? 'player1' : 'you' },
      { card: el.card2, sym: other(state.p1Symbol), name: pvp ? 'player2' : 'bot' }
    ];
    defs.forEach(function (d) {
      if (!d.card) return;
      var p = cardParts(d.card);
      setSymClass(d.card, symClass(d.sym));
      if (p.sym) p.sym.textContent = d.sym;
      if (p.name) p.name.setAttribute('data-i18n', d.name);
      applyI18n(d.card);
    });
    renderScores();
  }

  function renderScores() {
    var s = state.scores[scoreKey()];
    var pvp = state.mode === 'pvp';
    var p1 = cardParts(el.card1).score, p2 = cardParts(el.card2).score;
    if (p1) p1.textContent = num(pvp ? s.p1 : s.win);
    if (p2) p2.textContent = num(pvp ? s.p2 : s.loss);
    if (el.scoreDraw) el.scoreDraw.textContent = num(s.draw);
  }

  function isHumanTurn() { return state.mode === 'pvp' || state.current === state.p1Symbol; }

  function renderTurn() {
    var c1 = state.current === state.p1Symbol;
    if (el.card1) el.card1.classList.toggle('is-turn', !state.over && c1);
    if (el.card2) el.card2.classList.toggle('is-turn', !state.over && !c1);
    if (!el.turn) return;
    if (state.over) {
      setSymClass(el.turn, null);
      el.turn.textContent = '\u00a0';
      return;
    }
    var sym = state.current, text;
    if (state.mode === 'pvp') text = t('turnPlayer', { name: t(c1 ? 'player1' : 'player2'), sym: sym });
    else text = c1 ? t('turnYou', { sym: sym }) : t('turnBot');
    setSymClass(el.turn, symClass(sym));
    el.turn.textContent = text;
  }

  function renderBanner() {
    if (!el.banner) return;
    if (!lastResult) {
      el.banner.classList.remove('is-visible');
      setSymClass(el.banner, null);
      el.banner.textContent = '';
      return;
    }
    var text, cls;
    if (lastResult.winner) {
      cls = symClass(lastResult.winner);
      var p1Won = lastResult.winner === state.p1Symbol;
      if (state.mode === 'pvp') text = t('playerWins', { name: t(p1Won ? 'player1' : 'player2') });
      else text = t(p1Won ? 'youWin' : 'youLose');
    } else {
      cls = 'is-draw';
      text = t('drawResult');
    }
    setSymClass(el.banner, cls);
    el.banner.textContent = text;
    el.banner.classList.add('is-visible');
  }

  function updateLock() {
    if (el.board) el.board.classList.toggle('is-locked', state.locked || state.over);
  }

  function clearWinLine() {
    if (!el.winLine) return;
    el.winLine.classList.remove('is-drawn', 'is-x', 'is-o');
    ['x1', 'y1', 'x2', 'y2'].forEach(function (a) { el.winLine.setAttribute(a, '0'); });
  }

  function drawWinLine(line, sym) {
    if (!el.winLine || !line) return;
    var a = line[0], c = line[2];
    var x1 = (a % 3) * 100 + 50, y1 = Math.floor(a / 3) * 100 + 50;
    var x2 = (c % 3) * 100 + 50, y2 = Math.floor(c / 3) * 100 + 50;
    var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy) || 1;
    var ex = dx / len * 25, ey = dy / len * 25;
    el.winLine.classList.remove('is-drawn', 'is-x', 'is-o');
    el.winLine.setAttribute('x1', (x1 - ex).toFixed(2));
    el.winLine.setAttribute('y1', (y1 - ey).toFixed(2));
    el.winLine.setAttribute('x2', (x2 + ex).toFixed(2));
    el.winLine.setAttribute('y2', (y2 + ey).toFixed(2));
    el.winLine.classList.add(symClass(sym));
    el.winLine.getBoundingClientRect(); // force reflow so the draw transition runs
    el.winLine.classList.add('is-drawn');
  }

  /* ---------- game flow ---------- */

  function cancelBot() {
    roundId++;
    if (botTimer) { clearTimeout(botTimer); botTimer = null; }
    state.locked = false;
  }

  function clearBoardUI() {
    cells.forEach(function (c) {
      c.innerHTML = '';
      c.classList.remove('is-filled', 'is-x', 'is-o', 'is-win');
      c.disabled = false;
    });
    clearWinLine();
  }

  function newRound() {
    cancelBot();
    state.board = emptyBoard();
    state.current = state.starter;
    state.over = false;
    lastResult = null;
    clearBoardUI();
    renderBanner();
    renderTurn();
    updateLock();
    if (!isHumanTurn()) scheduleBot();
  }

  function startMatch() {
    cancelBot();
    state.starter = 'X';
    renderCards();
    showScreen('screen-game');
    try { history.pushState({ xo: 'game' }, ''); } catch (e) { /* noop */ }
    newRound();
  }

  function placeMark(i, sym) {
    state.board[i] = sym;
    var c = cells[i];
    if (c) {
      c.innerHTML = sym === 'X' ? MARK_X : MARK_O;
      c.classList.add('is-filled', symClass(sym));
      c.disabled = true;
    }
    sfx(sym === 'X' ? 'moveX' : 'moveO');
  }

  function afterMove() {
    var res = XO.rules.checkWinner(state.board);
    if (res.winner || res.draw) { endRound(res); return; }
    state.current = other(state.current);
    renderTurn();
    if (!isHumanTurn()) scheduleBot();
    else updateLock();
  }

  function scheduleBot() {
    var token = roundId;
    state.locked = true;
    updateLock();
    botTimer = setTimeout(function () {
      botTimer = null;
      if (token !== roundId || state.over) return;
      var idx = -1;
      try { idx = XO.ai.getMove(state.board.slice(), state.current, state.difficulty); } catch (e) { idx = -1; }
      if (!(idx >= 0 && idx < 9) || state.board[idx]) idx = XO.rules.emptyCells(state.board)[0];
      state.locked = false;
      if (idx === undefined) { updateLock(); return; }
      placeMark(idx, state.current);
      afterMove();
    }, 400 + Math.floor(Math.random() * 301));
  }

  function onCellClick(e) {
    var c = e.target.closest ? e.target.closest('.cell') : null;
    if (!c || !el.board.contains(c)) return;
    var i = parseInt(c.getAttribute('data-index'), 10);
    if (!(i >= 0 && i < 9)) return;
    if (state.locked || state.over || state.board[i] || !isHumanTurn()) return;
    placeMark(i, state.current);
    afterMove();
  }

  function endRound(res) {
    state.over = true;
    state.locked = false;
    lastResult = { winner: res.winner, draw: !res.winner };
    var s = state.scores[scoreKey()];
    if (res.winner) {
      (res.line || []).forEach(function (i) { if (cells[i]) cells[i].classList.add('is-win'); });
      drawWinLine(res.line, res.winner);
      var p1Won = res.winner === state.p1Symbol;
      if (state.mode === 'pvp') { if (p1Won) s.p1++; else s.p2++; sfx('win'); }
      else if (p1Won) { s.win++; sfx('win'); }
      else { s.loss++; sfx('lose'); }
    } else {
      s.draw++;
      sfx('draw');
    }
    saveScores();
    renderScores();
    renderTurn();
    renderBanner();
    updateLock();
  }

  function resetRound() {
    state.starter = other(state.starter);
    newRound();
  }

  function leaveGame(fromPop) {
    cancelBot();
    updateLock();
    showScreen('screen-menu');
    if (!fromPop && history.state && history.state.xo === 'game') {
      suppressPop = true;
      setTimeout(function () { suppressPop = false; }, 600);
      try { history.back(); } catch (e) { suppressPop = false; }
    }
  }

  /* ---------- settings ---------- */

  function isSettingsOpen() { return !!(el.modal && el.modal.classList.contains('is-open')); }

  function syncSettings() {
    selectSeg('data-lang', getLang());
    if (el.music) el.music.checked = !!audio('isMusicEnabled', undefined, true);
    if (el.sfx) el.sfx.checked = !!audio('isSfxEnabled', undefined, true);
  }

  function openSettings() {
    if (!el.modal) return;
    syncSettings();
    el.modal.classList.add('is-open');
  }

  function closeSettings() {
    if (el.modal) el.modal.classList.remove('is-open');
  }

  function onSettingsClick(e) {
    var b = e.target.closest ? e.target.closest('.seg-btn[data-lang]') : null;
    if (!b) return;
    var lang = b.getAttribute('data-lang') === 'en' ? 'en' : 'fa';
    try { if (XO.i18n && XO.i18n.setLang) XO.i18n.setLang(lang); } catch (err) { /* noop */ }
    selectSeg('data-lang', lang);
  }

  function onLangChange() {
    selectSeg('data-lang', getLang());
    applyI18n();
    renderScores();
    renderTurn();
    renderBanner();
  }

  /* ---------- back handling ---------- */

  function back(fromPop) {
    if (isSettingsOpen()) { closeSettings(); return true; }
    var scr = activeScreen();
    if (scr === 'screen-game') { leaveGame(fromPop); return true; }
    if (scr === 'screen-menu') {
      var now = Date.now();
      if (now - lastBackAt < BACK_EXIT_MS) { lastBackAt = 0; return false; }
      lastBackAt = now;
      toast(t('pressBackAgain'));
      return true;
    }
    return false;
  }

  function handleBack() { return back(false); }

  function onPopState() {
    if (suppressPop) { suppressPop = false; return; }
    back(true);
    // Still on the game screen (e.g. only the modal was closed): restore our history entry.
    if (activeScreen() === 'screen-game') {
      try { history.pushState({ xo: 'game' }, ''); } catch (e) { /* noop */ }
    }
  }

  /* ---------- loading ---------- */

  function goMenu() {
    syncMenu();
    showScreen('screen-menu');
  }

  function runLoading() {
    var start = null;
    var barDone = false, fontsDone = false, finished = false;
    var raf = window.requestAnimationFrame || function (f) { return setTimeout(function () { f(Date.now()); }, 16); };

    function maybeFinish() {
      if (finished || !barDone || !fontsDone) return;
      finished = true;
      var musicOn = !!audio('isMusicEnabled', undefined, true);
      var running = !!audio('isRunning', undefined, false);
      if (!XO.audio || running || !musicOn || !el.loadingTap) { goMenu(); return; }
      el.loadingTap.classList.remove('is-hidden');
      el.loadingTap.addEventListener('click', function onTap() {
        el.loadingTap.removeEventListener('click', onTap);
        el.loadingTap.classList.add('is-hidden');
        unlockAndStartMusic();
        goMenu();
      });
    }

    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / LOAD_MS);
      if (el.loadingBar) el.loadingBar.style.width = (p * 100).toFixed(1) + '%';
      if (p < 1) raf(step);
      else { barDone = true; maybeFinish(); }
    }
    raf(step);

    var fontsReady = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    var timeout = new Promise(function (r) { setTimeout(r, FONT_TIMEOUT_MS); });
    Promise.race([fontsReady, timeout]).then(done, done);
    function done() { fontsDone = true; maybeFinish(); }
  }

  function bindGlobalUnlock() {
    // pointerdown per contract; pointerup/touchend/keydown/click added because touch
    // pointerdown is not a user-activation event in Chrome/WebView.
    var evts = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'];
    function handler() {
      unlockAudio().then(function (ok) {
        if (ok || audio('isRunning', undefined, false)) {
          evts.forEach(function (n) { document.removeEventListener(n, handler, true); });
        }
      });
    }
    evts.forEach(function (n) { document.addEventListener(n, handler, true); });
  }

  /* ---------- boot ---------- */

  function on(node, evt, fn) { if (node) node.addEventListener(evt, fn); }

  function boot() {
    if (booted) return;
    booted = true;

    el.loadingBar = $('loading-bar');
    el.loadingTap = $('loading-tap');
    el.difficultyGroup = $('difficulty-group');
    el.symbolLabel = $('symbol-label');
    el.board = $('board');
    el.winLine = $('win-line');
    el.card1 = $('player-card-1');
    el.card2 = $('player-card-2');
    el.scoreDraw = $('score-draw');
    el.turn = $('turn-status');
    el.banner = $('result-banner');
    el.modal = $('settings-modal');
    el.music = $('toggle-music');
    el.sfx = $('toggle-sfx');
    el.toast = $('toast');
    cells = [];
    $$('#board .cell').forEach(function (c) {
      var i = parseInt(c.getAttribute('data-index'), 10);
      if (i >= 0 && i < 9) cells[i] = c;
    });

    state.scores = loadScores();

    // Menu
    on($('screen-menu'), 'click', onMenuClick);
    on($('btn-start'), 'click', startMatch);

    // Game
    on(el.board, 'click', onCellClick);
    on($('btn-reset'), 'click', resetRound);
    on($('btn-back'), 'click', function () { leaveGame(false); });

    // Settings
    on($('btn-settings-menu'), 'click', openSettings);
    on($('btn-settings-game'), 'click', openSettings);
    on($('btn-close-settings'), 'click', closeSettings);
    if (el.modal) {
      $$('.modal-backdrop', el.modal).forEach(function (b) { b.addEventListener('click', closeSettings); });
      el.modal.addEventListener('click', onSettingsClick);
    }
    on(el.music, 'change', function () {
      var en = !!el.music.checked;
      audio('setMusicEnabled', en);
      if (en) unlockAndStartMusic();
    });
    on(el.sfx, 'change', function () {
      audio('setSfxEnabled', !!el.sfx.checked);
      sfx('click');
    });
    on($('btn-clear-scores'), 'click', function () {
      state.scores = defaultScores();
      saveScores();
      renderScores();
      toast(t('scoresCleared'));
    });

    // UI click sounds (buttons other than board cells)
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (b && !b.classList.contains('cell') && !b.disabled) sfx('click');
    });
    document.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && isSettingsOpen()) closeSettings();
    });

    window.addEventListener('xo:langchange', onLangChange);
    window.addEventListener('popstate', onPopState);

    bindGlobalUnlock();
    syncMenu();
    renderCards();
    showScreen('screen-loading');

    // Try to start audio immediately (succeeds only where autoplay is allowed).
    unlockAndStartMusic();
    runLoading();
  }

  XO.game = { boot: boot, handleBack: handleBack };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.XO);
