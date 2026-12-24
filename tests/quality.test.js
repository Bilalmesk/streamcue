'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createQualityModule } = require('../src/core/quality.js');

const quality = createQualityModule();

// Shapes copied from the live playercore (6.0067.142.911, Dec 2026). If Netflix
// moves any of them, these tests keep passing but tools/check-playercore.js
// against the live file is what fails, on purpose.
const FIXTURE = [
  'var p=t.getSupportedProfileNames().concat(s.getSupportedProfileNames()).filter(Boolean),',
  'm=d===`playready`?30:0;',
  'M={type:`standard`,viewableId:D,profiles:p,flavor:x.yu,drmType:I,drmVersion:m};',
  'M.profileGroups=[{name:`default`,profiles:p}];',
  'Hja:F(L,H(`renderDomDiagnostics`),!1);',
  'if(keyCode==g.nY.Zka&&this.globalConfig.isTestAccount&&this.toggle()){return}',
  'getVideoStreamList(e){let t=this.getViewableIdFromQueryContext(e);return t}',
].join('\n');

test('patchPlayercore applies both required patches to the current player shape', () => {
  const result = quality.patchPlayercore(FIXTURE, { forceMaxBitrate: false });

  assert.equal(result.ok, true);
  assert.deepEqual(result.applied, [
    'manifest profiles',
    'default profile group',
    'playback handle',
  ]);
  assert.deepEqual(result.missed, []);
  assert.match(result.source, /viewableId:D,profiles:window\.__streamcueProfiles\(\),/);
  assert.match(result.source, /name:`default`,profiles:window\.__streamcueProfiles\(\)\}/);
});

