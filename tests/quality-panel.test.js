'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createQualityPanelModule } = require('../src/core/quality-panel.js');

const panel = createQualityPanelModule();

test('levels collapse to one entry per height, keeping the best bitrate', () => {
  const levels = panel.normalizeLevels([
    { height: 1080, width: 1920, bitrate: 4300000, contentProfile: 'mpl40' },
    { height: 1080, width: 1920, bitrate: 5920000, contentProfile: 'hpl40' },
    { height: 720, width: 1280, bitrate: 2500000 },
    { height: 480, width: 854, bitrate: 900000 },
    { height: 0, bitrate: 1 },
    null,
    'nope',
  ]);

  assert.deepEqual(
    levels.map((level) => level.height),
    [1080, 720, 480],
  );
  assert.equal(levels[0].bitrate, 5920000);
  assert.equal(levels[0].width, 1920);
});

test('readState reads the live values and reports what it could not read', () => {
  const playback = {
    currentSegment: { videoStream: { bitrate: 5920000, height: 1080 } },
    getVideoStreamList: () => [
      { height: 1080, width: 1920, bitrate: 5920000 },
      { height: 720, width: 1280, bitrate: 2500000 },
    ],
  };

  const state = panel.readState({ playback, video: { videoWidth: 1920, videoHeight: 1080 } });

  assert.deepEqual(state.resolution, { width: 1920, height: 1080 });
  assert.equal(state.bitrate, 5920000);
  assert.deepEqual(state.levels.map((level) => level.height), [1080, 720]);
  assert.deepEqual(state.notes, []);
});

test('readState never invents a number when the player will not give one', () => {
  const state = panel.readState({
    playback: { currentSegment: {} },
    video: { videoWidth: 0, videoHeight: 0 },
  });

  assert.equal(state.resolution, null);
  assert.equal(state.bitrate, null);
  assert.deepEqual(state.levels, []);
  assert.equal(state.notes.length, 2);
  assert.match(state.notes.join(' '), /cannot read it from the player/);
});

test('readState survives a player object that throws', () => {
  const playback = {
    get currentSegment() {
      throw new Error('gone');
    },
    getVideoStreamList() {
      throw new Error('gone');
    },
  };

  const state = panel.readState({ playback, video: { videoWidth: 1280, videoHeight: 720 } });

  assert.deepEqual(state.resolution, { width: 1280, height: 720 });
  assert.equal(state.bitrate, null);
  assert.deepEqual(state.levels, []);
});

test('findOptionIndex matches the level by the bitrate the player reported', () => {
  const options = [{ value: '2500000' }, { value: '4300000' }, { value: '5920000' }];

  assert.equal(panel.findOptionIndex(options, 4300000), 1);
  assert.equal(panel.findOptionIndex(options, 999), -1);
  assert.equal(panel.findOptionIndex(null, 1), -1);
});

test('bitrate and resolution format the way a person reads them', () => {
  assert.equal(panel.formatBitrate(5920000), '5.9 Mbps');
  assert.equal(panel.formatBitrate(900000), '900 kbps');
  assert.equal(panel.formatBitrate(0), null);
  assert.equal(panel.formatBitrate('nope'), null);
  assert.equal(panel.formatResolution(1920, 1080), '1920×1080');
  assert.equal(panel.formatResolution(0, 0), null);
});
