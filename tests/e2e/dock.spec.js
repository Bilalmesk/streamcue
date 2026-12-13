'use strict';

const { test, expect } = require('@playwright/test');

const HOST = '#speed-keys-dock';

function videoRate(page) {
  return page.evaluate(() => document.querySelector('video').playbackRate);
}

function storedSettings(page) {
  return page.evaluate(() => {
    const raw = localStorage.getItem('speed-keys:settings');
    return raw ? JSON.parse(raw) : null;
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.locator(HOST)).toBeVisible();
});

test('auto-skip clicks the intro button and flashes the dock', async ({ page }) => {
  await page.goto('/?skips');
  await expect(page.locator('#skip-intro')).toBeVisible();

  const host = page.locator(HOST);
  await expect(host).toContainText('Intro skipped', { timeout: 3000 });
  await expect.poll(() => page.evaluate(() => window.__skipClicks.intro)).toBe(1);
});

test('manual S skip works even when the binge toggles are off', async ({ page }) => {
  await page.goto('/?skips');
  await page.evaluate(() => {
    const raw = localStorage.getItem('speed-keys:settings');
    const next = { ...(raw ? JSON.parse(raw) : {}), binge: { skipIntro: false } };
    localStorage.setItem('speed-keys:settings', JSON.stringify(next));
  });
  await page.reload();
  await expect(page.locator(HOST)).toBeVisible();

  await page.keyboard.press('s');

  const host = page.locator(HOST);
  await expect(host).toContainText('Intro skipped', { timeout: 3000 });
  await expect.poll(() => page.evaluate(() => window.__skipClicks.intro)).toBe(1);
  await expect(host.locator('.sk-live-action')).toHaveText('Intro skipped');
  // The manual-skip live region must be visually hidden, not a second visible line.
  await expect(host.locator('.sk-live-action')).toHaveCSS('clip-path', 'inset(50%)');
  await expect(host.locator('.sk-live-action')).toHaveCSS('width', '1px');
});

test('automatic skip does not announce the playback rate', async ({ page }) => {
  await page.goto('/?skips');
  await expect(page.locator('#skip-intro')).toBeVisible();

  const host = page.locator(HOST);
  await expect(host).toContainText('Intro skipped', { timeout: 3000 });

  // notify() is visual-only: the rate live region must stay empty.
  await expect(host.locator('.sk-live')).toHaveText('');
});

test('binge settings groups are collapsed by default and expand with a summary click', async ({ page }) => {
  const host = page.locator(HOST);
  await host.locator('.sk-pill-main').click();
  await host.locator('.sk-settings-toggle').click();

  const bingeGroup = host.locator('.sk-group', { hasText: 'Binge' });
  await expect(bingeGroup).not.toHaveAttribute('open', '');
  await bingeGroup.locator('summary').click();
  await expect(bingeGroup).toHaveAttribute('open', '');
  await expect(bingeGroup.locator('summary')).toHaveCSS('cursor', 'pointer');
});


test('dock settings groups toggle and persist binge settings', async ({ page }) => {
  const host = page.locator(HOST);

  await page.keyboard.press('Escape').catch(() => {});
  await host.locator('.sk-pill-main').click();
  await host.locator('.sk-settings-toggle').click();

  const bingeGroup = host.locator('.sk-group', { hasText: 'Binge' });
  await expect(bingeGroup.locator('input[type="checkbox"]')).toHaveCount(3);
  await bingeGroup.locator('summary').click();

  await bingeGroup.locator('input#sk-binge-skip-intro').uncheck();
  await expect.poll(() => storedSettings(page)).toBeTruthy();
  await expect
    .poll(() => storedSettings(page).then((s) => s.binge.skipIntro))
    .toBe(false);

  const playerGroup = host.locator('.sk-group', { hasText: 'Player' });
  await expect(playerGroup.locator('input[type="checkbox"]')).toHaveCount(2);
  await playerGroup.locator('summary').click();
  await playerGroup.locator('input#sk-wheel-volume').uncheck();
  await expect
    .poll(() => storedSettings(page).then((s) => s.interactions.wheelVolume))
    .toBe(false);
});

