'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createAppModule } = require('../src/core/app.js');
const { createRateModule } = require('../src/core/rate.js');
const { createSettingsModule } = require('../src/core/settings.js');
const { createKeyboardModule } = require('../src/core/keyboard.js');
const { createStoreModule } = require('../src/core/store.js');

const rate = createRateModule();
const settings = createSettingsModule();
const keyboard = createKeyboardModule();
const stores = createStoreModule();
const apps = createAppModule();

function createWindow() {
  const listeners = {};
  const storage = new Map();
  return {
    listeners,
    localStorage: {
      getItem: (key) => (storage.has(key) ? storage.get(key) : null),
      setItem: (key, value) => storage.set(key, String(value)),
      removeItem: (key) => storage.delete(key),
    },
    addEventListener(type, listener) {
      (listeners[type] ||= []).push(listener);
    },
    removeEventListener() {},
    setInterval: () => 1,
    clearInterval: () => {},
    MutationObserver: null,
  };
}

function createDocument() {
  return {
    location: { pathname: '/watch/1' },
    documentElement: { dataset: {} },
    hidden: false,
    addEventListener() {},
    querySelector: () => null,
  };
}

function createDock() {
  return {
    updates: [],
    settings: [],
    active: [],
    flashes: 0,
    enabled: true,
    update(value) {
      this.updates.push(value);
    },
    setSettings(value) {
      this.settings.push(value);
    },
    setActive(value) {
      this.active.push(value);
    },
    setEnabled(value) {
      this.enabled = value;
    },
    flash() {
      this.flashes += 1;
    },
    destroy() {},
  };
}

async function setup(overrides = {}) {
  const dock = createDock();
  const saved = [];
  const player = {
    rate: null,
    enabled: true,
    applied: [],
    scan: () => ({ id: 'video' }),
    setEnabled(value) {
      this.enabled = Boolean(value);
      if (this.enabled && this.rate !== null) this.applied.push(this.rate);
    },
    setRate(value) {
      this.rate = value;
      if (this.enabled) this.applied.push(value);
    },
    getRate() {
      return this.rate;
    },
  };
  const store = stores.createMemoryStore(overrides.storedSettings ?? null);
  const win = createWindow();
  const doc = createDocument();

  const app = apps.createApp({
    site: overrides.site ?? { id: 'test', label: 'Test', accent: '#000', videoStrategy: 'largest' },
    settingsStore: store,
    player,
    rate,
    settings,
    keyboard,
    createDock: () => dock,
    loadRate: () => overrides.savedRate ?? null,
    saveRate: (value) => saved.push(value),
    doc,
    win,
  });

  await app.start();
  return { app, dock, player, saved, win, doc };
}

function keydown(win, init) {
  const event = {
    isComposing: false,
    key: init.key,
    code: init.code,
    shiftKey: Boolean(init.shiftKey),
    ctrlKey: Boolean(init.ctrlKey),
    metaKey: Boolean(init.metaKey),
    altKey: Boolean(init.altKey),
    target: null,
    composedPath: () => [null],
    prevented: false,
    stopped: false,
    preventDefault() {
      this.prevented = true;
    },
    stopPropagation() {
      this.stopped = true;
    },
  };

  for (const listener of win.listeners.keydown || []) listener(event);
  return event;
}

test('start creates the dock, marks the player active, and applies a saved rate', async () => {
  const { dock, player } = await setup({ savedRate: 1.5, storedSettings: { step: 0.25 } });
  assert.equal(player.rate, 1.5);
  assert.deepEqual(dock.active, [true]);
});

test('plus, minus, and reset update the player, dock, and rate store', async () => {
  const { win, player, dock, saved } = await setup();

  const plus = keydown(win, { key: '+', code: 'Equal' });
  assert.equal(plus.prevented, true);
  assert.equal(player.rate, 1.25);
  assert.equal(saved.at(-1), 1.25);
  assert.equal(dock.updates.at(-1), 1.25);
  assert.ok(dock.flashes > 0);

  keydown(win, { key: '-', code: 'Minus' });
  assert.equal(player.rate, 1);

  keydown(win, { key: '0', code: 'Digit0' });
  assert.equal(player.rate, 1);
});

test('step size flows from settings into keyboard changes', async () => {
  const { app, win, player } = await setup();
  await app.updateSettings({ step: 0.5 });

  keydown(win, { key: '+', code: 'Equal' });
  assert.equal(player.rate, 1.5);
});

test('a disabled site ignores keys and hides the dock', async () => {
  const { app, win, player, dock } = await setup();
  await app.updateSettings({ perSite: { test: false } });

  const event = keydown(win, { key: '+', code: 'Equal' });
  assert.equal(event.prevented, false);
  assert.equal(player.rate, null);
  assert.equal(dock.enabled, false);
});

