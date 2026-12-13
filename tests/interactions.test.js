'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createInteractionsModule } = require('../src/core/interactions.js');
const { createSitesModule } = require('../src/core/sites.js');

const sites = createSitesModule();

function fakeEvent(target, overrides = {}) {
  return {
    target,
    deltaY: overrides.deltaY ?? -100,
    clientX: overrides.clientX ?? 10,
    clientY: overrides.clientY ?? 10,
    defaultPrevented: false,
    propagationStopped: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
    stopPropagation() {
      this.propagationStopped = true;
    },
  };
}

function fakeDoc(container) {
  const listeners = new Map();
  return {
    listeners,
    fullscreenElement: null,
    addEventListener(type, handler, options) {
      const key = `${type}:${String(options?.capture === true)}`;
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(handler);
    },
    removeEventListener(type, handler, options) {
      const key = `${type}:${String(options?.capture === true)}`;
      listeners.get(key)?.delete(handler);
    },
    querySelector: () => container ?? null,
    exitFullscreen: null,
  };
}

function fakeContainer(containsVideo = true) {
  return {
    requests: 0,
    contains: (node) => containsVideo && node.__isVideo,
    requestFullscreen() {
      this.requests += 1;
      return Promise.resolve();
    },
  };
}

function fakeVideo() {
  return {
    __isVideo: true,
    volume: 0.5,
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 800, bottom: 450, width: 800, height: 450 }),
  };
}

function setup({ site = sites.SITES.crunchyroll, withContainer = true } = {}) {
  const video = fakeVideo();
  const container = withContainer ? fakeContainer() : null;
  const doc = fakeDoc(container);
  const win = {
    addEventListener: () => {},
    removeEventListener: () => {},
  };

  const interactions = createInteractionsModule().createInteractions({
    doc,
    win,
    site,
    getVideo: () => video,
    isEnabled: () => enabled,
    getSettings: () => settings,
    onVolumeChange: (value) => {
      volumeChanges.push(value);
    },
  });

  let enabled = true;
  const settings = { interactions: { wheelVolume: true, doubleClickFullscreen: true } };
  const volumeChanges = [];

  return { video, container, doc, interactions, settings, volumeChanges, enabledRef: () => enabled, setEnabled: (v) => { enabled = v; } };
}

function wheelHandler(doc) {
  return [...doc.listeners.get('wheel:false') ?? [], ...doc.listeners.get('wheel:true') ?? []][0];
}

function dblclickHandler(doc) {
  return [...doc.listeners.get('dblclick:false') ?? [], ...doc.listeners.get('dblclick:true') ?? []][0];
}

test('attach registers the wheel and dblclick listeners once', () => {
  const { doc, interactions } = setup();

  interactions.attach();
  interactions.attach();

  const wheelHandlers = doc.listeners.get('wheel:false') ?? new Set();
  const dblHandlers = doc.listeners.get('dblclick:true') ?? new Set();
  assert.equal(wheelHandlers.size, 1);
  assert.equal(dblHandlers.size, 1);
});

test('wheel up and down adjust volume by 0.05 inside the player', () => {
  const { doc, video, volumeChanges, interactions } = setup();
  interactions.attach();

  const handler = wheelHandler(doc);
  assert.ok(handler, 'wheel listener registered');

  handler(fakeEvent(video, { deltaY: -100 }));
  assert.ok(Math.abs(video.volume - 0.55) < 1e-9);
  assert.deepEqual(volumeChanges, [0.55]);

  handler(fakeEvent(video, { deltaY: 100 }));
  assert.ok(Math.abs(video.volume - 0.5) < 1e-9);
  assert.deepEqual(volumeChanges, [0.55, 0.5]);
});

test('wheel volume clamps at 0 and 1', () => {
  const { doc, video, interactions } = setup();
  interactions.attach();

  const handler = wheelHandler(doc);
  video.volume = 1;
  handler(fakeEvent(video, { deltaY: -100 }));
  assert.equal(video.volume, 1);

  video.volume = 0;
  handler(fakeEvent(video, { deltaY: 100 }));
  assert.equal(video.volume, 0);
});

test('wheel over targets outside the player leaves volume alone', () => {
  const { doc, video, interactions } = setup();
  interactions.attach();

  const handler = wheelHandler(doc);
  const outside = { __isVideo: false };
  handler(fakeEvent(outside, { deltaY: -100 }));

  assert.equal(video.volume, 0.5);
});

test('wheel does nothing when disabled or the setting is off', () => {
  const first = setup();
  first.interactions.attach();
  first.setEnabled(false);
  wheelHandler(first.doc)(fakeEvent(first.video, { deltaY: -100 }));
  assert.equal(first.video.volume, 0.5);

  const second = setup();
  second.settings.interactions.wheelVolume = false;
  second.interactions.attach();
  wheelHandler(second.doc)(fakeEvent(second.video, { deltaY: -100 }));
  assert.equal(second.video.volume, 0.5);
});