test('pill starts collapsed and the keyboard drives the video', async ({ page }) => {
  const host = page.locator(HOST);

  await expect(host.locator('.sk-pill-rate')).toHaveText('1×');
  await expect(host.locator('.sk-panel')).toBeHidden();

  await page.keyboard.press('+');
  await expect.poll(() => videoRate(page)).toBe(1.25);
  await expect(host.locator('.sk-pill-rate')).toHaveText('1.25×');
  await expect(host.locator('.sk-panel')).toBeHidden();

  await page.keyboard.press('+');
  await expect.poll(() => videoRate(page)).toBe(1.5);

  await page.keyboard.press('NumpadAdd');
  await expect.poll(() => videoRate(page)).toBe(1.75);

  await page.keyboard.press('-');
  await expect.poll(() => videoRate(page)).toBe(1.5);
  await expect(host.locator('.sk-pill-rate')).toHaveText('1.5×');
  await expect(host.locator('.sk-panel')).toBeHidden();

  await page.keyboard.press('0');
  await expect.poll(() => videoRate(page)).toBe(1);
  await expect(host.locator('.sk-pill-rate')).toHaveText('1×');
});

test('wheel volume shows a temporary percentage without opening the speed panel', async ({ page }) => {
  const video = page.locator('video');
  await video.evaluate((element) => { element.volume = 0.5; });
  await video.hover();
  await page.mouse.wheel(0, -100);

  const indicator = page.locator('.volume[role="status"]');
  await expect(indicator).toHaveText('Volume 55%');
  await expect(page.locator(`${HOST} .sk-panel`)).toBeHidden();
  await page.mouse.wheel(0, 100);
  await expect(indicator).toHaveText('Volume 50%');
  await expect(indicator).toBeHidden();
});

