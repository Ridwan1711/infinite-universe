# The Infinite Universe

> A cinematic, scroll-driven WebGL journey from the birth of the universe to the
> edge of the observable cosmos. Rendered in real time. No pre-baked video, no
> image textures — every star, nebula, planet and black hole is procedural.

Scroll becomes camera movement. Your cursor tilts the world. Twelve acts, one
continuous flight path, no page reloads and no traditional sections — only
scenes that dissolve into one another.

---

## Table of contents

1. [The experience](#the-experience)
2. [Quick start](#quick-start)
3. [Technology choices](#technology-choices-and-why)
4. [Architecture](#architecture)
5. [Folder structure](#folder-structure)
6. [How the modules communicate](#how-the-modules-communicate)
7. [The camera system](#the-camera-system)
8. [Authoring a new chapter](#authoring-a-new-chapter)
9. [Performance](#performance)
10. [Accessibility](#accessibility)
11. [Future extensions](#future-extensions)

---

## The experience

| # | Act | What you see |
|---|-----|--------------|
| 01 | **Genesis** | A singularity flashes; primordial matter erupts outward in an expanding shell. |
| 02 | **First Light** | The camera drifts through nascent stars that *ignite* as you pass. |
| 03 | **The Nebula** | A volumetric cloud of domain-warped gas with protostars burning inside. |
| 04 | **The Solar System** | A procedural plasma star lighting a family of orbiting worlds. |
| 05 | **The Pale Blue Dot** | Earth with continents, city lights, drifting clouds, atmosphere and an orbiting Moon. |
| 06 | **The Asteroid Belt** | 700 individually-tumbling rocks in a single draw call. |
| 07 | **The Gas Giant** | Banded storms and a ring system with Cassini-style gaps. |
| 08 | **The Galaxy** | 55,000 stars in spiral arms with true differential rotation. |
| 09 | **The Black Hole** | An event horizon, a Doppler-brightened accretion disk and a photon ring. |
| 10 | **The Wormhole** | A warp tunnel the camera is threaded straight through. |
| 11 | **The Signal** | An engineered lattice-world broadcasting expanding rings. |
| 12 | **Beyond** | A field of distant galaxies dissolving into a serene whiteout. |

---

## Quick start

Requires **Node 18+**.

```bash
npm install      # install three, gsap, lenis, vite
npm run dev      # start the dev server → http://localhost:5173
npm run build    # production build → /dist
npm run preview  # serve the production build locally
```

There are **no binary assets to download** — the entire universe is generated on
the GPU, so the production bundle is tiny (three.js dominates it) and the app
loads instantly.

---

## Technology choices (and why)

| Tech | Role | Why this and not something else |
|------|------|--------------------------------|
| **Three.js** | WebGL rendering | The most mature, best-documented WebGL library. Gives us `EffectComposer`, `InstancedMesh`, `ShaderMaterial` and a huge addon ecosystem without hand-rolling a renderer. WebGPU/Babylon were overkill for a single art-directed scene graph. |
| **GLSL shaders** | Every celestial body | The *entire* visual identity lives in fragment shaders (nebula fbm, sun plasma, Earth day/night, black-hole Doppler beaming). This is what separates the piece from a "textured spheres" demo. |
| **GSAP** | UI/title choreography | Rock-solid timeline sequencing for the DOM overlay (intro reveal, chapter cross-fades). Not used for the 3D — that is all custom, frame-rate-independent damping. |
| **Lenis** | Smooth scroll → progress | Turns raw wheel/touch input into buttery, inertial scrolling and a normalized `0..1` progress value. This inertia is the difference between "gliding through space" and "jerking through a webpage". |
| **Vite** | Build/dev | Instant HMR, ES-module dev, tiny config. Shaders are authored as ES-module template strings, so **no GLSL loader plugin is needed** — one less moving part. |

No React/Vue: this is a single, imperative, real-time canvas application. A
virtual DOM would add cost and indirection for a UI that is a handful of
imperatively-updated overlay nodes.

---

## Architecture

The project follows a **composition-root + event-bus** architecture borrowed
from production real-time apps (and the "Three.js Journey" structure), extended
with a scene-director layer purpose-built for a scroll-driven film.

```
                         ┌──────────────┐
                         │  Experience  │  composition root — owns everything,
                         │ (singleton)  │  runs the single update loop
                         └──────┬───────┘
        ┌───────────┬──────────┼───────────┬─────────────┬────────────┐
        ▼           ▼          ▼           ▼             ▼            ▼
     Sizes        Time      Camera     Renderer       World        PostFX
   (resize)   (rAF/tick)  (proj)     (WebGL+iris)  (chapters)   (bloom/grain)
        │           │                                  ▲
        └────events─┘                                  │ updates
                         ┌───────────────┐             │
                         │   Director     │────────────┘
                         │ (choreography) │  reads scroll+pointer, blends
                         └──────┬─────────┘  atmosphere, flies the camera,
              ┌─────────────────┼─────────────────┐ tells World what to update
              ▼                 ▼                 ▼
        ScrollController   PointerController   CameraRig
        (Lenis→progress)   (mouse/gyro)        (spline+shake+parallax)
```

### The three layers

- **`core/`** — the engine primitives. They know *nothing* about space or
  chapters. `Experience` wires them; `Time` owns the only `requestAnimationFrame`
  in the app; `Sizes` is the single source of truth for viewport/pixel-ratio;
  `EventEmitter` is the decoupling glue.

- **`engine/`** — the choreography. The **`Director`** is the brain that converts
  "how far has the user scrolled" into "what does the universe look like now". It
  owns input (`ScrollController`, `PointerController`) and the **`CameraRig`**,
  which evaluates one global camera spline.

- **`world/`** — the content. **`World`** owns every **`Chapter`** and the
  persistent star **`Backdrop`**. Each chapter is a self-contained act with its
  own geometry, shaders and camera keyframes.

### Why this architecture

- **One loop, one scene, one camera, one renderer.** No subsystem spawns its own
  rAF or reaches for globals — everything receives `experience` and pulls what it
  needs. This is what keeps it debuggable and team-maintainable.
- **Chapters are isolated and hot-swappable.** A chapter touches only its own
  `THREE.Group`. Adding, removing or reordering acts is a one-line edit in the
  registry (`world/chapters/index.js`). A motion designer can re-pace the whole
  film by changing `weight` numbers.
- **Camera choreography is decoupled from content.** Chapters *contribute*
  waypoints to a single global spline rather than seizing control of the camera,
  so transitions are seamless *by construction* (see below).
- **Separation of concerns is strict.** Input → progress (ScrollController),
  progress → look (Director/CameraRig), look → pixels (Renderer/PostFX),
  narration → DOM (UI). Each can be reasoned about and tested independently.

---

## Folder structure

```
infinite-universe/
├── index.html                  # single canvas + accessible fallback + scroll track
├── vite.config.js              # build config (three/vendor chunk splitting)
├── package.json
└── src/
    ├── main.js                 # ignition: WebGL probe, boot, graceful failure
    │
    ├── core/                   # ── engine primitives (space-agnostic) ──
    │   ├── Experience.js       #   composition root + single update loop
    │   ├── EventEmitter.js     #   pub/sub base class (decoupling glue)
    │   ├── Time.js             #   the ONLY requestAnimationFrame; clamps delta
    │   ├── Sizes.js            #   viewport/pixel-ratio source of truth
    │   ├── Camera.js           #   owns the PerspectiveCamera (projection only)
    │   └── Renderer.js         #   WebGLRenderer + animated exposure ("iris")
    │
    ├── engine/                 # ── choreography / input ──
    │   ├── Director.js         #   scroll→atmosphere→camera→world conductor
    │   ├── ScrollController.js #   Lenis wrapper → normalized progress
    │   ├── PointerController.js#   mouse + device-tilt → smoothed parallax input
    │   └── CameraRig.js        #   global keyframe spline + shake + parallax
    │
    ├── postprocessing/
    │   └── PostFX.js           #   bloom → tone-map → grain/vignette/aberration
    │
    ├── world/                  # ── content ──
    │   ├── World.js            #   owns chapters; lazy-build + offscreen culling
    │   ├── Backdrop.js         #   persistent procedural star-dome sky
    │   ├── Chapter.js          #   base class / contract every act implements
    │   └── chapters/
    │       ├── index.js        #   THE JOURNEY TABLE (order, pacing, anchors)
    │       ├── GenesisChapter.js
    │       ├── StarfieldChapter.js
    │       ├── NebulaChapter.js
    │       ├── SolarSystemChapter.js
    │       ├── EarthMoonChapter.js
    │       ├── AsteroidBeltChapter.js
    │       ├── GasGiantChapter.js
    │       ├── GalaxyChapter.js
    │       ├── BlackHoleChapter.js
    │       ├── WormholeChapter.js
    │       ├── CivilizationChapter.js
    │       └── BeyondChapter.js
    │
    ├── shaders/
    │   ├── includes/           #   shared GLSL (imported by chapter shaders)
    │   │   ├── simplexNoise3d.js
    │   │   ├── fbm.js
    │   │   └── rotate.js
    │   └── chapters/
    │       └── starDome.js     #   the persistent sky shader
    │
    ├── ui/                     # ── DOM overlay (diegetic, quiet) ──
    │   ├── UI.js               #   HUD, title cards, progress rail, navigation
    │   ├── Preloader.js        #   title card / "Enter" gate
    │   └── chapters.data.js    #   narrative copy (writer-editable)
    │
    ├── utils/
    │   ├── math.js             #   lerp/clamp/damp/smoothstep/seeded-random…
    │   └── palette.js          #   art-directed colours + per-act atmosphere
    │
    └── styles/
        ├── reset.css
        ├── main.css            #   tokens + base layout + fallback
        └── ui.css              #   intro + HUD styling
```

> **Note on colocated shaders.** Each chapter's bespoke GLSL lives *inside its own
> file* as an ES-module string, right next to the JS that drives it. Only *shared*
> GLSL (noise, fbm, rotation, the persistent sky) lives in `shaders/`. This keeps
> a chapter's visuals and logic in one place — a graphics programmer edits one
> file to own an entire act.

---

## How the modules communicate

1. **`Time`** emits `tick(delta, elapsed)` once per frame. `Experience` is the
   only subscriber; it fans the frame out in a fixed order:
   `Director → Renderer → UI → PostFX`.
2. **`Director`** reads `ScrollController.progress` (a smoothed `0..1`) and
   `PointerController.{x,y}`, then:
   - blends the **atmosphere** (fog colour/density, exposure, bloom) between the
     current and next act,
   - samples the **`CameraRig`** spline at the current progress and drives the
     real camera (adding parallax, idle sway and impact shake),
   - calls **`World.update()`** with the shared frame context.
3. **`World`** decides which chapters are inside their (padded) scroll window,
   lazily builds them just-in-time, and updates only those.
4. **`Sizes`** emits `resize`; `Experience` fans it to Camera/Renderer/PostFX.
5. **`UI`** is a pure *consumer*: it subscribes to `Director.onChapterChange` and
   reads `Director.global`. Its only write path is the sanctioned one — clicking a
   chapter calls `ScrollController.scrollTo()`.

No chapter ever reaches "up" into the loop or the camera. Data flows one way:
**input → progress → choreography → content → pixels**.

---

## The camera system

This is the heart of the "seamless film" feeling.

- Every chapter declares a few **camera keyframes** in *global scroll-progress
  space* (`{ at, pos, target, fov, roll }`), authored relative to its own
  world-space anchor via the `keyframe()` helper.
- The **`World`** merges *all* chapters' keyframes into **one flat, sorted list**.
- The **`CameraRig`** treats that list as a single **Catmull-Rom spline** through
  the positions and look-targets. Because it is one continuous C1 curve, the
  camera **never stutters at a chapter boundary — there is no boundary**, only a
  long, smooth flight path.
- On top of the spline, the rig layers three physical, art-directable effects:
  - **pointer parallax** — the world follows the cursor/tilt with weight,
  - **idle sway** — a slow handheld drift so the frame is never dead-still,
  - **impact shake** — `addShake()` fires at the Big Bang, and the black hole
    emits a continuous gravitational rumble.
- Pacing (slow-motion, acceleration, dwell) is authored by keyframe **density**
  and per-act **`weight`**, not by fighting the spline.

Everything above is suppressed or gentled under `prefers-reduced-motion`.

---

## Authoring a new chapter

1. Create `world/chapters/MyChapter.js` extending `Chapter`. Implement:
   - `build()` — create geometry/materials into `this.group` (lazy — called
     once, just before the camera arrives),
   - `update(ctx)` — animate using `ctx.{elapsed, delta, local, camera, pointer}`,
   - `getCameraKeyframes()` — return waypoints via `this.keyframe(local, posOffset,
     targetOffset, { fov, roll })`.
2. Register it in `world/chapters/index.js` with a `title`, `subtitle`, `atmo`
   key, `anchor` and `weight`. Ranges are derived automatically.
3. Add an atmosphere entry in `utils/palette.js` (`ATMOSPHERE`) and narrative copy
   in `ui/chapters.data.js`.

That's it — the registry wires pacing, the rig picks up the keyframes, the UI
picks up the copy, and `World` handles building/culling.

---

## Performance

Target: **60 FPS**. Verified at 59.9–60 FPS with all acts built and zero WebGL
errors.

Techniques employed:

- **One `requestAnimationFrame`** for the entire app (`Time`), with `delta`
  clamped so a backgrounded tab can't teleport the simulation.
- **Lazy chapter construction** — a chapter's GPU resources are created only when
  the camera nears it, so startup is instant and memory grows with progress.
- **Offscreen culling of work** — chapters outside their padded scroll window are
  hidden *and skipped* (no `update`, no draw). "Pause expensive animations when
  offscreen" is built into `World.update()`.
- **`InstancedMesh`** — the 700-rock asteroid belt is a single draw call.
- **GPU-derived motion** — the Big Bang expansion, galactic differential rotation
  and star twinkle are computed in vertex shaders from baked attributes, not on
  the CPU.
- **Pixel-ratio cap at 2** — beyond that the fragment cost of bloom + grain
  explodes for no perceptible gain.
- **Shader budget discipline** — the nebula uses a lean domain warp (a few noise
  taps) rather than a full raymarch, precisely because up to six layers overdraw
  the screen when the camera is inside the cloud.
- **Chunk splitting** — `three` is a separate, cache-stable bundle chunk.

---

## Accessibility

- **`prefers-reduced-motion`** is honoured throughout: no idle sway, no impact
  shake, reduced parallax, frozen film grain, native (non-inertial) scrolling,
  and CSS animations neutralised.
- **Semantic, crawlable fallback.** `index.html` ships the full narrative as real
  HTML (headings + an ordered list of chapters). It is shown to search engines
  and to any browser without WebGL, and hidden only once the experience confirms
  it has booted.
- **Graceful degradation.** A WebGL capability probe (and a `try/catch` around
  boot) shows a helpful message instead of a black screen.
- **Keyboard + screen readers.** The "Enter" gate and every chapter-navigation
  control are real, focusable `<button>`s with `aria-label`s; the title card is an
  `aria-live` region.

---

## Future extensions

- **Spatial audio** — a Web Audio drone bed that morphs per act (a synth pad for
  the nebula, sub-bass rumble at the black hole), gated behind the existing
  "Enter" gesture.
- **True volumetric nebula / black-hole lensing** — a raymarched pass on capable
  GPUs, feature-detected and swapped in via the existing chapter contract.
- **Deep-linking** — read/write the URL hash (`#the-galaxy`) so acts are
  shareable; the `ScrollController.scrollTo()` plumbing already exists.
- **Adaptive quality** — the smoothed FPS estimate in `Time` can drive automatic
  pixel-ratio / particle-count scaling on weaker hardware.
- **Interactive celestial objects** — raycast-picking to open information panels
  on planets (the pointer pipeline is already in place).
- **WebGPU renderer** — Three's WebGPU backend behind the same scene graph for
  compute-driven particle systems.

---

Built as a reference-quality, single-author creative-technology project:
modular, procedural, and designed to be extended by a team.
