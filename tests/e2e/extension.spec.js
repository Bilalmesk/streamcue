'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const https = require('node:https');
const { test, expect, chromium } = require('@playwright/test');
const selfsigned = require('selfsigned');

const EXTENSION_PATH = path.resolve(__dirname, '../../netflix-speed-extension');
const SITE_HTML = fs.readFileSync(path.join(__dirname, '../harness/site.html'), 'utf8');
const SITE_PORT = 4174;

const CRUNCHYROLL_TOP_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Crunchyroll watch harness</title>
    <style>
      html, body { margin: 0; min-height: 100vh; background: #0b0b0f; color: #f1f1f1; font-family: system-ui, sans-serif; }
      main { width: min(960px, calc(100% - 40px)); margin: 40px auto; }
      iframe { display: block; width: 800px; height: 450px; border: 0; background: #000; }
    </style>
  </head>
  <body>
    <main>
      <iframe
        id="vilos"
        src="https://static.crunchyroll.com:${SITE_PORT}/vilos.html"
        allow="autoplay; fullscreen"
      ></iframe>
      <p>The player runs in a cross-origin Vilos frame on static.crunchyroll.com.</p>
    </main>
  </body>
</html>`;

const VILOS_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Vilos frame harness</title>
    <style>
      html, body { margin: 0; min-height: 100vh; background: #000; }
      video { display: block; width: 100%; height: 100vh; }
      #skip-credits {
        position: fixed; right: 16px; bottom: 96px; z-index: 2147483000;
        padding: 10px 16px; border: 0; border-radius: 6px; cursor: pointer;
      }
    </style>
  </head>
  <body>
    <video id="video" muted playsinline></video>
    <button id="skip-credits" type="button">Skip Credits</button>
    <script>
      document.getElementById('skip-credits').addEventListener('click', () => {
        document.body.dataset.skipped = '1';
      });
    </script>
  </body>
</html>`;

test.describe.configure({ mode: 'serial', timeout: 120_000 });

let context;
let profileDir;
let extensionId;
let siteServer;

test.beforeAll(async () => {
  const pems = await selfsigned.generate(
    [{ name: 'commonName', value: 'www.youtube.com' }],
    {
      days: 1,
      keySize: 2048,
      extensions: [
        {
          name: 'subjectAltName',
          altNames: [
            { type: 2, value: 'www.youtube.com' },
            { type: 2, value: 'www.netflix.com' },
            { type: 2, value: 'www.crunchyroll.com' },
            { type: 2, value: 'static.crunchyroll.com' },
          ],
        },
      ],
    },
  );

  siteServer = https.createServer(
    { key: pems.private, cert: pems.cert },
    (request, response) => {
      const pathname = (request.url || '').split('?')[0];
      const site = String(request.headers.host || '').split(':')[0];

      if (pathname === '/vilos.html' && site === 'static.crunchyroll.com') {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end(VILOS_HTML);
        return;
      }

      if (
        pathname === '/watch' ||
        pathname === '/browse' ||
        pathname.startsWith('/watch/')
      ) {
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end(site === 'www.crunchyroll.com' ? CRUNCHYROLL_TOP_HTML : SITE_HTML);
        return;
      }

      response.writeHead(404);
      response.end('Not found');
    },
  );

  await new Promise((resolve) => siteServer.listen(SITE_PORT, '127.0.0.1', resolve));

  profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'speed-keys-ext-'));
  context = await chromium.launchPersistentContext(profileDir, {
    channel: 'chromium',
    headless: true,
    chromiumSandbox: false,
    viewport: { width: 900, height: 760 },
    args: [
      `--disable-extensions-except=${EXTENSION_PATH}`,
      `--load-extension=${EXTENSION_PATH}`,
      '--host-resolver-rules=MAP www.youtube.com 127.0.0.1, MAP www.netflix.com 127.0.0.1, MAP www.crunchyroll.com 127.0.0.1, MAP static.crunchyroll.com 127.0.0.1',
      '--ignore-certificate-errors',
    ],
  });

  const admin = await context.newPage();
  await admin.goto('chrome://extensions/');
  await admin.waitForTimeout(1200);

  extensionId = await admin.evaluate(() => {
    const manager = document.querySelector('extensions-manager');
    const list = manager?.shadowRoot?.querySelector('extensions-item-list');
    const item = list?.shadowRoot?.querySelector('extensions-item');
    return item?.getAttribute('id') || null;
  });

  await admin.close();
  expect(extensionId).toBeTruthy();
});

