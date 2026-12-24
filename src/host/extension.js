'use strict';

const speedKeysExtensionWindow = globalThis;

if (!speedKeysExtensionWindow.__speedKeysStudioStarted && typeof chrome !== 'undefined') {
  speedKeysExtensionWindow.__speedKeysStudioStarted = true;

  const host = createHostModule().startSpeedKeys({
    storageKind: 'chrome',
    storage: chrome,
    doc: document,
    win: speedKeysExtensionWindow,
  });

  // Netflix quality: the shim runs inside the player frame and reports what it
  // managed to do. Only bad news reaches the dock — a patch that did not apply,
  // or a stream that stayed below HD after one that did. Success stays silent,
  // because the picture is the proof.
  (function watchQuality() {
    const quality = createQualityModule();
    let reported = false;
    let probe = 0;

    // One short line, no devtools: what missed, and which player build it
    // missed on. "Quality patch failed" alone leaves the user nothing to
    // report and nothing to screenshot.
    function qualityFailureText(prefix, data) {
      const missed = Array.isArray(data.missed) ? data.missed.filter(Boolean) : [];
      const first = missed[0] || 'unknown anchor';
      const more = missed.length > 1 ? ` +${missed.length - 1}` : '';
      const version = data.playerVersion ? ` · ${data.playerVersion}` : '';
      return `${prefix}: ${first}${more}${version}`;
    }

    function announce(message) {
      if (reported) return;
      reported = true;
      host?.app?.notify?.(message);
    }

    function probeResolution() {
      clearInterval(probe);
      probe = setInterval(() => {
        const video = document.querySelector('video');
        if (!video) return;
        // Give the player time to settle on a rung before judging it.
        if (video.currentTime < 20) return;

        clearInterval(probe);
        if (quality.isBelowHd(video.videoWidth)) {
          announce(`Netflix capped this title at ${video.videoHeight}p`);
        }
      }, 2000);
    }

    window.addEventListener('message', (event) => {
      const data = event.data;
      if (!data || data.type !== 'streamcue-quality') return;

      if (data.outcome === 'failed') announce(qualityFailureText('Patch failed', data));
      else if (data.outcome === 'partial') announce(qualityFailureText('Patch partial', data));
      else if (data.outcome === 'lever-failed') {
        // Switched on but not working here. "Off" stays silent, so the two
        // states never look the same.
        announce(
          data.lever === 'bitrate'
            ? 'Bitrate pin never appeared'
            : 'Held resolution not available here',
        );
      } else if (data.outcome === 'applied') probeResolution();
    });
  })();

  // Quality panel: Ctrl+Alt+Q opens a small card over the player with the
  // resolution and bitrate being delivered, the levels the title offers, and a
  // way to pin one or go back to Auto. The player object lives in the player
  // frame, so every value here is a reply to a query, never a local guess.
  (function qualityPanel() {
    const panelModule = createQualityPanelModule();
    const SHORTCUT = 'Ctrl+Alt+Q';
    const HINT_KEY = 'speed-keys:quality-panel-hint';

    let panel = null;
    let pendingId = 0;
    let lastPlayerVersion = null;
    let extensionVersion = null;

    try {
      extensionVersion = chrome.runtime.getManifest().version;
    } catch {
      extensionVersion = null;
    }

    // Netflix nests the player, so one level of children is not enough.
    function postToPlayerFrames(message, target = window, depth = 0) {
      let sent = 0;

      if (depth === 0) {
        // The shim may be running in this very document, when the player is
        // not in a frame at all.
        try {
          window.postMessage(message, '*');
          sent += 1;
        } catch {
          // Nothing to do.
        }
      }

      if (depth > 4) return sent;

      try {
        for (let index = 0; index < target.frames.length; index += 1) {
          const child = target.frames[index];
          try {
            child.postMessage(message, '*');
            sent += 1;
            sent += postToPlayerFrames(message, child, depth + 1);
          } catch {
            // A frame that will not take a message is not the player.
          }
        }
      } catch {
        // No frames yet, or a frame we cannot enumerate.
      }

      return sent;
    }

    function ensurePanel() {
      if (panel) return panel;

      panel = panelModule.createPanel({
        doc: document,
        onPin: (level) => {
          postToPlayerFrames({
            type: 'streamcue-quality-pin',
            // The menu addresses a level by its position, not by its bitrate.
            index: level.index,
            kbps: level.kbps,
            height: level.height,
          });
          setTimeout(refresh, 900);
        },
        onAuto: () => {
          postToPlayerFrames({ type: 'streamcue-quality-auto' });
          setTimeout(refresh, 900);
        },
        onClose: () => panel.hide(),
      });

      return panel;
    }

    let answerTimer = 0;

    function refresh() {
      pendingId += 1;
      const id = pendingId;

      postToPlayerFrames({ type: 'streamcue-quality-query', id });

      // No answer and an unexpected answer are different diagnoses, and the
      // card has to be able to say the first one.
      clearTimeout(answerTimer);
      answerTimer = setTimeout(() => {
        if (id !== pendingId) return;
        panel?.render(
          {
            resolution: null,
            bitrate: null,
            levels: [],
            pinned: null,
            notes: ['the shim did not answer on this page'],
          },
          { playerVersion: lastPlayerVersion, extensionVersion },
        );
      }, 1600);
    }

    function fullscreenParent() {
      const element = document.fullscreenElement;
      if (!element) return document.body;

      // A frame cannot render children; mount beside it instead.
      if (String(element.tagName || '').toUpperCase() === 'IFRAME') {
        return element.parentElement || document.body;
      }

      return element;
    }

    function toggle() {
      const card = ensurePanel();
      if (card.isOpen()) {
        card.hide();
        return;
      }

      card.mount(fullscreenParent());

      // Open at once with what is known locally, then fill in from the player.
      card.show(
        { resolution: null, bitrate: null, levels: [], pinned: null, notes: ['reading the player…'] },
        { playerVersion: lastPlayerVersion, extensionVersion },
      );
      refresh();
    }

    window.addEventListener(
      'keydown',
      (event) => {
        if (!event.ctrlKey || !event.altKey) return;
        if (String(event.key).toLowerCase() !== 'q') return;
        event.preventDefault();
        event.stopPropagation();
        toggle();
      },
      true,
    );

    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && panel && panel.isOpen()) panel.hide();
    });

    // Fullscreen can be entered or left with the card open; follow the element
    // that is actually being painted.
    document.addEventListener('fullscreenchange', () => {
      if (!panel || !panel.isOpen()) return;
      panel.mount(fullscreenParent());
    });

    window.addEventListener('message', (event) => {
      const data = event.data;
      if (!data || data.type !== 'streamcue-quality-state') return;
      if (data.id !== pendingId) return;

      clearTimeout(answerTimer);
      lastPlayerVersion = data.playerVersion || lastPlayerVersion;
      panel?.render(data.state, { playerVersion: lastPlayerVersion, extensionVersion });
      panel?.mount(fullscreenParent());
    });

    // Say where it is, once per browser session, on a watch page.
    function hintOnce() {
      try {
        if (window.sessionStorage.getItem(HINT_KEY) === '1') return;
      } catch {
        return;
      }

      const timer = setInterval(() => {
        const video = document.querySelector('video');
        if (!video || !host?.app) return;

        clearInterval(timer);
        try {
          window.sessionStorage.setItem(HINT_KEY, '1');
        } catch {
          // A hint that cannot be remembered is still worth showing once.
        }
        host.app.notify(`Quality panel: ${SHORTCUT}`);
      }, 2000);
    }

    hintOnce();
  })();

  // The player-frame branch has its own postMessage bridge; answering the
  // popup from an iframe would race the top frame's response.
  if (host && !host.frame) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (!message || typeof message.type !== 'string') return false;

      if (message.type === 'speedkeys:get-state') {
        host.ready.then(() => {
          const state = host.app.getState();
          sendResponse({
            ok: true,
            site: {
              id: host.site.id,
              label: host.site.label,
              accent: host.site.accent,
              onAccent: host.site.onAccent,
            },
            binge: Array.isArray(host.site.binge) ? host.site.binge : [],
            rate: state.rate,
            remaining: state.remaining,
            settings: state.settings,
            watchPage: host.site.isWatchPath(speedKeysExtensionWindow.location.pathname),
            active: state.active,
            video: state.video,
            enabled: state.enabled,
            skippable: state.skippable,
          });
        });
        return true;
      }

      if (message.type === 'speedkeys:set-rate') {
        host.ready.then(() => {
          const rate = host.app.setRate(Number(message.rate));
          sendResponse({ ok: rate !== null, rate });
        });
        return true;
      }

      if (message.type === 'speedkeys:seek') {
        host.ready.then(() => {
          const valid = message.seconds === 10 || message.seconds === -10;
          sendResponse({ ok: valid && host.app.seekBy(message.seconds) });
        });
        return true;
      }

      if (message.type === 'speedkeys:set-settings') {
        host.ready
          .then(() => host.app.updateSettings(message.patch))
          .then(() => sendResponse({ ok: true, settings: host.app.getState().settings }))
          .catch(() => sendResponse({ ok: false }));
        return true;
      }

      if (message.type === 'speedkeys:skip') {
        host.ready
          .then(() => host.skip(typeof message.kind === 'string' ? message.kind : ''))
          .then((result) => {
            sendResponse({
              ok: true,
              skipped: Boolean(result),
              kind: result?.kind ?? null,
            });
          })
          .catch(() => sendResponse({ ok: false, skipped: false }));
        return true;
      }

      return false;
    });
  }
}