test('wheel handler ignores disabled sites even before attach', () => {
  const { doc, video, interactions, setEnabled } = setup();
  interactions.attach();
  setEnabled(false);

  const handler = wheelHandler(doc);
  const event = fakeEvent(video, { deltaY: -100 });
  handler(event);

  assert.equal(video.volume, 0.5);
  assert.equal(event.defaultPrevented, false);
});

test('double-click enters fullscreen on the player container', async () => {
  const { doc, container, video, interactions } = setup();
  interactions.attach();

  const handler = dblclickHandler(doc);
  assert.ok(handler, 'dblclick listener registered');

  const event = fakeEvent(video);
  handler(event);

  assert.equal(container.requests, 1);
  assert.equal(event.defaultPrevented, true);
  assert.equal(event.propagationStopped, true, 'native double-click handlers should not also fire');
});

test('double-click on player controls is left alone', () => {
  const { doc, container, video, interactions } = setup();
  interactions.attach();

  const control = { tagName: 'BUTTON' };
  const event = fakeEvent({
    __isVideo: true,
    closest: (selector) => (selector.includes('button') ? control : null),
  });
  event.target = {
    __isVideo: true,
    closest: (selector) => (selector.includes('button') ? control : null),
  };

  dblclickHandler(doc)(event);

  assert.equal(container.requests, 0);
  assert.equal(event.defaultPrevented, false);
  void video;
});

test('Netflix and YouTube keep their native double-click fullscreen gesture', () => {
  const netflix = setup({ site: sites.SITES.netflix });
  netflix.interactions.attach();
  assert.equal((netflix.doc.listeners.get('wheel:false') ?? new Set()).size, 1);
  assert.equal((netflix.doc.listeners.get('dblclick:true') ?? new Set()).size, 0);

  const youtube = setup({ site: sites.SITES.youtube });
  youtube.interactions.attach();
  assert.equal((youtube.doc.listeners.get('wheel:false') ?? new Set()).size, 1);
  assert.equal((youtube.doc.listeners.get('dblclick:true') ?? new Set()).size, 0);
});

test('double-click exits fullscreen when one is active', () => {
  const { doc, container, video, interactions } = setup();
  let exited = 0;
  doc.exitFullscreen = () => {
    exited += 1;
    return Promise.resolve();
  };
  doc.fullscreenElement = video;
  interactions.attach();

  dblclickHandler(doc)(fakeEvent(video));

  assert.equal(exited, 1);
  assert.equal(container.requests, 0);
});

test('double-clicking a full-size player overlay enters fullscreen and a second double-click exits', () => {
  const { doc, container, video, interactions } = setup();
  const overlay = {
    closest: () => overlay,
    getBoundingClientRect: video.getBoundingClientRect,
  };
  container.contains = (node) => node === video || node === overlay;
  container.requestFullscreen = () => { doc.fullscreenElement = container; };
  container.webkitRequestFullscreen = () => assert.fail('standard entry was already called');
  doc.exitFullscreen = () => { doc.fullscreenElement = null; };
  doc.webkitExitFullscreen = () => assert.fail('standard exit was already called');
  interactions.attach();

  const handler = dblclickHandler(doc);
  handler(fakeEvent(overlay));
  assert.equal(doc.fullscreenElement, container);
  handler(fakeEvent(overlay));
  assert.equal(doc.fullscreenElement, null);
});

test('double-click uses the video when the first matching player container belongs to another video', () => {
  const { doc, container, video, interactions } = setup();
  container.contains = () => false;
  let requested = false;
  video.requestFullscreen = () => { requested = true; };
  interactions.attach();

  dblclickHandler(doc)(fakeEvent(video));
  assert.equal(requested, true);
  assert.equal(container.requests, 0);
});

test('double-click fullscreen does nothing when disabled or the setting is off', () => {
  const first = setup();
  first.interactions.attach();
  first.setEnabled(false);
  dblclickHandler(first.doc)(fakeEvent(first.video));
  assert.equal(first.container.requests, 0);

  const second = setup();
  second.settings.interactions.doubleClickFullscreen = false;
  second.interactions.attach();
  dblclickHandler(second.doc)(fakeEvent(second.video));
  assert.equal(second.container.requests, 0);
});

test('detach removes the listeners', () => {
  const { doc, interactions } = setup();
  interactions.attach();
  interactions.detach();

  assert.equal(doc.listeners.get('wheel:false').size, 0);
  assert.equal(doc.listeners.get('dblclick:true').size, 0);
});

test('sites without wheel support never register handlers', () => {
  const { doc, interactions } = setup({
    site: { id: 'custom', label: 'Custom', accent: '#000', interactions: {} },
  });
  interactions.attach();

  assert.equal((doc.listeners.get('wheel:false') ?? new Set()).size, 0);
  assert.equal((doc.listeners.get('dblclick:true') ?? new Set()).size, 0);
});

test('falls back to the video rect when no container exists', () => {
  const { doc, video, interactions } = setup({ withContainer: false });
  interactions.attach();

  const handler = wheelHandler(doc);
  handler(fakeEvent(video, { deltaY: -100 }));
  assert.ok(Math.abs(video.volume - 0.55) < 1e-9);
});
