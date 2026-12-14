'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createBingeModule } = require('../src/core/binge.js');
const { createSitesModule } = require('../src/core/sites.js');

const sites = createSitesModule();

function fakeButton(label, opts = {}) {
  const attributes = {
    'aria-label': opts.ariaLabel,
    title: opts.title,
    'data-uia': opts.dataUia,
    'data-testid': opts.dataTestId,
    id: opts.id,
    class: opts.className,
    ...opts.attrs,
  };
  const button = {
    textContent: label,
    disabled: opts.disabled === true,
    getAttribute: (name) => attributes[name] ?? '',
    getBoundingClientRect: () => ({ width: opts.hidden ? 0 : 120, height: opts.hidden ? 0 : 30 }),
    click: () => {
      button.clicks += 1;
      opts.onClick?.();
    },
    clicks: 0,
    __style: opts.style,
  };
  return button;
}

function fakeDoc(buttons, opts = {}) {
  return {
    selectorCalls: [],
    querySelectorAll(selector) {
      this.selectorCalls.push(selector);
      return opts.selectorResults?.[selector] ?? buttons;
    },
  };
}

function fakeWin() {
  return {
    getComputedStyle: (element) => ({
      display: 'block',
      visibility: 'visible',
      opacity: '1',
      ...(element?.__style ?? {}),
    }),
  };
}

test('exposes the action order and settings mapping', () => {
  const binge = createBingeModule();
  assert.deepEqual(binge.ACTION_ORDER, ['intro', 'recap', 'credits', 'next', 'stillWatching']);
  assert.deepEqual(binge.SETTING_BY_KIND, {
    intro: 'skipIntro',
    recap: 'skipRecap',
    credits: 'skipCredits',
    next: 'nextEpisode',
    stillWatching: 'dismissStillWatching',
  });
});

test('findAction clicks the visible Skip Intro button and reports it', () => {
  const binge = createBingeModule();
  const intro = fakeButton('Skip Intro');
  const doc = fakeDoc([intro]);
  const clicked = new WeakSet();

  const found = binge.findAction({
    doc,
    site: sites.SITES.netflix,
    kinds: ['intro'],
    clicked,
    win: fakeWin(),
  });

  assert.ok(found, 'expected an action');
  assert.equal(found.kind, 'intro');
  assert.equal(found.element, intro);
  assert.equal(found.label, 'Skip Intro');

  found.element.click();
  assert.equal(intro.clicks, 1);
});

test('findAction ignores deny-listed and unrelated buttons', () => {
  const binge = createBingeModule();
  const nav = fakeButton('Skip navigation');
  const ad = fakeButton('Skip ad', { ariaLabel: 'Skip advertisement' });
  const unrelated = fakeButton('Play next trailer');
  const doc = fakeDoc([nav, ad, unrelated]);

  const found = binge.findAction({
    doc,
    site: sites.SITES.netflix,
    kinds: ['intro', 'recap', 'next', 'stillWatching'],
    clicked: new WeakSet(),
    win: fakeWin(),
  });

  assert.equal(found, null);
});

test('findAction prefers intro over recap when both are present', () => {
  const binge = createBingeModule();
  const recap = fakeButton('Skip Recap');
  const intro = fakeButton('Skip Intro');
  const doc = fakeDoc([recap, intro]);

  const found = binge.findAction({
    doc,
    site: sites.SITES.netflix,
    kinds: ['intro', 'recap'],
    clicked: new WeakSet(),
    win: fakeWin(),
  });

  assert.equal(found.kind, 'intro');
});

test('scan respects the per-kind settings toggles', () => {
  const binge = createBingeModule();
  const intro = fakeButton('Skip Intro');
  const recap = fakeButton('Skip recap');
  const doc = fakeDoc([intro, recap]);
  const clickedIntro = new WeakSet();

  const settings = { binge: { skipIntro: false, skipRecap: true } };
  const instance = binge.createBinge({
    site: sites.SITES.netflix,
    doc,
    win: fakeWin(),
    getSettings: () => settings,
  });

  const result = instance.scan();
  assert.ok(result, 'recap should be clicked');
  assert.equal(result.kind, 'recap');
  assert.equal(recap.clicks, 1);
  assert.equal(intro.clicks, 0);
});

test('scan with manual:true ignores settings and never clicks next', () => {
  const binge = createBingeModule();
  const intro = fakeButton('Skip Intro');
  const next = fakeButton('Next Episode');
  const doc = fakeDoc([intro, next]);

  const settings = { binge: { skipIntro: false, nextEpisode: true } };
  const instance = binge.createBinge({
    site: sites.SITES.netflix,
    doc,
    win: fakeWin(),
    getSettings: () => settings,
  });

  const result = instance.scan({ manual: true });
  assert.ok(result, 'manual intro skip should work');
  assert.equal(result.kind, 'intro');
  assert.equal(intro.clicks, 1);
  assert.equal(next.clicks, 0);
});

