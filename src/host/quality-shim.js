'use strict';

// The Netflix quality shim. This file is the redirect target for Netflix's
// playercore script request (see quality-rules.json), so it runs in the page's
// own JavaScript world, in the player frame, at the exact moment the player
// core would have run.
//
// It fetches the untouched playercore, applies the profile patch from
// src/core/quality.js, and runs the result. Any doubt — settings off, fetch
// failed, patch anchors missing — and it loads the original instead, so a
// broken patch costs one extra request and nothing else. Playback never
// depends on this file being right.
//
// Outcome is reported three ways, so a silent fall back to 720p is impossible
// to mistake for success:
//   document.documentElement.dataset.streamcueQuality  ('applied' | 'partial' | 'failed' | 'stock')
//   window.postMessage to the parent frame               ({type: 'streamcue-quality', ...})
//   console.info

(() => {
  if (globalThis.__streamcueQualityShimStarted) return;
  globalThis.__streamcueQualityShimStarted = true;

  const TAG = '[StreamCue quality]';
  const quality = createQualityModule();
  const panel = createQualityPanelModule();
  let pinnedHeight = null;
  let playerVersion = null;

  function readOptions() {
    const fallback = { enabled: true, forceMaxBitrate: true, surround: true, holdQuality: false };

    try {
      const element = document.getElementById(quality.SETTINGS_ELEMENT_ID);
      if (!element || !element.textContent) return fallback;

      const parsed = JSON.parse(element.textContent);
      return {
        enabled: parsed.enabled !== false,
        forceMaxBitrate: parsed.forceMaxBitrate !== false,
        surround: parsed.surround !== false,
        holdQuality: parsed.holdQuality === true,
      };
    } catch {
      return fallback;
    }
  }

  function findOriginalUrl() {
    const current = document.currentScript;
    if (current && current.src && /cadmium-playercore/.test(current.src)) return current.src;

    const scripts = document.getElementsByTagName('script');
    for (let index = scripts.length - 1; index >= 0; index -= 1) {
      const src = scripts[index].src;
      if (src && /cadmium-playercore/.test(src)) return src;
    }

    return null;
  }

  function withBypass(url) {
    return `${url}${url.includes('?') ? '&' : '?'}${quality.SHIM_BYPASS_PARAM}`;
  }

  // Synchronous on purpose: the page expects the playercore to be defined by
  // the time this script finishes, exactly as the original <script> would.
  function fetchOriginal(url) {
    const request = new XMLHttpRequest();
    request.open('GET', withBypass(url), false);
    request.send(null);

    if (request.status >= 200 && request.status < 300 && request.responseText) {
      return request.responseText;
    }

    throw new Error(`HTTP ${request.status}`);
  }

  function injectOriginal(url) {
    const script = document.createElement('script');
    script.src = withBypass(url);
    script.async = false;
    (document.head || document.documentElement).appendChild(script);
  }

  function postToParent(payload) {
    try {
      if (window.parent && window.parent !== window) window.parent.postMessage(payload, '*');
    } catch {
      // Cross-origin parents are fine to skip.
    }
  }

  function report(outcome, details = {}) {
    const payload = { type: 'streamcue-quality', outcome, ...details };

    try {
      document.documentElement.dataset.streamcueQuality = outcome;
    } catch {
      // The dataset is a convenience; the message below is the real channel.
    }

    postToParent(payload);

    if (outcome === 'applied') {
      console.info(`${TAG} 1080p profiles requested (${details.applied}/${details.total} patches, player ${details.playerVersion || 'unknown'})`);
    } else {
      console.warn(`${TAG} ${outcome}:`, details);
    }
  }

  function hideMenuStyle() {
    const style = document.createElement('style');
    style.id = 'streamcue-quality-menu-style';
    style.textContent = '.player-streams{display:none !important}';
    (document.head || document.documentElement).appendChild(style);
    return style;
  }

  function byXPath(xpath) {
    try {
      return document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null)
        .singleNodeValue;
    } catch {
      return null;
    }
  }

  // Ported from the truedread lineage (MIT): open Netflix's hidden bitrate
  // menu with its own shortcut, pick the last entry in both selects (the
  // highest bitrate), and press Override. This is what pins the stream to the
  // top rung instead of letting ABR settle lower.
  function forceMaxBitrate(onDone, targetBitrate = null) {
    const videoSelect = byXPath("//div[text()='Video Bitrate / VMAF']") ||
      byXPath("//div[text()='Video Bitrate']");
    const audioSelect = byXPath("//div[text()='Audio Bitrate']");
    const button = byXPath("//button[text()='Override']");

    if (!videoSelect || !audioSelect || !button) {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          keyCode: 66,
          ctrlKey: true,
          altKey: true,
          shiftKey: true,
        }),
      );
      return false;
    }

    let chosen = 0;
    for (const label of [videoSelect, audioSelect]) {
      const options = label.parentElement.querySelectorAll('select > option');
      if (options.length === 0) return false;

      for (let index = 0; index < options.length; index += 1) {
        options[index].removeAttribute('selected');
      }

      // The video select takes the level the user picked; the audio select
      // keeps its previous behaviour and takes the highest.
      let index = options.length - 1;
      if (label === videoSelect && targetBitrate !== null) {
        const wanted = panel.findOptionIndex(options, targetBitrate);
        if (wanted >= 0) index = wanted;
      }

      options[index].setAttribute('selected', 'selected');
      chosen += 1;
    }

    if (chosen !== 2) return false;

    button.click();
    onDone();
    return true;
  }

  function startBitrateAutomation() {
    // The override is a pin on the stream that is playing now. Netflix rebuilds
    // the player on a manifest change, an episode change or a recovery, and the
    // pin does not survive that, so it is re-applied when the element reloads
    // its media. Bounded per element so a stubborn menu cannot spin.
    const MAX_PINS_PER_ELEMENT = 3;
    const pins = new WeakMap();
    let style = null;

    function finish() {
      if (style && style.parentNode) style.parentNode.removeChild(style);
      style = null;
    }

    let gaveUp = false;

    function run(video, attempt = 0) {
      if (attempt > 40) {
        finish();
        if (!gaveUp) {
          gaveUp = true;
          // The user asked for this pin; say it never happened rather than
          // leaving the same silence that "switched off" produces.
          postToParent({ type: 'streamcue-quality', outcome: 'lever-failed', lever: 'bitrate' });
        }
        return;
      }

      if (style === null) style = hideMenuStyle();

      if (forceMaxBitrate(finish)) {
        const count = (pins.get(video) || 0) + 1;
        pins.set(video, count);
        console.info(`${TAG} max bitrate pinned (${count} on this player)`);
        return;
      }

      setTimeout(() => run(video, attempt + 1), 250);
    }

    function onPlayback() {
      const video = document.querySelector('video');
      if (!video) return;
      if ((pins.get(video) || 0) >= MAX_PINS_PER_ELEMENT) return;

      // Let the player finish its own startup before driving its menu.
      setTimeout(() => run(video), 1200);
    }

    document.addEventListener('loadedmetadata', onPlayback, true);
    document.addEventListener('playing', onPlayback, true);
    onPlayback();
  }

  function currentState() {
    const state = panel.readState({
      playback: window.__streamcuePlayback,
      video: document.querySelector('video'),
    });
    state.pinned = pinnedHeight;
    return state;
  }

  function applyLevel(bitrate, height, reply) {
    const style = hideMenuStyle();
    let attempts = 0;

    function attempt() {
      attempts += 1;

      if (forceMaxBitrate(() => {}, bitrate)) {
        if (style.parentNode) style.parentNode.removeChild(style);
        pinnedHeight = height;
        reply(true);
        return;
      }

      if (attempts > 40) {
        if (style.parentNode) style.parentNode.removeChild(style);
        reply(false);
        return;
      }

      setTimeout(attempt, 250);
    }

    attempt();
  }

  // The panel lives in the top frame; the player object only exists here, in
  // the player frame. Everything it shows comes back over this channel.
  function onPanelMessage(event) {
    const data = event.data;
    if (!data || typeof data.type !== 'string') return;

    if (data.type === 'streamcue-quality-query') {
      postToParent({
        type: 'streamcue-quality-state',
        id: data.id,
        state: currentState(),
        playerVersion,
      });
      return;
    }

    if (data.type === 'streamcue-quality-pin') {
      const bitrate = Number(data.bitrate);
      const height = Number(data.height);
      if (!Number.isFinite(bitrate) || bitrate <= 0) return;

      applyLevel(bitrate, Number.isFinite(height) ? height : null, (ok) => {
        postToParent({ type: 'streamcue-quality-pinned', ok, height: pinnedHeight });
      });
      return;
    }

    if (data.type === 'streamcue-quality-auto') {
      applyLevel(null, null, (ok) => {
        postToParent({ type: 'streamcue-quality-pinned', ok, height: pinnedHeight });
      });
    }
  }

  function main() {
    const options = readOptions();

    if (!options.enabled) {
      report('stock', { reason: 'disabled' });
      return;
    }

    const originalUrl = findOriginalUrl();
    if (!originalUrl) {
      report('failed', { reason: 'no playercore url' });
      return;
    }

    playerVersion = quality.parsePlayerVersion(originalUrl);

    let originalSource;
    try {
      originalSource = fetchOriginal(originalUrl);
    } catch (error) {
      report('failed', { reason: `fetch failed: ${error.message}`, playerVersion });
      injectOriginal(originalUrl);
      return;
    }

    let result;
    try {
      result = quality.patchPlayercore(originalSource, {
        forceMaxBitrate: options.forceMaxBitrate,
      });
    } catch (error) {
      report('failed', { reason: `patch threw: ${error.message}`, playerVersion });
      injectOriginal(originalUrl);
      return;
    }

    const outcome = quality.describeOutcome(result);
    report(outcome, {
      applied: result.applied.length,
      total: result.applied.length + result.missed.length,
      missed: result.missed.map((entry) => entry.name),
      playerVersion,
    });

    if (!result.ok) {
      // Required anchors moved: run the untouched player rather than a
      // half-patched one. Netflix keeps working; we just do not claim 1080p.
      injectOriginal(originalUrl);
      return;
    }

    // The patched player calls this at manifest-request time, which happens
    // long after this script runs.
    window.__streamcueProfiles = () => quality.buildProfiles({ surround: options.surround });

    try {
      (0, eval)(result.source);
    } catch (error) {
      console.error(`${TAG} patched playercore failed to run:`, error);
      return;
    }

    if (options.holdQuality) {
      const guarded = quality.installFrameQualityGuard(window);
      console.info(`${TAG} dropped-frame reporting ${guarded ? 'pinned to zero' : 'unavailable'}`);
      if (!guarded) {
        postToParent({ type: 'streamcue-quality', outcome: 'lever-failed', lever: 'hold' });
      }
    }

    if (options.forceMaxBitrate) startBitrateAutomation();

    window.addEventListener('message', onPanelMessage);
  }

  try {
    main();
  } catch (error) {
    console.error(`${TAG} shim crashed:`, error);
  }
})();
