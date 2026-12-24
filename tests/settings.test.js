'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSettingsModule } = require('../src/core/settings.js');

const settings = createSettingsModule();

test('normalizeSettings returns a fresh default object for missing input', () => {
  const result = settings.normalizeSettings(null);
  assert.deepEqual(result, settings.DEFAULT_SETTINGS);
  assert.notEqual(result, settings.DEFAULT_SETTINGS);
  assert.notEqual(result.perSite, settings.DEFAULT_SETTINGS.perSite);
});

test('normalizeSettings rejects invalid steps and keeps valid ones', () => {
  assert.equal(settings.normalizeSettings({ step: 0.3 }).step, 0.25);
  assert.equal(settings.normalizeSettings({ step: 0.1 }).step, 0.1);
  assert.equal(settings.normalizeSettings({ step: 0.5 }).step, 0.5);
});

test('normalizeSettings keeps booleans and defaults malformed values', () => {
  assert.equal(settings.normalizeSettings({ showDock: false }).showDock, false);
  assert.equal(settings.normalizeSettings({ showDock: 'no' }).showDock, true);
  assert.equal(settings.normalizeSettings({ startCollapsed: false }).startCollapsed, false);
});

test('unknown sites default to enabled while explicit false is kept', () => {
  assert.equal(settings.isSiteEnabled(settings.normalizeSettings({ perSite: {} }), 'netflix'), true);
  assert.equal(
    settings.isSiteEnabled(settings.normalizeSettings({ perSite: { youtube: false } }), 'youtube'),
    false,
  );
  assert.equal(
    settings.isSiteEnabled(settings.normalizeSettings({ perSite: { youtube: false } }), 'netflix'),
    true,
  );
});

test('mergeSettings deep merges perSite and position', () => {
  const current = settings.normalizeSettings({ step: 0.1, perSite: { youtube: false } });
  const merged = settings.mergeSettings(current, {
    step: 0.5,
    perSite: { netflix: false },
    position: { x: 20, y: 30 },
  });

  assert.equal(merged.step, 0.5);
  assert.equal(merged.perSite.youtube, false);
  assert.equal(merged.perSite.netflix, false);
  assert.equal(merged.perSite.crunchyroll, true);
  assert.deepEqual(merged.position, { x: 20, y: 30 });
});

test('normalizeSettings turns non-finite positions into null', () => {
  assert.deepEqual(settings.normalizeSettings({ position: { x: NaN, y: Infinity } }).position, {
    x: null,
    y: null,
  });
});

test('clampPosition keeps the dock reachable with an 8px margin', () => {
  assert.deepEqual(
    settings.clampPosition({ x: -50, y: 9999 }, { width: 1280, height: 800 }, { width: 300, height: 200 }),
    { x: 8, y: 592 },
  );
  assert.deepEqual(
    settings.clampPosition({ x: 500, y: 300 }, { width: 1280, height: 800 }, { width: 300, height: 200 }),
    { x: 500, y: 300 },
  );
  assert.equal(settings.clampPosition(null, { width: 1280, height: 800 }, { width: 300, height: 200 }), null);
});

test('settings key is stable', () => {
  assert.equal(settings.SETTINGS_KEY, 'speed-keys:settings');
});

test('v2 payloads migrate to the current schema with new defaults', () => {
  const settings = createSettingsModule();
  const migrated = settings.normalizeSettings({
    step: 0.1, showDock: false, perSite: { netflix: false }, version: 2,
  });
  assert.equal(migrated.version, 5);
  assert.deepEqual(migrated.binge, {
    skipIntro: true, skipRecap: true, skipCredits: false,
    nextEpisode: false, dismissStillWatching: true,
  });
  assert.deepEqual(migrated.interactions, { wheelVolume: true, doubleClickFullscreen: true });
  assert.equal(migrated.householdBypass, false);
  assert.equal(migrated.perSite.netflix, false);
});

test('binge and interaction patches keep sibling defaults', () => {
  const settings = createSettingsModule();
  const merged = settings.mergeSettings(settings.DEFAULT_SETTINGS, {
    binge: { skipIntro: false },
    interactions: { wheelVolume: false },
    householdBypass: true,
  });
  assert.equal(merged.binge.skipIntro, false);
  assert.equal(merged.binge.skipRecap, true);
  assert.equal(merged.interactions.wheelVolume, false);
  assert.equal(merged.interactions.doubleClickFullscreen, true);
  assert.equal(merged.householdBypass, true);
});
