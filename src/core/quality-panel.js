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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createQualityPanelModule };
}
