# XO Neon

A modern, minimal, dark-neon Tic-Tac-Toe game built with HTML, CSS, and vanilla JavaScript, packaged as a lightweight Android WebView app.

## Features

- **Dark Neon Minimal UI:** Responsive mobile-first layout with soft neon cyan (`X`) and pink (`O`) visuals and smooth SVG mark & win-line animations.
- **Two Game Modes:**
  - **Single Player vs Bot:** Three difficulty levels — **Easy**, **Medium**, and **Hard** (unbeatable depth-aware Minimax).
  - **Two Players (Offline):** Pass-and-play with clear active-turn highlighting.
- **Player Choice & Scoreboard:** Choose `X` or `O` before starting, alternating round starter, and persistent per-mode scoreboard (Win / Loss / Draw) stored locally.
- **Continuous Ambient Audio & SFX:** Synthesized calm ambient background music (Web Audio API) that plays continuously from loading through menu and gameplay, plus move/win/loss/draw sound effects — with independent Music and SFX toggles.
- **Bilingual (Persian & English):** Defaults to Persian (`RTL`, bundled offline `Vazirmatn` font) with instant switching to English (`LTR`) from the Settings modal (gear icon).
- **Android APK Ready:** Includes an Android WebView wrapper (`android/`, package `ir.amin.xoneon`) with hardware Back-button handling, portrait lock, and automated GitHub Actions APK builds.

## Project Structure

```text
├── index.html                  # Single-page app (Loading, Menu, Game, Settings)
├── manifest.json               # PWA manifest
├── css/styles.css              # Dark neon theme, RTL/LTR layout, animations
├── js/
│   ├── i18n.js                 # Persian / English localization
│   ├── audio.js                # Web Audio ambient music & SFX engine
│   ├── ai.js                   # Game rules & Easy / Medium / Hard AI
│   └── game.js                 # Game state, scoreboard, win line, Back handling
├── assets/
│   ├── icon.svg                # Vector app icon
│   └── fonts/Vazirmatn.woff2   # Bundled Persian font
├── tests/test.html             # Automated rules, AI, and i18n tests
├── android/                    # Android WebView wrapper project
├── .github/workflows/          # GitHub Actions workflow to build release APK
└── BUILD_MYKET_APK.md          # Persian guide for signing & publishing on Myket
```

## Running Locally

Open `index.html` directly in any browser, or serve the folder locally:

```bash
python -m http.server 8000
```

Run automated tests by opening `tests/test.html` in a browser.

## Building the Android APK

See [BUILD_MYKET_APK.md](BUILD_MYKET_APK.md) for step-by-step instructions on generating a release keystore and downloading the signed APK from GitHub Actions.
