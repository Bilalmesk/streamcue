'use strict';

const test = require('node:test');
const assert = require('node:assert');

const { createQualityPanelModule } = require('../src/core/quality-panel.js');

const panel = createQualityPanelModule();

function option(textContent, value) {
  return { textContent, value, getAttribute: () => value };
}

test('reads Netflix menu labels as kbps and VMAF', () => {
  assert.deepStrictEqual(panel.parseMenuText('346 / 74'), { kbps: 346, vmaf: 74 });
  assert.deepStrictEqual(panel.parseMenuText(' 3326 / 93 '), { kbps: 3326, vmaf: 93 });
  assert.deepStrictEqual(panel.parseMenuText('894'), { kbps: 894, vmaf: null });
  assert.deepStrictEqual(panel.parseMenuText('auto'), { kbps: null, vmaf: null });
});

test('levels carry the menu position, the kbps and the VMAF', () => {
  const options = [
    option('346 / 74', '0'),
    option('1182 / 88', '1'),
    option('3326 / 93', '2'),
  ];

  const levels = panel.levelsFromMenuOptions(options);

  assert.strictEqual(levels.length, 3);
  assert.deepStrictEqual(
    levels.map((level) => [level.index, level.kbps, level.vmaf]),
    [
      [0, 346, 74],
      [1, 1182, 88],
      [2, 3326, 93],
    ],
  );
});

test('a level reports its bitrate in bits per second for formatting', () => {
  const [level] = panel.levelsFromMenuOptions([option('346 / 74', '0')]);

  assert.strictEqual(level.bitrate, 346000);
  assert.strictEqual(panel.formatBitrate(level.bitrate), '346 kbps');
});

test('a label with no number falls back to the option value', () => {
  const [level] = panel.levelsFromMenuOptions([option('high', '1441')]);

  assert.strictEqual(level.kbps, 1441);
  assert.strictEqual(level.vmaf, null);
});

test('an unreadable option is dropped rather than shown as zero', () => {
  assert.deepStrictEqual(panel.levelsFromMenuOptions([option('auto', 'auto')]), []);
});
