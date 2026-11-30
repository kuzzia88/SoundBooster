<div align="center">

# Sound Booster

**Minimal browser extension for boosting and lowering audio volume — Firefox, Chrome, Yandex Browser, Edge.**

Move one slider in the popup: volume changes on top of the player's own level — for all sites, one tab, or a list of sites.

![Firefox](https://img.shields.io/badge/Firefox-128+-FF7139?style=for-the-badge&logo=firefoxbrowser&logoColor=white)
![Chrome](https://img.shields.io/badge/Chrome-111+-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)
![Yandex](https://img.shields.io/badge/Yandex_Browser-Chromium-FF0000?style=for-the-badge&logo=yandexcloud&logoColor=white)
![Preact](https://img.shields.io/badge/Preact-11-673AB8?style=for-the-badge&logo=preact&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![CRXJS](https://img.shields.io/badge/CRXJS-3-0F172A?style=for-the-badge)
![Manifest](https://img.shields.io/badge/Manifest-V3-4285F4?style=for-the-badge)
![Web Audio](https://img.shields.io/badge/Web_Audio-GainNode-2EA043?style=for-the-badge)

</div>

## What It Is

Sound Booster is a lightweight browser extension for controlling audio volume beyond the limits of a site's own player. Pick a mode, move the slider, and the change applies right away, with no page reload.

0 dB means "as the site plays it", `+` makes it louder, `-` makes it quieter.

The project is built with Preact + Vite + `@crxjs/vite-plugin`. The popup only writes settings to `chrome.storage`, and a content script in every page reads them and applies the volume through the Web Audio API (`GainNode`).

One codebase, two builds:

- **Firefox** — `dist`.
- **Chromium** (Chrome, Yandex Browser, Edge, Opera, Brave) — `dist-chromium`.

## Features

- Volume range from -64 dB to +64 dB, relative to the player's own volume.
- **all** mode: one value for every site.
- **current** mode: a separate value for each tab, so two tabs of the same site can play at different levels.
- **site** mode: a separate value for each domain in the White list.
- Black list: sites the extension never touches, in any mode.
- **+ current** buttons that add the active tab's domain to a list.
- **Remember**: keeps the value after the browser restarts; in **current** mode it becomes the default for new tabs of that site.
- **Active**: a global on/off switch that keeps all saved values.
- Works with players that play a detached `new Audio()` (for example, mp3.pm).
- Boost for cross-origin media without CORS headers, by adding a per-host session rule and reloading the track at the same position.
- Works inside iframes; site rules use the tab's domain, not the iframe's own domain.

## Quick Start

### Requirements

- Node.js 20+.
- npm.
- One of:
  - Firefox 128+ (needed for `"world": "MAIN"` content scripts).
  - Chrome / Yandex Browser / Edge on Chromium 111+.

### Installation

```bash
git clone https://github.com/kuzzia88/SoundBooster
cd SoundBooster
npm install
```

### Development

Firefox:

```bash
npm run dev
```

Chromium:

```bash
npm run dev:chromium
```

Both rebuild the extension on every change (`dist` or `dist-chromium`). Restart them after editing `manifest.json` or `vite.config.js`: the watcher does not reload the config.

### Build

Firefox:

```bash
npm run build
```

Chromium (Chrome, Yandex Browser, Edge):

```bash
npm run build:chromium
```

The Firefox build goes to `dist`, the Chromium build to `dist-chromium`. In the Chromium build the background runs as a `service_worker` and the Firefox-only `browser_specific_settings` are dropped; everything else is the same code.

### Install In Firefox

```bash
npm run firefox
```

Starts Firefox with the extension from `dist` loaded as a temporary add-on.

You can also load it by hand: open `about:debugging` → **This Firefox** → **Load Temporary Add-on** → pick `dist/manifest.json`.

### Install In Chrome / Yandex Browser / Edge

1. Run `npm run build:chromium`.
2. Open the extensions page:
   - Chrome — `chrome://extensions`
   - Yandex Browser — `browser://extensions`
   - Edge — `edge://extensions`
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the `dist-chromium` folder.

After every rebuild, click the reload button on the extension card.

## How To Use

1. Click the extension icon.
2. Pick a mode: **all**, **current**, or **site**.
3. Move the slider. The counter shows the change in dB.
4. In **site** mode, add domains to the White list, one per line, or click **+ current**. Full links and `www.` are accepted.
5. Add a domain to the Black list to keep the extension away from that site completely.
6. Use **Active** to turn everything off and back on.

## Project Structure

```
SoundBooster/
|-- manifest.json        # MV3 manifest (Firefox; adapted for Chromium in vite.config.js)
|-- popup.html           # Popup entry
|-- vite.config.js       # Vite + Preact + crxjs, Firefox / Chromium builds
|-- src/
|   |-- popup.jsx        # Popup UI: modes, slider, lists, Remember, Active
|   |-- poppup.css       # Popup styles
|   |-- content.js       # Applies volume in every page and frame
|   |-- page.js          # MAIN-world script: makes detached Audio() visible
|   |-- background.js    # Tab id/host for content scripts, CORS rules, cleanup
|   `-- components/
|       `-- SquigglyText # Animated footer link
`-- package.json
```

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Rebuilds the Firefox extension into `dist` on every change |
| `npm run dev:chromium` | Rebuilds the Chromium extension into `dist-chromium` on every change |
| `npm run build` | Builds the Firefox extension into `dist` |
| `npm run build:chromium` | Builds the Chromium extension (Chrome, Yandex, Edge) into `dist-chromium` |
| `npm run firefox` | Starts Firefox with the extension from `dist` |

## How It Works

The popup saves the mode, the slider values, and the lists to `chrome.storage.local`. It never talks to pages directly.

`content.js` runs in every frame. It keeps a copy of the storage, works out the target dB for its page (mode, tab id, domain, lists, Active), and applies it to every `audio` and `video` element:

- If the media can go through Web Audio (same origin, `blob:`, or CORS), it gets a `GainNode` after the player's own volume, so both boosting and lowering work.
- Otherwise it falls back to `media.volume`, which can only lower the volume. If the player changes its volume itself, that becomes the new 0 dB.

`page.js` runs in the page's own JS world and patches `HTMLMediaElement.prototype.play`, so audio played with a detached `new Audio()` is inserted into the document and becomes visible to `content.js`.

For cross-origin media without CORS headers, `background.js` adds a `declarativeNetRequest` session rule that sets `Access-Control-Allow-Origin` for media from that one host. Then `content.js` reloads the track in CORS mode at the same position. If that still fails, the original source comes back and only lowering works.

The same `chrome.*` APIs work in both browser families. The only difference between the builds is the background entry: Firefox runs `background.scripts`, Chromium runs a `background.service_worker`.

## Troubleshooting

**Volume does not change**

- Reload the extension after updating it (`about:debugging` in Firefox, the reload button on `chrome://extensions` / `browser://extensions`).
- Reload the page if it was open before the extension was installed. Chromium browsers never add content scripts to tabs that were already open.
- Check that the site is not in the Black list and that **Active** is on.

**Boost does not work, only lowering does**

- Click anywhere on the page once: the browser starts Web Audio only after a user action.
- The media server may block CORS requests (for example, it needs cookies). Then only lowering is possible.

**current resets after a browser restart**

- Tab ids change after a restart. Turn on **Remember** to keep the value for the site.

**Chromium: "Load unpacked" shows an error about the background**

- You picked `dist` (the Firefox build). Pick `dist-chromium`, built with `npm run build:chromium`.

## Stack

- [Preact](https://preactjs.com/) - popup UI.
- [Vite](https://vitejs.dev/) - build.
- [@crxjs/vite-plugin](https://crxjs.dev/) - extension bundling and manifest, Firefox and Chromium targets.
- [web-ext](https://github.com/mozilla/web-ext) - running in Firefox.
- Web Audio API and declarativeNetRequest - volume control and CORS.