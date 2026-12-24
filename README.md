# StreamCue

A speed, skip, and binge dock for Netflix, Crunchyroll, Prime Video, and YouTube. Change speed from the keyboard or the dock, auto-click the site's own skip buttons, and keep subtitles in sync because every player renders them from the video's own clock.

[![CI](https://github.com/Bilalmesk/streamcue/actions/workflows/ci.yml/badge.svg)](https://github.com/Bilalmesk/streamcue/actions/workflows/ci.yml)

**Website:** [bilalmesk.github.io/streamcue](https://bilalmesk.github.io/streamcue/)

![StreamCue dock](docs/screenshots/dock-expanded.png)

## What it does

- **Time remaining** — see how long is left at your current speed and jump ten seconds in either direction. These controls appear for videos with a known duration.
- **In-player dock** — the pill stays out of the way; click it for presets, a slider, fine steps, and reset.
- **Keyboard first** — `+`, `=`, numpad `+`, `-`, `_`, numpad `-`, and `0` work without opening the dock.
- **Binge kit** — the dock clicks the site's own **Skip intro**, **Skip recap**, **Skip credits**, **Next episode**, and **"still watching"** confirm buttons for you, each with its own toggle.
- **Player extras** — mouse-wheel volume over the video. StreamCue adds double-click fullscreen on Crunchyroll and Prime Video. Netflix and YouTube handle their own fullscreen gestures.
- **Real settings** — step size, show/hide the dock, start collapsed, per-site on/off, binge toggles, and player toggles.
- **Four sites** — Netflix, Crunchyroll, Prime Video, YouTube.
- **Extension popup** — speed presets, site settings, and skip controls on supported players. Elsewhere on Netflix, the toolbar popup opens directly to the household setting and the in-page dock shows that setting when expanded.
- **Options page** — synced preferences in the extension; localStorage in the userscript.
- **Subtitles untouched** — the dock changes `video.playbackRate`; captions follow the player clock automatically.
- **Pitch correction** — voices stay natural instead of chipmunk-like.
- **Rate guard** — if a player resets the speed internally, StreamCue restores it.

| Key | Action |
| --- | --- |
| `+` / numpad `+` / `=` | Speed up by the configured step |
| `-` / numpad `-` / `_` | Slow down by the configured step |
| `0` | Reset to `1×` |
| `S` | Click the visible skip control |
| `J` / `L` | Jump back / forward 10 seconds (Netflix, Crunchyroll, Prime Video) |

Range: `0.25×` to `4×`.

## Binge kit

On a watch page, StreamCue scans for the site's own skip buttons once per second and clicks them when their toggles are on (dock gear → **Binge**, the popup, or the extension options):

- **Skip intro** (on by default), **Skip recap** (on), **Skip credits** (off), **Next episode** (off), and **Dismiss "still watching"** (on).
- Skip labels are matched in the sites' UI languages (English, French, Spanish, German, Portuguese, Italian, Japanese, Korean, Chinese), including visible text, `aria-label`, and `data-uia`/`data-testid` hooks.
- Only buttons the site itself renders are clicked — the script never sends network requests or fabricates playback events.
- On Crunchyroll the Vilos player runs on `static.crunchyroll.com`; StreamCue runs a narrow bridge inside that frame so speed, skip, and seek work there too.
- `S` clicks whichever skip control is visible even when every binge toggle is off; the dock flashes **Intro skipped** (or **Nothing to skip**).
- `J`/`L` seek ±10 seconds. YouTube is deliberately excluded so its native `J`/`L` shortcuts stay untouched.

### Netflix household check (opt-in, off by default)

Netflix sometimes blocks playback with a "streaming from another household" interstitial. StreamCue can patch the GraphQL responses that drive that interstitial — client-side, in your browser, only for `netflix.com/graphql` responses that carry the interstitial fields. Nothing is sent anywhere and no other traffic is touched.

> **Unofficial workaround.** It changes how Netflix's web player behaves and may conflict with Netflix's terms of service. Use at your own risk; enable it from the dock (household switch), the popup, or the extension options. The setting also works on ordinary Netflix pages without a video.

### Netflix quality (extension only)

Netflix decides what quality to offer per browser, and the limit is not the DRM: Chrome, Edge, Brave and Firefox all decrypt 1080p with Widevine L3. The gate is the `profiles` list the player sends with every manifest request. Netflix answers with streams from that list only, and the player builds the list from what the browser claims to support.

StreamCue replaces that list as the player loads. The extension redirects Netflix's `cadmium-playercore` request to a small shim (`quality-shim.js`), which fetches the untouched player, swaps the computed `profiles` value for one that carries the 1080p H.264 profiles and 5.1 audio, and runs the result. No Netflix code is bundled, and nothing else about the player changes: DRM negotiation, licensing and adaptive bitrate all run as shipped.

- **Fails open.** If Netflix changes the player and an anchor stops matching, the shim runs the original player instead. Playback is never the thing that breaks.
- **Says what happened.** A patch that did not apply, or a title that stayed below 720p after one that did, shows up in the dock. Silence means it worked.
- **Costs bandwidth, not frames.** The wider stream list only changes what the player may ask for; adaptive bitrate still decides. **Pin the highest bitrate** (on by default) is the part that uses more bandwidth — turn it off on a slow line.
- **Extension only.** A userscript cannot redirect a request, so the userscript build leaves this out.
- **`Ctrl+Alt+Q`** opens a panel over the player: the resolution and bitrate being delivered, the levels the title actually offers, and a button per level to pin one, plus **Auto** to go back to the top rung. Every value is read from the player; when it cannot read one it says so instead of showing a number.

`node tools/check-playercore.js` downloads the player Netflix is serving right now and reports whether every patch still applies. Run it after a Netflix player update; it exits non-zero when an anchor moves.

> **Unofficial workaround.** Like the household check, this changes how Netflix's web player behaves and may conflict with Netflix's terms of service. Use at your own risk.

## Supported sites

| Site | Where it works |
| --- | --- |
| Netflix | `www.netflix.com/watch/...` |
| Crunchyroll | `www.crunchyroll.com/watch/...` |
| Prime Video | `www.primevideo.com/detail/...` while the full player is open |
| YouTube | `www.youtube.com/watch?...` |

Prime Video intentionally ignores browse pages and the muted hero trailer. The keys start working only when the full-screen player is open.

## Install the userscript

1. Install [Tampermonkey](https://www.tampermonkey.net/).
2. [Open the userscript on GitHub](https://github.com/Bilalmesk/streamcue/raw/refs/heads/main/netflix-speed.user.js) and confirm **Install** or **Update** in Tampermonkey.
3. Reload your streaming tabs.

The userscript keeps its original `@name`/`@namespace` (`Netflix Speed Keys`) so Tampermonkey updates an existing install in place; its header description and the in-page UI say **StreamCue**.

If you imported an older file, use the link above once. With automatic updates enabled, Tampermonkey checks the main branch for newer versions and downloads them from the same URL.

## Install the extension

1. Open `brave://extensions` in Brave, `chrome://extensions` in Chrome, or `edge://extensions` in Edge.
2. Get the extension ZIP from the [StreamCue release](https://github.com/Bilalmesk/streamcue/releases/tag/v3.2.6) and extract it. If you cloned the repository, use its `netflix-speed-extension` folder.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the folder containing `manifest.json`.
5. Reload any open streaming tabs.

To update an existing unpacked install, replace the files in its existing folder, then click **Reload** on the extension card. Reload your streaming tabs afterward.

The extension uses `chrome.storage.sync` for settings and `localStorage` for the speed on each site. Its popup and options page are the quickest way to change preferences.

<p align="center">
  <img src="docs/screenshots/popup.png" alt="StreamCue extension popup with YouTube selected" width="356" />
</p>

> Install either the userscript or the extension, not both. Running both makes every key press count twice.

## Settings

In Tampermonkey or the extension, click the speed pill and open the gear. **Back** returns to speed controls. The extension also has a separate toolbar popup and options page.

- **Key step** — `0.05×`, `0.1×`, `0.25×`, or `0.5×`. The slider keeps its own fine `0.05×` granularity.
- **Show speed dock** — keep the pill visible; when off, key presses still show a short readout.
- **Start collapsed** — show only the pill until you open the controls.
- **Sites** — turn StreamCue on or off per site from the dock, popup, or extension options. A disabled site shows an `Off` pill instead of enforcing the saved speed.
- **Reset all settings** — back to the defaults.

<p align="center">
  <img src="docs/screenshots/dock-disabled.png" alt="StreamCue disabled on a site" width="324" />
</p>

The dock is draggable by its grip. Pointer and arrow-key movement are both supported, the position is clamped to the viewport, and it is remembered across reloads.

![StreamCue settings](docs/screenshots/options.png)

## How it works

```
src/core/   rate math, settings, keyboard map, site adapters,
            storage, player watcher, app orchestration
src/ui/     shadow-DOM dock and styles
src/host/   video discovery, shared wiring, userscript/extension bootstraps
src/extension/ popup and options page assets
```

`build.js` concatenates the modules into:

- `netflix-speed.user.js` — the userscript.
- `netflix-speed-extension/content.js` — the MV3 content script.
- `netflix-speed-extension/household-main.js` — the MAIN-world household patch.
- `netflix-speed-extension/quality-shim.js` — the Netflix quality shim, loaded in place of the playercore.
- `netflix-speed-extension/quality-rules.json` — the redirect rule that puts the shim there.
- `netflix-speed-extension/quality-rules.js` — the worker that turns that rule off with the setting.
- `netflix-speed-extension/rate-core.js` and `settings-core.js` — shared logic for the popup/options.
- `tests/harness/app.js` — the Playwright harness.

No runtime dependencies and no bundler are required.

## Development

```bash
npm install
npm run build        # regenerate userscript, extension content, cores, harness
npm test             # node:test unit tests for the pure core
npm run test:e2e     # Playwright dock + extension tests
npm run verify       # build + unit + E2E
```

The E2E suite serves a local harness and loads the real unpacked extension in Chromium. Live-site checks are manual: load the userscript or extension, open a video, and verify the dock, keys, and captions.

Generated files are committed so the userscript and unpacked extension work without a build step. Edit `src/` and run `npm run build`; do not edit the generated files directly.

## Troubleshooting

- Click somewhere in the video page once so the player has keyboard focus.
- The site's own speed menu may still show `1×` or `1x`; StreamCue changes the video element directly.
- On Crunchyroll, the player's speed badge can stay at `1x` even while the video runs faster.
- On Prime Video, the keys only respond while the full player is open.
- If an ad is playing on an ad-supported tier, the ad may also be sped up. That is a side effect of changing the shared video element.
- If the dock does not appear, reload the tab, check that the script/extension is enabled for the site, and click the video once.
- If the extension was just installed or reloaded, reload the video tab so the content script is injected.
- If you previously installed the Netflix-only version, update it in place; do not keep a second copy enabled.

## Changelog

- **3.2.7** — Netflix quality reaches the player. The shim now lists the page that loads it, not only the CDN origins, which is what had kept it from running at all; the levels panel reads Netflix's own bitrate menu, so the current bitrate and VMAF are the player's numbers rather than a second conversion of them; and picking a level now moves the select the player reads instead of setting an attribute it has already built past.
- **3.3.0** — Netflix quality: the player's stream list is patched on load so 1080p is actually requested, with an optional max-bitrate pin. Fails open to the stock player, reports failures in the dock, and `tools/check-playercore.js` checks the patches against the live player.
- **3.2.6** — The Netflix popup offers Next Episode when Netflix shows it beside Watch Credits. Automatic advance waits for playback to finish.
- **3.2.5** — StreamCue waits for playback to finish before automatically using Next Episode or Skip Credits.
- **3.2.4** — Speed shortcuts update the readout without opening the dock. The mouse wheel shows a temporary volume indicator.
- **3.2.3** — Netflix handles double-click fullscreen directly, fixing the double toggle in the extension and userscript.
- **3.2.2** — Fixed double-click to enter and exit fullscreen when a clickable layer covers the video.
- **3.2.1** — Fixed premature Netflix episode changes. StreamCue checks the playback position before using Next Episode and keeps episode titles out of intro and recap matching.
- **3.2.0** — Added ten-second jumps and speed-adjusted time remaining in the dock and popup. Fixed speed stepping in the Crunchyroll frame and stale speed displays.
- **3.1.0** — Updated the in-player dock and toolbar popup with a matching speed panel. The extension popup now includes a fine speed slider.
- **3.0.2** — Redesigned the popup with service colors, larger speed controls, and labeled switches. Tampermonkey checks GitHub for updates.
- **3.0.1** — Renamed to StreamCue. The Netflix popup opens directly to the household setting outside watch pages and shows playback controls on watch pages.
- **3.0.0** — Renamed BingeKit. Multilingual skip matching, broader skip-control discovery, Crunchyroll cross-origin Vilos player bridge, Netflix household switch on ordinary pages and in the popup, redesigned popup with binge controls, YouTube wheel volume, Netflix double-click fullscreen, early household-flag mirror.
- **2.1.0** — Binge kit: auto-skip intro/recap/credits, next episode, and "still watching" dismissal; `S` manual skip; `J`/`L` ±10s seek (not on YouTube); mouse-wheel volume; double-click fullscreen; dock settings groups; opt-in Netflix household-check bypass.
- **2.0.0** — Speed Keys Studio: dock with presets/slider/settings, draggable pill, YouTube support, extension popup and options, synced settings, unit tests, Playwright E2E, CI.
- **1.2.0** — Crunchyroll and Prime Video support, site-specific video detection, accent colours, shared rate storage.
- **1.1.0** — Capture-phase keys at `document-start`, numpad support, physical `=` key, rate-change guard.
- **1.0.0** — Initial Netflix release.

## Privacy

No analytics, accounts, or remote configuration. See [PRIVACY.md](PRIVACY.md).

## License

MIT