test('presets, slider, and reset update the player', async ({ page }) => {
  const host = page.locator(HOST);

  await host.locator('.sk-pill-main').click();
  await expect(host.locator('.sk-panel')).toBeVisible();

  await host.locator('.sk-preset', { hasText: '1.5×' }).click();
  await expect.poll(() => videoRate(page)).toBe(1.5);
  await expect(host.locator('.sk-preset', { hasText: '1.5×' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  await host.locator('input[type=range]').evaluate((element) => {
    element.value = '2';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect.poll(() => videoRate(page)).toBe(2);
  await expect(host.locator('.sk-pill-rate')).toHaveText('2×');

  await host.locator('.sk-action--wide').click();
  await expect.poll(() => videoRate(page)).toBe(1);
  await expect(host.locator('.sk-pill-rate')).toHaveText('1×');
});

test('settings persist and the step size changes keyboard increments', async ({ page }) => {
  const host = page.locator(HOST);

  await host.locator('.sk-pill-main').click();
  await host.locator('[aria-label="StreamCue settings"]').click();
  await expect(host.locator('.sk-settings')).toBeVisible();

  await host.locator('.sk-settings select').selectOption('0.5');
  await expect.poll(async () => (await storedSettings(page))?.step).toBe(0.5);

  await host.locator('.sk-close-settings').click();
  await page.mouse.click(20, 20);
  await page.keyboard.press('+');
  await expect.poll(() => videoRate(page)).toBe(1.5);

  await page.reload();
  await expect(page.locator(HOST)).toBeVisible();
  await expect(page.locator(`${HOST} .sk-pill-rate`)).toHaveText('1.5×');
  await expect.poll(() => videoRate(page)).toBe(1.5);
});

test('the dock can be dragged and remembers its position', async ({ page }) => {
  const host = page.locator(HOST);
  const grip = host.locator('.sk-grip').first();
  const box = await grip.boundingBox();
  expect(box).not.toBeNull();

  const before = await host.boundingBox();
  expect(before).not.toBeNull();

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 80, {
    steps: 6,
  });
  await page.mouse.up();

  await expect
    .poll(async () => (await storedSettings(page))?.position)
    .not.toEqual({ x: null, y: null });

  const afterDrag = await host.boundingBox();
  await page.reload();
  await expect(page.locator(HOST)).toBeVisible();

  const afterReload = await host.boundingBox();
  expect(afterReload).not.toBeNull();
  expect(afterDrag).not.toBeNull();
  expect(Math.abs(afterReload.x - afterDrag.x)).toBeLessThan(3);
  expect(Math.abs(afterReload.y - afterDrag.y)).toBeLessThan(3);
});

test('dock controls expose accessible names and state', async ({ page }) => {
  const host = page.locator(HOST);

  await expect(host.locator('input[type=range]')).toHaveAttribute('aria-label', 'Playback speed');
  await expect(host.locator('input[type=range]')).toHaveAttribute('aria-valuetext', /times speed/);
  await expect(host.locator('.sk-grip').first()).toHaveAttribute('aria-label', /arrow keys/);

  await host.locator('.sk-pill-main').click();
  await expect(host.locator('.sk-pill-main')).toHaveAttribute('aria-expanded', 'true');

  const settingsButton = host.locator('[aria-label="StreamCue settings"]');
  await settingsButton.click();
  await expect(settingsButton).toHaveAttribute('aria-expanded', 'true');
  await expect(host.locator('.sk-speed-card')).toBeHidden();
  await expect(settingsButton).toHaveText('Back');
  await settingsButton.click();
  await expect(host.locator('.sk-speed-card')).toBeVisible();
  await expect(host.locator('.sk-settings')).toBeHidden();
});

test('hiding the dock keeps a transient readout available on key presses', async ({ page }) => {
  const host = page.locator(HOST);

  await host.locator('.sk-pill-main').click();
  await host.locator('[aria-label="StreamCue settings"]').click();
  await host.locator('#sk-show-dock').uncheck();
  await host.locator('.sk-close-settings').click();

  await expect(host).toBeHidden();

  await page.mouse.click(20, 20);
  await page.keyboard.press('+');
  await expect(host).toBeVisible();
  await expect.poll(() => videoRate(page)).toBe(1.25);
  await expect(host.locator('.sk-pill-rate')).toHaveText('1.25×');
  await expect(host.locator('.sk-panel')).toBeHidden();
  await expect(host).toBeHidden();
});

test('changing start collapsed keeps the settings panel usable', async ({ page }) => {
  const host = page.locator(HOST);

  await host.locator('.sk-pill-main').click();
  await host.locator('[aria-label="StreamCue settings"]').click();

  const startCollapsed = host.locator('#sk-start-collapsed');
  await expect(startCollapsed).toBeChecked();

  await startCollapsed.uncheck();
  await expect(host.locator('.sk-settings')).toBeVisible();
  await expect(host.locator('.sk-panel')).toBeVisible();

  await startCollapsed.check();
  await expect(host.locator('.sk-settings')).toBeVisible();

  await host.locator('.sk-close-settings').click();
  await expect(host.locator('.sk-panel')).toBeHidden();
});

test('the slider reaches common speeds with the 0.5 key step', async ({ page }) => {
  const host = page.locator(HOST);

  await host.locator('.sk-pill-main').click();
  await host.locator('[aria-label="StreamCue settings"]').click();
  await host.locator('.sk-settings select').selectOption('0.5');
  await expect(host.locator('input[type=range]')).toHaveAttribute('step', '0.05');

  await host.locator('input[type=range]').evaluate((element) => {
    element.value = '1';
    element.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect.poll(() => videoRate(page)).toBe(1);
  await expect(host.locator('.sk-pill-rate')).toHaveText('1×');
});

test('a disabled site keeps its saved speed off and can be re-enabled', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('speed-keys:rate', '2');
    localStorage.setItem(
      'speed-keys:settings',
      JSON.stringify({ perSite: { test: false } }),
    );
  });
  await page.reload();

  const host = page.locator(HOST);
  await expect(host).toBeVisible();
  await expect(host.locator('.sk-pill-rate')).toHaveText('Off');
  await expect.poll(() => videoRate(page)).toBe(1);

  await host.locator('.sk-pill-main').click();
  await host.locator('[aria-label="StreamCue settings"]').click();
  await expect(host.locator('#sk-site-enabled')).not.toBeChecked();

  await host.locator('#sk-site-enabled').check();
  await expect.poll(() => videoRate(page)).toBe(2);
  await expect(host.locator('.sk-pill-rate')).toHaveText('2×');
});

test('expanding near the edge keeps the dock on screen', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem(
      'speed-keys:settings',
      JSON.stringify({ position: { x: 1240, y: 120 } }),
    );
  });
  await page.reload();

  const host = page.locator(HOST);
  await expect(host).toBeVisible();
  await host.locator('.sk-pill-main').click();
  await page.waitForTimeout(300);

  const box = await host.boundingBox();
  expect(box).not.toBeNull();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(1280);
});

