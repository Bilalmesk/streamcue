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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createDockModule };
}
