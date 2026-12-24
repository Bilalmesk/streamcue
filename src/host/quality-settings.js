'use strict';

// Content script for the Netflix player frame (assets.nflxext.com).
//
// The quality shim runs as a page script and cannot read chrome.storage, so
// the two settings it needs are handed over as a JSON element. This runs at
// document_start, before the playercore request, so the element is normally
// in place first; if it is not, the shim falls back to its defaults.

(() => {
  if (globalThis.__streamcueQualitySettingsStarted) return;
  globalThis.__streamcueQualitySettingsStarted = true;

  const SETTINGS_KEY = 'speedKeysSettings';
  const ELEMENT_ID = 'streamcue-quality-settings';

  function inject(settings) {
    try {
      if (document.getElementById(ELEMENT_ID)) return;

      const element = document.createElement('script');
      element.type = 'application/json';
      element.id = ELEMENT_ID;
      element.textContent = JSON.stringify({
        enabled: settings.quality?.enabled !== false,
        forceMaxBitrate: settings.quality?.forceMaxBitrate !== false,
        surround: settings.quality?.surround !== false,
        holdQuality: settings.quality?.holdQuality === true,
      });

      (document.documentElement || document.head).appendChild(element);
    } catch {
      // The shim falls back to its defaults.
    }
  }

  try {
    chrome.storage.sync.get(SETTINGS_KEY, (result) => {
      inject(result?.[SETTINGS_KEY] ?? null);
    });
  } catch {
    inject(null);
  }
})();