test('a saved rate is not applied on a disabled site and applies when re-enabled', async () => {
  const { app, player } = await setup({
    savedRate: 2,
    storedSettings: { perSite: { test: false } },
  });

  assert.equal(player.enabled, false);
  assert.deepEqual(player.applied, []);

  await app.updateSettings({ perSite: { test: true } });
  assert.equal(player.enabled, true);
  assert.deepEqual(player.applied, [2]);
});

test('an invalid stored settings object falls back to defaults', async () => {
  const { app } = await setup({ storedSettings: { step: 99, showDock: 'yes' } });
  assert.equal(app.getState().settings.step, 0.25);
  assert.equal(app.getState().settings.showDock, true);
});

// --- v2.1 binge wiring ---

function fakeBinge(results, peekResult = null) {
  const scans = [];
  const peeks = [];
  return {
    scans,
    peeks,
    scan({ manual = false, kinds } = {}) {
      const call = { manual };
      if (kinds !== undefined) call.kinds = kinds;
      scans.push(call);
      const next = results.shift();
      return next ?? null;
    },
    peek({ kinds } = {}) {
      peeks.push({ kinds });
      return peekResult;
    },
  };
}

function createInteractionsSpy() {
  const calls = [];
  return {
    calls,
    createInteractions(options) {
      calls.push(options);
      return {
        attach: () => calls.push('attach'),
        detach: () => calls.push('detach'),
      };
    },
  };
}

async function setupBinge(overrides = {}) {
  const dock = createDock();
  dock.notifies = [];
  dock.announcements = [];
  dock.notify = (message) => dock.notifies.push(message);
  dock.announce = (message) => dock.announcements.push(message);

  const player = {
    rate: null,
    enabled: true,
    video: overrides.video === undefined ? { currentTime: 0 } : overrides.video,
    scan: () => player.video,
    setEnabled() {},
    setRate() {},
    getRate() {
      return this.rate;
    },
  };

  const win = createWindow();
  const doc = createDocument();

  const binge = fakeBinge(overrides.scanResults ?? [], overrides.peekResult ?? null);
  const interactionsFactory = createInteractionsSpy();

  const app = apps.createApp({
    site: overrides.site ?? { id: 'netflix', label: 'Netflix', accent: '#e50914', videoStrategy: 'largest' },
    settingsStore: stores.createMemoryStore(overrides.storedSettings ?? null),
    player,
    rate,
    settings,
    keyboard,
    createDock: ({ onStep, onSeek }) => Object.assign(dock, { onStep, onSeek }),
    loadRate: () => null,
    saveRate: () => {},
    doc,
    win,
    binge: overrides.noBinge ? null : binge,
    createInteractions: overrides.noInteractions ? null : interactionsFactory.createInteractions,
    onStateChange: overrides.onStateChange,
    remote: overrides.remote ?? null,
  });

  await app.start();
  return { app, dock, player, win, doc, binge, interactionsFactory };
}

test('pressing S performs a manual skip with visual and audible feedback', async () => {
  const { win, dock, binge } = await setupBinge({ scanResults: [{ kind: 'intro', label: 'Skip Intro' }] });

  const event = keydown(win, { key: 's', code: 'KeyS' });
  assert.equal(event.prevented, true);
  assert.deepEqual(binge.scans, [{ manual: true }]);
  assert.deepEqual(dock.notifies, ['Intro skipped']);
  assert.deepEqual(dock.announcements, ['Intro skipped']);
});

test('pressing S does nothing when there is nothing to skip', async () => {
  const { win, dock, binge } = await setupBinge({ scanResults: [null] });

  const event = keydown(win, { key: 's', code: 'KeyS' });
  assert.equal(event.prevented, false);
  assert.deepEqual(binge.scans, [{ manual: true }]);
  assert.deepEqual(dock.notifies, []);
  assert.deepEqual(dock.announcements, []);
});

test('J and L seek the video by ten seconds with clamping', async () => {
  const seekVideo = { currentTime: 120, duration: 200 };
  const { win } = await setupBinge({ video: seekVideo });

  keydown(win, { key: 'j', code: 'KeyJ' });
  assert.equal(seekVideo.currentTime, 110);

  keydown(win, { key: 'l', code: 'KeyL' });
  assert.equal(seekVideo.currentTime, 120);

  seekVideo.currentTime = 3;
  keydown(win, { key: 'j', code: 'KeyJ' });
  assert.equal(seekVideo.currentTime, 0);
});

