'use strict';

function createAppModule() {
  const SEEK_SECONDS = 10;

  const KIND_MESSAGES = {
    intro: 'Intro skipped',
    recap: 'Recap skipped',
    credits: 'Credits skipped',
    next: 'Next episode',
    stillWatching: 'Still watching dismissed',
  };

  function createApp({
    site,
    settingsStore,
    player,
    rate,
    settings,
    keyboard,
    createDock,
    loadRate = () => null,
    saveRate = () => {},
    doc = globalThis.document,
    win = globalThis,
    now = () => Date.now(),
    binge = null,
    createInteractions = null,
    onVolumeChange,
    onStateChange = null,
    remote = null,
  }) {
    let dock = null;
    let started = false;
    let intervalId = 0;
    let observer = null;
    let unsubscribeSettings = null;
    let lastPath = doc?.location?.pathname || '';
    let scanQueued = false;
    let interactions = null;

    const state = {
      settings: settings.normalizeSettings(null),
      rate: null,
      active: false,
      video: false,
      remaining: null,
      nativeRate: null,
    };

    function isEnabled() {
      return settings.isSiteEnabled(state.settings, site.id);
    }

    function settingsEqual(a, b) {
      return JSON.stringify(a) === JSON.stringify(b);
    }

    function householdOn() {
      return site?.id === 'netflix' && isEnabled() && state.settings.householdBypass === true;
    }

    function syncDock() {
      player.setEnabled?.(isEnabled());

      const on = householdOn();
      const flag = doc?.documentElement?.dataset;
      if (flag) {
        flag.speedKeysHousehold = on ? 'on' : 'off';
      }

      // Netflix removes the household check from ordinary /browse pages before
      // the async settings load resolves. Mirroring the flag synchronously gives
      // the page-side hook a chance to see the preference on the very first request.
      try {
        win?.localStorage?.setItem?.('speed-keys:household', on ? '1' : '0');
      } catch {
        // Storage can be blocked; the dataset flag still covers watch pages.
      }

      if (!dock) return;
      dock.setSettings(state.settings);
      dock.setEnabled(isEnabled());
      dock.update(currentRate());
    }

    function publishState() {
      if (typeof onStateChange !== 'function') return;
      try {
        onStateChange(getState());
      } catch {
        // Host listeners must not break the player loop.
      }
    }

    function skippableKinds() {
      if (!binge) return [];
      if (typeof binge.availableKinds === 'function') return binge.availableKinds();
      return Array.isArray(site?.binge) ? [...site.binge] : [];
    }

    function remoteActive() {
      return remote?.hasPlayer?.() === true;
    }

    function setRate(value, source = 'api') {
      if (!isEnabled()) return null;

      const next = rate.clampRate(value);
      state.rate = next;
      player.setRate(next);

      if (remoteActive()) {
        // The player lives in a cross-origin frame; the rate command is
        // fire-and-forget so the UI never waits on a postMessage round trip.
        remote.setRate(next);
      }
      saveRate(next);

      if (dock) {
        dock.update(next);
        if (source === 'key') dock.flash();
      }
      publishState();

      return next;
    }

    function currentRate() {
      if (state.rate !== null) return state.rate;
      const remoteState = remoteActive() ? remote.state?.() : null;
      if (remoteState && Number.isFinite(remoteState.rate)) return remoteState.rate;
      return state.nativeRate ?? rate.parseRate(player.getRate()) ?? rate.DEFAULT_RATE;
    }

    function changeRate(direction) {
      return setRate(rate.stepRate(currentRate(), direction, state.settings.step), 'key');
    }

    function handleKeyDown(event) {
      if (!started || event.isComposing || !isEnabled()) return;

      const target = event.composedPath?.()[0] || event.target;
      if (keyboard.shouldIgnoreTarget(target)) return;

      const action = keyboard.mapKeyEvent(event);
      if (!action) return;

      if (action === 'skip') {
        if (!hasPlayback()) return;
        const result = manualSkip();
        if (result) {
          event.preventDefault();
          event.stopPropagation();
        }
        return;
      }

      if (action === 'seekBack' || action === 'seekFwd') {
        if (site?.id === 'youtube') return;
        if (!hasPlayback()) return;

        const direction = action === 'seekFwd' ? 1 : -1;
        if (!seekBy(direction * SEEK_SECONDS)) return;

        event.preventDefault();
        event.stopPropagation();
        return;
      }

      if (!hasPlayback()) return;

      event.preventDefault();
      event.stopPropagation();

      if (action === 'reset') {
        setRate(rate.DEFAULT_RATE, 'key');
        return;
      }

      changeRate(action === 'plus' ? 1 : -1);
    }

    function hasPlayback() {
      if (remoteActive()) return remote.state?.()?.active === true;
      return Boolean(player.scan());
    }

    function remoteSkipResult(response) {
      if (!response?.ok || !response.result) return null;
      announceSkip(response.result);
      publishState();
      return response.result;
    }

    function remoteSkippable() {
      return remoteActive() ? remote.state?.()?.skippable ?? null : null;
    }

    function manualSkip() {
      if (!started || !isEnabled() || !binge) return null;
      if (!hasPlayback()) return null;

      if (remoteActive()) {
        const skippable = remoteSkippable();
        if (!skippable) return null;
        remote.skip('manual', [skippable.kind]).then(remoteSkipResult);
        return skippable;
      }

      const result = binge.scan({ manual: true });
      if (!result) return null;

      const message = KIND_MESSAGES[result.kind] ?? result.label;
      dock?.notify?.(message);
      dock?.announce?.(message);
      return result;
    }

    const AUTO_SETTING_BY_KIND = {
      intro: 'skipIntro',
      recap: 'skipRecap',
      credits: 'skipCredits',
      next: 'nextEpisode',
      stillWatching: 'dismissStillWatching',
    };

    function autoSkipRemote() {
      const skippable = remote.state?.()?.automaticSkip;
      if (!skippable) return null;
      if (state.settings.binge?.[AUTO_SETTING_BY_KIND[skippable.kind]] !== true) return null;

      remote.skip('auto')?.then((response) => {
        const result = response?.ok ? response.result : null;
        if (result) dock?.notify?.(KIND_MESSAGES[result.kind] ?? result.label);
      });
      return skippable;
    }

    function seekBy(seconds) {
      if (!started || !isEnabled()) return false;
      if (!Number.isFinite(seconds) || seconds === 0) return false;

      if (remoteActive()) {
        remote.seek(seconds);
        return true;
      }

      const video = player.scan();
      if (!video) return false;

      const current = Number.isFinite(video.currentTime) ? video.currentTime : 0;
      let next = current + seconds;

      if (Number.isFinite(video.duration)) {
        next = Math.min(video.duration, next);
      }
      next = Math.max(0, next);

      try {
        video.currentTime = next;
        state.remaining = rate.remainingSeconds(video);
        dock?.setRemaining?.(state.remaining);
      } catch {
        return false;
      }

      return true;
    }

    function autoSkip() {
      if (!started || !isEnabled() || !binge) return null;
      if (!hasPlayback()) return null;

      if (remoteActive()) {
        return autoSkipRemote();
      }

      const result = binge.scan({ manual: false });
      if (!result) return null;

      dock?.notify?.(KIND_MESSAGES[result.kind] ?? result.label);
      return result;
    }

    function announceSkip(result) {
      const message = KIND_MESSAGES[result.kind] ?? result.label;
      dock?.notify?.(message);
      dock?.announce?.(message);
    }

    function clickKinds(kinds) {
      if (!started || !isEnabled() || !binge) return null;
      if (!hasPlayback()) return null;

      if (remoteActive()) {
        remote.skip('manual', kinds).then(remoteSkipResult);
        return null;
      }

      const result = binge.scan({ kinds });
      if (!result) return null;

      announceSkip(result);
      publishState();
      return result;
    }

    // Popup one-tap action: the popup asks for the visible action name first,
    // then clicks exactly that kind instead of guessing from settings.
    function skipKind(kind) {
      return clickKinds(kind ? [kind] : skippableKinds());
    }

    // Clicks whichever skip action is currently visible, regardless of the
    // automatic toggles. Used by the popup's live action label.
    function skipVisible() {
      return clickKinds(skippableKinds());
    }

    function scan() {
      if (!started) return null;

      const video = player.scan();
      const remoteState = remoteActive() ? remote.state?.() : null;
      if (remoteState && Number.isFinite(remoteState.rate)) {
        // Mirror the frame's real rate. In remote mode no local <video> exists
        // to read, and the frame can change rate on its own (native controls,
        // episode changes), so a saved-rate-only view would drift.
        const changed = state.rate !== remoteState.rate;
        state.rate = remoteState.rate;
        if (changed && dock) dock.update(state.rate);
      }

      if (!remoteState && state.rate === null) {
        const nativeRate = rate.parseRate(video?.playbackRate);
        if (state.nativeRate !== nativeRate) {
          state.nativeRate = nativeRate;
          dock?.update(currentRate());
        }
      }

      state.active = Boolean(video) || remoteState?.active === true;
      state.video = state.active;
      state.remaining = remoteState ? remoteState.remaining ?? null : rate.remainingSeconds(video);
      dock?.setRemaining?.(state.remaining);

      if (dock) {
        dock.setVideo?.(state.video);
        dock.setActive(state.active);
      }
      return video ?? (remoteState?.active ? remoteState : null);
    }

    function queueScan() {
      if (scanQueued) return;
      scanQueued = true;

      const schedule = win.setTimeout ? win.setTimeout.bind(win) : setTimeout;
      schedule(() => {
        scanQueued = false;
        scan();
      }, 150);
    }

    function tick() {
      const path = doc?.location?.pathname || '';
      if (path !== lastPath) {
        lastPath = path;
        scan();
        autoSkip();
        publishState();
        return;
      }

      scan();
      autoSkip();
      publishState();
    }

    function applyExternalSettings(value) {
      const next = settings.normalizeSettings(value);
      if (settingsEqual(next, state.settings)) return;

      state.settings = next;
      syncDock();
      scan();
      publishState();
    }

    async function updateSettings(patch, { persist = true } = {}) {
      state.settings = settings.mergeSettings(state.settings, patch);
      syncDock();
      publishState();

      if (persist) await settingsStore.set(state.settings);

      scan();
      publishState();
      return state.settings;
    }

    function createDockInstance() {
      if (dock) return dock;

      dock = createDock({
        site,
        settings: state.settings,
        rate: state.rate ?? rate.DEFAULT_RATE,
        rateModule: rate,
        stepOptions: settings.VALID_STEPS,
        clampPosition: settings.clampPosition,
        onChange: (value) => setRate(value, 'dock'),
        onStep: (direction) => {
          if (hasPlayback()) changeRate(direction);
        },
        onSeek: seekBy,
        onSettingsChange: (patch) => updateSettings(patch),
        onResetSettings: () => updateSettings(settings.DEFAULT_SETTINGS),
        doc,
        win,
      });

      return dock;
    }

    function onVisibilityChange() {
      if (!doc.hidden) scan();
    }

    function onPlaybackEnded(event) {
      if (event.target === player.scan()) autoSkip();
    }

    async function start() {
      if (started) return;

      const [storedSettings, storedRate] = await Promise.all([
        settingsStore.get().catch(() => null),
        Promise.resolve().then(() => loadRate()).catch(() => null),
      ]);

      state.settings = settings.normalizeSettings(storedSettings);
      state.rate = storedRate === null || storedRate === undefined ? null : rate.clampRate(storedRate);

      createDockInstance();
      syncDock();

      if (state.rate !== null) {
        player.setRate(state.rate);
        if (remoteActive()) remote.setRate(state.rate);
      }

      if (createInteractions) {
        try {
          interactions = createInteractions({
            doc,
            win,
            site,
            getVideo: () => player.scan(),
            isEnabled,
            getSettings: () => state.settings,
            onVolumeChange,
          });
          interactions.attach();
        } catch {
          interactions = null;
        }
      }

      win.addEventListener('keydown', handleKeyDown, true);
      intervalId = win.setInterval(tick, 1000);

      const Observer = win.MutationObserver || globalThis.MutationObserver;
      if (Observer && doc?.documentElement) {
        observer = new Observer((records) => {
          for (const record of records) {
            for (const node of record.addedNodes || []) {
              if (node.nodeType !== 1) continue;
              if (
                node.tagName === 'VIDEO' ||
                (typeof node.querySelector === 'function' && node.querySelector('video'))
              ) {
                queueScan();
                return;
              }
            }
          }
        });
        observer.observe(doc.documentElement, { childList: true, subtree: true });
      }

      if (typeof win.addEventListener === 'function') {
        win.addEventListener('popstate', queueScan);
        win.addEventListener('pageshow', queueScan);
      }

      if (typeof doc?.addEventListener === 'function') {
        doc.addEventListener('visibilitychange', onVisibilityChange);
        doc.addEventListener('ended', onPlaybackEnded, true);
      }

      unsubscribeSettings = settingsStore.subscribe(applyExternalSettings);
      started = true;
      scan();
      publishState();
    }

    function stop() {
      if (!started) return;

      win.removeEventListener?.('keydown', handleKeyDown, true);
      win.removeEventListener?.('popstate', queueScan);
      win.removeEventListener?.('pageshow', queueScan);
      doc?.removeEventListener?.('visibilitychange', onVisibilityChange);
      doc?.removeEventListener?.('ended', onPlaybackEnded, true);
      win.clearInterval?.(intervalId);
      observer?.disconnect();
      unsubscribeSettings?.();

      try {
        interactions?.detach();
      } catch {
        // Detach is best-effort.
      }
      interactions = null;

      if (dock) {
        dock.destroy?.();
        dock = null;
      }

      started = false;
    }

    function getState() {
      let skippable = isEnabled() && state.active ? remoteSkippable() : null;
      if (!skippable && started && state.active && isEnabled() && binge && typeof binge.peek === 'function') {
        try {
          skippable = binge.peek({ kinds: skippableKinds() });
        } catch {
          skippable = null;
        }
      }

      return {
        settings: state.settings,
        rate: state.rate ?? state.nativeRate,
        active: state.active,
        video: state.video,
        remaining: state.remaining,
        enabled: isEnabled(),
        skippable,
      };
    }

    return {
      start,
      stop,
      getState,
      setRate: (value) => setRate(value, 'api'),
      setRateFromKey: (value) => setRate(value, 'key'),
      updateSettings,
      scan,
      handleKeyDown,
      manualSkip,
      notify: (message) => dock?.notify?.(message),
      seekBy,
      autoSkip,
      skipVisible,
      skipKind,
      tickForTest: tick,
    };
  }

  return { createApp };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createAppModule };
}