test.afterAll(async () => {
  await context?.close();

  if (siteServer) {
    await new Promise((resolve) => siteServer.close(resolve));
  }

  if (profileDir) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        fs.rmSync(profileDir, { recursive: true, force: true });
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
  }
});

test('options page saves, persists, and resets settings', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);

  await expect(page.locator('.brand')).toContainText('StreamCue');
  await expect(page.locator('#step option')).toHaveCount(4);

  await page.selectOption('#step', '0.5');
  await expect
    .poll(async () => {
      const stored = await page.evaluate(() => chrome.storage.sync.get('speedKeysSettings'));
      return stored.speedKeysSettings?.step;
    })
    .toBe(0.5);

  await page.locator('#site-youtube').uncheck();
  await expect
    .poll(async () => {
      const stored = await page.evaluate(() => chrome.storage.sync.get('speedKeysSettings'));
      return stored.speedKeysSettings?.perSite?.youtube;
    })
    .toBe(false);

  await page.reload();
  await expect(page.locator('#step')).toHaveValue('0.5');
  await expect(page.locator('#site-youtube')).not.toBeChecked();

  await page.locator('#reset').click();
  await expect(page.locator('#step')).toHaveValue('0.25');
  await expect(page.locator('#site-youtube')).toBeChecked();

  await page.close();
});

test('popup explains when the active tab has no supported player', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);

  await expect(page.locator('#unsupported')).toBeVisible();
  await expect(page.locator('#supported')).toBeHidden();
  await expect(page.locator('#unsupported')).toContainText('No supported player here');
  await expect(page.locator('#version')).toHaveText(/^v3\.2\.6$/);

  await page.close();
});

test('content script, popup messaging, and site toggle work on a supported page', async () => {
  const page = await context.newPage();
  await page.goto(`https://www.youtube.com:${SITE_PORT}/watch`);

  const dock = page.locator('#speed-keys-dock');
  await expect(dock).toBeVisible();
  await expect(dock.locator('.sk-pill-rate')).toHaveText('1×');

  await page.keyboard.press('+');
  await expect
    .poll(() => page.evaluate(() => document.querySelector('video').playbackRate))
    .toBe(1.25);

  const cdp = await context.newCDPSession(page);
  const popupPromise = context.waitForEvent('page', { timeout: 5_000 });
  await cdp.send('Target.createTarget', {
    url: `chrome-extension://${extensionId}/popup.html`,
    background: true,
  });

  const popup = await popupPromise;
  await page.bringToFront();
  await popup.reload();

  await expect(popup.locator('#supported')).toBeVisible();
  await expect(popup.locator('#site-label')).toHaveText('YouTube');
  await expect(popup.locator('#rate')).toHaveText('1.25×');

  await popup.locator('.preset', { hasText: '2×' }).click();
  await expect
    .poll(() => page.evaluate(() => document.querySelector('video').playbackRate))
    .toBe(2);
  await expect(popup.locator('#rate')).toHaveText('2×');

  await expect(popup.locator('#timeline')).toBeHidden();
  await popup.locator('#site-enabled').uncheck();
  await expect(dock.locator('.sk-pill-rate')).toHaveText('Off');
  await expect(popup.locator('#rate')).toHaveText('Off');

  await popup.locator('#site-enabled').check();
  await expect
    .poll(() => page.evaluate(() => document.querySelector('video').playbackRate))
    .toBe(2);
  await expect(dock.locator('.sk-pill-rate')).toHaveText('2×');
  await expect(popup.locator('#rate')).toHaveText('2×');

  await popup.close();
  await page.close();
});

