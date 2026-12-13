'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSitesModule } = require('../src/core/sites.js');

const sites = createSitesModule();

test('detects Netflix hosts and checks watch paths separately', () => {
  const site = sites.detectSite('www.netflix.com', '/watch/81234567');
  assert.equal(site.id, 'netflix');
  assert.equal(site.label, 'Netflix');
  assert.equal(site.accent, '#e50914');
  assert.equal(site.videoStrategy, 'largest');
  assert.equal(site.isWatchPath('/watch/81234567'), true);
  assert.equal(site.isWatchPath('/browse'), false);
  assert.equal(sites.detectSite('www.netflix.com', '/browse').id, 'netflix');
});

test('detects Crunchyroll hosts with a locale prefix', () => {
  const site = sites.detectSite('www.crunchyroll.com', '/en/watch/G6VQ0GZQZ');
  assert.equal(site.id, 'crunchyroll');
  assert.equal(site.accent, '#f47521');
  assert.equal(site.videoStrategy, 'largest');
  assert.equal(site.isWatchPath('/en/watch/G6VQ0GZQZ'), true);
  assert.equal(site.isWatchPath('/discover'), false);
});

test('treats the cross-origin Crunchyroll Vilos frame as a player', () => {
  const site = sites.detectSite('static.crunchyroll.com', '/vilos-v2/web/vilos.html');
  assert.equal(site.id, 'crunchyroll');
  assert.equal(site.isWatchPath('/vilos-v2/web/vilos.html'), true);
  assert.equal(sites.isPlayerFrameHost('static.crunchyroll.com'), true);
  assert.equal(sites.isPlayerFrameHost('www.crunchyroll.com'), false);
  assert.equal(sites.isPlayerFrameHost('evil.example.com'), false);
});

test('detects Prime Video hosts and uses the player root strategy', () => {
  const site = sites.detectSite('www.primevideo.com', '/detail/0ABC');
  assert.equal(site.id, 'primevideo');
  assert.equal(site.label, 'Prime Video');
  assert.equal(site.videoStrategy, 'prime');
  assert.equal(site.isWatchPath('/detail/0ABC'), true);
  assert.equal(site.isWatchPath('/'), true);
});

test('detects YouTube hosts and excludes Shorts at discovery time', () => {
  const site = sites.detectSite('www.youtube.com', '/watch');
  assert.equal(site.id, 'youtube');
  assert.equal(site.label, 'YouTube');
  assert.equal(site.accent, '#ff0000');
  assert.equal(site.isWatchPath('/watch'), true);
  assert.equal(site.isWatchPath('/shorts/abc'), false);
  assert.equal(sites.detectSite('www.youtube.com', '/shorts/abc').id, 'youtube');
});

test('returns null for unknown hosts', () => {
  assert.equal(sites.detectSite('example.com', '/watch'), null);
  assert.equal(sites.detectSite('notnetflix.com', '/watch/1'), null);
});

test('exposes exactly four supported sites', () => {
  assert.deepEqual(Object.keys(sites.SITES).sort(), [
    'crunchyroll',
    'netflix',
    'primevideo',
    'youtube',
  ]);
});

test('per-site binge and interaction capabilities match the v3 matrix', () => {
  assert.deepEqual(sites.SITES.netflix.binge, ['intro', 'recap', 'next', 'stillWatching']);
  assert.equal(sites.SITES.netflix.playerContainer, '.watch-video');
  assert.equal(sites.SITES.netflix.household, true);
  assert.ok(sites.SITES.netflix.skipSelector.includes('[data-uia*="skip" i]'));
  assert.deepEqual(sites.SITES.netflix.interactions, {
    wheelVolume: true,
    doubleClickFullscreen: false,
  });

  assert.deepEqual(sites.SITES.crunchyroll.binge, ['intro', 'credits', 'next']);
  assert.equal(sites.SITES.crunchyroll.playerContainer, '#vilos-player');
  assert.ok(sites.SITES.crunchyroll.skipSelector.includes('#skip_button'));
  assert.deepEqual(sites.SITES.crunchyroll.interactions, {
    wheelVolume: true,
    doubleClickFullscreen: true,
  });

  assert.deepEqual(sites.SITES.primevideo.binge, [
    'intro',
    'recap',
    'credits',
    'next',
    'stillWatching',
  ]);
  assert.equal(sites.SITES.primevideo.playerContainer, '#dv-web-player');
  assert.ok(sites.SITES.primevideo.skipSelector.includes('skipelement'));
  assert.deepEqual(sites.SITES.primevideo.interactions, {
    wheelVolume: true,
    doubleClickFullscreen: true,
  });

  assert.deepEqual(sites.SITES.youtube.binge, []);
  assert.equal(sites.SITES.youtube.playerContainer, '#movie_player');
  assert.deepEqual(sites.SITES.youtube.interactions, {
    wheelVolume: true,
    doubleClickFullscreen: false,
  });
});
