# SpiderMan-VAMC

**SpiderMan-VAMC** is an animated Spider-Man live wallpaper built for **Lively Wallpaper** on Windows. It combines an animated poster with a cursor-following 3D spider, falling spiders, red lighting effects, and pause-aware rendering.

The project runs locally and requires no server, CDN, account, internet connection, or sound device.

**Developer:** [@vamshi_krishna_v7](https://github.com/vamshi_krishna_v7)

<p align="center">
  <img src="assets/@vamshi_krishna_v7.png" alt="SpiderMan-VAMC developer poster" width="720">
</p>

## Features

| Feature | Description |
|---|---|
| Animated poster | The CSS poster is enhanced with a WebGL shader that adds subtle breathing, localized movement, red glow, and eyelid blinking. |
| Cursor-following spider | A Three.js spider moves toward the pointer using acceleration, braking, turn-rate limits, and stop/restart hysteresis. |
| Falling spiders | Up to seven lightweight 2D spiders rappel on silk threads at configurable intervals. |
| Embedded assets | The poster and GLB model are embedded as generated data, allowing the wallpaper to work as a local `file://` page. |
| Pause handling | Rendering stops when the browser tab is hidden or Lively reports that playback is paused. |
| Static fallback | The plain CSS poster remains visible if the poster shader cannot initialize. |
| Configurable tuning | Spider scale, movement limits, spawn timing, frame-rate caps, and pixel ratio are centralized in `js/config.js`. |

## Preview

The project poster is located at [`assets/@vamshi_krishna_v7.png`](assets/@vamshi_krishna_v7.png).

For GitHub release documentation, add a captured wallpaper image or short demo GIF to this section after testing on your own Windows and GPU configuration.

## Technologies

- HTML5
- CSS3
- JavaScript ES modules
- [Three.js 0.160.0](https://threejs.org/)
- WebGL and WebGL canvas rendering
- esbuild 0.25
- Node.js build tooling
- Lively Wallpaper

The runtime browser bundle is bundled through esbuild. Lively does not need Node.js once the project has been built.

## Project Structure

```text
SpiderMan-VAMC/
├── assets/
│   ├── @vamshi_krishna_v7.png
│   ├── spiderman-original.webp
│   └── spider-model/
│       ├── spider.glb
│       └── spider-source.fbx
├── css/
│   └── style.css
├── dist/
│   └── spiderman.bundle.js
├── js/
│   ├── config.js
│   ├── falling-spiders.js
│   ├── main.js
│   ├── poster-data.js
│   ├── poster-fx.js
│   ├── spider-animation.js
│   ├── spider-loader.js
│   ├── spider-model-data.js
│   └── spider-physics.js
├── tools/
│   └── build.mjs
├── index.html
├── package.json
└── README.md
```

`js/poster-data.js`, `js/spider-model-data.js`, and `dist/spiderman.bundle.js` are generated build outputs. Keep `dist/` in the repository and do not remove or edit the generated files unless rebuilding.

## Requirements

- Windows 10 or Windows 11
- A modern browser or Lively Wallpaper with WebGL support
- [Lively Wallpaper](https://github.com/rocksdanister/lively) for live-wallpaper use
- Node.js and npm only if rebuilding the project
- Git only if cloning the repository

## Installation

### Download a Release

1. Download the latest release or clone the repository.
2. Extract the project if it was downloaded as a ZIP archive.
3. Keep the complete folder structure unchanged.
4. Open `index.html` in a modern browser, or continue with the Lively Wallpaper instructions below.

### Clone with Git

```powershell
git clone <repository-url>
cd SpiderMan-VAMC
```

Replace `<repository-url>` with the actual GitHub repository URL.

### Install Build Dependencies

```powershell
npm install
npm run build
```

`npm install` restores the dependencies declared in `package.json`. `npm run build` invokes `node tools/build.mjs`, which:

1. Embeds `assets/spider-model/spider.glb` into `js/spider-model-data.js`.
2. Embeds `assets/@vamshi_krishna_v7.png` as a PNG data URI in `js/poster-data.js`.
3. Builds the JavaScript modules and Three.js into `dist/spiderman.bundle.js`.

## Build Instructions

From the project root:

```powershell
npm install
npm run build
```

The build script does not require a production server. For detailed setup instructions, see [SETUP_GUIDE.md](SETUP_GUIDE.md).

When changing source files or replacing assets:

- Re-run `npm run build`.
- Rebuild after changing `assets/@vamshi_krishna_v7.png` or `assets/spider-model/spider.glb`.
- Update poster shader landmarks in `js/poster-fx.js` if replacing the poster with artwork that has different eye, head, or figure positions.
- Centralize movement and performance changes in `js/config.js`.

## Lively Wallpaper Integration

1. Install and open Lively Wallpaper.
2. Select **Add Wallpaper**.
3. Choose **Browse** or **Add a Wallpaper**.
4. Select `index.html` from the project folder.
5. Open Lively settings and enable mouse/pointer input.
6. Apply the wallpaper.
7. Move the mouse across the desktop to guide the 3D spider.

The project also responds to Lively's `livelyWallpaperPlaybackChanged` playback hook and browser visibility changes.

## Performance Settings

Default values are in [`js/config.js`](js/config.js):

| Setting | Default | Purpose |
|---|---:|---|
| Spider FPS | `60` | Rendering and update cap for the 3D/falling spider layer |
| Poster FPS | `30` | Rendering cap for the poster shader |
| Maximum pixel ratio | `2` | Limits canvas render resolution on high-DPI displays |
| Maximum falling spiders | `7` | Limits concurrent 2D falling spiders |
| Spawn interval | `2.2-6.5` seconds | Random range for spawning falling spiders |

Adjusting these values may improve or reduce performance depending on the graphics hardware and display resolution.

## Troubleshooting

| Problem | Recommended action |
|---|---|
| The poster is visible but the 3D spider is missing | Open browser developer tools and check for WebGL or model-loading errors. Confirm `js/spider-model-data.js` and `dist/spiderman.bundle.js` exist. |
| The cursor spider does not move | Enable mouse/pointer input in Lively and move the pointer within the wallpaper area. |
| The shader poster does not animate | The CSS poster fallback should remain visible. Check whether WebGL is disabled or unavailable. |
| Build command fails | Run `node --version` and `npm --version`, then run `npm install` again. |
| `esbuild` or `three` cannot be found | Remove `node_modules`, run `npm install`, and retry `npm run build`. |
| The GLB or poster does not update | Confirm the source asset exists, then rerun `npm run build`. |
| The wallpaper is slow | Lower the FPS caps or maximum pixel ratio in `js/config.js`, then rebuild. |

For a complete beginner setup, see [SETUP_GUIDE.md](SETUP_GUIDE.md).

## Credits and Acknowledgements

- **Developer:** [@vamshi_krishna_v7](https://github.com/vamshi_krishna_v7)
- **3D library:** [Three.js](https://threejs.org/)
- **Build tooling:** [esbuild](https://esbuild.github.io/)
- **Wallpaper host:** [Lively Wallpaper](https://github.com/rocksdanister/lively)
- **3D spider source:** The supplied project assets identify the model as originating from free3d.com as `spider-257546`. Confirm and preserve the original model's redistribution and attribution terms before publishing commercially.

Spider-Man and Marvel-related names or characters are trademarks of their respective owners. This is a community project and is not affiliated with or endorsed by Marvel or Sony. Before public redistribution, verify rights for the poster artwork, Spider-Man imagery, branded assets, and 3D model.

## Contributing

Contributions that preserve the existing wallpaper behavior are welcome:

1. Fork the repository.
2. Create a focused feature or fix branch.
3. Run `npm run build`.
4. Test with a browser and, when available, Lively Wallpaper.
5. Open a pull request with a clear description and screenshots or test evidence.
