# Cryo Anemometer

A cryogenic wind-control simulation and puzzle game built with **HTML5 Canvas**, **CSS3**, and **modular ES6 JavaScript**.

## Features
- **Responsive 16:9 Canvas Stage** with tailored breakpoints for desktop, laptop, tablet, and mobile portrait/landscape viewports.
- **Cryogenic Main Menu** with animated frosted-glass overlays (**Play Game**, **Level Selection**, **How to Play**, **Settings**, **Credits**).
- **Interactive 6-Step Tutorial** with playable mini-canvases teaching Cup Rotors, Frost Valves, Wind Gauges, Brittle Ice Fractures, and EMP Dodging.
- **5 Progressive Levels** with sequential unlocking persisted in `localStorage`:
  1. **Permafrost Outpost** — 2 towers, 2 rotors, 2 valves, central updraft, 3s hold.
  2. **Frost Fracture Challenge** — Icy surfaces, brittle frost fractures, spinning blades, shield-switched EMPs, 3 towers.
  3. **The Frozen Wind Tunnel** — 4 towers, connected ducts, leaky bypass valves, rotating air vents, 135s timer.
  4. **EMP Storm Survival** — 5 towers, escalating EMP pulses, switch lockouts, localized shutdowns, 5s hold.
  5. **The Ultimate Cryo Core** — 6 fluctuating towers, advanced frost valves, rapid EMPs, glowing Cryo Core finale.
- **Real-time Telemetry HUD** showing objective, per-tower color-coded wind chips (`Blue` low, `Yellow` near, `Green` balanced, `Red` overloading), target range, wind/energy meters, timer, EMP countdown, score, stars, and Pause/Restart/Settings/Mute controls.
- **Procedural Web Audio API** (`audio.js`) futuristic ambient music and cryo SFX with independent music/SFX sliders and mutes.
- **Persistent Progress** (`storage.js`) saving unlocked levels, completed levels, best scores, best times, stars, audio settings, and visual preferences with a confirmed **Reset Progress** dialog.

## Running Locally
Because the project uses ES Modules (`<script type="module" src="main.js"></script>`), serve the folder over HTTP (for example with VS Code Live Server or Python):

```bash
python -m http.server 8000
```

Then open `http://localhost:8000` in your browser.
