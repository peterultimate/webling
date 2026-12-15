# Webling

A tiny virtual-pet spider that scuttles across Wikipedia article text, following
your cursor as you read.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![GSAP](https://img.shields.io/badge/GSAP-0AE448?logo=greensock&logoColor=white)
![Chrome | Edge](https://img.shields.io/badge/Chrome%20%7C%20Edge-4285F4?logo=googlechrome&logoColor=white)

<p align="center">
  <img src="icons/icon128.png" width="96" alt="Webling icon" />
</p>

Webling is an experimental browser extension that brings webpages to life with an animated spider that crawls across your screen as you browse, read, and scroll.

Built as part of my ongoing frontend and web design explorations, Webling experiments with procedural animation, interactive motion, and playful human-computer interactions within everyday browsing experiences.

## Features

- **Cursor-driven companion** — the spider eagerly follows your pointer around
  the page (toggleable).
- **Text is the ground** — it only walks on Wikipedia article paragraphs
  (`.mw-body p`), plus the citation links in the reference list; its body and
  feet stay planted on real text.
- **Highlights what it touches** — the words (or whole citation links) its feet
  rest on are highlighted.
- **Hooked legs** — in the references list it hooks a leg onto each citation
  link it lands on.
- **Scroll crawls** — scroll down the page and it feels like the spider is
  crawling along with you.
- **Gravity** — scroll hard in either direction and it loses its grip and
  free-falls down the page until it catches the text again (a fast scroll up
  flings it upward first).
- **Theme aware** — reads the page's own background and falls back to your
  system `prefers-color-scheme`, flipping its ink between black and white to
  stay visible.
- **Red shadow** — each leg casts a flat `#DF1F2D` shadow.
- **Poke it** — click the spider and it *boinks* (squash-and-stretch) and
  scampers away.
- **Free roam** — turn off "Follow cursor" and the spider wanders on its own,
  strolling to nearby spots then stopping to rest.

## Install (Chrome / Edge)

**[⬇ Download the latest release »](https://github.com/peterultimate/webling/releases/latest)** — grab `webling-v1.1.0.zip`.

Webling is an unpacked Manifest V3 extension — no build step required.

1. Download and unzip `webling-v1.1.0.zip` from the [latest release](https://github.com/peterultimate/webling/releases/latest).
2. Open `chrome://extensions` (or `edge://extensions`).
3. Enable **Developer mode**.
4. Click **Load unpacked** and select the unzipped folder.
5. Visit any Wikipedia article.

## Usage

Click the toolbar icon to open the popup:

| Control | Description |
| --- | --- |
| **Enabled** | Turn the spider on or off. |
| **Follow cursor** | Follow the pointer, or roam freely on its own. |
| **Size** | Spider scale, `0.5x`–`2x` (default `0.5x`). |
| **Speed** | Movement speed, `0.4x`–`2.5x`. |
| **Show target point** | Debug overlay marking the current destination. |
| **Summon** | Snap the spider to the center of the view. |
| **Reset** | Restore all settings to their defaults. |

## Project structure

```
manifest.json            Manifest V3 definition
icons/                   Toolbar icons (16 / 32 / 48 / 128)
src/
  spider.js              Spider model + canvas renderer
  content.js             Cursor tracking, text confinement, theming, input
  content.css            Fixed transparent canvas overlay
  popup.html/.js/.css    Settings popup
  logo.svg               Popup logo
  fonts/syne-latin.woff2 Bundled Syne typeface
```

## How it works

A single transparent, viewport-fixed `<canvas>` is injected over the page. Each
frame the spider eases toward a target point that is always snapped onto the
nearest article paragraph, so it never drifts into empty space. While scrolling,
a damped vertical offset makes it crawl downward with the page.

## Permissions & privacy

- `storage` — remembers your preferences.
- `*://*.wikipedia.org/*` — the only site the spider runs on.

Everything happens locally in your browser. No data is collected or sent
anywhere.

## Development

There is no build or bundling step — plain JS and CSS. Edit files under `src/`
and reload the extension from `chrome://extensions` to see changes.

## License

Released under the [MIT License](LICENSE).
