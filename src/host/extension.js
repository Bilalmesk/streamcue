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