test('popup explains that the site has nothing to skip', async () => {
  const page = await context.newPage();
  await page.goto(`https://www.youtube.com:${SITE_PORT}/watch`);
  const dock = page.locator('#speed-keys-dock');
  await expect(dock).toBeVisible();

  const cdp = await context.newCDPSession(page);
  const popupPromise = context.waitForEvent('page', { timeout: 5_000 });
  await cdp.send('Target.createTarget', {
    url: `chrome-extension://${extensionId}/popup.html`,
    background: true,
  });

  const popup = await popupPromise;
  await page.bringToFront();
  await popup.reload();

  await expect(popup.locator('#supported')).toBeVisible();
  await expect(popup.locator('#brand-label')).toHaveText('StreamCue');
  await expect(popup.locator('#skip-action')).toHaveText('Nothing to skip');
  await expect(popup.locator('#skip-action')).toBeDisabled();
  await expect(popup.locator('#netflix-panel')).toBeHidden();
  await expect(popup.locator('#binge-panel')).toBeHidden();

  await popup.close();
  await page.close();
});

test('Netflix popup switches between household-only and playback controls', async () => {
  const page = await context.newPage();
  await page.goto(`https://www.netflix.com:${SITE_PORT}/browse`);
  await expect(page.locator('#speed-keys-dock')).toBeVisible();

  const cdp = await context.newCDPSession(page);
  const popupPromise = context.waitForEvent('page', { timeout: 5_000 });
  await cdp.send('Target.createTarget', {
    url: `chrome-extension://${extensionId}/popup.html`,
    background: true,
  });

  const popup = await popupPromise;
  await page.bringToFront();
  await popup.reload();

  await expect(popup.locator('#supported')).toBeVisible();
  await expect(popup.locator('#site-label')).toHaveText('Netflix');
  await expect(popup.locator('#netflix-panel')).toBeVisible();
  await expect(popup.locator('#household')).toBeVisible();
  await expect(popup.locator('#household')).not.toBeChecked();
  await expect(popup.locator('#player-panel')).toBeHidden();
  await expect(popup.locator('#active-badge')).toBeHidden();
  await popup.locator('#household').check();

  await expect
    .poll(async () => {
      const stored = await popup.evaluate(() => chrome.storage.sync.get('speedKeysSettings'));
      return stored.speedKeysSettings?.householdBypass;
    })
    .toBe(true);
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('speed-keys:household')))
    .toBe('1');

  // Netflix can navigate between browse and watch without reloading the document.
  await page.evaluate(() => history.pushState({}, '', '/watch/123'));
  await expect(popup.locator('#rate')).toBeVisible();
  await expect(popup.locator('#skip-action')).toBeVisible();
  await popup.locator('#binge-panel summary').click();
  await popup.locator('#binge-next').check();
  await expect
    .poll(async () => {
      const stored = await popup.evaluate(() => chrome.storage.sync.get('speedKeysSettings'));
      return stored.speedKeysSettings?.binge?.nextEpisode;
    })
    .toBe(true);

  await page.evaluate(() => history.pushState({}, '', '/browse'));
  await expect(popup.locator('#player-panel')).toBeHidden();
  await expect(popup.locator('#household')).toBeFocused();
  await popup.locator('#household').uncheck();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('speed-keys:household')))
    .toBe('0');

  await popup.close();
  await page.close();
});

