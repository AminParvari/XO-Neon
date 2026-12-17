/* XO Neon — i18n (fa default / RTL, en / LTR). Plain script, no modules. */
(function () {
  'use strict';
  window.XO = window.XO || {};

  var STORAGE_KEY = 'xo.lang';
  var SUPPORTED = { fa: 'rtl', en: 'ltr' };
  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

  var DICT = {
    fa: {
      appName: 'ایکس‌او نئون',
      loading: 'در حال بارگذاری…',
      tapToStart: 'برای شروع لمس کنید',
      mode: 'حالت بازی',
      modeAi: 'تک‌نفره',
      modePvp: 'دونفره',
      difficulty: 'سطح دشواری',
      easy: 'آسان',
      medium: 'متوسط',
      hard: 'سخت',
      chooseSymbol: 'مهره خود را انتخاب کنید',
      chooseSymbolP1: 'مهره بازیکن ۱',
      start: 'شروع بازی',
      settings: 'تنظیمات',
      language: 'زبان',
      music: 'موسیقی',
      sfx: 'جلوه‌های صوتی',
      clearScores: 'پاک کردن امتیازات',
      scoresCleared: 'امتیازات پاک شد',
      close: 'بستن',
      menu: 'منو',
      reset: 'شروع مجدد',
      you: 'شما',
      bot: 'ربات',
      player1: 'بازیکن ۱',
      player2: 'بازیکن ۲',
      draw: 'مساوی',
      turnYou: 'نوبت شما ({sym})',
      turnBot: 'ربات در حال فکر کردن…',
      turnPlayer: 'نوبت {name} ({sym})',
      youWin: 'تو بردی! 🎉',
      youLose: 'ربات برد!',
      playerWins: '{name} برنده شد!',
      drawResult: 'مساوی شد!',
      pressBackAgain: 'برای خروج دوباره دکمه بازگشت را بزنید'
    },
    en: {
      appName: 'XO Neon',
      loading: 'Loading…',
      tapToStart: 'Tap to start',
      mode: 'Mode',
      modeAi: 'Single Player',
      modePvp: 'Two Players',
      difficulty: 'Difficulty',
      easy: 'Easy',
      medium: 'Medium',
      hard: 'Hard',
      chooseSymbol: 'Choose your mark',
      chooseSymbolP1: "Player 1's mark",
      start: 'Start Game',
      settings: 'Settings',
      language: 'Language',
      music: 'Music',
      sfx: 'Sound effects',
      clearScores: 'Clear scores',
      scoresCleared: 'Scores cleared',
      close: 'Close',
      menu: 'Menu',
      reset: 'Restart',
      you: 'You',
      bot: 'Bot',
      player1: 'Player 1',
      player2: 'Player 2',
      draw: 'Draw',
      turnYou: 'Your turn ({sym})',
      turnBot: 'Bot is thinking…',
      turnPlayer: "{name}'s turn ({sym})",
      youWin: 'You win! 🎉',
      youLose: 'Bot wins!',
      playerWins: '{name} wins!',
      drawResult: "It's a draw!",
      pressBackAgain: 'Press back again to exit'
    }
  };

  function readLang() {
    try {
      var v = window.localStorage.getItem(STORAGE_KEY);
      if (v && SUPPORTED[v]) return v;
    } catch (e) { /* storage unavailable */ }
    return 'fa';
  }

  function saveLang(lang) {
    try { window.localStorage.setItem(STORAGE_KEY, lang); } catch (e) { /* ignore */ }
  }

  var current = readLang();

  function setHtmlAttrs() {
    var html = document.documentElement;
    if (!html) return;
    html.setAttribute('lang', current);
    html.setAttribute('dir', SUPPORTED[current]);
  }

  function t(key, params) {
    var str = DICT[current][key];
    if (str == null) str = DICT.fa[key];
    if (str == null) str = String(key);
    if (params) {
      str = str.replace(/\{(\w+)\}/g, function (m, name) {
        return Object.prototype.hasOwnProperty.call(params, name) && params[name] != null
          ? String(params[name]) : m;
      });
    }
    return str;
  }

  function num(n) {
    var s = String(n == null ? '' : n);
    if (current !== 'fa') return s;
    return s.replace(/[0-9]/g, function (d) { return FA_DIGITS.charAt(+d); });
  }

  function apply(root) {
    root = root || document;
    if (!root || !root.querySelectorAll) return;
    var i, el, list;
    list = root.querySelectorAll('[data-i18n]');
    for (i = 0; i < list.length; i++) {
      el = list[i];
      el.textContent = t(el.getAttribute('data-i18n'));
    }
    list = root.querySelectorAll('[data-i18n-aria]');
    for (i = 0; i < list.length; i++) {
      el = list[i];
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    }
    list = root.querySelectorAll('[data-i18n-title]');
    for (i = 0; i < list.length; i++) {
      el = list[i];
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    }
    if (root === document) document.title = t('appName');
  }

  function setLang(lang) {
    if (!SUPPORTED[lang]) return;
    current = lang;
    saveLang(lang);
    setHtmlAttrs();
    apply(document);
    try {
      window.dispatchEvent(new CustomEvent('xo:langchange', { detail: { lang: lang } }));
    } catch (e) {
      // Very old WebViews without CustomEvent constructor
      try {
        var ev = document.createEvent('CustomEvent');
        ev.initCustomEvent('xo:langchange', false, false, { lang: lang });
        window.dispatchEvent(ev);
      } catch (e2) { /* ignore */ }
    }
  }

  function getLang() { return current; }

  window.XO.i18n = { t: t, num: num, setLang: setLang, getLang: getLang, apply: apply, dict: DICT };

  // Apply language immediately (html lang/dir) and translate DOM once ready.
  setHtmlAttrs();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { apply(document); });
  } else {
    apply(document);
  }
})();
