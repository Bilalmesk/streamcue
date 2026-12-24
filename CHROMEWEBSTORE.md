# Chrome Web Store prep — StreamCue

## Listing

**Name:** StreamCue
**Short description (132 chars max):**  
Speed, skip, and binge controls for Netflix, Crunchyroll, Prime Video, and YouTube. Subtitles stay in sync.

**Category:** Productivity  
**Language:** English

**Detailed description:**

StreamCue puts playback speed and the site's own skip buttons where you can see them.

Open the compact pill on Netflix, Crunchyroll, Prime Video, or YouTube and get a draggable dock with presets, a slider, fine `0.05×` steps, and one-click reset. Binge automation can click the site's own **Skip intro**, **Skip recap**, **Skip credits**, **Next episode**, and **"still watching"** controls, each with its own switch, and matches localized labels in nine UI languages.

- `+` / numpad `+` / `=` speed up
- `-` / numpad `-` / `_` slow down
- `0` resets to `1×`
- `S` clicks the visible skip control now
- `J` / `L` jump ±10 seconds (except YouTube, which has its own)
- Range `0.25×` to `4×`
- Pitch correction keeps voices natural
- The speed is restored after reloads and episode changes
- Subtitles stay in sync because the player renders them from the video clock
- Crunchyroll's cross-origin Vilos player is supported through a narrow frame bridge
- Per-site on/off, step size, dock visibility, start-collapsed, binge, and player preferences
- Opt-in Netflix household-check workaround, off by default, reachable on any Netflix page
- Extension settings sync with `chrome.storage.sync`

No analytics. No accounts. No remote code. Settings and speed stay in your browser.

## Single purpose

Change the playback speed of HTML5 video players on supported streaming sites and provide visible speed and binge controls with persistent preferences.

## Permissions justification

| Permission | Why it is needed |
| --- | --- |
| `declarativeNetRequest` | Sends Netflix's player script request to the extension's own shim, so the quality patch can run. One static rule, matched to `cadmium-playercore` script requests on Netflix's CDN only; the rule is switched off when the quality setting is off. |
| `storage` | Saves the user's step size, dock visibility, start-collapsed preference, per-site switches, binge/player switches, household preference, and dock position. In the extension these preferences sync with `chrome.storage.sync`. |

The popup talks only to the content scripts declared for the four supported sites; it requests no additional tab or host permission.

## Host access

Content scripts are limited to:

- `https://www.netflix.com/*`
- `https://www.crunchyroll.com/*`
- `https://static.crunchyroll.com/*` (the Vilos player frame only)
- `https://www.primevideo.com/*`
- `https://www.youtube.com/*`

They need host access to find the page's `<video>` element, change its playback rate, click the site's own skip controls, and render the dock. The extension does not read page content beyond the video element, its dimensions, skip controls, and the player container needed to locate them. On the Crunchyroll player frame it does not render a dock; it only relays speed, skip, and seek commands to the top page.

## Data use / privacy

- No personal data is collected.
- No cookies, tokens, passwords, watch history, or page content are read.
- No analytics, telemetry, advertising, or remote configuration.
- Settings are stored locally (`localStorage`) or in `chrome.storage.sync`.
- No remote code. All JavaScript ships in the extension package.
- Privacy policy: `PRIVACY.md` (publish at a public URL before submitting).

## Assets

| Asset | Status |
| --- | --- |
| `icons/icon16.png` | Present |
| `icons/icon48.png` | Present |
| `icons/icon128.png` | Present |
| In-player dock preview | `docs/screenshots/dock-expanded.png` |
| Screenshot 1280×800 — options | `docs/screenshots/options.png` |
| Screenshot — popup | `docs/screenshots/popup.png` (356×444; compose a 1280×800 store capture) |
| Privacy policy URL | Publish `PRIVACY.md` |
| ZIP | Exclude `.git/`, `node_modules/`, tests, docs, and `CHROMEWEBSTORE.md` |

## Reviewer test instructions

1. Load the unpacked extension.
2. Open a public YouTube video, for example `https://www.youtube.com/watch?v=dQw4w9WgXcQ`.
3. Confirm the speed pill appears below the YouTube header.
4. Press `+` and confirm the video's playback rate increases; press `0` to reset.
5. Click the pill, choose a preset, and move the slider.
6. Open the extension popup; confirm it shows YouTube, the current speed, the site toggle, and that the skip action says "Nothing to skip" (YouTube has no skip controls).
7. Open the options page and change the step size; reload the video tab and confirm it persists.
8. On a Netflix page (browse or watch), open the popup or dock and confirm the **Netflix household** switch is present and off by default.

No login is required for the YouTube test. Netflix, Crunchyroll, and Prime Video need the reviewer's own account.

## Version history

- **3.2.6** — The Netflix popup offers Next Episode when Netflix shows it beside Watch Credits. Automatic advance waits for playback to finish.
- **3.2.5** — StreamCue waits for playback to finish before automatically using Next Episode or Skip Credits.
- **3.2.4** — Speed shortcuts update the readout without opening the dock. The mouse wheel shows a temporary volume indicator.
- **3.2.3** — Netflix handles double-click fullscreen directly, fixing the double toggle in the extension and userscript.
- **3.2.2** — Fixed double-click to enter and exit fullscreen when a clickable layer covers the video.
- **3.2.1** — Fixed premature Netflix episode changes. StreamCue checks the playback position before using Next Episode and keeps episode titles out of intro and recap matching.
- **3.2.0** — Added ten-second jumps and speed-adjusted time remaining in the dock and popup. Fixed speed stepping in the Crunchyroll frame and stale speed displays.
- **3.1.0** — Updated the in-player dock and toolbar popup with a matching speed panel. The extension popup now includes a fine speed slider.
- **3.0.2** — Redesigned the popup with service colors, larger speed controls, and labeled switches.
- **3.0.1** — Renamed to StreamCue. The Netflix popup opens directly to the household setting outside watch pages and shows playback controls on watch pages.
- **3.0.0** — BingeKit rename. Multilingual skip matching, expanded skip-control discovery, Crunchyroll cross-origin player support, Netflix household switch on ordinary pages and in the popup, popup binge controls, YouTube wheel volume, Netflix double-click fullscreen.
- **2.0.0** — Initial store candidate. Dock, presets, slider, settings, YouTube support, popup/options, synced preferences.

## Pre-publish checklist

- [x] Manifest V3
- [x] Icons exist at 16/48/128
- [x] No remote code or `eval`
- [x] Permissions limited to `storage` and `declarativeNetRequest` (one redirect rule, Netflix CDN scripts only)
- [x] Host access limited to the four sites plus Crunchyroll's player frame and Netflix's player CDN (`assets.nflxext.com`, `*.nflxso.net`)
- [x] Privacy policy drafted
- [x] Store listing copy drafted
- [ ] Privacy policy published at a public URL
- [x] 1280×800 dock and options screenshots captured
- [ ] 1280×800 popup composition captured
- [ ] ZIP built without dev files
- [x] Manual test in a clean Chrome profile (YouTube live)
- [ ] Chrome Web Store developer account and $5 registration
