// Generated from src/ by build.js for the Playwright harness.

(() => {
  'use strict';

'use strict';

function createRateModule() {
  const DEFAULT_RATE = 1;
  const MIN_RATE = 0.25;
  const MAX_RATE = 4;
  const PRESETS = Object.freeze([0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]);

  function round2(value) {
    return Math.round(value * 100) / 100;
  }

  function clampRate(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return DEFAULT_RATE;
    return round2(Math.min(MAX_RATE, Math.max(MIN_RATE, numeric)));
  }

  function formatRate(value) {
    return `${Number(clampRate(value).toFixed(2))}×`;
  }

  function remainingSeconds(video) {
    if (!Number.isFinite(video?.duration) || video.duration <= 0) return null;
    if (!Number.isFinite(video.currentTime)) return null;
    return Math.max(0, video.duration - Math.max(0, video.currentTime));
  }

  function formatRemaining(seconds, speed) {
    if (!Number.isFinite(seconds) || seconds < 0) return '';
    const total = Math.ceil(seconds / clampRate(speed));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor(total / 60) % 60;
    const pad = (value) => String(value).padStart(2, '0');
    const clock = hours ? `${hours}:${pad(minutes)}` : String(minutes);
    return `${clock}:${pad(total % 60)} left`;
  }

  function parseRate(raw) {
    if (raw === null || raw === undefined || raw === '') return null;

    const numeric = Number(raw);
    if (!Number.isFinite(numeric) || numeric <= 0) return null;

    return clampRate(numeric);
  }

  function snapRate(value, step) {
    const safeStep = Number(step) > 0 ? Number(step) : 0.25;
    const clamped = clampRate(value);
    if (clamped <= MIN_RATE) return MIN_RATE;

    const snapped = Math.round(clamped / safeStep) * safeStep;
    return clampRate(snapped);
  }

  function stepRate(current, direction, step) {
    const safeStep = Number(step) > 0 ? Number(step) : 0.25;
    return clampRate(clampRate(current) + (direction >= 0 ? safeStep : -safeStep));
  }

  return {
    DEFAULT_RATE,
    MIN_RATE,
    MAX_RATE,
    PRESETS,
    clampRate,
    formatRate,
    remainingSeconds,
    formatRemaining,
    parseRate,
    snapRate,
    stepRate,
  };
}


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


'use strict';

// Netflix quality helper: lets the browser ask Netflix for the 1080p (and,
// where the platform can decode it, 4K) streams it normally withholds.
//
// How Netflix decides: its "cadmium playercore" script builds the manifest
// request for every title. The `profiles` array in that request is computed
// from what the browser claims to support, and Netflix answers with streams
// from that list only. Nothing in the DRM stops a Widevine L3 browser from
// decrypting 1080p; the list is the gate.
//
// So the patch is one edit, made to the playercore source before it runs:
// replace the computed profile list with our own, which always carries the
// 1080p profiles. Every other part of the player (DRM negotiation, license
// exchange, ABR) is left alone.
//
// The patch is applied by text, so it survives player updates that keep the
// same shape, and fails loudly when they do not: the shim then loads the
// untouched playercore instead of a half-patched one.

function createQualityModule() {
  const SHIM_BYPASS_PARAM = 'streamcue_orig=1';
  const SETTINGS_ELEMENT_ID = 'streamcue-quality-settings';
  const HD_WIDTH = 1280; // 720p; below this Netflix served less than HD.

  // H.264 first: it hardware-decodes everywhere, which is the smooth path.
  // VP9 and AV1 are deliberately absent — software decode of 1080p AV1 is
  // what makes "1080p" stutter on a laptop that plays H.264 fine.
  const VIDEO_PROFILES = Object.freeze([
    'playready-h264mpl30-dash',
    'playready-h264mpl31-dash',
    'playready-h264mpl40-dash',
    'playready-h264hpl30-dash',
    'playready-h264hpl31-dash',
    'playready-h264hpl40-dash',
  ]);

  // HE-AAC for stereo and 5.1 alike. xHE-AAC is deliberately never requested:
  // the player would then switch codec when you move between a stereo and a
  // 5.1 track, which is what makes Netflix stop with an error mid-episode.
  const STEREO_PROFILES = Object.freeze(['heaac-2-dash', 'heaac-2hq-dash']);
  const SURROUND_PROFILES = Object.freeze(['heaac-5.1-dash']);

  const TEXT_PROFILES = Object.freeze([
    'dfxp-ls-sdh',
    'simplesdh',
    'nflx-cmisc',
    'imsc1.1',
    'BIF240',
    'BIF320',
    'iso_23001_18-dash-live',
  ]);

  function buildProfiles({ surround = true } = {}) {
    const audio = surround ? [...STEREO_PROFILES, ...SURROUND_PROFILES] : [...STEREO_PROFILES];
    return [...VIDEO_PROFILES, ...audio, ...TEXT_PROFILES];
  }

  // Each patch names the shape it expects and what it does. `required` marks
  // the ones the feature cannot work without; a missing required anchor means
  // the playercore changed shape, and the caller must fall back to the
  // original file rather than run a partly patched player.
  function buildPatches({ forceMaxBitrate = true } = {}) {
    const patches = [
      {
        name: 'manifest profiles',
        required: true,
        // viewableId:a,profiles:p,  ->  viewableId:a,profiles:window.__streamcueProfiles(),
        needle: /(viewableId\s*:\s*[A-Za-z_$][\w$]*\s*,\s*profiles\s*:\s*)[A-Za-z_$][\w$]*(\s*,)/,
        replacement: '$1window.__streamcueProfiles()$2',
      },
      {
        name: 'default profile group',
        required: true,
        // name:`default`,profiles:p}  ->  name:`default`,profiles:window.__streamcueProfiles()}
        needle: /(name\s*:\s*(["'`])default\2\s*,\s*profiles\s*:\s*)[A-Za-z_$][\w$]*(\s*\})/,
        replacement: '$1window.__streamcueProfiles()$3',
      },
    ];

    patches.push({
      name: 'playback handle',
      required: false,
      // The public player interface exposes the video size but not the stream
      // list or the current bitrate. This stashes the playback object the first
      // time the player asks for its streams, so the panel can read real
      // numbers instead of scraping the debug overlay.
      needle: /(getVideoStreamList\s*\(\s*[A-Za-z_$][\w$]*\s*\)\s*\{)/,
      replacement: '$1try{window.__streamcuePlayback=this}catch(_){}',
    });

    if (forceMaxBitrate) {
      patches.push(
        {
          name: 'diagnostics menu default',
          required: false,
          // The hidden bitrate menu is only built when the renderDomDiagnostics
          // config flag is on; newer players ship it off.
          needle: /([A-Za-z_$][\w$]*\(\s*(["'`])renderDomDiagnostics\2\s*\)\s*,\s*)![01]/,
          replacement: '$1!0',
        },
        {
          name: 'bitrate menu for every account',
          required: false,
          // Newer players only open the menu for Netflix-internal test
          // accounts. Drop that condition, without touching the account flag
          // itself (which would tag the account in Netflix's telemetry).
          needle:
            /(keyCode\s*==\s*[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+)\s*&&\s*this\.globalConfig\.isTestAccount(\s*&&\s*this\.toggle\(\))/,
          replacement: '$1$2',
        },
      );
    }

    return patches;
  }

  function countMatches(source, needle) {
    const global = new RegExp(needle.source, needle.flags.includes('g') ? needle.flags : `${needle.flags}g`);
    return (source.match(global) || []).length;
  }

  // Returns the patched source plus a report of what happened. Never throws:
  // a patch that does not apply is reported, not guessed at.
  function patchPlayercore(source, options = {}) {
    const applied = [];
    const missed = [];
    let patched = String(source ?? '');

    for (const patch of buildPatches(options)) {
      const hits = countMatches(patched, patch.needle);

      if (hits !== 1) {
        missed.push({ name: patch.name, required: patch.required === true, hits });
        continue;
      }

      patched = patched.replace(patch.needle, patch.replacement);
      applied.push(patch.name);
    }

    const requiredMissed = missed.filter((entry) => entry.required);

    return {
      source: patched,
      applied,
      missed,
      ok: requiredMissed.length === 0,
    };
  }

  function parsePlayerVersion(url) {
    const match = String(url ?? '').match(/cadmium-playercore-([0-9.]+)\.js/);
    return match ? match[1] : null;
  }

  function describeOutcome(result) {
    if (!result || result.ok !== true) return 'failed';
    if (result.missed && result.missed.length > 0) return 'partial';
    return 'applied';
  }

  // Netflix lowers the resolution when the video element reports dropped
  // frames, which is how a machine that is only just keeping up ends up on
  // 720p. Reporting zero keeps the resolution it started with. The real count
  // is kept on the element for anyone who wants to check.
  function installFrameQualityGuard(win = globalThis) {
    const proto = win?.HTMLVideoElement?.prototype;
    if (!proto || typeof proto.getVideoPlaybackQuality !== 'function') return false;
    if (proto.__streamcueFrameGuard === true) return true;

    const original = proto.getVideoPlaybackQuality;

    proto.getVideoPlaybackQuality = function guardedVideoPlaybackQuality() {
      const report = original.call(this);
      try {
        win.__streamcueRealDroppedFrames = report?.droppedVideoFrames ?? 0;
      } catch {
        // Best-effort bookkeeping only.
      }

      return {
        creationTime: report?.creationTime ?? 0,
        totalVideoFrames: report?.totalVideoFrames ?? 0,
        droppedVideoFrames: 0,
        corruptedVideoFrames: 0,
        totalFrameDelay: 0,
      };
    };

    try {
      Object.defineProperty(proto, '__streamcueFrameGuard', { value: true });
    } catch {
      // The guard still works without the marker.
    }

    return true;
  }

  function isBelowHd(videoWidth) {
    const width = Number(videoWidth);
    return Number.isFinite(width) && width > 0 && width < HD_WIDTH;
  }

  return {
    SHIM_BYPASS_PARAM,
    SETTINGS_ELEMENT_ID,
    HD_WIDTH,
    VIDEO_PROFILES,
    STEREO_PROFILES,
    SURROUND_PROFILES,
    TEXT_PROFILES,
    buildProfiles,
    buildPatches,
    patchPlayercore,
    parsePlayerVersion,
    describeOutcome,
    installFrameQualityGuard,
    isBelowHd,
  };
}


'use strict';

// The quality panel: what the player is actually giving you, what the title
// offers, and a way to pin one level or go back to Auto.
//
// Every number here is read from the player, never estimated. The public
// player interface exposes the video size but nothing about bitrate or the
// stream list, so the shim stashes the playback object on the window (see the
// instrumentation patch in src/core/quality.js) and this module reads from it.
// When a read is not available the panel says so in words; it never shows a
// number it did not read.

function createQualityPanelModule() {
  const CANNOT_READ = 'cannot read it from the player';

  function formatBitrate(bitsPerSecond) {
    const value = Number(bitsPerSecond);
    if (!Number.isFinite(value) || value <= 0) return null;
    if (value >= 1e6) return `${(value / 1e6).toFixed(1)} Mbps`;
    return `${Math.round(value / 1e3)} kbps`;
  }

  function formatResolution(width, height) {
    const w = Number(width);
    const h = Number(height);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
    return `${w}×${h}`;
  }

  // Netflix names a level by its height. Several streams can share a height
  // (different codecs or bitrate steps), so one entry per height, carrying the
  // best bitrate offered at that height.
  function normalizeLevels(streams) {
    if (!Array.isArray(streams)) return [];

    const byHeight = new Map();
    for (const stream of streams) {
      if (!stream || typeof stream !== 'object') continue;

      const height = Number(stream.height);
      const width = Number(stream.width);
      const bitrate = Number(stream.bitrate);
      if (!Number.isFinite(height) || height <= 0) continue;

      const existing = byHeight.get(height);
      if (!existing || (Number.isFinite(bitrate) && bitrate > existing.bitrate)) {
        byHeight.set(height, {
          height,
          width: Number.isFinite(width) && width > 0 ? width : null,
          bitrate: Number.isFinite(bitrate) && bitrate > 0 ? bitrate : 0,
        });
      }
    }

    return [...byHeight.values()].sort((a, b) => b.height - a.height);
  }

  // Reads the live state. `playback` is the stashed object; anything missing
  // comes back as null with a reason, never as a guess.
  function readState({ playback, video } = {}) {
    const state = {
      resolution: null,
      bitrate: null,
      levels: [],
      pinned: null,
      notes: [],
    };

    const width = Number(video?.videoWidth);
    const height = Number(video?.videoHeight);
    if (width > 0 && height > 0) state.resolution = { width, height };

    if (!playback || typeof playback !== 'object') {
      state.notes.push('the player is not exposing its streams');
      return state;
    }

    try {
      const current = playback.currentSegment?.videoStream;
      if (current && Number.isFinite(Number(current.bitrate)) && Number(current.bitrate) > 0) {
        state.bitrate = Number(current.bitrate);
      }
    } catch {
      // Fall through to the note below.
    }

    try {
      if (typeof playback.getVideoStreamList === 'function') {
        state.levels = normalizeLevels(playback.getVideoStreamList({}));
      }
    } catch {
      // Same: report, do not guess.
    }

    if (state.bitrate === null) state.notes.push(`bitrate: ${CANNOT_READ}`);
    if (state.levels.length === 0) state.notes.push(`levels: ${CANNOT_READ}`);

    return state;
  }

  // The levels are the options in Netflix's own bitrate menu: the player builds
  // that list from the streams it has for this title, so it is the title's real
  // ladder rather than a guess. The working extension drives the same select.
  // Netflix's own bitrate menu labels each option "<kbps> / <VMAF>", for
  // example "346 / 74". That is the player's reading of the stream, so it is
  // read as it is written rather than converted from the option's value, which
  // is a different number and was showing as 0 kbps.
  function parseMenuText(text) {
    const raw = String(text ?? '').trim();
    const pair = raw.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (pair) return { kbps: Number(pair[1]), vmaf: Number(pair[2]) };
    if (/^\d+$/.test(raw)) return { kbps: Number(raw), vmaf: null };
    return { kbps: null, vmaf: null };
  }

  function levelsFromMenuOptions(options) {
    if (!options || typeof options.length !== 'number') return [];

    const levels = [];
    for (let index = 0; index < options.length; index += 1) {
      const option = options[index];
      const text = String(option?.textContent ?? option?.label ?? '').trim();
      const parsed = parseMenuText(text);

      // Fall back to the option's own value when the label carries no number.
      const value = Number(option?.value ?? option?.getAttribute?.('value'));
      const kbps = parsed.kbps ?? (Number.isFinite(value) && value > 0 ? value : null);
      if (!kbps || kbps <= 0) continue;

      levels.push({
        index,
        kbps,
        vmaf: parsed.vmaf,
        bitrate: kbps * 1000,
        label: text || `${kbps}`,
      });
    }

    return levels;
  }

  // The option in Netflix's own bitrate menu that matches a level, matched by
  // the bitrate the player reported for it.
  function findOptionIndex(options, bitrate) {
    if (!options || typeof options.length !== 'number') return -1;

    for (let index = 0; index < options.length; index += 1) {
      const option = options[index];
      const value = Number(option?.value ?? option?.getAttribute?.('value'));
      if (Number.isFinite(value) && value === Number(bitrate)) return index;
    }

    return -1;
  }


  const PANEL_STYLE_ID = 'streamcue-quality-panel-style';

  const PANEL_CSS = `
    #streamcue-quality-panel {
      position: fixed;
      right: 18px;
      bottom: 96px;
      z-index: 2147483000;
      width: 232px;
      padding: 12px 14px 10px;
      border-radius: 14px;
      background: rgba(18, 18, 22, 0.94);
      color: #f4f4f6;
      font: 12px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(8px);
    }
    #streamcue-quality-panel[hidden] { display: none; }
    #streamcue-quality-panel .sc-q-head {
      display: flex; align-items: baseline; justify-content: space-between; gap: 8px;
      font-weight: 650; letter-spacing: -0.01em;
    }
    #streamcue-quality-panel .sc-q-head span { color: #9a9aa4; font-weight: 500; }
    #streamcue-quality-panel .sc-q-now { margin: 6px 0 2px; font-variant-numeric: tabular-nums; }
    #streamcue-quality-panel .sc-q-note { color: #9a9aa4; margin: 4px 0 0; }
    #streamcue-quality-panel .sc-q-rows { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    #streamcue-quality-panel button {
      font: inherit; color: inherit; cursor: pointer;
      padding: 5px 9px; border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.16);
      background: rgba(255,255,255,0.06);
    }
    #streamcue-quality-panel button[aria-pressed="true"] {
      background: #f4f4f6; color: #14141a; border-color: #f4f4f6; font-weight: 650;
    }
    #streamcue-quality-panel .sc-q-foot { color: #75757f; margin-top: 9px; font-size: 11px; }
  `;

  function createPanel({ doc = globalThis.document, onPin = () => {}, onAuto = () => {}, onClose = () => {} } = {}) {
    let root = null;
    let buttonRow = null;
    let nowLine = null;
    let noteLine = null;

    function ensure() {
      if (root) return root;

      if (doc.getElementById(PANEL_STYLE_ID) === null) {
        const style = doc.createElement('style');
        style.id = PANEL_STYLE_ID;
        style.textContent = PANEL_CSS;
        (doc.head || doc.documentElement).appendChild(style);
      }

      root = doc.createElement('div');
      root.id = 'streamcue-quality-panel';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-label', 'StreamCue quality');

      const head = doc.createElement('div');
      head.className = 'sc-q-head';
      head.append(doc.createTextNode('Quality'));
      const version = doc.createElement('span');
      version.className = 'sc-q-version';
      head.append(version);

      nowLine = doc.createElement('div');
      nowLine.className = 'sc-q-now';
      noteLine = doc.createElement('div');
      noteLine.className = 'sc-q-note';
      buttonRow = doc.createElement('div');
      buttonRow.className = 'sc-q-rows';

      const foot = doc.createElement('div');
      foot.className = 'sc-q-foot';
      foot.textContent = 'Esc closes';

      root.append(head, nowLine, noteLine, buttonRow, foot);
      (doc.body || doc.documentElement).appendChild(root);
      return root;
    }

    function render(state, { playerVersion = null, extensionVersion = null } = {}) {
      ensure();

      // Both versions, because "nothing changed" is usually a stale copy of
      // the extension rather than a fix that did not work.
      const parts = [];
      if (extensionVersion) parts.push(`v${extensionVersion}`);
      if (playerVersion) parts.push(playerVersion);
      root.querySelector('.sc-q-version').textContent = parts.join(' · ');

      const resolution = formatResolution(state?.resolution?.width, state?.resolution?.height);
      const bitrate = formatBitrate(state?.bitrate);
      const vmaf = Number(state?.vmaf);
      const vmafPart = bitrate && Number.isFinite(vmaf) && vmaf > 0 ? ` · VMAF ${vmaf}` : '';
      nowLine.textContent = `${resolution || 'resolution unknown'} · ${
        bitrate || 'bitrate unknown'
      }${vmafPart}`;

      noteLine.textContent = Array.isArray(state?.notes) ? state.notes.join(' · ') : '';
      noteLine.hidden = noteLine.textContent === '';

      buttonRow.textContent = '';
      const pinned = state?.pinned ?? null;

      const auto = doc.createElement('button');
      auto.type = 'button';
      auto.textContent = 'Auto';
      auto.setAttribute('aria-pressed', String(pinned === null));
      auto.addEventListener('click', () => onAuto());
      buttonRow.append(auto);

      const levels = Array.isArray(state?.levels) ? state.levels : [];
      for (const level of levels) {
        const button = doc.createElement('button');
        button.type = 'button';
        button.textContent = level.label || (level.height ? `${level.height}p` : 'level');
        button.title = formatBitrate(level.bitrate) || '';
        const isPinned =
          pinned !== null &&
          (pinned === level.kbps || pinned === level.bitrate || pinned === level.height);
        button.setAttribute('aria-pressed', String(isPinned));
        button.addEventListener('click', () => onPin(level));
        buttonRow.append(button);
      }

      if (levels.length === 0) {
        const button = doc.createElement('button');
        button.type = 'button';
        button.disabled = true;
        button.textContent = 'no levels';
        buttonRow.append(button);
      }
    }

    // Only the fullscreen element's subtree is painted while something is
    // fullscreen, so the card has to live inside it to be visible there.
    function mount(parent) {
      ensure();
      const target = parent || doc.body || doc.documentElement;
      if (target && root.parentNode !== target) target.appendChild(root);
    }

    function show(state, options) {
      render(state, options);
      mount();
      root.hidden = false;
    }

    function hide() {
      if (!root) return;
      root.hidden = true;
    }

    function isOpen() {
      return Boolean(root) && root.hidden === false;
    }

    function destroy() {
      root?.remove?.();
      root = null;
    }

    return { show, hide, isOpen, destroy, render, mount, element: () => root };
  }

  return {
    CANNOT_READ,
    createPanel,
    formatBitrate,
    formatResolution,
    normalizeLevels,
    parseMenuText,
    levelsFromMenuOptions,
    readState,
    findOptionIndex,
  };
}


'use strict';

function createKeyboardModule() {
  const TEXT_INPUT_TYPES = new Set([
    'text',
    'search',
    'email',
    'password',
    'url',
    'tel',
    'number',
    'date',
    'datetime-local',
    'month',
    'week',
    'time',
  ]);

  function mapKeyEvent(event) {
    const source = event || {};
    if (source.ctrlKey || source.metaKey || source.altKey) return null;

    const key = source.key;
    const code = source.code;

    const isPlus =
      key === '+' || key === '=' || key === 'Add' || code === 'Equal' || code === 'NumpadAdd';
    if (isPlus) return 'plus';

    const isMinus =
      key === '-' ||
      key === '_' ||
      key === 'Subtract' ||
      code === 'Minus' ||
      code === 'NumpadSubtract';
    if (isMinus) return 'minus';

    const isReset = (key === '0' || code === 'Numpad0') && !source.shiftKey;
    if (isReset) return 'reset';

    const lowerKey = typeof key === 'string' ? key.toLowerCase() : '';
    if (lowerKey === 's' || code === 'KeyS') return 'skip';
    if (lowerKey === 'j' || code === 'KeyJ') return 'seekBack';
    if (lowerKey === 'l' || code === 'KeyL') return 'seekFwd';

    return null;
  }

  function shouldIgnoreTarget(target) {
    if (!target || target.nodeType !== 1) return false;
    if (target.isContentEditable) return true;

    const editable = target.closest?.('input, textarea, select, [contenteditable]');
    if (!editable) return false;

    if (editable.tagName === 'INPUT') {
      const type = String(editable.type || 'text').toLowerCase();
      if (!TEXT_INPUT_TYPES.has(type)) return false;
    }

    if (editable.hidden || editable.getAttribute?.('aria-hidden') === 'true') return false;

    const style = globalThis.getComputedStyle?.(editable);
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;

    const rect = editable.getBoundingClientRect?.();
    return Boolean(rect && (rect.width > 0 || rect.height > 0));
  }

  return { mapKeyEvent, shouldIgnoreTarget };
}


'use strict';

function createSitesModule() {
  const SITES = Object.freeze({
    netflix: Object.freeze({
      id: 'netflix',
      label: 'Netflix',
      accent: '#e50914',
      onAccent: '#ffffff',
      videoStrategy: 'largest',
      isWatchPath: (path) => /(^|\/)watch(\/|$)/.test(path),
      playerContainer: '.watch-video',
      binge: Object.freeze(['intro', 'recap', 'next', 'stillWatching']),
      household: true,
      skipSelector:
        'button, [role="button"], [data-uia*="skip" i], [data-uia*="next-episode" i], [aria-label*="episode" i]',
      // Netflix already toggles fullscreen on a double-click.
      interactions: Object.freeze({ wheelVolume: true, doubleClickFullscreen: false }),
    }),
    crunchyroll: Object.freeze({
      id: 'crunchyroll',
      label: 'Crunchyroll',
      accent: '#f47521',
      onAccent: '#111318',
      videoStrategy: 'largest',
      isWatchPath: (path) => /\/watch\//.test(path) || /vilos/i.test(path),
      playerContainer: '#vilos-player',
      binge: Object.freeze(['intro', 'credits', 'next']),
      skipSelector:
        'button, [role="button"], a, #skip_button, [data-testid*="skip" i], [class*="skip" i], [id*="skip" i], [aria-label*="skip" i]',
      interactions: Object.freeze({ wheelVolume: true, doubleClickFullscreen: true }),
    }),
    primevideo: Object.freeze({
      id: 'primevideo',
      label: 'Prime Video',
      accent: '#00a8e1',
      onAccent: '#111318',
      videoStrategy: 'prime',
      isWatchPath: () => true,
      playerContainer: '#dv-web-player',
      binge: Object.freeze(['intro', 'recap', 'credits', 'next', 'stillWatching']),
      skipSelector:
        'button, [role="button"], .atvwebplayersdk-skipelement-button, .skipelement-button, .atvwebplayersdk-nextupcard-button, [class*="skipelement" i]',
      interactions: Object.freeze({ wheelVolume: true, doubleClickFullscreen: true }),
    }),
    youtube: Object.freeze({
      id: 'youtube',
      label: 'YouTube',
      accent: '#ff0000',
      onAccent: '#111318',
      videoStrategy: 'largest',
      isWatchPath: (path) => path === '/watch' || path.startsWith('/watch/'),
      playerContainer: '#movie_player',
      binge: Object.freeze([]),
      interactions: Object.freeze({ wheelVolume: true, doubleClickFullscreen: false }),
    }),
  });

  function hostMatches(host, domain) {
    return host === domain || host.endsWith(`.${domain}`);
  }

  function detectSite(hostname, pathname) {
    const host = String(hostname || '').toLowerCase();
    void pathname;

    if (hostMatches(host, 'netflix.com')) {
      return SITES.netflix;
    }

    if (hostMatches(host, 'crunchyroll.com')) {
      return SITES.crunchyroll;
    }

    if (hostMatches(host, 'primevideo.com')) {
      return SITES.primevideo;
    }

    if (hostMatches(host, 'youtube.com')) {
      return SITES.youtube;
    }

    return null;
  }

  // The Vilos player runs on static.crunchyroll.com, a different origin from
  // the watch page. Only that exact host is trusted to host the player.
  function isPlayerFrameHost(hostname) {
    return String(hostname || '').toLowerCase() === 'static.crunchyroll.com';
  }

  return { SITES, detectSite, isPlayerFrameHost };
}


'use strict';

function createStoreModule() {
  const CHROME_SETTINGS_KEY = 'speedKeysSettings';

  function clone(value) {
    if (value === null || value === undefined) return value;
    if (typeof structuredClone === 'function') return structuredClone(value);
    return JSON.parse(JSON.stringify(value));
  }

  function createMemoryStore(initial = null) {
    let value = clone(initial);
    const listeners = new Set();

    return {
      async get() {
        return clone(value);
      },
      async set(next) {
        value = clone(next);
        for (const listener of listeners) listener(clone(value));
      },
      subscribe(listener) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  }

  function createLocalStore(storage, key, eventTarget = globalThis) {
    return {
      async get() {
        try {
          const raw = storage.getItem(key);
          return raw === null ? null : JSON.parse(raw);
        } catch {
          return null;
        }
      },
      async set(value) {
        storage.setItem(key, JSON.stringify(value));
      },
      subscribe(listener) {
        const handler = (event) => {
          if (!event || event.key !== key) return;
          if (event.newValue === null) {
            listener(null);
            return;
          }

          try {
            listener(JSON.parse(event.newValue));
          } catch {
            // Ignore malformed values written by another context.
          }
        };

        eventTarget.addEventListener('storage', handler);
        return () => eventTarget.removeEventListener('storage', handler);
      },
    };
  }

  function createChromeStore(chromeApi, key) {
    return {
      async get() {
        const result = await chromeApi.storage.sync.get(key);
        const value = result ? result[key] : undefined;
        return value === undefined ? null : value;
      },
      async set(value) {
        await chromeApi.storage.sync.set({ [key]: value });
      },
      subscribe(listener) {
        const handler = (changes, areaName) => {
          if (areaName !== 'sync' || !changes || !Object.hasOwn(changes, key)) return;
          listener(changes[key].newValue ?? null);
        };

        chromeApi.storage.onChanged.addListener(handler);
        return () => chromeApi.storage.onChanged.removeListener(handler);
      },
    };
  }

  return { CHROME_SETTINGS_KEY, createMemoryStore, createLocalStore, createChromeStore };
}


'use strict';

function createPlayerModule() {
  const MEDIA_EVENTS = [
    'loadstart',
    'loadedmetadata',
    'loadeddata',
    'canplay',
    'play',
    'playing',
    'seeking',
    'seeked',
    'durationchange',
    'emptied',
  ];

  function createPlayer({ getVideo, clampRate, initialRate = null, onRateChange, now = () => Date.now() }) {
    let desiredRate = initialRate === null ? null : clampRate(initialRate);
    let enabled = true;
    let lastRateKick = 0;
    const watchedVideos = new WeakSet();

    function apply(video) {
      if (!enabled || !video || desiredRate === null) return;

      try {
        if ('preservesPitch' in video) {
          video.preservesPitch = true;
        } else if ('webkitPreservesPitch' in video) {
          video.webkitPreservesPitch = true;
        }
      } catch {
        // Ignore unsupported browsers.
      }

      if (Math.abs(video.playbackRate - desiredRate) > 0.001) {
        try {
          video.playbackRate = desiredRate;
        } catch {
          // Some unusual rates are not supported; keep the player usable.
        }
      }

      if (Math.abs(video.defaultPlaybackRate - desiredRate) > 0.001) {
        try {
          video.defaultPlaybackRate = desiredRate;
        } catch {
          // Ignore.
        }
      }
    }

    function handleRateChange(video) {
      if (!enabled || desiredRate === null) return;
      if (Math.abs(video.playbackRate - desiredRate) <= 0.001) return;

      const time = now();
      if (time - lastRateKick < 1000) return;
      lastRateKick = time;
      apply(video);
    }

    function attach(video) {
      if (!video || watchedVideos.has(video)) return;
      watchedVideos.add(video);

      for (const eventName of MEDIA_EVENTS) {
        video.addEventListener(eventName, () => apply(video), { passive: true });
      }

      video.addEventListener('ratechange', () => handleRateChange(video), { passive: true });
    }

    function setEnabled(value) {
      enabled = Boolean(value);
      if (!enabled) return enabled;

      const video = getVideo();
      if (video) {
        attach(video);
        apply(video);
      }

      return enabled;
    }

    function isEnabled() {
      return enabled;
    }

    function setRate(rate) {
      desiredRate = clampRate(rate);

      const video = getVideo();
      if (video) {
        attach(video);
        apply(video);
      }

      if (typeof onRateChange === 'function') onRateChange(desiredRate);
      return desiredRate;
    }

    function getRate() {
      return desiredRate;
    }

    function reset() {
      return setRate(1);
    }

    function scan() {
      const video = getVideo();
      if (!video) return null;

      attach(video);
      if (desiredRate !== null) apply(video);
      return video;
    }

    return { attach, apply, getRate, isEnabled, reset, scan, setEnabled, setRate };
  }

  return { createPlayer, MEDIA_EVENTS };
}


'use strict';

// Opt-in Netflix household-check helper.
//
// Ported from lkmvip's MIT-licensed `netflix_skip_household.js` (v2): patch
// fetch/XHR in the page's main world, intercept Netflix GraphQL responses
// that carry the household interstitial payloads, and replace them with `{}`
// so the "looking for your household?" modal never reaches the player.
// Response patching (rather than request blocking) keeps the player UI and
// its controls working. Everything passes through untouched unless enabled.

function createHouseholdModule() {
  const HOUSEHOLD_FIELDS = Object.freeze(['clcsInterstitialLolomo', 'clcsInterstitialPlaybackV2']);
  const patchedPrototypes = new WeakSet();

  function isNetflixGraphQL(input) {
    let raw = null;

    if (typeof input === 'string') {
      raw = input;
    } else if (input && typeof input === 'object' && typeof input.url === 'string') {
      raw = input.url;
    }

    if (!raw) return false;

    let url = null;
    try {
      url = new URL(raw);
    } catch {
      return false;
    }

    if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
    if (url.pathname !== '/graphql') return false;

    const host = String(url.hostname || '').toLowerCase();
    return host === 'netflix.com' || host.endsWith('.netflix.com');
  }

  function hasHouseholdData(data) {
    if (!data || typeof data !== 'object') return false;
    return HOUSEHOLD_FIELDS.some((field) =>
      Object.prototype.hasOwnProperty.call(data, field),
    );
  }

  function transformHouseholdPayload(payload) {
    if (Array.isArray(payload)) {
      let changed = false;
      const value = payload.map((item) => {
        const result = transformHouseholdPayload(item);
        if (result.changed) changed = true;
        return result.value;
      });
      return { changed, value };
    }

    if (payload && typeof payload === 'object' && hasHouseholdData(payload.data)) {
      return { changed: true, value: {} };
    }

    return { changed: false, value: payload };
  }

  function cleanHeaders(headers) {
    const cleaned = new Headers(headers);
    for (const name of ['content-length', 'content-encoding', 'etag', 'if-none-match']) {
      cleaned.delete(name);
    }
    return cleaned;
  }

  function decoratePatchedResponse(patched, original) {
    try {
      Object.defineProperty(patched, 'url', { value: original.url });
      Object.defineProperty(patched, 'redirected', { value: original.redirected });
      Object.defineProperty(patched, 'type', { value: original.type });
    } catch {
      // Decoration is best-effort; the body is what matters.
    }
    return patched;
  }

  const HOUSEHOLD_MIRROR_KEY = 'speed-keys:household';

  // Read the opt-in flag from the page-side hooks. The dataset is set by the
  // content script once settings load; the localStorage mirror is written on
  // the previous page too, so the very first Netflix GraphQL request of a new
  // page can already see the preference.
  function readHouseholdFlag({ doc, storage } = {}) {
    try {
      if (doc?.documentElement?.dataset?.speedKeysHousehold === 'on') return true;
    } catch {
      // Fall through to storage.
    }

    try {
      return storage?.getItem?.(HOUSEHOLD_MIRROR_KEY) === '1';
    } catch {
      return false;
    }
  }

  function install({ win, doc, isEnabled } = {}) {
    void doc;

    const target = win || globalThis;
    const enabled = typeof isEnabled === 'function' ? isEnabled : () => false;

    if (target.__speedKeysHousehold) {
      return { installed: false, fetch: false, xhr: false };
    }
    target.__speedKeysHousehold = true;

    let fetchPatched = false;
    let xhrPatched = false;

    if (typeof target.fetch === 'function') {
      const originalFetch = target.fetch;

      target.fetch = function patchedFetch(input, init) {
        const promise = originalFetch.call(this, input, init);

        try {
          if (!enabled() || !isNetflixGraphQL(input)) return promise;

          return promise
            .then(async (response) => {
              if (!response || typeof response.ok !== 'boolean' || !response.ok) {
                return response;
              }
              if (typeof response.clone !== 'function') return response;

              const text = await response.clone().text();
              let json = null;
              try {
                json = JSON.parse(text);
              } catch {
                return response;
              }

              const result = transformHouseholdPayload(json);
              if (!result.changed) return response;

              try {
                const patched = new Response(JSON.stringify(result.value), {
                  status: response.status,
                  statusText: response.statusText,
                  headers: cleanHeaders(response.headers),
                });
                return decoratePatchedResponse(patched, response);
              } catch {
                return response;
              }
            })
            .catch(() => promise);
        } catch {
          return promise;
        }
      };

      fetchPatched = true;
    }

    const XHR = target.XMLHttpRequest;
    if (XHR && XHR.prototype && !patchedPrototypes.has(XHR.prototype)) {
      const proto = XHR.prototype;
      patchedPrototypes.add(proto);
      const requestUrls = new WeakMap();

      const originalOpen = proto.open;
      if (typeof originalOpen === 'function') {
        proto.open = function patchedOpen(method, url, ...rest) {
          try {
            requestUrls.set(this, String(url || ''));
          } catch {
            // Tracking the URL is best-effort.
          }
          return originalOpen.call(this, method, url, ...rest);
        };
        xhrPatched = true;
      }

      for (const property of ['responseText', 'response']) {
        const descriptor = Object.getOwnPropertyDescriptor(proto, property);
        if (!descriptor || typeof descriptor.get !== 'function') continue;

        Object.defineProperty(proto, property, {
          configurable: true,
          enumerable: descriptor.enumerable,
          get: function patchedResponseGet() {
            const value = descriptor.get.call(this);

            try {
              if (!enabled()) return value;
              if (this.readyState !== 4) return value;
              if (typeof this.status !== 'number' || this.status < 200 || this.status > 299) {
                return value;
              }
              const responseType = String(this.responseType || '');
              if (responseType && responseType !== 'text' && responseType !== 'json') {
                return value;
              }
              if (!isNetflixGraphQL(requestUrls.get(this) ?? this.responseURL)) return value;

              const isText = typeof value === 'string';
              const json = isText ? JSON.parse(value) : value;
              const result = transformHouseholdPayload(json);
              if (!result.changed) return value;

              return isText ? JSON.stringify(result.value) : result.value;
            } catch {
              return value;
            }
          },
        });
      }
    }

    return { installed: true, fetch: fetchPatched, xhr: xhrPatched };
  }

  return {
    HOUSEHOLD_FIELDS,
    HOUSEHOLD_MIRROR_KEY,
    isNetflixGraphQL,
    transformHouseholdPayload,
    readHouseholdFlag,
    install,
  };
}


'use strict';

// Binge automation: find and click the streaming sites' own skip buttons.
// Scanning is defensive on purpose — it must never click site navigation,
// ads, or unrelated "Skip …" controls, so it matches against a keyword
// table with a deny list, the per-site capability list from sites.js, and
// a visibility check, and clicks at most one highest-priority button per
// scan (intro > recap > credits > next > still-watching).

function createBingeModule() {
  const ACTION_ORDER = Object.freeze(['intro', 'recap', 'credits', 'next', 'stillWatching']);

  const SETTING_BY_KIND = Object.freeze({
    intro: 'skipIntro',
    recap: 'skipRecap',
    credits: 'skipCredits',
    next: 'nextEpisode',
    stillWatching: 'dismissStillWatching',
  });

  // Interactive controls plus narrowly scoped hooks the streaming sites use
  // for their skip buttons. Per-site selectors from sites.js are tried first.
  const DEFAULT_SELECTOR = [
    'button',
    '[role="button"]',
    'a[role="button"]',
    'input[type="button"]',
    'input[type="submit"]',
    '[aria-label*="skip" i]',
    '[aria-label*="episode" i]',
    '[data-uia*="skip" i]',
    '[data-uia*="next-episode" i]',
    '[data-testid*="skip" i]',
    '[data-testid*="next" i]',
    '[id*="skip" i]',
    '[class*="skip" i]',
    '[class*="nextup" i]',
  ].join(', ');

  // Ordered: earlier entries win when several buttons are visible at once.
  // Matching covers the UI languages of the supported services, including the
  // localized French Prime Video / Netflix labels. Word gaps accept spaces,
  // hyphens, underscores, and no separator at all so data hooks such as
  // `skipIntro` and `skip-intro` match too.
  const PATTERNS = Object.freeze({
    intro: Object.freeze([
      /\bskip[\s_-]*(?:the[\s_-]*)?intro\b/i,
      /\bskip[\s_-]*opening\b/i,
      /\bintro\b/i,
      /\bopening\b/i,
      /\bpasser[\s_-]*(?:l['’]|la[\s_-]+|le[\s_-]+)?intro\b/i,
      /\bsaltar[\s_-]*(?:la[\s_-]+|el[\s_-]+)?intro\b/i,
      /\bsaltar[\s_-]*(?:la[\s_-]+)?introducci[óo]n\b/i,
      /\bintro[\s_-]*[üu]berspringen\b/i,
      /[üu]berspringen[\s_-]*intro\b/i,
      /\bvorspann[\s_-]*[üu]berspringen\b/i,
      /\bpular[\s_-]*(?:a[\s_-]+)?(?:intro|introdu[çc][ãa]o)\b/i,
      /\bsalta[\s_-]*(?:l['’])?intro\b/i,
      /イントロ.*スキップ/,
      /スキップ.*イントロ/,
      /인트로.*건너뛰기/,
      /跳过.*(?:片头|开场)/,
    ]),
    recap: Object.freeze([
      /\bskip[\s_-]*recap\b/i,
      /\bskip[\s_-]*summary\b/i,
      /\bskip[\s_-]*(?:the[\s_-]+)?previously\b/i,
      /\brecap\b/i,
      /\bpasser[\s_-]*(?:le[\s_-]+)?r[ée]sum[ée]/i,
      /\bpasser[\s_-]*(?:le[\s_-]+)?r[ée]capitulatif\b/i,
      /\bsaltar[\s_-]*(?:el[\s_-]+|la[\s_-]+)?resumen\b/i,
      /\bsaltar[\s_-]*(?:el[\s_-]+)?recapitulaci[óo]n\b/i,
      /\bzusammenfassung[\s_-]*[üu]berspringen\b/i,
      /\br[üu]ckblick[\s_-]*[üu]berspringen\b/i,
      /\bpular[\s_-]*(?:o[\s_-]+|a[\s_-]+)?resumo\b/i,
      /\bpular[\s_-]*(?:a[\s_-]+)?recapitula[çc][ãa]o\b/i,
      /\bsalta[\s_-]*(?:il[\s_-]+|lo[\s_-]+)?riepilogo\b/i,
      /\bsalta[\s_-]*(?:il[\s_-]+)?riassunto\b/i,
      /あらすじ.*スキップ/,
      /スキップ.*あらすじ/,
      /요약.*건너뛰기/,
      /跳过.*(?:回顾|前情提要)/,
    ]),
    credits: Object.freeze([
      /\bskip[\s_-]*credits?\b/i,
      /\bskip[\s_-]*(?:outro|ending)\b/i,
      /\bskip[\s_-]*intro[\s_-]*&?[\s_-]*credits?\b/i,
      /\bpasser[\s_-]*(?:les[\s_-]+)?cr[ée]dits\b/i,
      /\bpasser[\s_-]*(?:le[\s_-]+)?g[ée]n[ée]rique[\s_-]*de[\s_-]*fin\b/i,
      /\bpasser[\s_-]*(?:la[\s_-]+)?fin\b/i,
      /\bsaltar[\s_-]*(?:los[\s_-]+|las[\s_-]+)?cr[ée]ditos\b/i,
      /\bsaltar[\s_-]*(?:el[\s_-]+)?final\b/i,
      /\babspann[\s_-]*[üu]berspringen\b/i,
      /\bcredits[\s_-]*[üu]berspringen\b/i,
      /\bpular[\s_-]*(?:os[\s_-]+|as[\s_-]+)?cr[ée]ditos\b/i,
      /\bsalta[\s_-]*(?:i[\s_-]+)?titoli[\s_-]*di[\s_-]*coda\b/i,
      /\bsalta[\s_-]*(?:i[\s_-]+)?crediti\b/i,
      /クレジット.*スキップ/,
      /エンディング.*スキップ/,
      /크레딧.*건너뛰기/,
      /跳过.*(?:片尾|演职员表)/,
    ]),
    next: Object.freeze([
      /\bnext[\s_-]*episode\b/i,
      /\bnext[\s_-]*ep\b/i,
      /\bautoplay[\s_-]*next\b/i,
      /\bup[\s_-]*next\b/i,
      /[ée]pisode[\s_-]*suivant\b/i,
      /\bprochain[\s_-]*[ée]pisode\b/i,
      /\bsiguiente[\s_-]*episodio\b/i,
      /\bpr[óo]ximo[\s_-]*episodio\b/i,
      /\bn[äa]chste[\s_-]*(?:folge|episode)\b/i,
      /\bpr[óo]ximo[\s_-]*epis[óo]dio\b/i,
      /\bepis[óo]dio[\s_-]*seguinte\b/i,
      /\bepisodio[\s_-]*successivo\b/i,
      /\bprossimo[\s_-]*episodio\b/i,
      /次の(?:エピソード|話)/,
      /다음[\s_-]*(?:에피소드|화)/,
      /下一[集话]/,
    ]),
    stillWatching: Object.freeze([
      /\bstill[\s_-]*watching\b/i,
      /\bcontinue[\s_-]*watching\b/i,
      /\bkeep[\s_-]*watching\b/i,
      /\bare[\s_-]*you[\s_-]*(?:still|there)\b/i,
      /\btoujours[\s_-]*(?:l[àa]|en[\s_-]*lecture)/i,
      /\bcontinuer[\s_-]*[àa][\s_-]*regarder\b/i,
      /\bvous[\s_-]*[êe]tes[\s_-]*toujours[\s_-]*l[àa]/i,
      /\bsigues[\s_-]*ah[íi]/i,
      /\bseguir[\s_-]*viendo\b/i,
      /\bcontinuar[\s_-]*viendo\b/i,
      /\bbist[\s_-]*du[\s_-]*noch[\s_-]*da\b/i,
      /\bweiterschauen\b/i,
      /\bauch[\s_-]*noch[\s_-]*da\b/i,
      /\bainda[\s_-]*est[áa][\s_-]*assistindo\b/i,
      /\bcontinuar[\s_-]*(?:assistindo|a[\s_-]*assistir)\b/i,
      /\bsei[\s_-]*ancora[\s_-]*l[ìi]/i,
      /\bcontinua[\s_-]*a[\s_-]*guardare\b/i,
      /まだ.*(?:視聴|見).*ますか/,
      /視聴.*続ける/,
      /아직.*(?:보고|시청).*있나요/,
      /계속.*(?:시청|보기)/,
      /还在.*观看/,
      /继续.*观看/,
    ]),
  });

  // Buttons that must never be clicked even when they textually match.
  const DENY_PATTERNS = Object.freeze([
    /\bskip[\s_-]*navigation\b/i,
    /\bskip[\s_-]*to[\s_-]*(?:main[\s_-]*)?content\b/i,
    /\bskip[\s_-]*ad(?:vertisement)?s?\b/i,
    /\bskip[\s_-]*link\b/i,
    /\bskip[\s_-]*sign[\s_-]*in\b/i,
    /\bskip[\s_-]*login\b/i,
    /\bskip[\s_-]*survey\b/i,
    /\bpasser[\s_-]*la[\s_-]*navigation\b/i,
    /\baller[\s_-]*au[\s_-]*contenu\b/i,
    /\bsaltar[\s_-]*(?:la[\s_-]*)?navegaci[óo]n\b/i,
    /\bsaltar[\s_-]*al[\s_-]*contenido\b/i,
    /\bzum[\s_-]*inhalt[\s_-]*springen\b/i,
    /\bpular[\s_-]*(?:para[\s_-]*)?o[\s_-]*conte[úu]do\b/i,
    /\bvai[\s_-]*al[\s_-]*contenuto\b/i,
    /\bskip[\s_-]*(?:l['’])?annonce\b/i,
    /\bpasser[\s_-]*la[\s_-]*publicit[ée]\b/i,
    /\bsaltar[\s_-]*(?:el[\s_-]*)?anuncio\b/i,
    /\banzeige[\s_-]*[üu]berspringen\b/i,
    /\bpular[\s_-]*(?:o[\s_-]*)?an[úu]ncio\b/i,
    /広告.*スキップ/,
    /コンテンツへスキップ/,
    /광고.*건너뛰기/,
    /본문으로.*건너뛰기/,
    /跳过.*广告/,
    /跳至.*主要内容/,
  ]);

  const MANUAL_KINDS = Object.freeze(['intro', 'recap']);

  function isVisible(element, win) {
    if (!element) return false;

    try {
      const rect = element.getBoundingClientRect?.();
      if (!rect || rect.width <= 0 || rect.height <= 0) return false;
    } catch {
      return false;
    }

    if (typeof win?.getComputedStyle === 'function') {
      try {
        const style = win.getComputedStyle(element);
        if (!style) return true;
        if (style.display === 'none' || style.visibility === 'hidden') return false;
        // Skip controls often fade in; a control at opacity 0 is not clickable
        // yet and clicking it would burn the one-shot WeakSet entry too early.
        if (style.opacity !== undefined && Number(style.opacity) === 0) return false;
      } catch {
        // Keep going; the rect check already passed.
      }
    }

    return true;
  }

  function elementText(element) {
    const parts = [
      typeof element.textContent === 'string' ? element.textContent : '',
      element.getAttribute?.('aria-label') || '',
      element.getAttribute?.('title') || '',
      element.getAttribute?.('data-uia') || '',
      element.getAttribute?.('data-testid') || '',
      element.getAttribute?.('id') || '',
      element.getAttribute?.('class') || '',
    ];
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  function collectCandidates(doc, site) {
    const candidates = [];
    const seen = new Set();
    const selectors = [site?.skipSelector, DEFAULT_SELECTOR].filter(
      (selector) => typeof selector === 'string' && selector.trim() !== '',
    );

    for (const selector of selectors) {
      let found;
      try {
        found = doc.querySelectorAll(selector);
      } catch {
        continue;
      }

      for (const element of found) {
        if (!element || seen.has(element)) continue;
        seen.add(element);
        candidates.push(element);
      }
    }

    return candidates;
  }

  function isDenied(text) {
    return DENY_PATTERNS.some((pattern) => pattern.test(text));
  }

  function isClickable(element, win) {
    return element.disabled !== true && element.getAttribute?.('aria-disabled') !== 'true'
      && isVisible(element, win);
  }

  function isNetflixNext(element, text) {
    return element.getAttribute?.('data-uia') === 'control-button-next'
      || PATTERNS.next.some((pattern) => pattern.test(text));
  }

  function isWatchCredits(element) {
    const label = element.getAttribute?.('aria-label') || element.textContent || '';
    return /^watch\s+credits$/i.test(label.trim());
  }

  function findNetflixPostPlay(candidates, win) {
    const watchCredits = candidates.filter((element) => isWatchCredits(element) && isClickable(element, win));
    if (!watchCredits.length) return [];

    return candidates.filter((element) => {
      if (watchCredits.includes(element) || !isNetflixNext(element, elementText(element))) return false;
      const group = element.parentElement;
      return [group, group?.parentElement].some((container) =>
        container && container.tagName !== 'BODY' && container.tagName !== 'HTML'
        && watchCredits.some((credits) => container.contains(credits)));
    });
  }

  function findAction({ doc, site, kinds, clicked, win, requirePostPlay = false } = {}) {
    if (!doc || typeof doc.querySelectorAll !== 'function' || !site) return null;

    const allowed = new Set(Array.isArray(site.binge) ? site.binge : []);
    const wanted = (Array.isArray(kinds) ? kinds : []).filter(
      (kind) => allowed.has(kind) && PATTERNS[kind],
    );

    if (!wanted.length) return null;

    const candidates = collectCandidates(doc, site);
    if (!candidates.length) return null;
    const netflixNext = site.id === 'netflix' && wanted.includes('next');
    const postPlay = netflixNext ? findNetflixPostPlay(candidates, win) : [];
    const nextCandidates = postPlay.length || requirePostPlay ? postPlay : candidates;

    for (const kind of wanted) {
      const patterns = PATTERNS[kind];

      for (const element of kind === 'next' ? nextCandidates : candidates) {
        if (clicked?.has?.(element)) continue;
        if (!isClickable(element, win)) continue;
        if (site.id === 'netflix' && isWatchCredits(element)) continue;

        const text = elementText(element);
        if (!text || isDenied(text)) continue;

        // End controls can contain an episode title that matches intro or recap.
        const nextControl = site.id === 'netflix'
          ? isNetflixNext(element, text)
          : PATTERNS.next.some((pattern) => pattern.test(text));
        const creditsControl = allowed.has('credits') && PATTERNS.credits.some((pattern) => pattern.test(text));
        const endAction = nextControl ? 'next' : creditsControl ? 'credits' : null;
        if (endAction ? kind === endAction : patterns.some((pattern) => pattern.test(text))) {
          return {
            kind,
            element,
            label: (element.textContent || text).replace(/\s+/g, ' ').trim().slice(0, 40),
          };
        }
      }
    }

    return null;
  }

  function createBinge({ site, doc, win, getSettings, getVideo, onClicked } = {}) {
    const clicked = new WeakSet();

    function isAvailable(kind) {
      return Array.isArray(site?.binge) && site.binge.includes(kind);
    }

    function availableKinds() {
      return ACTION_ORDER.filter((kind) => isAvailable(kind));
    }

    function automaticKinds() {
      const settings = getSettings?.()?.binge ?? {};
      return availableKinds().filter((kind) => settings[SETTING_BY_KIND[kind]] === true);
    }

    function findAvailableAction(kinds, automatic) {
      let requirePostPlay = false;
      if (automatic && (kinds.includes('next') || kinds.includes('credits'))) {
        if (getVideo?.()?.ended !== true) {
          kinds = kinds.filter((kind) => kind !== 'next' && kind !== 'credits');
        }
      } else if (!automatic && site.id === 'netflix' && kinds.includes('next')) {
        const { duration, currentTime } = getVideo?.() ?? {};
        const nearEnd = Number.isFinite(duration) && duration > 0
          && Number.isFinite(currentTime) && currentTime >= duration * 0.9
          && duration - currentTime <= 120;
        requirePostPlay = !nearEnd;
      }
      return findAction({ doc, site, kinds, clicked, win, requirePostPlay });
    }

    function scan({ manual = false, kinds: explicitKinds } = {}) {
      if (!site || !doc) return null;

      const explicit = Array.isArray(explicitKinds) && explicitKinds.length > 0;
      const automatic = !explicit && !manual;
      let kinds;
      if (explicit) {
        kinds = explicitKinds;
      } else if (manual) {
        kinds = MANUAL_KINDS;
      } else {
        kinds = automaticKinds();
      }

      const action = findAvailableAction(kinds, automatic);
      if (!action) return null;

      clicked.add(action.element);

      try {
        action.element.click();
      } catch {
        return null;
      }

      try {
        onClicked?.(action);
      } catch {
        // Listener errors must not break scanning.
      }

      return { kind: action.kind, label: action.label };
    }

    // Reports the currently visible skip action without clicking it. The popup
    // uses this to label its one-tap action; the tick loop uses it opportunistically.
    function peek({ kinds: explicitKinds, automatic = false } = {}) {
      if (!site || !doc) return null;

      const kinds = automatic
        ? automaticKinds()
        : Array.isArray(explicitKinds) && explicitKinds.length ? explicitKinds : availableKinds();

      const action = findAvailableAction(kinds, automatic);
      if (!action) return null;
      return { kind: action.kind, label: action.label };
    }

    return { scan, peek, isAvailable, availableKinds };
  }

  return { ACTION_ORDER, SETTING_BY_KIND, findAction, createBinge };
}


'use strict';

// Player mouse extras: wheel-over-player volume and double-click fullscreen.
// Listeners scope events to the video player and respect the site master
// switch. Netflix and YouTube handle their own fullscreen gesture.

function createInteractionsModule() {
  const VOLUME_STEP = 0.05;

  function clampVolume(value) {
    if (!Number.isFinite(value)) return 0;
    return Math.min(1, Math.max(0, value));
  }

  function eventInsideElement(event, element) {
    if (!element) return false;

    if (element.contains?.(event.target)) return true;
    if (event.target === element) return true;

    const rect = element.getBoundingClientRect?.();
    if (!rect) return false;

    const { clientX, clientY } = event;
    if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return false;

    return (
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    );
  }

  function createInteractions({
    doc,
    win,
    site,
    getVideo,
    isEnabled,
    getSettings,
    onVolumeChange,
  } = {}) {
    if (!doc) return { attach: () => {}, detach: () => {} };

    const containerSelector = site?.playerContainer;
    const capabilities = site?.interactions ?? {};

    function wheelEnabled() {
      return capabilities.wheelVolume === true && getSettings?.()?.interactions?.wheelVolume === true;
    }

    function fullscreenEnabled() {
      return (
        capabilities.doubleClickFullscreen === true &&
        getSettings?.()?.interactions?.doubleClickFullscreen === true
      );
    }

    function findContainer(video) {
      if (!containerSelector) return null;
      try {
        const container = video.closest?.(containerSelector) ?? doc.querySelector?.(containerSelector);
        return container?.contains(video) ? container : null;
      } catch {
        return null;
      }
    }

    function handleWheel(event) {
      try {
        if (!isEnabled?.()) return;
        if (!wheelEnabled()) return;
        if (event.defaultPrevented) return;

        const video = getVideo?.();
        if (!video) return;

        const container = findContainer(video);
        const inside = eventInsideElement(event, container ?? video);
        if (!inside) return;

        const direction = event.deltaY < 0 ? 1 : event.deltaY > 0 ? -1 : 0;
        if (direction === 0) return;

        const next = clampVolume(video.volume + direction * VOLUME_STEP);
        if (next === video.volume) return;

        event.preventDefault();

        try {
          video.volume = next;
        } catch {
          return;
        }

        try {
          onVolumeChange?.(next);
        } catch {
          // Feedback is best-effort.
        }
      } catch {
        // Never break the page's own wheel handling.
      }
    }

    function coversVideo(control, video) {
      const bounds = control.getBoundingClientRect?.();
      const image = video.getBoundingClientRect?.();
      if (!bounds || !image || image.width <= 0 || image.height <= 0) return false;
      const width = Math.min(bounds.right, image.right) - Math.max(bounds.left, image.left);
      const height = Math.min(bounds.bottom, image.bottom) - Math.max(bounds.top, image.top);
      return width >= image.width * 0.9 && height >= image.height * 0.9;
    }

    function handleDblClick(event) {
      try {
        if (!isEnabled?.()) return;
        if (!fullscreenEnabled()) return;
        if (event.defaultPrevented || event.button > 0) return;

        const video = getVideo?.();
        if (!video) return;

        const player = findContainer(video) ?? video;
        const active = doc.fullscreenElement || doc.webkitFullscreenElement;
        if (active && active !== video && !active.contains?.(video) && !player.contains?.(active)) return;
        if (!eventInsideElement(event, player)) return;

        const target = event.composedPath?.()[0] ?? event.target;
        // Some players make the whole click surface a button. Keep smaller controls clickable.
        const control = target?.closest?.(
          'button, a, input, select, textarea, [role="button"], [role="link"], [contenteditable="true"]',
        );
        if (control && !coversVideo(control, video)) return;

        const owner = active ? doc : player;
        const toggle = active
          ? doc.exitFullscreen ?? doc.webkitExitFullscreen
          : player.requestFullscreen ?? player.webkitRequestFullscreen;
        if (typeof toggle !== 'function') return;

        event.preventDefault();
        if (event.stopImmediatePropagation) event.stopImmediatePropagation();
        else event.stopPropagation?.();
        Promise.resolve(toggle.call(owner)).catch(() => {});
      } catch {
        // Never break the page's own click handling.
      }
    }

    let attached = false;

    function attach() {
      if (attached) return;
      attached = true;

      if (capabilities.wheelVolume === true) {
        doc.addEventListener('wheel', handleWheel, { passive: false });
      }
      if (capabilities.doubleClickFullscreen === true) {
        doc.addEventListener('dblclick', handleDblClick, { capture: true });
      }
    }

    function detach() {
      if (!attached) return;
      attached = false;

      doc.removeEventListener('wheel', handleWheel, { passive: false });
      doc.removeEventListener('dblclick', handleDblClick, { capture: true });
    }

    return { attach, detach };
  }

  return { createInteractions, VOLUME_STEP };
}


'use strict';

// Cross-origin player bridge. Crunchyroll's Vilos player runs on
// static.crunchyroll.com, so the top page cannot touch its <video> directly.
// The player frame publishes compact state snapshots to its parent and accepts
// a small, fixed command vocabulary; the parent validates the frame before
// trusting anything it sends.

function createFrameBridgeModule() {
  const CHANNEL = 'bingekit:player';

  function createHostBridge({
    win,
    isTrustedFrame,
    now = () => Date.now(),
    staleAfter = 2500,
    timeout = 1500,
  } = {}) {
    let started = false;
    let player = null;
    let pending = new Map();
    let nextId = 1;

    function isStale() {
      return !player || now() - player.at > staleAfter;
    }

    function handleState(event) {
      if (typeof isTrustedFrame === 'function' && !isTrustedFrame(event)) return;
      player = {
        source: event.source,
        origin: event.origin || '*',
        state: event.data.state ?? null,
        at: now(),
      };
    }

    function handleResponse(message) {
      const entry = pending.get(message.id);
      if (!entry) return;
      pending.delete(message.id);
      entry.resolve({
        ok: message.ok === true,
        result: message.result,
        error: typeof message.error === 'string' ? message.error : '',
      });
    }

    function onMessage(event) {
      const data = event?.data;
      if (!data || data.channel !== CHANNEL) return;

      if (data.type === 'state') {
        handleState(event);
      } else if (data.type === 'response') {
        handleResponse(data);
      }
    }

    function start() {
      if (started) return;
      started = true;
      win?.addEventListener?.('message', onMessage);
    }

    function stop() {
      if (!started) return;
      started = false;
      win?.removeEventListener?.('message', onMessage);
      for (const entry of pending.values()) {
        entry.resolve({ ok: false, result: null, error: 'stopped' });
      }
      pending = new Map();
    }

    function hasPlayer() {
      return !isStale();
    }

    function getState() {
      return isStale() ? null : player.state;
    }

    function send(command, payload) {
      if (isStale() || !player?.source) return null;

      const id = nextId;
      nextId += 1;
      const target = player;

      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          resolve({ ok: false, result: null, error: 'timeout' });
        }, timeout);

        pending.set(id, {
          resolve: (response) => {
            clearTimeout(timer);
            resolve(response);
          },
        });

        try {
          target.source.postMessage(
            { channel: CHANNEL, type: 'command', id, command, payload },
            target.origin || '*',
          );
        } catch {
          clearTimeout(timer);
          pending.delete(id);
          resolve({ ok: false, result: null, error: 'post failed' });
        }
      });
    }

    return { start, stop, hasPlayer, getState, send };
  }

  function createPlayerBridge({ win, getState, runCommand, now = () => Date.now() } = {}) {
    let started = false;

    function publish() {
      const state = typeof getState === 'function' ? getState() : null;
      const parent = win?.parent;
      if (!parent || parent === win) return;
      try {
        parent.postMessage({ channel: CHANNEL, type: 'state', state, at: now() }, '*');
      } catch {
        // Posting is best-effort; the next tick retries.
      }
    }

    function onMessage(event) {
      const data = event?.data;
      if (!data || data.channel !== CHANNEL || data.type !== 'command') return;

      let ok = true;
      let result = null;
      let error = '';
      try {
        result = typeof runCommand === 'function' ? runCommand(data.command, data.payload) : null;
      } catch (cause) {
        ok = false;
        error = String(cause?.message || cause || 'command failed');
      }

      const target = event.source || win?.parent;
      try {
        target?.postMessage?.(
          { channel: CHANNEL, type: 'response', id: data.id, ok, result, error },
          event.origin || '*',
        );
      } catch {
        // The host will time out and fall back to its own controls.
      }

      if (ok) publish();
    }

    function start() {
      if (started) return;
      started = true;
      win?.addEventListener?.('message', onMessage);
    }

    function stop() {
      if (!started) return;
      started = false;
      win?.removeEventListener?.('message', onMessage);
    }

    return { start, stop, publish };
  }

  return { CHANNEL, createHostBridge, createPlayerBridge };
}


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


'use strict';

function createStylesModule() {
  const VOLUME_CSS = `
    .volume {
      position: fixed;
      z-index: 2147483647;
      top: clamp(20px, 7vh, 64px);
      inset-inline: 0;
      margin-inline: auto;
      width: min(184px, calc(100% - 32px));
      box-sizing: border-box;
      padding: 11px 14px 12px;
      border: 1px solid #ffffff33;
      border-radius: 14px;
      color: #fff;
      background: #10191cf5;
      box-shadow: 0 4px 18px #0005;
      font: 600 13px / 1.4 system-ui, sans-serif;
      font-variant-numeric: tabular-nums;
      text-align: center;
    }

    .track {
      display: block;
      height: 5px;
      margin-top: 7px;
      border-radius: 999px;
      background: linear-gradient(to right,
        var(--sk-accent, #ffcf76) var(--level, 0%), #697477 var(--level, 0%));
    }
  `;

  const DOCK_CSS = `
    *, *::before, *::after { box-sizing: border-box; }

    .sk-root {
      --sk-accent: #e50914;
      --sk-surface: #10191c;
      --sk-surface-raised: rgba(255, 255, 255, 0.055);
      --sk-line: rgba(255, 255, 255, 0.13);
      --sk-text: #ffffff;
      --sk-muted: #b0c1c4;
      --sk-radius: 16px;
      color: var(--sk-text);
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 13px;
      line-height: 1.35;
      text-align: left;
      direction: ltr;
      -webkit-font-smoothing: antialiased;
    }

    .sk-pill,
    .sk-panel {
      background: var(--sk-surface);
      border: 1px solid var(--sk-line);
      box-shadow: 0 12px 40px rgba(0, 0, 0, 0.46), 0 1px 0 rgba(255, 255, 255, 0.05) inset;
      -webkit-backdrop-filter: blur(14px);
      backdrop-filter: blur(14px);
    }

    .sk-pill {
      display: flex;
      align-items: center;
      gap: 4px;
      width: max-content;
      padding: 5px 9px 5px 22px;
      border-radius: 999px;
      position: relative;
    }

    .sk-pill::before {
      content: "";
      position: absolute;
      left: 9px;
      top: 50%;
      width: 7px;
      height: 7px;
      margin-top: -3.5px;
      border-radius: 50%;
      background: var(--sk-accent);
      box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.08);
    }

    .sk-grip {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 26px;
      padding: 0;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--sk-muted);
      cursor: grab;
      touch-action: none;
      -webkit-user-select: none;
      user-select: none;
    }

    .sk-grip:hover { color: var(--sk-text); background: var(--sk-surface-raised); }
    .sk-grip:active { cursor: grabbing; }
    .sk-grip:focus-visible,
    .sk-pill-main:focus-visible,
    .sk-icon:focus-visible,
    .sk-preset:focus-visible,
    .sk-action:focus-visible,
    .sk-select:focus-visible,
    .sk-reset-settings:focus-visible,
    .sk-close-settings:focus-visible {
      outline: 2px solid var(--sk-accent);
      outline-offset: 2px;
    }

    .sk-grip svg { display: block; }

    .sk-pill-main {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-height: 26px;
      padding: 0 4px 0 2px;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }

    .sk-pill-rate {
      font-size: 13px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.01em;
    }



    .sk-chevron {
      color: var(--sk-muted);
      font-size: 10px;
      transition: transform 140ms ease;
    }

    .sk-root[data-collapsed="false"] .sk-chevron { transform: rotate(180deg); }

    .sk-panel {
      width: min(324px, calc(100vw - 32px));
      max-height: calc(100vh - 96px);
      max-height: calc(100dvh - 126px);
      scrollbar-width: thin;
      scrollbar-color: #506568 transparent;
      color-scheme: dark;
      margin-top: 8px;
      padding: 13px 14px 12px;
      border-radius: var(--sk-radius);
      overflow-y: auto;
    }

    .sk-root[data-pill-only="true"] .sk-panel,
    .sk-panel[hidden],
    .sk-pill[hidden],
    .sk-icon[hidden],
    .sk-settings[hidden] { display: none; }

    .sk-root[data-video="false"] :is(.sk-speed-card, .sk-footer) {
      display: none;
    }

    .sk-header {
      display: flex;
      align-items: center;
      gap: 7px;
      min-height: 26px;
    }

    .sk-title {
      font-size: 15px;
      font-weight: 700;
      letter-spacing: -0.02em;
      white-space: nowrap;
    }

    .sk-site {
      margin-left: 6px;
      color: var(--sk-muted);
      font-size: 11px;
      font-weight: 500;
    }

    .sk-site::before {
      content: "";
      display: inline-block;
      width: 7px;
      height: 7px;
      margin-right: 5px;
      background: var(--sk-accent);
      border-radius: 2px;
    }

    .sk-icon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      padding: 0;
      border: 0;
      border-radius: 8px;
      background: transparent;
      color: var(--sk-muted);
      font: inherit;
      font-size: 15px;
      line-height: 1;
      cursor: pointer;
    }

    .sk-icon:hover { color: var(--sk-text); background: var(--sk-surface-raised); }
    .sk-speed-card :focus-visible {
      outline-color: #112225;
    }

    .sk-speed-card {
      --sk-track: color-mix(in srgb, var(--sk-accent) 76%, #10191c);
      --sk-text: #112225;
      --sk-line: #c9d7d0;
      --sk-muted: #475f61;
      --sk-surface-raised: white;
      color: var(--sk-text);
      background: color-mix(in srgb, var(--sk-accent) 6%, #f5f7f9);
      border-radius: 15px;
      padding: 12px;
      margin-top: 10px;
    }

    .sk-readout {
      display: flex;
      flex-direction: column;
      align-items: center;
      min-width: 0;
      gap: 3px;
    }

    .sk-rate {
      font-size: 42px;
      font-weight: 760;
      line-height: 1.05;
      letter-spacing: -0.035em;
      font-variant-numeric: tabular-nums;
    }

    .sk-hint {
      color: var(--sk-muted);
      font-size: 11px;
      max-width: 100%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .sk-root[data-flash-wrap="true"] .sk-hint {
      white-space: normal;
      overflow: visible;
      text-overflow: clip;
      line-height: 1.3;
    }

    .sk-slider {
      --sk-slider-track: 6px;
      --sk-slider-thumb: 18px;
      --sk-slider-progress: 33%;
      display: block;
      width: 100%;
      height: 30px;
      margin: 3px 0 1px;
      padding: 0;
      border: 0;
      border-radius: 999px;
      background: transparent;
      cursor: pointer;
      -webkit-appearance: none;
      appearance: none;
    }

    .sk-slider::-webkit-slider-runnable-track {
      height: var(--sk-slider-track);
      border: 0;
      border-radius: 999px;
      background: linear-gradient(
        to right,
        var(--sk-accent) 0,
        var(--sk-accent) var(--sk-slider-progress),
        #b7cbc5 var(--sk-slider-progress),
        #b7cbc5 100%
      );
    }

    .sk-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      width: var(--sk-slider-thumb);
      height: var(--sk-slider-thumb);
      margin-top: calc((var(--sk-slider-track) - var(--sk-slider-thumb)) / 2);
      border: 3px solid var(--sk-track);
      background: white;
      border-radius: 50%;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
    }

    .sk-slider::-moz-range-track {
      height: var(--sk-slider-track);
      border: 0;
      border-radius: 999px;
      background: #b7cbc5;
    }

    .sk-slider::-moz-range-progress {
      height: var(--sk-slider-track);
      border: 0;
      border-radius: 999px;
      background: var(--sk-accent);
    }

    .sk-slider::-moz-range-thumb {
      width: var(--sk-slider-thumb);
      height: var(--sk-slider-thumb);
      border: 3px solid var(--sk-track);
      background: white;
      border-radius: 50%;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
    }

    .sk-slider:focus-visible {
      outline: 2px solid var(--sk-accent);
      outline-offset: 3px;
    }

    .sk-presets {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 5px;
      margin: 5px 0 0;
    }

    .sk-preset {
      min-height: 33px;
      padding: 3px 0;
      border: 1px solid var(--sk-line);
      border-radius: 7px;
      background: var(--sk-surface-raised);
      color: var(--sk-text);
      font: inherit;
      font-size: 11px;
      font-weight: 650;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
    }

    .sk-preset:hover { background: var(--sk-accent); color: var(--sk-on-accent); }

    .sk-root[data-enabled="false"] .sk-pill-rate,
    .sk-root[data-enabled="false"] .sk-rate {
      color: var(--sk-muted);
    }

    .sk-root[data-enabled="false"] .sk-slider,
    .sk-root[data-enabled="false"] .sk-preset,
    .sk-root[data-enabled="false"] .sk-action {
      opacity: 0.48;
    }

    .sk-preset:disabled,
    .sk-action:disabled,
    .sk-slider:disabled {
      cursor: not-allowed;
    }

    .sk-preset[aria-pressed="true"] {
      border-color: var(--sk-accent);
      background: var(--sk-accent);
      color: var(--sk-on-accent);
    }

    .sk-timeline:not([hidden]) {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 1px solid var(--sk-line);
      margin-top: 10px;
      padding-top: 8px;
      font-size: 12px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .sk-timeline button {
      background: transparent;
      color: inherit;
      border: 1px solid var(--sk-line);
      border-radius: 16px;
      min-height: 30px;
      min-width: 54px;
      cursor: pointer;
      font: inherit;
    }

    .sk-timeline button:hover {
      background: var(--sk-accent);
      color: var(--sk-on-accent);
    }

    .sk-actions {
      display: grid;
      align-items: center;
      grid-template-columns: 40px minmax(0, 1fr) 40px;
      gap: 4px;
    }

    .sk-action {
      height: 40px;
      border: 1px solid var(--sk-line);
      border-radius: 50%;
      background: white;
      color: var(--sk-text);
      font: inherit;
      font-size: 22px;
      cursor: pointer;
    }

    .sk-action:hover { background: var(--sk-accent); color: var(--sk-on-accent); }
    .sk-action--wide {
      height: auto;
      border-radius: 7px;
      font-size: 12px;
      font-weight: 600;
    }
    .sk-settings-toggle {
      margin-left: auto;
      font-family: "Segoe UI Symbol", system-ui, sans-serif;
      font-size: 18px;
      color: color-mix(in srgb, var(--sk-accent) 55%, white);
    }

    .sk-settings-toggle[aria-expanded="true"] {
      width: auto;
      padding-inline: 8px;
      background: color-mix(in srgb, var(--sk-accent) 23%, #172025);
      font-size: 12px;
      font-weight: 600;
    }

    .sk-settings {
      display: grid;
      gap: 8px;
      margin-top: 10px;
      padding-top: 10px;
      border-top: 1px solid var(--sk-line);
    }

    .sk-field {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      min-height: 38px;
      color: #e7f0ea;
      font-size: 12px;
    }

    .sk-field {
      cursor: pointer;
    }

    .sk-field input[type="checkbox"] {
      appearance: none;
      flex: none;
      width: 34px;
      height: 20px;
      margin: 0;
      padding: 3px;
      border-radius: 20px;
      background: #64767b;
      cursor: pointer;
    }

    .sk-field input:checked {
      background: var(--sk-accent);
    }

    .sk-field input::before {
      content: "";
      display: block;
      width: 14px;
      height: 14px;
      border-radius: 50%;
      background: white;
    }

    .sk-field input:checked::before {
      background: var(--sk-on-accent);
      transform: translateX(14px);
    }

    .sk-field input:focus-visible, .sk-group summary:focus-visible {
      outline: 2px solid white;
      outline-offset: 2px;
    }

    @media (forced-colors: active) {
      .sk-field input[type="checkbox"] { appearance: auto; }
      .sk-field input::before { display: none; }
    }

    .sk-select {
      min-width: 76px;
      padding: 4px 6px;
      border: 1px solid var(--sk-line);
      border-radius: 6px;
      background: #1b1e25;
      color: var(--sk-text);
      font: inherit;
      font-size: 11px;
    }

    .sk-settings-actions {
      display: flex;
      gap: 6px;
      margin-top: 2px;
    }

    .sk-reset-settings,
    .sk-close-settings {
      flex: 1;
      min-height: 28px;
      padding: 0 8px;
      border: 1px solid var(--sk-line);
      border-radius: 7px;
      background: var(--sk-surface-raised);
      color: var(--sk-text);
      font: inherit;
      font-size: 11px;
      cursor: pointer;
    }

    .sk-close-settings {
      background: var(--sk-accent);
      color: var(--sk-on-accent);
      font-weight: 700;
      min-height: 34px;
    }

    .sk-reset-settings:hover,
    .sk-close-settings:hover { background: var(--sk-accent); color: var(--sk-on-accent); }

    .sk-footer {
      margin-top: 8px;
      color: var(--sk-muted);
      font-size: 10px;
      text-align: center;
      letter-spacing: 0.01em;
    }

    .sk-live,
    .sk-live-action {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
      border: 0;
    }

    .sk-group {
      padding: 5px 10px;
      border-radius: 10px;
      background: #203036;
    }

    .sk-group summary {
      min-height: 24px;
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--sk-text);
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      list-style: none;
    }

    .sk-group summary::-webkit-details-marker {
      display: none;
    }

    .sk-group summary::before {
      content: '+';
      width: 12px;
      text-align: center;
      color: var(--sk-muted);
    }

    .sk-group[open] summary::before {
      content: '−';
    }

    .sk-group[open] summary {
      margin-bottom: 4px;
    }

    .sk-group-title {
      min-height: 24px;
      display: flex;
      align-items: center;
      color: var(--sk-text);
      font-size: 11px;
      font-weight: 600;
    }

    .sk-group .sk-field {
      margin-left: 18px;
    }

    .sk-group-note {
      margin: 6px 0 0 18px;
      color: var(--sk-muted);
      font-size: 10px;
      line-height: 1.45;
    }

    .sk-household {
      margin-top: 10px;
      padding: 8px 12px 12px;
      border-radius: 12px;
      background: #203036;
    }

    .sk-household .sk-field,
    .sk-household .sk-group-note {
      margin-left: 0;
    }

    .sk-root[data-flash="true"] .sk-pill,
    .sk-root[data-flash="true"] .sk-panel {
      border-color: var(--sk-accent);
    }

    @media (prefers-reduced-motion: no-preference) {
      .sk-pill,
      .sk-panel {
        transition: border-color 160ms ease, box-shadow 160ms ease;
      }

      .sk-panel {
        animation: sk-panel-in 160ms ease-out;
      }

      .sk-root[data-flash="true"] .sk-rate {
        animation: sk-rate-pop 220ms ease-out;
      }
    }

    @keyframes sk-panel-in {
      from { opacity: 0; transform: translateY(-4px) scale(0.992); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    @keyframes sk-rate-pop {
      0% { transform: scale(0.94); }
      60% { transform: scale(1.04); }
      100% { transform: scale(1); }
    }
  `;

  return { DOCK_CSS, VOLUME_CSS };
}


'use strict';

function createDockModule() {
  const BRAND = 'StreamCue';

  function createVolumeIndicator({ doc, win, site }) {
    const host = doc.createElement('div');
    host.style.cssText = 'all: initial; pointer-events: none';
    host.style.setProperty('--sk-accent', site.accent);
    const shadow = host.attachShadow({ mode: 'open' });
    const styles = doc.createElement('style');
    styles.textContent = createStylesModule().VOLUME_CSS;
    const indicator = doc.createElement('div');
    indicator.className = 'volume';
    indicator.setAttribute('role', 'status');
    const label = doc.createElement('span');
    const track = doc.createElement('span');
    track.className = 'track';
    track.setAttribute('aria-hidden', 'true');
    indicator.append(label, track);
    shadow.append(styles, indicator);

    let timeout;
    return (volume) => {
      const fullscreen = doc.fullscreenElement || doc.webkitFullscreenElement;
      const parent = fullscreen && fullscreen.tagName !== 'VIDEO'
        ? fullscreen
        : doc.body || doc.documentElement;
      if (host.parentNode !== parent) parent.append(host);
      const percent = Math.round(volume * 100);
      label.textContent = `Volume ${percent}%`;
      track.style.setProperty('--level', `${percent}%`);
      win.clearTimeout(timeout);
      timeout = win.setTimeout(() => host.remove(), 1200);
    };
  }

  function createDock({
    site,
    settings,
    rate,
    rateModule,
    stepOptions = [0.05, 0.1, 0.25, 0.5],
    clampPosition,
    onChange,
    onStep,
    onSeek,
    onSettingsChange,
    onResetSettings,
    doc = globalThis.document,
    win = globalThis,
  }) {
    const css = createStylesModule().DOCK_CSS;
    const schedule = win.setTimeout ? win.setTimeout.bind(win) : setTimeout;
    const cancel = win.clearTimeout ? win.clearTimeout.bind(win) : clearTimeout;

    let currentSettings = settings;
    let currentRate = rateModule.clampRate(rate);
    let enabled = true;
    let active = false;
    let hasVideo = true;
    let collapsed = Boolean(settings.startCollapsed);
    let flashing = false;
    let flashTimer = 0;
    let speedPreviewTimer = 0;
    let collapseTimer = 0;
    let positionSaveTimer = 0;
    let dragState = null;

    function element(tag, attrs = {}, children = []) {
      const node = doc.createElement(tag);

      for (const [key, value] of Object.entries(attrs)) {
        if (value === undefined || value === null || value === false) continue;

        if (key === 'text') {
          node.textContent = String(value);
          continue;
        }
        if (key === 'className') {
          node.className = value;
          continue;
        }
        if (key === 'dataset') {
          Object.assign(node.dataset, value);
          continue;
        }
        if (key === 'checked' || key === 'value' || key === 'disabled') {
          node[key] = value;
          continue;
        }
        if (key.startsWith('on') && typeof value === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), value);
          continue;
        }

        node.setAttribute(key, value === true ? '' : String(value));
      }

      for (const child of children) {
        if (child) node.append(child);
      }

      return node;
    }

    function createGrip() {
      const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 12 18');
      svg.setAttribute('width', '10');
      svg.setAttribute('height', '16');
      svg.setAttribute('aria-hidden', 'true');

      for (const [cx, cy] of [
        [3, 3],
        [9, 3],
        [3, 9],
        [9, 9],
        [3, 15],
        [9, 15],
      ]) {
        const circle = doc.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', String(cx));
        circle.setAttribute('cy', String(cy));
        circle.setAttribute('r', '1.2');
        circle.setAttribute('fill', 'currentColor');
        svg.append(circle);
      }

      const grip = element(
        'button',
        {
          type: 'button',
          className: 'sk-grip',
          'aria-label': `Move ${BRAND}. Use arrow keys to move.`,
        },
        [svg],
      );

      grip.addEventListener('pointerdown', (event) => beginDrag(event, grip));
      grip.addEventListener('pointermove', (event) => moveDrag(event, grip));
      grip.addEventListener('pointerup', (event) => endDrag(event, grip));
      grip.addEventListener('pointercancel', (event) => endDrag(event, grip));
      grip.addEventListener('lostpointercapture', (event) => endDrag(event, grip));
      grip.addEventListener('keydown', (event) => moveWithKeyboard(event));

      return grip;
    }

    const root = element('div', {
      className: 'sk-root',
      dataset: {
        collapsed: String(collapsed),
        visible: 'false',
        flash: 'false',
        video: 'true',
      },
    });
    root.style.setProperty('--sk-accent', site.accent || '#e50914');
    root.style.setProperty('--sk-on-accent', site.onAccent || '#ffffff');

    const pillRate = element('span', {
      className: 'sk-pill-rate',
      text: rateModule.formatRate(currentRate),
    });

    const chevron = element('span', { className: 'sk-chevron', text: '⌄', 'aria-hidden': 'true' });
    const pillMain = element(
      'button',
      {
        type: 'button',
        className: 'sk-pill-main',
        'aria-expanded': String(!collapsed),
        'aria-controls': 'sk-panel',
      },
      [pillRate, chevron],
    );
    const pillGrip = createGrip();
    const pill = element('div', { className: 'sk-pill' }, [pillGrip, pillMain]);

    const panelRate = element('strong', {
      className: 'sk-rate',
      text: rateModule.formatRate(currentRate),
    });
    const hint = element('span', { className: 'sk-hint', text: 'subtitles in sync' });
    const readout = element('div', { className: 'sk-readout' }, [panelRate, hint]);

    const slider = element('input', {
      type: 'range',
      className: 'sk-slider',
      min: String(rateModule.MIN_RATE),
      max: String(rateModule.MAX_RATE),
      step: '0.05',
      value: String(currentRate),
      'aria-label': 'Playback speed',
    });

    const presetButtons = new Map();
    const presets = element('div', { className: 'sk-presets' });
    for (const preset of rateModule.PRESETS) {
      const button = element('button', {
        type: 'button',
        className: 'sk-preset',
        'aria-pressed': 'false',
        text: rateModule.formatRate(preset),
      });
      button.addEventListener('click', () => {
        onChange(preset);
        updateRate(preset);
        announceRate(preset);
      });
      presetButtons.set(preset, button);
      presets.append(button);
    }

    const minus = element('button', {
      type: 'button',
      className: 'sk-action',
      'aria-label': 'Slow down',
      text: '−',
    });
    minus.addEventListener('click', () => onStep(-1));

    const reset = element('button', {
      type: 'button',
      className: 'sk-action sk-action--wide',
      text: 'Reset',
    });
    reset.addEventListener('click', () => {
      onChange(1);
      updateRate(1);
      announceRate(1);
    });

    const plus = element('button', {
      type: 'button',
      className: 'sk-action',
      'aria-label': 'Speed up',
      text: '+',
    });
    plus.addEventListener('click', () => onStep(1));

    const settingsToggle = element('button', {
      type: 'button',
      className: 'sk-icon sk-settings-toggle',
      'aria-label': `${BRAND} settings`,
      'aria-expanded': 'false',
      'aria-controls': 'sk-settings',
      text: '⚙',
    });

    let remaining = null;
    const timeLeft = element('span', { className: 'sk-time-left' });
    function seekButton(seconds, label) {
      const button = element('button', {
        type: 'button',
        text: seconds < 0 ? '−10s' : '+10s',
        'aria-label': label,
      });
      button.addEventListener('click', () => {
        if (!onSeek(seconds)) announce('Unable to seek');
      });
      return button;
    }

    const timeline = element('div', { className: 'sk-timeline', hidden: true }, [
      seekButton(-10, 'Back 10 seconds'),
      timeLeft,
      seekButton(10, 'Forward 10 seconds'),
    ]);

    function setRemaining(seconds) {
      remaining = seconds;
      const text = rateModule.formatRemaining(seconds, currentRate);
      timeline.hidden = !enabled || !hasVideo || !text;
      if (timeLeft.textContent !== text) timeLeft.textContent = text;
    }

    presets.append(reset);
    const controls = element('div', { className: 'sk-actions' }, [minus, readout, plus]);
    const speedCard = element('div', { className: 'sk-speed-card' }, [
      controls,
      slider,
      presets,
      timeline,
    ]);

    const stepSelect = element('select', {
      className: 'sk-select',
      'aria-label': 'Key step',
    });
    for (const step of stepOptions) {
      stepSelect.append(
        element('option', { value: String(step), text: `${step}×` }),
      );
    }
    stepSelect.value = String(currentSettings.step);
    stepSelect.addEventListener('change', () => {
      onSettingsChange({ step: Number(stepSelect.value) });
    });

    const siteEnabledInput = element('input', {
      type: 'checkbox',
      id: 'sk-site-enabled',
      checked: currentSettings.perSite[site.id] !== false,
    });
    siteEnabledInput.addEventListener('change', () => {
      onSettingsChange({ perSite: { [site.id]: siteEnabledInput.checked } });
    });

    const showDockInput = element('input', {
      type: 'checkbox',
      id: 'sk-show-dock',
      checked: currentSettings.showDock,
    });
    showDockInput.addEventListener('change', () => {
      onSettingsChange({ showDock: showDockInput.checked });
    });

    const startCollapsedInput = element('input', {
      type: 'checkbox',
      id: 'sk-start-collapsed',
      checked: currentSettings.startCollapsed,
    });
    startCollapsedInput.addEventListener('change', () => {
      onSettingsChange({ startCollapsed: startCollapsedInput.checked });
    });

    const resetSettings = element('button', {
      type: 'button',
      className: 'sk-reset-settings',
      text: 'Reset settings',
    });
    resetSettings.addEventListener('click', () => {
      setSettingsOpen(false);
      onResetSettings();
    });

    const BINGE_CHECKBOXES = [
      ['sk-binge-skip-intro', 'skipIntro', 'Skip intro'],
      ['sk-binge-skip-recap', 'skipRecap', 'Skip recap'],
      ['sk-binge-skip-credits', 'skipCredits', 'Skip credits'],
      ['sk-binge-next', 'nextEpisode', 'Next episode'],
      ['sk-binge-still', 'dismissStillWatching', 'Dismiss "still watching"'],
    ];
    const PLAYER_CHECKBOXES = [
      ['sk-wheel-volume', 'wheelVolume', 'Wheel volume'],
      ['sk-dblclick-fullscreen', 'doubleClickFullscreen', 'Double-click fullscreen'],
    ];

    function buildToggleRow(definition, groupSettings, group) {
      const [id, key, label] = definition;
      const input = element('input', {
        type: 'checkbox',
        id,
        checked: groupSettings?.[key] === true,
      });
      input.addEventListener('change', () => {
        onSettingsChange({ [group]: { [key]: input.checked } });
      });
      checkboxInputs.set(id, input);
      return element('label', { className: 'sk-field' }, [
        element('span', { text: label }),
        input,
      ]);
    }

    const checkboxInputs = new Map();

    function buildBingeGroups() {
      const groups = [];
      const bingeCaps = Array.isArray(site.binge) ? site.binge : [];
      const bingeSettings = currentSettings.binge ?? {};

      if (bingeCaps.length) {
        const rows = BINGE_CHECKBOXES.filter(([, key]) => {
          const kind = {
            skipIntro: 'intro',
            skipRecap: 'recap',
            skipCredits: 'credits',
            nextEpisode: 'next',
            dismissStillWatching: 'stillWatching',
          }[key];
          return bingeCaps.includes(kind);
        }).map((definition) => buildToggleRow(definition, bingeSettings, 'binge'));

        if (rows.length) {
          groups.push(
            element('details', { className: 'sk-group' }, [
              element('summary', { text: 'Binge' }),
              ...rows,
            ]),
          );
        }
      }

      if (site.interactions?.wheelVolume === true || site.interactions?.doubleClickFullscreen === true) {
        const rows = PLAYER_CHECKBOXES.filter(([, key]) => site.interactions[key] === true).map(
          (definition) => buildToggleRow(definition, currentSettings.interactions ?? {}, 'interactions'),
        );

        groups.push(
          element('details', { className: 'sk-group' }, [
            element('summary', { text: 'Player' }),
            ...rows,
          ]),
        );
      }

      return groups;
    }

    function buildHouseholdControl() {
      if (site.household !== true) return null;

      const input = element('input', {
        type: 'checkbox',
        id: 'sk-household-bypass',
        checked: currentSettings.householdBypass === true,
      });
      input.addEventListener('change', () => {
        onSettingsChange({ householdBypass: input.checked });
      });
      checkboxInputs.set('sk-household-bypass', input);

      // Kept outside the settings drawer and collapsible groups: on ordinary
      // Netflix pages this is the main reason to open the dock.
      return element('div', { className: 'sk-household' }, [
        element('div', { className: 'sk-group-title', text: 'Netflix household' }),
        element('label', { className: 'sk-field' }, [
          element('span', { text: 'Skip household check' }),
          input,
        ]),
        element('p', {
          className: 'sk-group-note sk-household-note',
          text: 'Unofficial option. Off by default.',
        }),
      ]);
    }

    const householdControl = buildHouseholdControl();

    const closeSettings = element('button', {
      type: 'button',
      className: 'sk-close-settings',
      text: 'Close',
    });

    const playbackFields = element('div', { className: 'sk-fields' }, [
      element('label', { className: 'sk-field' }, [
        element('span', { text: `Enable on ${site.label}` }),
        siteEnabledInput,
      ]),
      element('label', { className: 'sk-field' }, [
        element('span', { text: 'Key step' }),
        stepSelect,
      ]),
      element('label', { className: 'sk-field' }, [
        element('span', { text: 'Show speed dock' }),
        showDockInput,
      ]),
      element('label', { className: 'sk-field' }, [
        element('span', { text: 'Start collapsed' }),
        startCollapsedInput,
      ]),
    ]);

    const settingsPanel = element(
      'div',
      { className: 'sk-settings', id: 'sk-settings', hidden: true },
      [
        playbackFields,
        ...buildBingeGroups(),
        element('div', { className: 'sk-settings-actions' }, [
          resetSettings,
          closeSettings,
        ]),
      ],
    );

    const settingsOpen = () => !settingsPanel.hidden;

    function setSettingsOpen(open, closeDock = false) {
      settingsPanel.hidden = !open;
      settingsToggle.setAttribute('aria-expanded', String(open));
      if (!open) restoreFocus();
      if (closeDock && currentSettings.startCollapsed) collapse();
      panel.scrollTop = 0;
      renderVisibility();
    }

    settingsToggle.addEventListener('click', () => setSettingsOpen(settingsPanel.hidden));
    closeSettings.addEventListener('click', () => setSettingsOpen(false, true));

    const collapseButton = element('button', {
      type: 'button',
      className: 'sk-icon sk-collapse',
      'aria-label': 'Collapse controls',
      text: '⌄',
    });
    collapseButton.addEventListener('click', collapse);

    const siteLabel = element('span', { className: 'sk-site', text: site.label });
    const title = element('div', { className: 'sk-title' }, [
      element('span', { text: BRAND }),
      siteLabel,
    ]);

    const panelGrip = createGrip();
    const header = element('div', { className: 'sk-header' }, [
      panelGrip,
      title,
      settingsToggle,
      collapseButton,
    ]);

    const footer = element('div', {
      className: 'sk-footer',
      text: '+ / − adjust · 0 reset',
    });
    const live = element('div', {
      className: 'sk-live',
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true',
    });
    const liveAction = element('div', {
      className: 'sk-live-action',
      role: 'status',
      'aria-live': 'polite',
      'aria-atomic': 'true',
    });

    const panel = element(
      'section',
      {
        className: 'sk-panel',
        id: 'sk-panel',
        'aria-label': 'Playback speed controls',
        hidden: collapsed,
      },
      [
        header,
        speedCard,
        householdControl,
        settingsPanel,
        footer,
        live,
        liveAction,
      ],
    );

    root.append(pill, panel);
    for (const input of panel.querySelectorAll('input[type="checkbox"]')) {
      input.setAttribute('role', 'switch');
    }

    const host = doc.createElement('div');
    host.id = 'speed-keys-dock';
    host.style.cssText =
      'all: initial; position: fixed; top: 72px; right: 16px; z-index: 2147483647; display: none;';

    const shadow = host.attachShadow({ mode: 'open' });
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      shadow.adoptedStyleSheets = [sheet];
    } catch {
      const style = doc.createElement('style');
      style.textContent = css;
      shadow.append(style);
    }
    shadow.append(root);

    function clampPositionSafe(position) {
      if (typeof clampPosition !== 'function') return position;
      const rect = host.getBoundingClientRect();
      return clampPosition(
        position,
        { width: win.innerWidth, height: win.innerHeight },
        { width: rect.width || host.offsetWidth, height: rect.height || host.offsetHeight },
      );
    }

    function applyPosition(position) {
      if (dragState) return;

      if (position && Number.isFinite(position.x) && Number.isFinite(position.y)) {
        const next = clampPositionSafe(position);
        host.style.right = 'auto';
        host.style.left = `${next.x}px`;
        host.style.top = `${next.y}px`;
        return;
      }

      host.style.left = 'auto';
      host.style.right = '16px';
      host.style.top = '72px';
    }

    function renderVisibility() {
      // On a video page the dock follows the existing show/flash rules. On a
      // page with no video (Netflix browse, settings, errors) the dock is not
      // bingeing anything, so keep the pill reachable — that is where the
      // household switch lives.
      const videoMode = hasVideo;
      const editing = settingsOpen();
      speedCard.hidden = editing;
      footer.hidden = editing;
      settingsToggle.textContent = editing ? 'Back' : '⚙';
      settingsToggle.title = editing ? 'Back to playback speed' : 'Settings';
      const householdReachable = site.household === true;
      const persistent = videoMode
        ? active && (currentSettings.showDock || !enabled)
        : householdReachable;
      const transient = videoMode && active && (flashing || editing || speedPreviewTimer !== 0);
      const visible = persistent || transient;
      root.dataset.pillOnly = String(!persistent && !flashing && !editing && speedPreviewTimer !== 0);

      host.style.display = visible ? 'block' : 'none';
      root.dataset.visible = String(visible);

      // On a video page the household switch lives in the settings drawer; on
      // a page without a video it is promoted so it stays one click away.
      if (householdControl) householdControl.hidden = videoMode && !settingsOpen();

      if (visible) applyPosition(currentSettings.position);
    }

    function renderPillLabel() {
      const stateLabel = !hasVideo
        ? `${BRAND} on ${site.label}`
        : enabled
          ? `Playback speed ${Number(currentRate.toFixed(2))} times`
          : `${BRAND} is off for ${site.label}`;
      pillMain.setAttribute(
        'aria-label',
        `${stateLabel}. ${collapsed ? 'Expand' : 'Collapse'} controls.`,
      );
    }

    function renderCollapsed() {
      panel.hidden = collapsed;
      root.dataset.collapsed = String(collapsed);
      pillMain.setAttribute('aria-expanded', String(!collapsed));
      renderPillLabel();
    }

    function expand() {
      collapsed = false;
      renderCollapsed();
      cancel(collapseTimer);
      applyPosition(currentSettings.position);
    }

    function collapse() {
      collapsed = true;
      renderCollapsed();
      cancel(collapseTimer);
      restoreFocus();
      applyPosition(currentSettings.position);
    }

    function restoreFocus() {
      const active = shadow.activeElement;
      if (!active) return;

      if (settingsPanel.contains(active) && settingsPanel.hidden) {
        settingsToggle.focus();
        return;
      }

      if (panel.contains(active) && panel.hidden) {
        pillMain.focus();
      }
    }

    pillMain.addEventListener('click', () => {
      if (collapsed) expand();
      else collapse();
    });

    function announceRate(value = currentRate) {
      const text = `Playback speed ${Number(value.toFixed(2))} times`;
      live.textContent = '';
      schedule(() => {
        live.textContent = text;
      }, 0);
    }

    function renderRate() {
      pillRate.textContent = !hasVideo
        ? site.label
        : enabled
          ? rateModule.formatRate(currentRate)
          : 'Off';
      panelRate.textContent = !hasVideo
        ? '—'
        : enabled
          ? rateModule.formatRate(currentRate)
          : 'Off';
      slider.setAttribute(
        'aria-valuetext',
        !hasVideo
          ? 'No video on this page'
          : enabled
            ? `${Number(currentRate.toFixed(2))} times speed`
            : `${BRAND} is off`,
      );

      renderPillLabel();
    }

    function updateRate(value) {
      currentRate = rateModule.clampRate(value);
      slider.value = String(currentRate);
      setRemaining(remaining);

      const progress =
        ((currentRate - rateModule.MIN_RATE) / (rateModule.MAX_RATE - rateModule.MIN_RATE)) * 100;
      slider.style.setProperty('--sk-slider-progress', `${progress.toFixed(2)}%`);

      for (const [preset, button] of presetButtons) {
        button.setAttribute(
          'aria-pressed',
          String(Math.abs(preset - currentRate) < 0.001),
        );
      }

      renderRate();
    }

    function renderEnabledState() {
      root.dataset.enabled = String(enabled);

      const rateDisabled = !enabled || !hasVideo;
      for (const button of presetButtons.values()) button.disabled = rateDisabled;
      minus.disabled = rateDisabled;
      reset.disabled = rateDisabled;
      plus.disabled = rateDisabled;
      slider.disabled = rateDisabled;
      siteEnabledInput.checked = enabled;

      hint.textContent = !hasVideo
        ? 'Open a video to change speed.'
        : enabled
          ? 'subtitles in sync'
          : `${BRAND} is off for ${site.label}.`;

      updateRate(currentRate);
    }

    function flashVisual(message) {
      if (!enabled || !active) return;

      flashing = true;
      hint.textContent = message || 'subtitles in sync';
      renderVisibility();

      if (currentSettings.startCollapsed) {
        expand();
        cancel(collapseTimer);
        collapseTimer = schedule(function tryCollapse() {
          if (
            root.matches(':hover') ||
            root.matches(':focus-within') ||
            settingsOpen()
          ) {
            collapseTimer = schedule(tryCollapse, 800);
            return;
          }
          collapse();
        }, 2400);
      } else {
        expand();
      }

      // Long automatic messages (a quality diagnostic, say) wrap instead of
      // being cut to an ellipsis, so the whole line is readable in one shot.
      if (String(message || '').length > 24) root.dataset.flashWrap = 'true';
      else delete root.dataset.flashWrap;

      root.dataset.flash = 'true';
      cancel(flashTimer);
      flashTimer = schedule(() => {
        flashing = false;
        root.dataset.flash = 'false';
        delete root.dataset.flashWrap;
        hint.textContent = 'subtitles in sync';
        renderVisibility();
      }, 2600);
    }

    function flash() {
      if (!enabled || !active) return;
      if (!currentSettings.showDock) {
        cancel(speedPreviewTimer);
        speedPreviewTimer = schedule(() => {
          speedPreviewTimer = 0;
          renderVisibility();
        }, 1200);
        renderVisibility();
      }
      announceRate();
    }

    function notify(message) {
      // Visual flash only — automatic actions stay silent for screen readers.
      flashVisual(message);
    }

    function announce(message) {
      liveAction.textContent = '';
      schedule(() => {
        liveAction.textContent = message;
      }, 0);
    }

    function setEnabled(value) {
      enabled = Boolean(value);
      if (!enabled) {
        cancel(speedPreviewTimer);
        speedPreviewTimer = 0;
        flashing = false;
        root.dataset.flash = 'false';
        cancel(flashTimer);
        cancel(collapseTimer);
      }
      renderEnabledState();
      renderVisibility();
    }

    function setActive(value) {
      active = Boolean(value);
      if (!active) {
        cancel(speedPreviewTimer);
        speedPreviewTimer = 0;
        flashing = false;
        cancel(flashTimer);
        cancel(collapseTimer);
      }
      renderVisibility();
    }

    function setVideo(value) {
      const next = Boolean(value);
      if (next === hasVideo) return;
      const focus = shadow.activeElement;
      const focusInPlayback =
        speedCard.contains(focus) || settingsPanel.contains(focus) || focus === settingsToggle;
      hasVideo = next;
      root.dataset.video = String(hasVideo);
      settingsToggle.hidden = !next;
      panel.setAttribute('aria-label', next ? 'Playback speed controls' : 'Netflix household');
      if (!next) {
        settingsPanel.hidden = true;
        settingsToggle.setAttribute('aria-expanded', 'false');
      }
      renderEnabledState();
      renderVisibility();
      if (!next && focusInPlayback) {
        checkboxInputs.get('sk-household-bypass')?.focus();
      }
    }

    function setSettings(next) {
      const previousStartCollapsed = currentSettings.startCollapsed;
      currentSettings = next;

      stepSelect.value = String(next.step);
      siteEnabledInput.checked = next.perSite[site.id] !== false;
      showDockInput.checked = next.showDock;
      startCollapsedInput.checked = next.startCollapsed;

      for (const [id, key] of [
        ['sk-binge-skip-intro', 'skipIntro'],
        ['sk-binge-skip-recap', 'skipRecap'],
        ['sk-binge-skip-credits', 'skipCredits'],
        ['sk-binge-next', 'nextEpisode'],
        ['sk-binge-still', 'dismissStillWatching'],
      ]) {
        const input = checkboxInputs.get(id);
        if (input) input.checked = next.binge?.[key] === true;
      }

      for (const [id, key] of [
        ['sk-wheel-volume', 'wheelVolume'],
        ['sk-dblclick-fullscreen', 'doubleClickFullscreen'],
      ]) {
        const input = checkboxInputs.get(id);
        if (input) input.checked = next.interactions?.[key] === true;
      }

      const householdInput = checkboxInputs.get('sk-household-bypass');
      if (householdInput) householdInput.checked = next.householdBypass === true;

      if (next.startCollapsed !== previousStartCollapsed && !settingsOpen()) {
        collapsed = next.startCollapsed;
        renderCollapsed();
      }

      renderVisibility();
    }

    function beginDrag(event, grip) {
      if (event.button !== 0) return;

      const control = event.target.closest?.('button, input, select, textarea, a');
      if (control && control !== grip) return;

      const rect = host.getBoundingClientRect();
      dragState = {
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
        pointerId: event.pointerId,
        moved: false,
        last: null,
      };

      try {
        grip.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is a progressive enhancement.
      }
    }

    function moveDrag(event, grip) {
      if (!dragState || dragState.pointerId !== event.pointerId) return;
      if (!grip.hasPointerCapture?.(event.pointerId)) return;

      const next = clampPositionSafe({
        x: event.clientX - dragState.offsetX,
        y: event.clientY - dragState.offsetY,
      });

      host.style.right = 'auto';
      host.style.left = `${next.x}px`;
      host.style.top = `${next.y}px`;
      dragState.last = next;
      dragState.moved = true;
    }

    function endDrag(event, grip) {
      if (!dragState || dragState.pointerId !== event.pointerId) return;

      const state = dragState;
      dragState = null;

      try {
        grip.releasePointerCapture?.(event.pointerId);
      } catch {
        // Ignore.
      }

      if (state.moved && state.last) {
        onSettingsChange({ position: state.last });
        live.textContent = `${BRAND} moved`;
      }
    }

    function queuePositionSave(position) {
      cancel(positionSaveTimer);
      positionSaveTimer = schedule(() => onSettingsChange({ position }), 300);
    }

    function moveWithKeyboard(event) {
      const distance = 15;
      let dx = 0;
      let dy = 0;

      if (event.key === 'ArrowLeft') dx = -distance;
      else if (event.key === 'ArrowRight') dx = distance;
      else if (event.key === 'ArrowUp') dy = -distance;
      else if (event.key === 'ArrowDown') dy = distance;
      else return;

      event.preventDefault();

      const rect = host.getBoundingClientRect();
      const next = clampPositionSafe({ x: rect.left + dx, y: rect.top + dy });

      host.style.right = 'auto';
      host.style.left = `${next.x}px`;
      host.style.top = `${next.y}px`;
      queuePositionSave(next);
      live.textContent = `${BRAND} moved`;
    }

    slider.addEventListener('input', () => {
      const next = Number(slider.value);
      updateRate(next);
      onChange(next);
    });

    root.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;

      if (settingsOpen()) {
        setSettingsOpen(false);
        event.stopPropagation();
        return;
      }

      collapse();
    });

    function mountHost() {
      const fullscreen = doc.fullscreenElement || doc.webkitFullscreenElement;
      const parent =
        fullscreen && fullscreen !== host && fullscreen.tagName !== 'VIDEO'
          ? fullscreen
          : doc.body || doc.documentElement;

      if (!parent) {
        doc.addEventListener('DOMContentLoaded', mountHost, { once: true });
        return;
      }

      if (host.parentNode !== parent) parent.append(host);
    }

    function handleResize() {
      if (host.style.display !== 'none') applyPosition(currentSettings.position);
    }

    mountHost();
    doc.addEventListener('fullscreenchange', mountHost, true);
    doc.addEventListener('webkitfullscreenchange', mountHost, true);
    win.addEventListener('resize', handleResize);

    updateRate(currentRate);
    renderCollapsed();
    renderVisibility();

    return {
      element: host,
      update(value) {
        updateRate(value);
      },
      flash,
      notify,
      announce,
      setSettings,
      setEnabled,
      setActive,
      setVideo,
      setRemaining,
      expand,
      collapse,
      getRate() {
        return currentRate;
      },
      destroy() {
        cancel(speedPreviewTimer);
        cancel(flashTimer);
        cancel(collapseTimer);
        cancel(positionSaveTimer);
        doc.removeEventListener('fullscreenchange', mountHost, true);
        doc.removeEventListener('webkitfullscreenchange', mountHost, true);
        win.removeEventListener('resize', handleResize);
        host.remove();
      },
    };
  }

  return { createDock, createVolumeIndicator };
}


'use strict';

function createVideoHostModule() {
  function isVisibleVideo(video, doc = globalThis.document) {
    if (!video) return false;

    const rect = video.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;

    const view = doc.defaultView || globalThis;
    const style = view.getComputedStyle?.(video);
    return !style || (style.display !== 'none' && style.visibility !== 'hidden');
  }

  function allVideos(doc) {
    const videos = Array.from(doc.querySelectorAll('video'));
    if (videos.some((video) => isVisibleVideo(video, doc))) return videos;

    // A few players keep the video inside an open shadow root.
    for (const element of doc.querySelectorAll('*')) {
      if (!element.shadowRoot) continue;
      videos.push(...element.shadowRoot.querySelectorAll('video'));
    }
    return videos;
  }

  function findLargestVisibleVideo(doc = globalThis.document) {
    const videos = allVideos(doc).filter((video) => isVisibleVideo(video, doc));
    if (videos.length === 0) return null;
    if (videos.length === 1) return videos[0];

    let best = null;
    let bestScore = -Infinity;

    for (const video of videos) {
      const rect = video.getBoundingClientRect();
      const area = Math.max(0, rect.width) * Math.max(0, rect.height);
      const playing = !video.paused && !video.ended ? 1e9 : 0;
      const ready = video.readyState >= 2 ? 1e6 : 0;
      const score = area + playing + ready;

      if (score > bestScore) {
        best = video;
        bestScore = score;
      }
    }

    return best;
  }

  function findPrimeVideo(doc = globalThis.document) {
    const player = doc.querySelector('#dv-web-player');
    const video = player ? player.querySelector('video') : null;
    return isVisibleVideo(video, doc) ? video : null;
  }

  function findVideo(site, doc = globalThis.document) {
    if (!site) return null;

    const path = doc.location?.pathname || '';
    if (typeof site.isWatchPath === 'function' && !site.isWatchPath(path)) return null;

    if (site.videoStrategy === 'prime') return findPrimeVideo(doc);
    return findLargestVisibleVideo(doc);
  }

  return { isVisibleVideo, allVideos, findLargestVisibleVideo, findPrimeVideo, findVideo };
}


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


'use strict';

const harnessWindow = globalThis;
const rate = createRateModule();
const settings = createSettingsModule();
const keyboard = createKeyboardModule();
const stores = createStoreModule();
const players = createPlayerModule();
const apps = createAppModule();
const docks = createDockModule();
const videos = createVideoHostModule();
const bingeModule = createBingeModule();
const interactionsModule = createInteractionsModule();

const params = new URLSearchParams(harnessWindow.location?.search || '');

const SITE_PRESETS = Object.freeze({
  test: {
    id: 'test',
    label: 'Test Site',
    accent: '#7c3aed',
    onAccent: '#ffffff',
    videoStrategy: 'largest',
    isWatchPath: () => true,
    playerContainer: 'main',
    binge: ['intro', 'recap', 'next'],
    interactions: { wheelVolume: true, doubleClickFullscreen: true },
  },
  netflix: {
    id: 'netflix',
    label: 'Netflix',
    accent: '#e50914',
    onAccent: '#ffffff',
    videoStrategy: 'largest',
    isWatchPath: () => true,
    playerContainer: 'main',
    binge: ['intro', 'recap', 'next', 'stillWatching'],
    interactions: { wheelVolume: true, doubleClickFullscreen: false },
    household: true,
  },
  youtube: {
    id: 'youtube',
    label: 'YouTube',
    accent: '#ff0000',
    onAccent: '#111318',
    videoStrategy: 'largest',
    isWatchPath: () => true,
    playerContainer: 'main',
    binge: [],
    interactions: { wheelVolume: true, doubleClickFullscreen: false },
  },
});

const site = Object.freeze(SITE_PRESETS[params.get('site')] ?? SITE_PRESETS.test);

if (params.has('novideo')) {
  document.getElementById('video')?.remove();
}

const settingsStore = stores.createLocalStore(
  harnessWindow.localStorage,
  settings.SETTINGS_KEY,
  harnessWindow,
);

const player = players.createPlayer({
  getVideo: () => videos.findLargestVisibleVideo(document),
  clampRate: rate.clampRate,
  initialRate: null,
});

const app = apps.createApp({
  site,
  settingsStore,
  player,
  rate,
  settings,
  keyboard,
  createDock: docks.createDock,
  binge: bingeModule.createBinge({
    site,
    doc: document,
    win: harnessWindow,
    getVideo: () => videos.findVideo(site, document),
    getSettings: () => app.getState().settings,
  }),
  createInteractions: interactionsModule.createInteractions,
  onVolumeChange: docks.createVolumeIndicator({ doc: document, win: harnessWindow, site }),
  loadRate: () => {
    try {
      return rate.parseRate(harnessWindow.localStorage.getItem('speed-keys:rate'));
    } catch {
      return null;
    }
  },
  saveRate: (value) => {
    try {
      harnessWindow.localStorage.setItem('speed-keys:rate', String(value));
    } catch {
      // Ignore storage failures in the harness.
    }
  },
  doc: document,
  win: harnessWindow,
});

harnessWindow.__speedKeysHarness = { app, site };

// Optional ?skips fixture: visible skip buttons for binge E2E tests.
if (new URLSearchParams(harnessWindow.location?.search || '').has('skips')) {
  harnessWindow.__skipClicks = { intro: 0, recap: 0, next: 0 };

  function makeSkipButton(id, label, kind) {
    const button = document.createElement('button');
    button.id = id;
    button.textContent = label;
    button.style.cssText =
      'position: fixed; right: 16px; bottom: 120px; z-index: 2147483000; padding: 10px 16px;';
    button.addEventListener('click', () => {
      harnessWindow.__skipClicks[kind] += 1;
    });
    document.body.append(button);
    return button;
  }

  makeSkipButton('skip-intro', 'Skip Intro', 'intro');
  makeSkipButton('skip-recap', 'Skip Recap', 'recap');
  makeSkipButton('skip-next', 'Next Episode', 'next');
}
app.start();

})();