test('patchPlayercore also reopens the bitrate menu when asked to', () => {
  const result = quality.patchPlayercore(FIXTURE, { forceMaxBitrate: true });

  assert.equal(result.ok, true);
  assert.equal(result.applied.length, 5);
  assert.match(result.source, /renderDomDiagnostics`\),!0/);
  assert.doesNotMatch(result.source, /isTestAccount&&this\.toggle\(\)/);
});

test('patchPlayercore refuses to call a changed player a success', () => {
  const moved = FIXTURE.replace('viewableId:D,profiles:p,', 'viewableId:D,streams:p,');
  const result = quality.patchPlayercore(moved, { forceMaxBitrate: false });

  assert.equal(result.ok, false);
  assert.equal(quality.describeOutcome(result), 'failed');
  assert.deepEqual(result.missed.map((entry) => entry.name), ['manifest profiles']);
  // The source is still returned untouched enough to inspect; the shim is what
  // decides to load the original instead.
  assert.match(result.source, /streams:p/);
});

test('patchPlayercore reports an optional miss without failing the feature', () => {
  const older = FIXTURE.replace('&&this.globalConfig.isTestAccount', '');
  const result = quality.patchPlayercore(older, { forceMaxBitrate: true });

  assert.equal(result.ok, true);
  assert.equal(quality.describeOutcome(result), 'partial');
  assert.deepEqual(result.missed.map((entry) => entry.name), ['bitrate menu for every account']);
  assert.equal(result.applied.length, 4);
});

test('patchPlayercore does not re-patch an already patched player', () => {
  const once = quality.patchPlayercore(FIXTURE, { forceMaxBitrate: false });
  const twice = quality.patchPlayercore(once.source, { forceMaxBitrate: false });

  assert.equal(twice.ok, false);
  assert.equal((once.source.match(/__streamcueProfiles\(\)/g) || []).length, 2);
});

test('buildProfiles asks for 1080p H.264 and 5.1 without software-decode codecs', () => {
  const profiles = quality.buildProfiles();

  assert.ok(profiles.includes('playready-h264mpl40-dash'));
  assert.ok(profiles.includes('playready-h264hpl40-dash'));
  assert.ok(profiles.includes('heaac-5.1-dash'));
  assert.ok(profiles.includes('imsc1.1'));
  assert.equal(profiles.some((profile) => profile.includes('av1')), false);
  assert.equal(profiles.some((profile) => profile.includes('vp9')), false);
});

test('parsePlayerVersion reads the version out of the playercore URL', () => {
  assert.equal(
    quality.parsePlayerVersion(
      'https://assets.nflxext.com/player/html/ffe/cadmium-playercore-6.0067.142.911.js',
    ),
    '6.0067.142.911',
  );
  assert.equal(quality.parsePlayerVersion('https://example.com/player.js'), null);
});

test('isBelowHd only judges a real, measured width', () => {
  assert.equal(quality.isBelowHd(1920), false);
  assert.equal(quality.isBelowHd(1280), false);
  assert.equal(quality.isBelowHd(960), true);
  assert.equal(quality.isBelowHd(0), false);
  assert.equal(quality.isBelowHd(undefined), false);
});

test('surround is opt-out and never mixes codecs', () => {
  const withSurround = quality.buildProfiles({ surround: true });
  const stereoOnly = quality.buildProfiles({ surround: false });

  assert.ok(withSurround.includes('heaac-5.1-dash'));
  assert.equal(stereoOnly.includes('heaac-5.1-dash'), false);

  // Turning it off only removes the 5.1 profile: everything else is untouched,
  // so a title without a 5.1 track plays exactly as it would otherwise.
  assert.equal(stereoOnly.every((profile) => withSurround.includes(profile)), true);
  assert.equal(withSurround.length - stereoOnly.length, 1);

  // Stereo and 5.1 share HE-AAC; xHE-AAC is what makes track switching break.
  for (const profile of [...withSurround, ...stereoOnly]) {
    assert.equal(profile.includes('xheaac'), false);
  }
});

function fakeWindow(dropped) {
  function HTMLVideoElement() {}
  HTMLVideoElement.prototype.getVideoPlaybackQuality = function getVideoPlaybackQuality() {
    return {
      creationTime: 12,
      totalVideoFrames: 500,
      droppedVideoFrames: dropped,
      corruptedVideoFrames: 2,
      totalFrameDelay: 0.5,
    };
  };

  return { HTMLVideoElement };
}

test('installFrameQualityGuard reports zero drops and keeps the real count', () => {
  const win = fakeWindow(37);
  assert.equal(quality.installFrameQualityGuard(win), true);

  const video = new win.HTMLVideoElement();
  const report = video.getVideoPlaybackQuality();

  assert.equal(report.droppedVideoFrames, 0);
  assert.equal(report.corruptedVideoFrames, 0);
  assert.equal(report.totalVideoFrames, 500);
  assert.equal(report.creationTime, 12);
  assert.equal(win.__streamcueRealDroppedFrames, 37);
});

test('installFrameQualityGuard installs once and is a no-op without the API', () => {
  const win = fakeWindow(3);
  const wrapped = win.HTMLVideoElement.prototype.getVideoPlaybackQuality;

  assert.equal(quality.installFrameQualityGuard(win), true);
  assert.equal(quality.installFrameQualityGuard(win), true);
  assert.notEqual(win.HTMLVideoElement.prototype.getVideoPlaybackQuality, wrapped);

  const second = new win.HTMLVideoElement();
  second.getVideoPlaybackQuality();
  assert.equal(win.__streamcueRealDroppedFrames, 3);

  assert.equal(quality.installFrameQualityGuard({}), false);
  assert.equal(quality.installFrameQualityGuard(undefined), false);
});

test('the playback handle is stashed where the panel can read it', () => {
  const result = quality.patchPlayercore(FIXTURE, { forceMaxBitrate: false });

  assert.equal(result.ok, true);
  assert.match(
    result.source,
    /getVideoStreamList\(e\)\{try\{window\.__streamcuePlayback=this\}catch\(_\)\{\}/,
  );
});
