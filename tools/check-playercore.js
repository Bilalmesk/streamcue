// Checks the quality patches against the Netflix player Netflix is serving
// right now. Needs network access, no Netflix account.
//
//   node tools/check-playercore.js
//
// It finds the current playercore version in the public login page, downloads
// that file from the CDN, and runs the same patch function the extension runs.
// Exit code 1 means the player moved and the patches need updating; the report
// names which one.

'use strict';

const { createQualityModule } = require('../src/core/quality.js');

const LOGIN_URL = 'https://www.netflix.com/login';
const CDN = 'https://assets.nflxext.com/player/html/ffe/cadmium-playercore-';

async function currentVersion() {
  const response = await fetch(LOGIN_URL, {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0' },
  });
  const html = await response.text();
  const match = html.match(/cadmium-playercore-([0-9.]+)\.js/);

  if (!match) throw new Error('no playercore version in the login page');
  return match[1];
}

async function main() {
  const quality = createQualityModule();
  const version = await currentVersion();
  console.log(`current playercore: ${version}`);

  const response = await fetch(`${CDN}${version}.js`);
  if (!response.ok) throw new Error(`download failed: HTTP ${response.status}`);

  const source = await response.text();
  const result = quality.patchPlayercore(source, { forceMaxBitrate: true });

  console.log(`size: ${source.length} bytes`);
  console.log(`applied: ${result.applied.join(', ') || 'none'}`);

  for (const miss of result.missed) {
    console.log(`MISSED: ${miss.name} (${miss.hits} matches, required=${miss.required})`);
  }

  if (!result.ok) {
    console.error(`\nPatches need updating for ${version}.`);
    process.exit(1);
  }

  console.log('\nAll required patches still apply.');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