test('J and L clamp to the duration and do nothing without a video', async () => {
  const seekVideo = { currentTime: 196, duration: 200 };
  const { win } = await setupBinge({ video: seekVideo });

  keydown(win, { key: 'l', code: 'KeyL' });
  assert.equal(seekVideo.currentTime, 200);

  const noVideo = await setupBinge({ video: null });
  const event = keydown(noVideo.win, { key: 'l', code: 'KeyL' });
  assert.equal(event.prevented, false);
});

test('seek keys do not hijack YouTube native shortcuts', async () => {
  const seekVideo = { currentTime: 120, duration: 200 };
  const { win } = await setupBinge({
    site: { id: 'youtube', label: 'YouTube', accent: '#ff0000', videoStrategy: 'largest' },
    video: seekVideo,
  });

  const event = keydown(win, { key: 'j', code: 'KeyJ' });
  assert.equal(event.prevented, false);
  assert.equal(seekVideo.currentTime, 120, 'YouTube J/L is native and must not be touched');
});

test('the tick runs one automatic scan with visual-only feedback', async () => {
  const { app, dock, binge } = await setupBinge({ scanResults: [{ kind: 'intro', label: 'Skip Intro' }] });

  await app.tickForTest();
  assert.deepEqual(binge.scans, [{ manual: false }]);
  assert.deepEqual(dock.notifies, ['Intro skipped']);
  assert.deepEqual(dock.announcements, [], 'automatic skips stay silent for screen readers');
});

test('no automatic scan runs without a binge module', async () => {
  const { app } = await setupBinge({ noBinge: true });
  await app.tickForTest();
});

test('syncDock writes the household dataset flag from settings', async () => {
  const { app, doc } = await setupBinge({ storedSettings: { householdBypass: true } });
  assert.equal(doc.documentElement.dataset.speedKeysHousehold, 'on');

  await app.updateSettings({ householdBypass: false });
  assert.equal(doc.documentElement.dataset.speedKeysHousehold, 'off');
});

test('household flag stays off for other sites even when enabled', async () => {
  const { doc } = await setupBinge({
    site: { id: 'youtube', label: 'YouTube', accent: '#ff0000', videoStrategy: 'largest' },
    storedSettings: { householdBypass: true },
  });

  assert.equal(doc.documentElement.dataset.speedKeysHousehold, 'off');
});

test('interactions are created on start with app context and attach/detach', async () => {
  const { interactionsFactory, app } = await setupBinge();

  assert.equal(interactionsFactory.calls.length, 2, 'one factory call plus one attach');
  const options = interactionsFactory.calls[0];
  assert.equal(typeof options.getVideo, 'function');
  assert.equal(typeof options.getSettings, 'function');
  assert.deepEqual(interactionsFactory.calls.filter((c) => c === 'attach'), ['attach']);

  app.stop();
  assert.deepEqual(interactionsFactory.calls.filter((c) => c === 'detach'), ['detach']);
});

// --- v3 household reachability and popup state ---

test('syncDock mirrors the household flag to localStorage for early page requests', async () => {
  const { app, win } = await setupBinge({
    storedSettings: { householdBypass: true },
  });

  assert.equal(win.localStorage.getItem('speed-keys:household'), '1');

  await app.updateSettings({ householdBypass: false });
  assert.equal(win.localStorage.getItem('speed-keys:household'), '0');
});

test('the mirror stays off on non-Netflix sites', async () => {
  const { win } = await setupBinge({
    site: { id: 'youtube', label: 'YouTube', accent: '#ff0000', videoStrategy: 'largest' },
    storedSettings: { householdBypass: true },
  });

  assert.equal(win.localStorage.getItem('speed-keys:household'), '0');
});

test('getState exposes the current skippable action for the popup', async () => {
  const { app, binge } = await setupBinge({
    peekResult: { kind: 'recap', label: 'Passer le résumé' },
  });

  const state = app.getState();
  assert.deepEqual(state.skippable, { kind: 'recap', label: 'Passer le résumé' });
  assert.ok(binge.peeks.length > 0);
  assert.ok(binge.peeks.every((call) => Array.isArray(call.kinds)));
});

test('skipVisible clicks the reported action and announces it', async () => {
  const { app, dock, binge } = await setupBinge({
    peekResult: { kind: 'recap', label: 'Passer le résumé' },
    scanResults: [{ kind: 'recap', label: 'Passer le résumé' }],
  });

  const result = app.skipVisible();
  assert.equal(result.kind, 'recap');
  assert.deepEqual(dock.notifies, ['Recap skipped']);
  assert.deepEqual(dock.announcements, ['Recap skipped']);
  assert.ok(binge.scans.every((call) => Array.isArray(call.kinds)));
});

