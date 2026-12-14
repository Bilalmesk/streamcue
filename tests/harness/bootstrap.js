'use strict';

const harnessWindow = globalThis;
const rate = createRateModule();
const settings = createSettingsModule();
const keyboard = createKeyboardModule();
const stores = createStoreModule();
const players = createPlayerModule();
const apps = createAppModule();
const docks = createDockModule();
const videos = createVideoHostModule();
const bingeModule = createBingeModule();
const interactionsModule = createInteractionsModule();

const params = new URLSearchParams(harnessWindow.location?.search || '');

const SITE_PRESETS = Object.freeze({
  test: {
    id: 'test',
    label: 'Test Site',
    accent: '#7c3aed',
    onAccent: '#ffffff',
    videoStrategy: 'largest',
    isWatchPath: () => true,
    playerContainer: 'main',
    binge: ['intro', 'recap', 'next'],
    interactions: { wheelVolume: true, doubleClickFullscreen: true },
  },
  netflix: {
    id: 'netflix',
    label: 'Netflix',
    accent: '#e50914',
    onAccent: '#ffffff',
    videoStrategy: 'largest',
    isWatchPath: () => true,
    playerContainer: 'main',
    binge: ['intro', 'recap', 'next', 'stillWatching'],
    interactions: { wheelVolume: true, doubleClickFullscreen: false },
    household: true,
  },
  youtube: {
    id: 'youtube',
    label: 'YouTube',
    accent: '#ff0000',
    onAccent: '#111318',
    videoStrategy: 'largest',
    isWatchPath: () => true,
    playerContainer: 'main',
    binge: [],
    interactions: { wheelVolume: true, doubleClickFullscreen: false },
  },
});

const site = Object.freeze(SITE_PRESETS[params.get('site')] ?? SITE_PRESETS.test);

if (params.has('novideo')) {
  document.getElementById('video')?.remove();
}

const settingsStore = stores.createLocalStore(
  harnessWindow.localStorage,
  settings.SETTINGS_KEY,
  harnessWindow,
);

const player = players.createPlayer({
  getVideo: () => videos.findLargestVisibleVideo(document),
  clampRate: rate.clampRate,
  initialRate: null,
});

const app = apps.createApp({
  site,
  settingsStore,
  player,
  rate,
  settings,
  keyboard,
  createDock: docks.createDock,
  binge: bingeModule.createBinge({
    site,
    doc: document,
    win: harnessWindow,
    getVideo: () => videos.findVideo(site, document),
    getSettings: () => app.getState().settings,
  }),
  createInteractions: interactionsModule.createInteractions,
  onVolumeChange: docks.createVolumeIndicator({ doc: document, win: harnessWindow, site }),
  loadRate: () => {
    try {
      return rate.parseRate(harnessWindow.localStorage.getItem('speed-keys:rate'));
    } catch {
      return null;
    }
  },
  saveRate: (value) => {
    try {
      harnessWindow.localStorage.setItem('speed-keys:rate', String(value));
    } catch {
      // Ignore storage failures in the harness.
    }
  },
  doc: document,
  win: harnessWindow,
});

harnessWindow.__speedKeysHarness = { app, site };

// Optional ?skips fixture: visible skip buttons for binge E2E tests.
if (new URLSearchParams(harnessWindow.location?.search || '').has('skips')) {
  harnessWindow.__skipClicks = { intro: 0, recap: 0, next: 0 };

  function makeSkipButton(id, label, kind) {
    const button = document.createElement('button');
    button.id = id;
    button.textContent = label;
    button.style.cssText =
      'position: fixed; right: 16px; bottom: 120px; z-index: 2147483000; padding: 10px 16px;';
    button.addEventListener('click', () => {
      harnessWindow.__skipClicks[kind] += 1;
    });
    document.body.append(button);
    return button;
  }

  makeSkipButton('skip-intro', 'Skip Intro', 'intro');
  makeSkipButton('skip-recap', 'Skip Recap', 'recap');
  makeSkipButton('skip-next', 'Next Episode', 'next');
}
app.start();