test('manual scan returns null when only a next-episode button exists', () => {
  const binge = createBingeModule();
  const next = fakeButton('Next Episode');
  const doc = fakeDoc([next]);

  const instance = binge.createBinge({
    site: sites.SITES.netflix,
    doc,
    win: fakeWin(),
    getSettings: () => ({ binge: {} }),
  });

  assert.equal(instance.scan({ manual: true }), null);
});

test('a clicked button is never clicked again', () => {
  const binge = createBingeModule();
  const intro = fakeButton('Skip Intro');
  const doc = fakeDoc([intro]);

  const instance = binge.createBinge({
    site: sites.SITES.netflix,
    doc,
    win: fakeWin(),
    getSettings: () => ({ binge: { skipIntro: true } }),
  });

  const first = instance.scan();
  assert.ok(first);
  assert.equal(intro.clicks, 1);

  const second = instance.scan();
  assert.equal(second, null);
  assert.equal(intro.clicks, 1);
});

test('site.binge capability list gates scanning', () => {
  const binge = createBingeModule();
  const credits = fakeButton('Skip credits');
  const doc = fakeDoc([credits]);

  const found = binge.findAction({
    doc,
    site: sites.SITES.netflix,
    kinds: ['credits'],
    clicked: new WeakSet(),
    win: fakeWin(),
  });

  assert.equal(found, null, 'Netflix does not offer credits skipping');

  const foundOnPrime = binge.findAction({
    doc: fakeDoc([fakeButton('Skip credits')]),
    site: sites.SITES.primevideo,
    kinds: ['credits'],
    clicked: new WeakSet(),
    win: fakeWin(),
  });
  assert.ok(foundOnPrime, 'Prime Video offers credits skipping');
});

test('hidden buttons are ignored', () => {
  const binge = createBingeModule();
  const hidden = fakeButton('Skip Intro', { hidden: true });
  const doc = fakeDoc([hidden]);

  const found = binge.findAction({
    doc,
    site: sites.SITES.netflix,
    kinds: ['intro'],
    clicked: new WeakSet(),
    win: fakeWin(),
  });

  assert.equal(found, null);
});

test('still-watching and dismiss prompts match', () => {
  const binge = createBingeModule();
  const prompt = fakeButton('Are you still watching?', { ariaLabel: 'Continue watching' });
  const doc = fakeDoc([prompt]);

  const found = binge.findAction({
    doc,
    site: sites.SITES.netflix,
    kinds: ['stillWatching'],
    clicked: new WeakSet(),
    win: fakeWin(),
  });

  assert.ok(found);
  assert.equal(found.kind, 'stillWatching');
});

test('a bare Yes button never matches still-watching', () => {
  const binge = createBingeModule();
  const yes = fakeButton('Yes');
  const doc = fakeDoc([yes]);

  const found = binge.findAction({
    doc,
    site: sites.SITES.netflix,
    kinds: ['stillWatching'],
    clicked: new WeakSet(),
    win: fakeWin(),
  });

  assert.equal(found, null);
  assert.equal(yes.clicks, 0);
});

test('isAvailable reports what the site supports', () => {
  const binge = createBingeModule();
  const instance = binge.createBinge({
    site: sites.SITES.netflix,
    doc: fakeDoc([]),
    win: fakeWin(),
    getSettings: () => ({ binge: {} }),
  });

  assert.equal(instance.isAvailable('intro'), true);
  assert.equal(instance.isAvailable('credits'), false);
});

// --- v3 localized matching and discovery ---