test('state changes fire the host callback for the frame bridge', async () => {
  const seen = [];
  const { app } = await setupBinge({ onStateChange: (state) => seen.push(state) });

  assert.ok(seen.length > 0, 'start publishes an initial state');
  const before = seen.length;
  await app.tickForTest();
  assert.ok(seen.length > before, 'each tick publishes a heartbeat');
});

function fakeRemote({ active = true, rate = 1, skippable = null, automaticSkip = skippable } = {}) {
  const calls = [];
  return {
    calls,
    hasPlayer: () => active,
    state: () => ({ active, rate, skippable, automaticSkip }),
    setRate: (value) => {
      calls.push({ type: 'set-rate', value });
      rate = value;
      return Promise.resolve({ ok: true, result: { rate: value } });
    },
    skip: (kind, kinds) => {
      calls.push({ type: 'skip', kind, kinds });
      return Promise.resolve({ ok: true, result: skippable ?? { kind: 'intro', label: 'Skip Intro' } });
    },
    seek: (seconds) => {
      calls.push({ type: 'seek', seconds });
      return Promise.resolve({ ok: true, result: { currentTime: seconds } });
    },
  };
}

test('a cross-origin remote player drives state, rate, and skip commands', async () => {
  const remote = fakeRemote({
    active: true,
    rate: 1,
    skippable: { kind: 'recap', label: 'Passer le résumé' },
  });

  const { app, win, dock } = await setupBinge({
    site: { id: 'crunchyroll', label: 'Crunchyroll', accent: '#f47521', videoStrategy: 'largest' },
    video: null,
    remote,
  });

  assert.equal(app.getState().active, true);

  const plus = keydown(win, { key: '+', code: 'Equal' });
  assert.equal(plus.prevented, true);
  assert.deepEqual(remote.calls.at(-1), { type: 'set-rate', value: 1.25 });
  assert.equal(dock.updates.at(-1), 1.25);

  app.manualSkip();
  assert.deepEqual(remote.calls.at(-1), { type: 'skip', kind: 'manual', kinds: ['recap'] });
  await Promise.resolve();
  assert.deepEqual(dock.announcements, ['Recap skipped']);
});

test('auto-skip on a remote player respects the binge toggle', async () => {
  const remote = fakeRemote({
    skippable: { kind: 'credits', label: 'Skip Credits' },
  });

  const { app, dock } = await setupBinge({
    site: { id: 'crunchyroll', label: 'Crunchyroll', accent: '#f47521', videoStrategy: 'largest' },
    video: null,
    remote,
    storedSettings: { binge: { skipCredits: false } },
  });

  await app.tickForTest();
  assert.equal(remote.calls.filter((call) => call.type === 'skip').length, 0);
  assert.deepEqual(dock.notifies, []);

  remote.calls.length = 0;
  await app.updateSettings({ binge: { skipCredits: true } });
  await app.tickForTest();
  assert.deepEqual(remote.calls.at(-1), { type: 'skip', kind: 'auto', kinds: undefined });
});

test('dock steps work when the video is inside the Crunchyroll frame', async () => {
  const remote = fakeRemote({ rate: 1.5 });
  const { dock } = await setupBinge({ video: null, remote });
  assert.equal(dock.updates.at(-1), 1.5);
  dock.onStep(-1);
  assert.deepEqual(remote.calls.at(-1), { type: 'set-rate', value: 1.25 });
});

test('Crunchyroll can show a manual Next Episode action before automatic advancement is allowed', async () => {
  const next = { kind: 'next', label: 'Next Episode' };
  const remote = fakeRemote({ skippable: next, automaticSkip: null });
  const { app, dock } = await setupBinge({
    site: { id: 'crunchyroll', label: 'Crunchyroll' },
    video: null,
    remote,
    storedSettings: { binge: { nextEpisode: true } },
  });

  app.tickForTest();
  assert.deepEqual(app.getState().skippable, next);
  assert.deepEqual(remote.calls, []);
  assert.deepEqual(dock.notifies, []);
});

test('dock jumps clamp at either end and refresh the remaining time', async () => {
  const video = { currentTime: 7, duration: 15, playbackRate: 1.5 };
  const { app, dock } = await setupBinge({ video });
  assert.equal(app.getState().rate, 1.5);
  assert.equal(app.getState().remaining, 8);
  dock.onSeek(10);
  assert.equal(app.getState().remaining, 0);
  dock.onSeek(-10);
  dock.onSeek(-10);
  assert.equal(app.getState().remaining, 15);
});
