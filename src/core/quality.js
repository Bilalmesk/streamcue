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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createQualityModule };
}
