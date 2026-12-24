// Generated from src/core/settings.js by build.js. Do not edit directly.
'use strict';

function createSettingsModule() {
  const SETTINGS_KEY = 'speed-keys:settings';
  const VALID_STEPS = Object.freeze([0.05, 0.1, 0.25, 0.5]);

  const DEFAULT_SETTINGS = Object.freeze({
    step: 0.25,
    showDock: true,
    startCollapsed: true,
    perSite: Object.freeze({
      netflix: true,
      crunchyroll: true,
      primevideo: true,
      youtube: true,
    }),
    binge: Object.freeze({
      skipIntro: true,
      skipRecap: true,
      skipCredits: false,
      nextEpisode: false,
      dismissStillWatching: true,
    }),
    interactions: Object.freeze({
      wheelVolume: true,
      doubleClickFullscreen: true,
    }),
    householdBypass: false,
    quality: Object.freeze({
      enabled: true,
      forceMaxBitrate: true,
      surround: true,
      holdQuality: false,
    }),
    position: Object.freeze({ x: null, y: null }),
    version: 5,
  });

  function normalizePosition(raw) {
    if (!raw || typeof raw !== 'object') return { x: null, y: null };

    return {
      x: Number.isFinite(raw.x) ? Number(raw.x) : null,
      y: Number.isFinite(raw.y) ? Number(raw.y) : null,
    };
  }

  function normalizePerSite(raw) {
    const result = { ...DEFAULT_SETTINGS.perSite };
    if (!raw || typeof raw !== 'object') return result;

    for (const [siteId, enabled] of Object.entries(raw)) {
      if (typeof enabled === 'boolean') result[siteId] = enabled;
    }

    return result;
  }

  function normalizeGroup(raw, defaults) {
    const result = { ...defaults };
    if (!raw || typeof raw !== 'object') return result;

    for (const [key, value] of Object.entries(raw)) {
      if (key in defaults && typeof value === 'boolean') result[key] = value;
    }

    return result;
  }

  const normalizeBinge = (raw) => normalizeGroup(raw, DEFAULT_SETTINGS.binge);
  const normalizeInteractions = (raw) => normalizeGroup(raw, DEFAULT_SETTINGS.interactions);
  const normalizeQuality = (raw) => normalizeGroup(raw, DEFAULT_SETTINGS.quality);

  function normalizeSettings(raw) {
    const source = raw && typeof raw === 'object' ? raw : {};
    const step = Number(source.step);

    return {
      step: VALID_STEPS.includes(step) ? step : DEFAULT_SETTINGS.step,
      showDock: typeof source.showDock === 'boolean' ? source.showDock : DEFAULT_SETTINGS.showDock,
      startCollapsed:
        typeof source.startCollapsed === 'boolean'
          ? source.startCollapsed
          : DEFAULT_SETTINGS.startCollapsed,
      perSite: normalizePerSite(source.perSite),
      binge: normalizeBinge(source.binge),
      interactions: normalizeInteractions(source.interactions),
      householdBypass:
        typeof source.householdBypass === 'boolean'
          ? source.householdBypass
          : DEFAULT_SETTINGS.householdBypass,
      quality: normalizeQuality(source.quality),
      position: normalizePosition(source.position),
      version: 5,
    };
  }

  function mergeSettings(current, patch) {
    const base = normalizeSettings(current);
    const changes = patch && typeof patch === 'object' ? patch : {};

    const next = {
      ...base,
      ...changes,
      perSite: {
        ...base.perSite,
        ...(changes.perSite && typeof changes.perSite === 'object' ? changes.perSite : {}),
      },
      binge: {
        ...base.binge,
        ...(changes.binge && typeof changes.binge === 'object' ? changes.binge : {}),
      },
      interactions: {
        ...base.interactions,
        ...(changes.interactions && typeof changes.interactions === 'object'
          ? changes.interactions
          : {}),
      },
      householdBypass:
        typeof changes.householdBypass === 'boolean'
          ? changes.householdBypass
          : base.householdBypass,
      quality: {
        ...base.quality,
        ...(changes.quality && typeof changes.quality === 'object' ? changes.quality : {}),
      },
      position: Object.hasOwn(changes, 'position')
        ? { ...base.position, ...(changes.position || {}) }
        : base.position,
    };

    return normalizeSettings(next);
  }

  function isSiteEnabled(settings, siteId) {
    const normalized = normalizeSettings(settings);
    return normalized.perSite[siteId] !== false;
  }

  function clampPosition(position, viewport, size) {
    if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.y)) {
      return null;
    }

    const margin = 8;
    const viewportWidth = Number(viewport?.width) || 0;
    const viewportHeight = Number(viewport?.height) || 0;
    const width = Number(size?.width) || 0;
    const height = Number(size?.height) || 0;

    const maxX = Math.max(margin, viewportWidth - width - margin);
    const maxY = Math.max(margin, viewportHeight - height - margin);

    return {
      x: Math.round(Math.min(maxX, Math.max(margin, position.x))),
      y: Math.round(Math.min(maxY, Math.max(margin, position.y))),
    };
  }

  return {
    SETTINGS_KEY,
    VALID_STEPS,
    DEFAULT_SETTINGS,
    normalizeSettings,
    mergeSettings,
    isSiteEnabled,
    clampPosition,
  };
}


globalThis.SpeedKeysSettings = createSettingsModule();
