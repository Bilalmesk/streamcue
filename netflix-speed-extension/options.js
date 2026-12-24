'use strict';

(async () => {
  const api = globalThis.SpeedKeysSettings;
  const STORAGE_KEY = 'speedKeysSettings';
  const SITE_IDS = ['netflix', 'crunchyroll', 'primevideo', 'youtube'];

  const elements = {
    step: document.getElementById('step'),
    showDock: document.getElementById('show-dock'),
    startCollapsed: document.getElementById('start-collapsed'),
    reset: document.getElementById('reset'),
    status: document.getElementById('status'),
    version: document.getElementById('version'),
    bingeSkipIntro: document.getElementById('binge-skip-intro'),
    bingeSkipRecap: document.getElementById('binge-skip-recap'),
    bingeSkipCredits: document.getElementById('binge-skip-credits'),
    bingeNext: document.getElementById('binge-next'),
    bingeStill: document.getElementById('binge-still'),
    wheelVolume: document.getElementById('wheel-volume'),
    dblclickFullscreen: document.getElementById('dblclick-fullscreen'),
    householdBypass: document.getElementById('household-bypass'),
    qualityEnabled: document.getElementById('quality-enabled'),
    qualityMaxBitrate: document.getElementById('quality-max-bitrate'),
    qualitySurround: document.getElementById('quality-surround'),
    qualityHold: document.getElementById('quality-hold'),
  };

  const siteInputs = Object.fromEntries(
    SITE_IDS.map((siteId) => [siteId, document.getElementById(`site-${siteId}`)]),
  );

  let settings = api.normalizeSettings(null);
  let statusTimer = 0;

  document.getElementById('version').textContent = chrome.runtime.getManifest().version;

  for (const step of api.VALID_STEPS) {
    const option = document.createElement('option');
    option.value = String(step);
    option.textContent = `${step}×`;
    elements.step.append(option);
  }

  function setStatus(text) {
    elements.status.textContent = text;
    clearTimeout(statusTimer);
    if (text) {
      statusTimer = setTimeout(() => {
        elements.status.textContent = '';
      }, 2200);
    }
  }

  function render() {
    elements.step.value = String(settings.step);
    elements.showDock.checked = settings.showDock;
    elements.startCollapsed.checked = settings.startCollapsed;

    elements.bingeSkipIntro.checked = settings.binge?.skipIntro === true;
    elements.bingeSkipRecap.checked = settings.binge?.skipRecap === true;
    elements.bingeSkipCredits.checked = settings.binge?.skipCredits === true;
    elements.bingeNext.checked = settings.binge?.nextEpisode === true;
    elements.bingeStill.checked = settings.binge?.dismissStillWatching === true;
    elements.wheelVolume.checked = settings.interactions?.wheelVolume === true;
    elements.dblclickFullscreen.checked = settings.interactions?.doubleClickFullscreen === true;
    elements.householdBypass.checked = settings.householdBypass === true;
    elements.qualityEnabled.checked = settings.quality?.enabled !== false;
    elements.qualityMaxBitrate.checked = settings.quality?.forceMaxBitrate !== false;
    elements.qualitySurround.checked = settings.quality?.surround !== false;
    elements.qualityHold.checked = settings.quality?.holdQuality === true;

    for (const siteId of SITE_IDS) {
      siteInputs[siteId].checked = settings.perSite[siteId] !== false;
    }
  }

  async function save(patch) {
    settings = api.mergeSettings(settings, patch);
    render();

    try {
      await chrome.storage.sync.set({ [STORAGE_KEY]: settings });
      setStatus('Saved.');
    } catch {
      setStatus('Could not save settings.');
    }
  }

  elements.step.addEventListener('change', () => {
    save({ step: Number(elements.step.value) });
  });

  elements.showDock.addEventListener('change', () => {
    save({ showDock: elements.showDock.checked });
  });

  elements.startCollapsed.addEventListener('change', () => {
    save({ startCollapsed: elements.startCollapsed.checked });
  });

  const bingeToggles = [
    ['bingeSkipIntro', 'skipIntro'],
    ['bingeSkipRecap', 'skipRecap'],
    ['bingeSkipCredits', 'skipCredits'],
    ['bingeNext', 'nextEpisode'],
    ['bingeStill', 'dismissStillWatching'],
  ];
  for (const [key, setting] of bingeToggles) {
    elements[key].addEventListener('change', () => {
      save({ binge: { [setting]: elements[key].checked } });
    });
  }

  elements.wheelVolume.addEventListener('change', () => {
    save({ interactions: { wheelVolume: elements.wheelVolume.checked } });
  });

  elements.dblclickFullscreen.addEventListener('change', () => {
    save({ interactions: { doubleClickFullscreen: elements.dblclickFullscreen.checked } });
  });

  elements.householdBypass.addEventListener('change', () => {
    save({ householdBypass: elements.householdBypass.checked });
  });

  elements.qualityEnabled.addEventListener('change', () => {
    save({ quality: { enabled: elements.qualityEnabled.checked } });
  });

  elements.qualityMaxBitrate.addEventListener('change', () => {
    save({ quality: { forceMaxBitrate: elements.qualityMaxBitrate.checked } });
  });

  elements.qualitySurround.addEventListener('change', () => {
    save({ quality: { surround: elements.qualitySurround.checked } });
  });

  elements.qualityHold.addEventListener('change', () => {
    save({ quality: { holdQuality: elements.qualityHold.checked } });
  });

  for (const siteId of SITE_IDS) {
    siteInputs[siteId].addEventListener('change', () => {
      save({ perSite: { [siteId]: siteInputs[siteId].checked } });
    });
  }

  elements.reset.addEventListener('click', async () => {
    settings = api.normalizeSettings(null);
    render();

    try {
      await chrome.storage.sync.set({ [STORAGE_KEY]: settings });
      setStatus('Reset to defaults.');
    } catch {
      setStatus('Could not reset settings.');
    }
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'sync' || !changes[STORAGE_KEY]) return;
    settings = api.normalizeSettings(changes[STORAGE_KEY].newValue);
    render();
  });

  try {
    const stored = await chrome.storage.sync.get(STORAGE_KEY);
    settings = api.normalizeSettings(stored[STORAGE_KEY]);
  } catch {
    setStatus('Could not load settings.');
  }

  render();
})();