test('start collapsed can be turned off', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('speed-keys:settings', JSON.stringify({ startCollapsed: false }));
  });
  await page.reload();

  await expect(page.locator(HOST)).toBeVisible();
  await expect(page.locator(`${HOST} .sk-panel`)).toBeVisible();
});

// --- v3 Netflix household reachability and branding ---

test('Netflix pages without a video keep a reachable StreamCue pill', async ({ page }) => {
  await page.goto('/?site=netflix&novideo');

  const host = page.locator(HOST);
  await expect(host).toBeVisible();
  await expect(host.locator('.sk-title')).toContainText('StreamCue');
  await expect(host.locator('.sk-title')).toContainText('Netflix');
  await expect(host.locator('.sk-pill-rate')).toHaveText('Netflix');

  await host.locator('.sk-pill-main').click();
  await expect(host.locator('.sk-panel')).toBeVisible();
  await expect(host.locator('#sk-household-bypass')).toBeVisible();
  await expect(host.locator('.sk-rate')).toBeHidden();
  await expect(host.locator('input[type=range]')).toBeHidden();
  await expect(host.locator('.sk-preset').first()).toBeHidden();
  await expect(host.locator('.sk-actions')).toBeHidden();
});

test('the household toggle is on the Netflix dock and persists synchronously', async ({ page }) => {
  await page.goto('/?site=netflix&novideo');

  const host = page.locator(HOST);
  const household = host.locator('#sk-household-bypass');
  await expect(host).toBeVisible();
  await host.locator('.sk-pill-main').click();
  await expect(household).not.toBeChecked();
  await expect(host.locator('.sk-household-note')).toContainText('Unofficial');

  await household.check();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('speed-keys:household')))
    .toBe('1');
  await expect.poll(() => storedSettings(page).then((s) => s.householdBypass)).toBe(true);

  await household.uncheck();
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem('speed-keys:household')))
    .toBe('0');
});

test('double-click toggles fullscreen on a player overlay where StreamCue provides it', async ({ page }) => {
  await expect(page.locator(HOST)).toBeVisible();
  await page.locator('video').evaluate((video) => {
    const surface = document.createElement('div');
    surface.style.position = 'relative';
    video.before(surface);
    surface.append(video);

    const overlay = document.createElement('div');
    overlay.id = 'player-overlay';
    overlay.setAttribute('role', 'button');
    overlay.style.cssText = 'position: absolute; inset: 0';
    surface.append(overlay);
  });

  const overlay = page.locator('#player-overlay');
  const fullscreenTag = () => page.evaluate(() => document.fullscreenElement?.tagName ?? null);
  await overlay.dblclick();
  await expect.poll(fullscreenTag).toBe('MAIN');
  await overlay.dblclick();
  await expect.poll(fullscreenTag).toBeNull();
});

test('time left tracks playback speed and ten-second jumps', async ({ page }) => {
  const dock = page.locator(HOST);
  await dock.locator('.sk-pill-main').click();
  await expect(dock.locator('.sk-timeline')).toBeHidden();
  await page.locator('video').evaluate((video) => {
    Object.defineProperty(video, 'duration', { value: 120 });
    Object.defineProperty(video, 'currentTime', { value: 20, writable: true });
  });
  await expect(dock.locator('.sk-time-left')).toHaveText('1:40 left');
  await dock.locator('.sk-preset', { hasText: '2×' }).click();
  await expect(dock.locator('.sk-time-left')).toHaveText('0:50 left');
  await dock.getByRole('button', { name: 'Forward 10 seconds' }).click();
  await expect(dock.locator('.sk-time-left')).toHaveText('0:45 left');
  await dock.getByRole('button', { name: 'Back 10 seconds' }).click();
  await expect(dock.locator('.sk-time-left')).toHaveText('0:50 left');
});