test('localized skip labels match across the supported UI languages', () => {
  const binge = createBingeModule();
  const cases = [
    [sites.SITES.netflix, "Passer l'intro", 'intro'],
    [sites.SITES.primevideo, 'Passer le résumé', 'recap'],
    [sites.SITES.crunchyroll, 'Passer les crédits', 'credits'],
    [sites.SITES.netflix, 'Épisode suivant', 'next'],
    [sites.SITES.netflix, 'Toujours là ?', 'stillWatching'],
    [sites.SITES.netflix, 'Saltar intro', 'intro'],
    [sites.SITES.primevideo, 'Saltar el resumen', 'recap'],
    [sites.SITES.primevideo, 'Saltar los créditos', 'credits'],
    [sites.SITES.netflix, 'Siguiente episodio', 'next'],
    [sites.SITES.primevideo, '¿Sigues ahí?', 'stillWatching'],
    [sites.SITES.netflix, 'Intro überspringen', 'intro'],
    [sites.SITES.primevideo, 'Zusammenfassung überspringen', 'recap'],
    [sites.SITES.crunchyroll, 'Abspann überspringen', 'credits'],
    [sites.SITES.netflix, 'Nächste Folge', 'next'],
    [sites.SITES.netflix, 'Bist du noch da?', 'stillWatching'],
    [sites.SITES.netflix, 'Pular introdução', 'intro'],
    [sites.SITES.primevideo, 'Pular resumo', 'recap'],
    [sites.SITES.primevideo, 'Pular créditos', 'credits'],
    [sites.SITES.netflix, 'Próximo episódio', 'next'],
    [sites.SITES.primevideo, 'Ainda está assistindo?', 'stillWatching'],
    [sites.SITES.primevideo, 'Salta riepilogo', 'recap'],
    [sites.SITES.primevideo, 'Episodio successivo', 'next'],
    [sites.SITES.netflix, 'イントロをスキップ', 'intro'],
    [sites.SITES.primevideo, 'あらすじをスキップ', 'recap'],
    [sites.SITES.crunchyroll, 'クレジットをスキップ', 'credits'],
    [sites.SITES.netflix, '次のエピソード', 'next'],
    [sites.SITES.netflix, 'まだ視聴していますか', 'stillWatching'],
  ];

  for (const [site, label, kind] of cases) {
    const found = binge.findAction({
      doc: fakeDoc([fakeButton(label)]),
      site,
      kinds: [kind],
      clicked: new WeakSet(),
      win: fakeWin(),
    });

    assert.ok(found, `expected "${label}" to match ${kind} on ${site.label}`);
    assert.equal(found.kind, kind, `"${label}" should be ${kind}`);
  }
});

test('camelCase and hyphenated data hooks match without visible text', () => {
  const binge = createBingeModule();

  const byTestId = fakeButton('', { dataTestId: 'skipIntro' });
  const found = binge.findAction({
    doc: fakeDoc([byTestId]),
    site: sites.SITES.crunchyroll,
    kinds: ['intro'],
    clicked: new WeakSet(),
    win: fakeWin(),
  });
  assert.ok(found, 'data-testid="skipIntro" should match intro');

  const byAria = fakeButton('', { ariaLabel: 'Skip-Credits' });
  const credits = binge.findAction({
    doc: fakeDoc([byAria]),
    site: sites.SITES.crunchyroll,
    kinds: ['credits'],
    clicked: new WeakSet(),
    win: fakeWin(),
  });
  assert.ok(credits, 'a hyphenated aria-label should match credits');
});

test('Crunchyroll legacy #skip_button is discovered by the per-site selector', () => {
  const binge = createBingeModule();
  const skip = fakeButton('Skip Intro', { id: 'skip_button' });
  const doc = fakeDoc([skip], {
    selectorResults: {
      'button, [role="button"], a, #skip_button, [data-testid*="skip" i], [class*="skip" i], [id*="skip" i], [aria-label*="skip" i]': [skip],
    },
  });

  const found = binge.findAction({
    doc,
    site: sites.SITES.crunchyroll,
    kinds: ['intro'],
    clicked: new WeakSet(),
    win: fakeWin(),
  });

  assert.ok(found);
  assert.ok(
    doc.selectorCalls.some((selector) => selector.includes('#skip_button')),
    'the curated Crunchyroll selector should be queried',
  );
});

test('fading (opacity 0) controls are ignored until they are visible', () => {
  const binge = createBingeModule();
  const fading = fakeButton('Skip Intro', { style: { opacity: '0' } });

  const found = binge.findAction({
    doc: fakeDoc([fading]),
    site: sites.SITES.crunchyroll,
    kinds: ['intro'],
    clicked: new WeakSet(),
    win: fakeWin(),
  });

  assert.equal(found, null);
});

test('peek reports a visible action without clicking it', () => {
  const binge = createBingeModule();
  const intro = fakeButton('Skip Intro');
  const instance = binge.createBinge({
    site: sites.SITES.netflix,
    doc: fakeDoc([intro]),
    win: fakeWin(),
    getSettings: () => ({ binge: {} }),
  });

  const first = instance.peek({ kinds: ['intro'] });
  assert.ok(first);
  assert.equal(first.kind, 'intro');
  assert.equal(intro.clicks, 0);

  instance.scan({ kinds: ['intro'] });
  assert.equal(intro.clicks, 1);
  assert.equal(instance.peek({ kinds: ['intro'] }), null, 'clicked elements are not peeked again');
});

test('scan accepts an explicit kind list for the popup action', () => {
  const binge = createBingeModule();
  const credits = fakeButton('Skip Credits');
  const instance = binge.createBinge({
    site: sites.SITES.primevideo,
    doc: fakeDoc([credits]),
    win: fakeWin(),
    getSettings: () => ({ binge: { skipCredits: false } }),
  });

  const result = instance.scan({ kinds: ['credits'] });
  assert.ok(result);
  assert.equal(credits.clicks, 1);
});