test('Crunchyroll speed and skip bridge into the cross-origin Vilos frame', async () => {
  const page = await context.newPage();
  await page.goto(`https://www.crunchyroll.com:${SITE_PORT}/watch/G6VQ0GZQZ`);

  const dock = page.locator('#speed-keys-dock');
  await expect(dock).toBeVisible({ timeout: 10_000 });
  await expect(dock.locator('.sk-pill-rate')).toHaveText('1×');

  const frame = page.frames().find((item) => item.url().includes('static.crunchyroll.com'));
  expect(frame).toBeTruthy();
  await expect.poll(() => frame.evaluate(() => document.querySelector('video').playbackRate)).toBe(1);

  await page.keyboard.press('+');
  await expect.poll(() => frame.evaluate(() => document.querySelector('video').playbackRate)).toBe(1.25);
  await expect(dock.locator('.sk-pill-rate')).toHaveText('1.25×');

  const cdp = await context.newCDPSession(page);
  const popupPromise = context.waitForEvent('page', { timeout: 5_000 });
  await cdp.send('Target.createTarget', {
    url: `chrome-extension://${extensionId}/popup.html`,
    background: true,
  });

  const popup = await popupPromise;
  await page.bringToFront();
  await popup.reload();

  await expect(popup.locator('#site-label')).toHaveText('Crunchyroll');
  await expect(popup.locator('#skip-action')).toHaveText('Skip credits');
  await expect(popup.locator('#skip-action')).toBeEnabled();
  await popup.locator('#skip-action').click();

  await expect.poll(() => frame.evaluate(() => document.body.dataset.skipped)).toBe('1');
  await expect(popup.locator('#status')).toHaveText('Skip credits');

  await popup.close();
  await page.close();
});

test('Netflix owns fullscreen with both StreamCue builds installed', async () => {
  const page = await context.newPage();
  await page.goto(`https://www.netflix.com:${SITE_PORT}/watch`);
  await expect(page.locator('#speed-keys-dock')).toHaveCount(1);
  await page.addScriptTag({ path: path.resolve(__dirname, '../../netflix-speed.user.js') });
  await expect(page.locator('#speed-keys-dock')).toHaveCount(2);

  const video = page.locator('video');
  await video.evaluate((element) => {
    document.documentElement.dataset.netflixFullscreenToggles = '0';
    element.addEventListener('dblclick', async (event) => {
      event.preventDefault();
      const page = document.documentElement;
      page.dataset.netflixFullscreenToggles = String(Number(page.dataset.netflixFullscreenToggles) + 1);
      if (document.fullscreenElement) await document.exitFullscreen();
      else await element.closest('main').requestFullscreen();
    });
  });

  const fullscreen = () => page.evaluate(() => Boolean(document.fullscreenElement));
  await video.dblclick();
  await expect.poll(fullscreen).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-netflix-fullscreen-toggles', '1');
  await video.dblclick();
  await expect.poll(fullscreen).toBe(false);
  await expect(page.locator('html')).toHaveAttribute('data-netflix-fullscreen-toggles', '2');
  await page.close();
});

