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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createSitesModule };
}