test('Netflix requires playback to finish before automatically advancing', () => {
  const { createBinge } = createBingeModule();
  const video = { currentTime: 15, duration: 1800 };
  let next = fakeButton('Next Episode', { dataUia: 'control-button-next' });
  const instance = createBinge({
    site: sites.SITES.netflix,
    doc: { querySelectorAll: () => [next] },
    win: fakeWin(),
    getVideo: () => video,
    getSettings: () => ({ binge: { nextEpisode: true } }),
  });

  assert.equal(instance.scan(), null);
  assert.equal(instance.peek(), null);
  assert.equal(instance.scan({ kinds: ['next'] }), null);
  video.duration = NaN;
  assert.equal(instance.scan(), null);

  video.duration = 1800;
  video.currentTime = 1799.8;
  assert.equal(instance.scan(), null);
  assert.equal(instance.peek({ automatic: true }), null);
  assert.equal(instance.peek()?.kind, 'next');

  // A seek to the last frame is not proof that playback completed.
  video.currentTime = 1800;
  assert.equal(instance.scan(), null);
  video.ended = true;
  assert.equal(instance.scan()?.kind, 'next');
  assert.equal(next.clicks, 1);

  next = fakeButton('Next Episode', { dataUia: 'control-button-next' });
  video.currentTime = 0;
  video.ended = false;
  assert.equal(instance.scan(), null);
  assert.equal(next.clicks, 0);
});

test('early credits and next controls cannot cut off Crunchyroll or Prime Video', () => {
  for (const site of [sites.SITES.crunchyroll, sites.SITES.primevideo]) {
    const { createBinge } = createBingeModule();
    const video = { duration: 1800, currentTime: 1798, ended: false };
    const credits = fakeButton('Skip Credits');
    const next = fakeButton('Next Episode: Recap of the Case');
    const scanner = createBinge({
      site,
      doc: fakeDoc([credits, next]),
      getVideo: () => video,
      getSettings: () => ({ binge: { nextEpisode: true, skipCredits: true, skipRecap: true } }),
    });

    assert.equal(scanner.scan(), null, site.label);
    assert.equal(scanner.peek({ automatic: true }), null, site.label);
    assert.equal(credits.clicks + next.clicks, 0, site.label);
    assert.equal(scanner.peek()?.kind, 'credits', site.label);
    video.currentTime = 1800;
    video.ended = true;
    assert.equal(scanner.scan()?.kind, 'credits', site.label);
    assert.equal(scanner.scan()?.kind, 'next', site.label);
  }
});

test('Netflix offers a manual Next Episode choice when Watch Credits is shown beside it', () => {
  const { createBinge } = createBingeModule();
  const toolbarNext = fakeButton('Next Episode', { dataUia: 'control-button-next' });
  const watchCredits = fakeButton('Watch Credits');
  const postPlayNext = fakeButton('Next Episode');
  postPlayNext.parentElement = { contains: (button) => button === watchCredits };
  const scanner = createBinge({
    site: sites.SITES.netflix,
    doc: fakeDoc([toolbarNext, watchCredits, postPlayNext]),
    win: fakeWin(),
    getVideo: () => ({ duration: 1800, currentTime: 1660, ended: false }),
    getSettings: () => ({ binge: { nextEpisode: true } }),
  });

  assert.equal(scanner.peek()?.kind, 'next');
  assert.equal(scanner.scan(), null);
  assert.equal(scanner.scan({ manual: true }), null);
  assert.equal(scanner.scan({ kinds: ['next'] })?.kind, 'next');
  assert.equal(postPlayNext.clicks, 1);
  assert.equal(toolbarNext.clicks + watchCredits.clicks, 0);
});

test('YouTube automation ignores visible episode and credit controls', () => {
  const { createBinge } = createBingeModule();
  const scanner = createBinge({
    site: sites.SITES.youtube,
    doc: fakeDoc([fakeButton('Skip Credits'), fakeButton('Next Episode')]),
    getVideo: () => ({ ended: true }),
    getSettings: () => ({ binge: { nextEpisode: true, skipCredits: true } }),
  });
  assert.equal(scanner.scan(), null);
  assert.equal(scanner.peek({ automatic: true }), null);
});

test('Netflix episode navigation cannot match default intro or recap automation', () => {
  const { createBinge } = createBingeModule();
  const next = fakeButton('Episode 2: Recap of the Case', { ariaLabel: 'Next Episode' });
  const control = fakeButton('Intro', { dataUia: 'control-button-next' });
  const instance = createBinge({
    site: sites.SITES.netflix,
    doc: fakeDoc([next, control]),
    win: fakeWin(),
    getSettings: () => ({ binge: { skipIntro: true, skipRecap: true } }),
  });

  assert.equal(instance.scan(), null);
  assert.equal(instance.scan({ manual: true }), null);
  assert.equal(next.clicks + control.clicks, 0);
});