test('Netflix post-play choices allow a manual advance while automation waits for playback to end', async () => {
  const page = await context.newPage();
  await page.goto(`https://www.netflix.com:${SITE_PORT}/watch`);

  // Use native media properties. Chrome's isolated extension world cannot
  // observe JavaScript properties defined on the page's video wrapper.
  const samples = 16000;
  const audio = Buffer.alloc(44 + samples, 128);
  audio.write('RIFF', 0);
  audio.writeUInt32LE(audio.length - 8, 4);
  audio.write('WAVEfmt ', 8);
  audio.writeUInt32LE(16, 16);
  audio.writeUInt16LE(1, 20);
  audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(8000, 24);
  audio.writeUInt32LE(8000, 28);
  audio.writeUInt16LE(1, 32);
  audio.writeUInt16LE(8, 34);
  audio.write('data', 36);
  audio.writeUInt32LE(samples, 40);

  await page.evaluate((source) => {
    const video = document.querySelector('video');
    video.src = source;
    const button = document.createElement('button');
    button.id = 'next-episode';
    button.textContent = 'Next Episode';
    button.style.cssText =
      'position: fixed; right: 16px; bottom: 120px; z-index: 2147483000; padding: 10px 16px;';
    button.addEventListener('click', () => {
      window.__nextClicked = (window.__nextClicked || 0) + 1;
    });
    document.body.append(button);
  }, `data:audio/wav;base64,${audio.toString('base64')}`);
  const video = page.locator('video');
  await expect(video).toHaveJSProperty('duration', 2);

  const cdp = await context.newCDPSession(page);
  const popupPromise = context.waitForEvent('page', { timeout: 5_000 });
  await cdp.send('Target.createTarget', {
    url: `chrome-extension://${extensionId}/popup.html`,
    background: true,
  });

  const popup = await popupPromise;
  await page.bringToFront();
  await popup.reload();

  await expect(popup.locator('#skip-action')).toBeDisabled();
  await popup.locator('#binge-panel summary').click();
  await popup.locator('#binge-next').uncheck();
  await expect.poll(() => popup.evaluate(async () => {
    const { speedKeysSettings } = await chrome.storage.sync.get('speedKeysSettings');
    return speedKeysSettings?.binge?.nextEpisode ?? false;
  })).toBe(false);
  await page.evaluate(() => {
    const next = document.querySelector('#next-episode');
    const group = document.createElement('div');
    const watchCredits = document.createElement('button');
    watchCredits.textContent = 'Watch Credits';
    watchCredits.addEventListener('click', () => { window.__watchedCredits = true; });
    next.before(group);
    group.append(watchCredits, next);
  });
  await expect(popup.locator('#skip-action')).toHaveText('Next episode');
  await expect(popup.locator('#skip-action')).toBeEnabled();
  await popup.locator('#skip-action').click();
  await expect(popup.locator('#status')).toHaveText('Next episode');
  await expect.poll(() => page.evaluate(() => window.__nextClicked)).toBe(1);
  expect(await page.evaluate(() => window.__watchedCredits)).toBeUndefined();

  await page.evaluate(() => {
    const button = document.querySelector('#next-episode');
    const replacement = button.cloneNode(true);
    const video = document.querySelector('video');
    replacement.addEventListener('click', () => {
      replacement.dataset.endedWhenClicked = String(video.ended);
    });
    button.replaceWith(replacement);
  });
  await popup.locator('#binge-next').check();
  await expect.poll(() => popup.evaluate(async () => {
    const { speedKeysSettings } = await chrome.storage.sync.get('speedKeysSettings');
    return speedKeysSettings?.binge?.nextEpisode;
  })).toBe(true);
  // The control is already visible while the video is paused in the closing frames.
  await video.evaluate((element) => { element.currentTime = 1.95; });
  await expect(page.locator('#next-episode')).not.toHaveAttribute('data-ended-when-clicked', /./);
  await video.evaluate((element) => element.play());
  await expect(page.locator('#next-episode')).toHaveAttribute('data-ended-when-clicked', 'true');

  await popup.close();
  await page.close();
});

test('options page exposes binge, player, and household cards that persist', async () => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);

  // Previous test changed the shared sync settings; start from defaults.
  await page.locator('#reset').click();
  await expect(page.locator('#binge-next')).not.toBeChecked();
  await expect(page.locator('#binge-skip-intro')).toBeChecked();
  await expect(page.locator('#binge-skip-recap')).toBeChecked();
  await expect(page.locator('#binge-skip-credits')).not.toBeChecked();
  await expect(page.locator('#binge-next')).not.toBeChecked();
  await expect(page.locator('#binge-still')).toBeChecked();
  await expect(page.locator('#wheel-volume')).toBeChecked();
  await expect(page.locator('#dblclick-fullscreen')).toBeChecked();
  await expect(page.locator('#household-bypass')).not.toBeChecked();
  await expect(page.locator('.card', { hasText: 'household check' })).toContainText(
    'Unofficial',
  );

  await page.locator('#binge-skip-intro').uncheck();
  await page.locator('#household-bypass').check();

  await expect
    .poll(async () => {
      const stored = await page.evaluate(() => chrome.storage.sync.get('speedKeysSettings'));
      return stored.speedKeysSettings?.binge?.skipIntro;
    })
    .toBe(false);

  await expect
    .poll(async () => {
      const stored = await page.evaluate(() => chrome.storage.sync.get('speedKeysSettings'));
      return stored.speedKeysSettings?.householdBypass;
    })
    .toBe(true);

  await page.locator('#reset').click();
  await expect(page.locator('#binge-skip-intro')).toBeChecked();
  await expect(page.locator('#household-bypass')).not.toBeChecked();

  await page.close();
});
