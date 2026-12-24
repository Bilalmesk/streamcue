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
  // What this shim managed to do, so the panel can say why it has no numbers
  // instead of looking like it is still thinking.
  let shimState = 'starting';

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
    // The panel may be listening in this very window (when the player runs in
    // the top document) or in the parent (when it runs in a frame). Post to
    // both; only the one that has a listener reacts.
    try {
      window.postMessage(payload, '*');
    } catch {
      // Nothing to do.
    }

    try {
      if (window.parent && window.parent !== window) window.parent.postMessage(payload, '*');
    } catch {
      // Cross-origin parents are fine to skip.
    }

    // Netflix can nest the player more than one frame deep, so one level up is
    // not necessarily the page that has the panel.
    try {
      if (window.top && window.top !== window) window.top.postMessage(payload, '*');
    } catch {
      // A cross-origin top is fine to skip.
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
  function forceMaxBitrate(onDone, targetIndex = null) {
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
      const select = label.parentElement.querySelector('select');
      const options = select ? select.options : null;
      if (!options || options.length === 0) return false;

      // The video select takes the level the user picked; the audio select
      // keeps its previous behaviour and takes the highest.
      let index = options.length - 1;
      if (label === videoSelect && Number.isFinite(targetIndex) && targetIndex >= 0) {
        index = Math.min(Math.floor(targetIndex), options.length - 1);
      }

      // Setting the `selected` attribute does not move a select the page has
      // already built: the attribute is the default, not the live state. The
      // player reads the select's own state, so set that, then tell it.
      for (let i = 0; i < options.length; i += 1) {
        options[i].removeAttribute('selected');
        if (i === index) options[i].setAttribute('selected', 'selected');
      }

      try {
        select.selectedIndex = index;
        select.value = options[index].value;
      } catch {
        // A select that refuses the assignment still gets the events below.
      }

      try {
        select.dispatchEvent(new Event('input', { bubbles: true }));
        select.dispatchEvent(new Event('change', { bubbles: true }));
      } catch {
        // Older engines only listen for the legacy event.
        try {
          select.dispatchEvent(new Event('change', { bubbles: false }));
        } catch {
          // Nothing more to try.
        }
      }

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

  // The levels and the current bitrate come from Netflix's own bitrate menu.
  // That select is built by the player from the streams it holds for this
  // title, so it is the real ladder; the extension that works today drives the
  // same select. The player object itself is not reachable from the public
  // interface, which is why reading it directly did not work.
  function readMenu(done) {
    const style = hideMenuStyle();
    let attempts = 0;
    let finished = false;

    function finish(result) {
      if (finished) return;
      finished = true;
      if (style && style.parentNode) style.parentNode.removeChild(style);
      done(result);
    }

    function closeMenu() {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          keyCode: 66,
          ctrlKey: true,
          altKey: true,
          shiftKey: true,
        }),
      );
    }

    function poll() {
      attempts += 1;

      const videoLabel =
        byXPath("//div[text()='Video Bitrate / VMAF']") || byXPath("//div[text()='Video Bitrate']");

      if (videoLabel) {
        let options = [];
        try {
          const select = videoLabel.parentElement.querySelector('select');
          options = select ? Array.from(select.options) : [];
        } catch {
          options = [];
        }

        // The menu is built and then filled; reading it the instant the label
        // appears can catch it empty. Wait for the options, bounded.
        if (options.length === 0 && attempts < 24) {
          setTimeout(poll, 150);
          return;
        }

        if (options.length === 0) {
          closeMenu();
          finish({ levels: [], selectedIndex: -1, reason: 'the menu opened but listed no levels' });
          return;
        }

        let levels = [];
        let selectedIndex = -1;
        try {
          levels = panel.levelsFromMenuOptions(options);
          selectedIndex = options.selectedIndex;
          if (!Number.isInteger(selectedIndex) || selectedIndex < 0) {
            selectedIndex = Array.prototype.findIndex.call(options, (option) => option.selected);
          }
        } catch {
          levels = [];
          selectedIndex = -1;
        }

        closeMenu();
        finish({ levels, selectedIndex });
        return;
      }

      if (attempts > 24) {
        finish({ levels: [], selectedIndex: -1, reason: 'the bitrate menu did not open' });
        return;
      }

      setTimeout(poll, 150);
    }

    window.dispatchEvent(
      new KeyboardEvent('keydown', {
        keyCode: 66,
        ctrlKey: true,
        altKey: true,
        shiftKey: true,
      }),
    );
    setTimeout(poll, 150);
  }

  function replyState(id) {
    const video = document.querySelector('video');
    const width = Number(video?.videoWidth) || 0;
    const height = Number(video?.videoHeight) || 0;

    const state = {
      resolution: width > 0 && height > 0 ? { width, height } : null,
      bitrate: null,
      levels: [],
      pinned: pinnedHeight,
      notes: [],
    };

    if (shimState !== 'applied') {
      state.notes.push(`the quality patch is not running (${shimState})`);
    }

    readMenu((menu) => {
      if (menu && menu.levels.length > 0) {
        state.levels = menu.levels;

        // The menu states the bitrate in kbps and the VMAF next to it, and it
        // is the player's own reading of the stream it is on. `bitrate` stays
        // in bits per second, which is what the panel formats.
        const current = menu.selectedIndex >= 0 ? menu.levels[menu.selectedIndex] : null;
        if (current) {
          state.kbps = current.kbps ?? null;
          state.vmaf = current.vmaf ?? null;
          state.bitrate =
            Number.isFinite(current.kbps) && current.kbps > 0 ? current.kbps * 1000 : null;
          state.pinned = current.kbps ?? state.pinned;
        }
      } else {
        state.notes.push(`levels: ${menu?.reason || 'cannot read them from the player'}`);
      }

      if (state.bitrate === null) state.notes.push('bitrate: cannot read it from the player');
      if (state.resolution === null) state.notes.push('resolution: cannot read it from the player');

      postToParent({ type: 'streamcue-quality-state', id, state, playerVersion });
    });
  }

  function applyLevel(targetIndex, height, reply) {
    const style = hideMenuStyle();
    let attempts = 0;

    function attempt() {
      attempts += 1;

      if (forceMaxBitrate(() => {}, targetIndex)) {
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
      replyState(data.id);
      return;
    }

    if (data.type === 'streamcue-quality-pin') {
      // The index is the menu's own position for that level, which is what the
      // select is addressed by. A level without one cannot be applied.
      const index = Number(data.index);
      if (!Number.isInteger(index) || index < 0) return;

      applyLevel(index, Number(data.kbps) || null, (ok) => {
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
    // Registered before any early return: the panel must always get an answer,
    // including when the patch decided not to run.
    window.addEventListener('message', onPanelMessage);

    const options = readOptions();

    if (!options.enabled) {
      shimState = 'switched off';
      report('stock', { reason: 'disabled' });
      return;
    }

    const originalUrl = findOriginalUrl();
    if (!originalUrl) {
      shimState = 'no player script found';
      report('failed', { reason: 'no playercore url' });
      return;
    }

    playerVersion = quality.parsePlayerVersion(originalUrl);

    let originalSource;
    try {
      originalSource = fetchOriginal(originalUrl);
    } catch (error) {
      shimState = 'the player could not be downloaded';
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
      shimState = 'the patch threw';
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
      shimState = 'an anchor did not match';
      injectOriginal(originalUrl);
      return;
    }

    // The patched player calls this at manifest-request time, which happens
    // long after this script runs.
    window.__streamcueProfiles = () => quality.buildProfiles({ surround: options.surround });

    shimState = 'applied';

    try {
      (0, eval)(result.source);
    } catch (error) {
      shimState = 'the patched player failed to run';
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

  }

  try {
    main();
  } catch (error) {
    console.error(`${TAG} shim crashed:`, error);
  }
})();
