'use strict';

function createHostModule() {
  function createStoreFor(storageKind, storage, settings, win) {
    const stores = createStoreModule();
    return storageKind === 'chrome'
      ? stores.createChromeStore(storage, stores.CHROME_SETTINGS_KEY)
      : stores.createLocalStore(storage, settings.SETTINGS_KEY, win);
  }

  function loadStoredRate(win) {
    try {
      const current = win.localStorage.getItem('speed-keys:rate');
      const legacy = win.localStorage.getItem('nf-speed-keys:rate');

      if (current === null && legacy !== null) {
        win.localStorage.setItem('speed-keys:rate', legacy);
        win.localStorage.removeItem('nf-speed-keys:rate');
        return legacy;
      }

      return current ?? legacy;
    } catch {
      return null;
    }
  }

  function saveStoredRate(win, value) {
    try {
      win.localStorage.setItem('speed-keys:rate', String(value));
      win.localStorage.removeItem('nf-speed-keys:rate');
    } catch {
      // Storage can be unavailable; the in-memory rate still works for this page.
    }
  }

  // The Crunchyroll Vilos player lives on static.crunchyroll.com. This branch
  // runs inside that iframe only: no dock, no keyboard handlers, just a bridge
  // that publishes player state and accepts the parent's speed/skip commands.
  function startPlayerFrame({ doc, win, site }) {
    const rate = createRateModule();
    const settings = createSettingsModule();
    const players = createPlayerModule();
    const videos = createVideoHostModule();
    const binge = createBingeModule();
    const interactions = createInteractionsModule();
    const frames = createFrameBridgeModule();

    // The frame never reads storage: its origin cannot see the watch page's
    // settings, and the parent pushes authoritative preferences immediately.
    let currentSettings = settings.normalizeSettings(null);
    let frameInteractions = null;

    const player = players.createPlayer({
      getVideo: () => videos.findVideo(site, doc),
      clampRate: rate.clampRate,
      initialRate: null,
    });

    const bingeInstance = binge.createBinge({
      site,
      doc,
      win,
      getVideo: () => videos.findVideo(site, doc),
      getSettings: () => currentSettings,
    });

    function snapshot() {
      const video = player.scan();
      const current = Number.isFinite(video?.playbackRate) ? video.playbackRate : null;
      return {
        active: Boolean(video),
        rate: current,
        remaining: rate.remainingSeconds(video),
        skippable: bingeInstance.peek(),
        automaticSkip: bingeInstance.peek({ automatic: true }),
      };
    }

    const bridge = frames.createPlayerBridge({
      win,
      getState: snapshot,
      runCommand(command, payload) {
        if (command === 'set-rate') {
          const value = rate.clampRate(payload?.rate);
          player.setRate(value);
          return { rate: value };
        }

        if (command === 'configure') {
          currentSettings = settings.normalizeSettings({
            ...currentSettings,
            ...(payload && typeof payload === 'object' ? payload : {}),
          });
          player.setEnabled(settings.isSiteEnabled(currentSettings, site.id));
          return { settings: currentSettings };
        }

        if (command === 'skip') {
          const kinds = Array.isArray(payload?.kinds) ? payload.kinds : undefined;
          if (kinds && kinds.length) return bingeInstance.scan({ kinds });
          return bingeInstance.scan({ manual: payload?.manual === true });
        }

        if (command === 'seek') {
          const video = player.scan();
          const offset = Number(payload?.seconds);
          if (!video || !Number.isFinite(offset)) return null;
          const current = Number.isFinite(video.currentTime) ? video.currentTime : 0;
          let next = current + offset;
          if (Number.isFinite(video.duration)) next = Math.min(video.duration, next);
          video.currentTime = Math.max(0, next);
          return { currentTime: video.currentTime };
        }

        return null;
      },
    });

    bridge.start();

    try {
      frameInteractions = interactions.createInteractions({
        doc,
        win,
        site,
        onVolumeChange: createDockModule().createVolumeIndicator({ doc, win, site }),
        getVideo: () => player.scan(),
        isEnabled: () => settings.isSiteEnabled(currentSettings, site.id),
        getSettings: () => currentSettings,
      });
      frameInteractions.attach();
    } catch {
      frameInteractions = null;
    }

    win.setInterval(() => bridge.publish(), 1000);

    if (typeof doc?.addEventListener === 'function') {
      for (const eventName of ['loadedmetadata', 'play', 'playing', 'ratechange', 'seeked', 'ended']) {
        doc.addEventListener(eventName, () => bridge.publish(), true);
      }
    }

    return {
      frame: true,
      ready: Promise.resolve(),
      publish: bridge.publish,
      destroy() {
        bridge.stop();
        frameInteractions?.detach();
      },
    };
  }

  function startSpeedKeys({
    storageKind = 'local',
    storage = globalThis.localStorage,
    doc = globalThis.document,
    win = globalThis,
  } = {}) {
    const sites = createSitesModule();
    const site = sites.detectSite(doc?.location?.hostname || '', doc?.location?.pathname || '');
    if (!site) return null;

    const inFrame = win.top !== win;
    const playerFrameHost = sites.isPlayerFrameHost?.(doc?.location?.hostname || '') === true;

    if (playerFrameHost) {
      // Only the embedded Vilos frame talks to the parent. Opening that host
      // top-level (or an unrelated iframe) gets nothing.
      return inFrame ? startPlayerFrame({ doc, win, site }) : null;
    }

    if (inFrame) {
      // Unrelated iframes (ads, embeds) never get a dock or keyboard hooks.
      return null;
    }

    const rate = createRateModule();
    const settings = createSettingsModule();
    const keyboard = createKeyboardModule();
    const stores = createStoreModule();
    const players = createPlayerModule();
    const apps = createAppModule();
    const docks = createDockModule();
    const videos = createVideoHostModule();
    const household = createHouseholdModule();
    const binge = createBingeModule();
    const interactions = createInteractionsModule();
    const frames = createFrameBridgeModule();

    // Opt-in household-check helper: the flag is written by the app from
    // settings; the patch only acts while it reads 'on'.
    try {
      household.install({
        win,
        isEnabled: () => doc?.documentElement?.dataset?.speedKeysHousehold === 'on',
      });
    } catch {
      // The page keeps working if the patch cannot install.
    }

    const settingsStore = createStoreFor(storageKind, storage, settings, win);

    const player = players.createPlayer({
      getVideo: () => videos.findVideo(site, doc),
      clampRate: rate.clampRate,
      initialRate: null,
    });

    const frameBridge =
      site.id === 'crunchyroll'
        ? frames.createHostBridge({
            win,
            isTrustedFrame: (event) => {
              try {
                return sites.isPlayerFrameHost?.(new URL(event.origin).hostname) === true;
              } catch {
                return false;
              }
            },
          })
        : null;

    frameBridge?.start();

    const app = apps.createApp({
      site,
      settingsStore,
      player,
      rate,
      settings,
      keyboard,
      createDock: docks.createDock,
      onVolumeChange: docks.createVolumeIndicator({ doc, win, site }),
      binge: binge.createBinge({
        site,
        doc,
        win,
        getVideo: () => videos.findVideo(site, doc),
        getSettings: () => {
          try {
            return app?.getState().settings ?? null;
          } catch {
            return null;
          }
        },
      }),
      createInteractions: interactions.createInteractions,
      remote: frameBridge
        ? {
            hasPlayer: () => frameBridge.hasPlayer(),
            state: () => frameBridge.getState(),
            setRate: (value) => frameBridge.send('set-rate', { rate: value }),
            skip: (kind, kinds) =>
              frameBridge.send('skip', {
                kinds,
                ...(kind === 'manual' ? { manual: true } : {}),
              }),
            seek: (seconds) => frameBridge.send('seek', { seconds }),
            configure: (next) =>
              frameBridge.send('configure', {
                binge: next?.binge ?? {},
                interactions: next?.interactions ?? {},
                perSite: next?.perSite ?? {},
              }),
          }
        : null,
      onStateChange: (next) => {
        if (!frameBridge) return;
        frameBridge.send('configure', {
          binge: next.settings.binge,
          interactions: next.settings.interactions,
          perSite: next.settings.perSite,
        });
      },
      loadRate: () => {
        const stored = loadStoredRate(win);
        return rate.parseRate(stored);
      },
      saveRate: (value) => saveStoredRate(win, value),
      doc,
      win,
    });

    const ready = app.start().catch((error) => {
      if (globalThis.console?.warn) console.warn('[StreamCue] start failed', error);
    });

    // Popup-facing skip: resolves with the clicked action on a normal page and
    // with the player frame's answer on Crunchyroll.
    async function skip(kind) {
      if (!app.getState().enabled) return null;
      if (frameBridge?.hasPlayer()) {
        const response = await frameBridge.send(
          'skip',
          kind ? { kinds: [kind] } : { manual: true },
        );
        return response?.ok ? response.result : null;
      }

      return kind ? app.skipKind(kind) : app.skipVisible();
    }

    return { app, site, rate, settings, player, frameBridge, skip, ready };
  }

  return { startSpeedKeys };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createHostModule };
}
