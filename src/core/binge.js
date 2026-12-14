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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createBingeModule };
}
