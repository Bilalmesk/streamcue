'use strict';

// Player mouse extras: wheel-over-player volume and double-click fullscreen.
// Listeners scope events to the video player and respect the site master
// switch. The capability map leaves YouTube's native fullscreen gesture in charge.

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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createInteractionsModule };
}
