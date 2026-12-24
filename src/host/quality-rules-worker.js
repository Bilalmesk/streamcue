'use strict';

// Keeps the quality ruleset in step with the setting.
//
// The ruleset redirects Netflix's playercore request to the shim. When the
// setting is off the ruleset is disabled outright, so nothing is redirected
// and no extra request happens: switching quality off really does leave
// playback untouched.

importScripts('settings-core.js');

const RULESET_ID = 'streamcue_quality';
const SETTINGS_KEY = 'speedKeysSettings';

function isEnabled(settings) {
  try {
    const normalized = globalThis.SpeedKeysSettings.normalizeSettings(settings);
    return normalized.quality?.enabled !== false;
  } catch {
    return true;
  }
}

async function syncRuleset() {
  try {
    const stored = await chrome.storage.sync.get(SETTINGS_KEY);
    const wanted = isEnabled(stored?.[SETTINGS_KEY] ?? null);
    const enabled = await chrome.declarativeNetRequest.getEnabledRulesets();
    const current = enabled.includes(RULESET_ID);

    if (wanted && !current) {
      await chrome.declarativeNetRequest.updateEnabledRulesets({
        enableRulesetIds: [RULESET_ID],
      });
    } else if (!wanted && current) {
      await chrome.declarativeNetRequest.updateEnabledRulesets({
        disableRulesetIds: [RULESET_ID],
      });
    }
  } catch {
    // A failure here leaves the ruleset as it was; the shim still respects
    // the setting when it runs.
  }
}

chrome.runtime.onInstalled.addListener(syncRuleset);
chrome.runtime.onStartup.addListener(syncRuleset);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && changes[SETTINGS_KEY]) syncRuleset();
});

syncRuleset();
