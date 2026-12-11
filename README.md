# CineView 3D

**Pick a seat by actually sitting in it.**

CineView 3D turns a flat cinema seating chart into a live, parametric 3D
auditorium. Switch between three very different rooms, drop into any seat in
first person, and let a geometry-aware recommender find the best spot for how
*you* like to watch a film — then book it.

> Prototype scope: no auth, payments, multi-city or database. Seat inventory is
> an in-memory server store with 2-second polling + `BroadcastChannel` sync
> across tabs. Everything geometric is generated at runtime from one config.

---

## Highlights

| Milestone | Feature |
| --------- | ------- |
| 1 | Parametric auditorium, 2D seat map ⇄ 3D scene, camera rig, live trailer, geometry seat score |
| 2 | Contoured instanced chairs, booked-seat silhouettes, multi-seat selection, lock → book → ticket flow |
| **3** | **Three auditorium presets, Compare Screens drawer, preference-based seat recommender** |
| **4** | **Sculpted chairs, anatomically proportioned audience, cinematic lighting** |

### Milestone 4 in detail — visual realism

The bright seat-map colours are now **2D-only**. In the 3D hall every surface is
a real material and every chair is a sculpted, instanced mesh:

| Tier | Upholstery | Detail |
| ---- | ---------- | ------ |
| Normal | crimson woven fabric `#6b1420`, roughness 0.86 | waterfall pan, side bolsters, lumbar curve |
| Executive | deeper burgundy weave `#521019`, roughness 0.88 | deeper pan, taller back |
| Premium | charcoal stitched leather `#23262e`, roughness 0.45 | sheen via IBL, sculpted headrest cheeks |
| Recliner | espresso/obsidian leather `#1c1917`, roughness 0.38 | calf-rest, centre console, amber under-glow |

Every hard edge is bevelled or lofted (`src/utils/proceduralGeometry.ts`):
`loftGeometry` sweeps a rounded-rectangle cross-section along the cushion or
backrest curve, `slab` extrudes a rounded profile with bevelled caps, and `limb`
tapers between two points for stanchions, necks and limbs. Both chairs and
people are merged into **one geometry per part** and drawn with a single
`InstancedMesh` — a 378-seat house is ~25 draw calls.

**Selection is light, not paint.** Selected seats get an illuminated seat-frame
outline, a soft cyan rim wash behind the headrest and a floating `G-10`-style
tag above the chair. The upholstery colour never changes.

**The audience is anatomical.** Heads are a 0.19 × 0.23 m squashed cranium with
a tapered jaw, ears and nose, topped by a hair dome; necks are 0.11 m; shoulders
span 0.44 m; upper arms angle down and forearms rest on the armrests; thighs,
knees and shins are seated. Eight merged parts per person, one `InstancedMesh`
each, with per-instance skin, hair and attire colours from muted palettes
(charcoal, navy, olive, burgundy, denim, grey) plus ±4 cm stature and ±4° head
yaw. The seated eye line lands on **1.13 m** and the crown on **1.25 m**, which
is exactly what the obstruction maths in `seatScoring.ts` assumes.

Two physical constraints were measured, not guessed:
- chairs must fit their row pitch (widest standard chair 0.55 m against a
  0.55 m pitch, recliner 0.77 m against 0.80 m — bolsters and armrests are
  tucked *inside* the seat width so neighbours never interpenetrate), and
- **no chair may rise above the sightline of the seat behind it.** The reclining
  backrest pivots at the seat pan so a deep recline travels backwards instead of
  upwards; in Screen 3 (0.24 m rake) every headrest stays ~0.17 m below the eye.

Lighting is now a four-source rig rather than flat ambient: the screen
(`RectAreaLight` + wide bounce), warm aisle step lights, recessed wall sconces,
and sparse cool ceiling downlights, with a procedural `RoomEnvironment` IBL so
leather and metal have something to reflect. Fixtures are emissive discs
wherever a real light would not pay for itself — the hall runs on ~17 point
lights instead of 40.

### Milestone 3 in detail

**1 · Multi-auditorium.** Three fully parametric presets live in
`src/config/theatreConfig.ts`:

| Preset | Screen | Rake | Rows | Seats | Character |
| ------ | ------ | ---- | ---- | ----- | --------- |
| `screen1` | **IMAX Laser** — 22 m × 11.5 m | 0.42 m stadium | 14 | 378 | Wall-to-wall, steep stadium seating |
| `screen2` | **Dolby Atmos** — 18 m × 9 m | 0.34 m balanced | 12 | 272 | The reference room |
| `screen3` | **Classic Luxe** — 13 m × 6.5 m | 0.24 m gentle | 9 | 142 | Intimate, wide 0.8 m-pitch recliners |

Switching screens (top bar, 2D panel, or the Compare drawer) rebuilds the seat
geometry, re-runs **every** Seat Quality Score, resets the camera into a clean
aerial establishing shot, and re-syncs the inventory for that room. The 2D map's
screen artwork even rescales its aspect ratio from the preset.

**2 · Compare Screens.** A toggle opens a side-by-side drawer that maps *your*
current seat position (row fraction + lateral fraction of the hall) into each
auditorium and reports FOV, neck tilt, screen distance, off-axis angle,
sightline and **price** for the equivalent seat — so you can feel exactly what
the extra ₹ for Screen 1 buys you.

**3 · Preference-based recommender.** Choose a preset, hit **Recommend**, and the
winning seat(s) are selected while the camera flies into first person:

- **Best Overall (THX sweet spot)** — highest composite geometry score.
- **Best Adjacent Pair (2 Together)** — scans every contiguous seat pair *within
  a single block* (an aisle gap disqualifies the pair) and maximises the
  combined score.
- **Max Screen Immersion** — widest useful FOV, hard-rejecting blocked
  sightlines and neck tilts beyond 26°.
- **Easy Aisle Access** — highest-scoring seat whose neighbour gap is wider than
  the seat pitch (or at the row end / walkway).

---

## Architecture

```mermaid
flowchart TD
    subgraph Config["Parametric configuration"]
        P["theatreConfig.ts<br/>SCREEN_PRESETS ×3<br/>room · screen · rows · rake · pricing"]
        G["Seat generator<br/>computeRowX · splitEven · buildSeats(screenId)"]
    end

    subgraph Score["Geometry engine"]
        S["seatScoring.ts<br/>FOV · neck tilt · off-axis · distance · sightline"]
        R["recommendSeats()<br/>4 preference presets"]
        C["compareScreens.ts<br/>relative-position mapping across halls"]
    end

    subgraph State["Shared state"]
        Z["useTheatreStore (Zustand)<br/>screenId · preset · seats · selection<br/>cameraMode · recommendMode · comparison"]
    end

    subgraph View["React view layer"]
        M["SeatMap2D.tsx<br/>2D seat grid + switcher"]
        D["HUD.tsx<br/>switcher · quality card · recommender · compare drawer"]
        R3["R3F Canvas<br/>CinemaEnvironment · Screen3D · Seats3D · CameraRig"]
    end

    subgraph API["Server"]
        A["/api/seats?screen=…<br/>in-memory inventory, 3 min locks"]
    end

    P --> G --> S
    S --> R
    S --> C
    G --> Z
    R --> Z
    C --> D
    Z --> M
    Z --> D
    Z --> R3
    A <-->|"poll 2 s + BroadcastChannel"| Z
    D -->|"setScreen(id)"| Z
```

**Data flow, once per switch:** `setScreen(id)` → `getPreset(id)` →
`buildSeats(id)` → `scoreAllSeats(seats, preset)` → `findBestAvailable` →
store update → the 3D scene re-mounts geometry from the new preset while
`CameraRig` snaps to the new hall's aerial framing.

---

## The parametric auditorium generator

Nothing in the scene is hand-placed. One preset object produces the room shell,
the tiered rake, the screen, the aisle lighting, the 2D grid and every score.

```
SCREEN_PRESETS[id] = {
  auditorium: { width, ceilingHeight },
  screen:     { width, height, bottomElevation, z },
  rows:       [{ label, category, seats, pitch? }, …],
  layout:     { startZ, rowSpacing, riserHeight, seatPitch,
                centerAisleGap, sideAisleGap },
  pricing:    { Normal, Executive, Premium, Recliner },
  scoring?:   { referenceFov?, referenceDistance?, designRowFraction? },
}
```

Per row `i` (0-based):

```
floorY(row i) = i · riserHeight
z(row i)      = startZ + i · rowSpacing
```

Each row's seats are split into **four blocks** with a side aisle, a centre
aisle, a side aisle between them. A remainder-symmetric split keeps the centre
aisle exactly on `x = 0`:

```
blocks = splitEven(seatCount, 4)        // remainder → middle blocks first
total  = seatCount · pitch + centerAisleGap + 2 · sideAisleGap
x₀     = −total / 2 + pitch / 2
```

Walkways fall wherever the gap between two consecutive seats exceeds
`1.25 · pitch` — that single rule feeds the step lights, the 2D aisle spacing
and the "aisle access" recommender.

Derived quantities used by the camera and the room shell:

```
eyeY(seat)   = floorY + 0.45 (cushion) + 1.15 (eye above cushion) = floorY + 1.60
screenCentre = (0, bottomElevation + height/2, screen.z)
roomZMax     = z(lastRow) + 3.0        roomZMin = screen.z − 1.5
```

---

## SMPTE / THX geometric scoring formulas

Every seat is scored on five measurable quantities.

**Horizontal field of view** — the angle the screen's left and right edges
subtend at the eye:

```
vL = (−W/2 − ex, cy − ey, sz − ez)      vR = (+W/2 − ex, cy − ey, sz − ez)
FOV = acos( (vL · vR) / (|vL| · |vR|) )
```

**Neck tilt** — upward angle to the screen centre; **off-axis** — horizontal
deviation from the screen's centre line:

```
neckTilt = atan2(cy − ey, |ez − sz|)
offAxis  = atan2(|ex|, |ez − sz|)
distance = |screenCentre − eye|
```

**Sightline obstruction** — the booked seat in the row ahead (same column, with
a `0.9 · pitch` tolerance) blocks the view when the top of its head rises above
the sightline to the bottom of the screen:

```
atan2(headTopY − ey, ez − z_front)  ≥  atan2(screenBottomY − ey, |ez − sz|)
```

### Sub-scores

The key design decision is that a fixed THX angle cannot describe a
premium-large-format hall: a 22 m IMAX screen subtends ≈ 93° in the middle of
the rake, so a fixed 40° target would always elect the back wall. Instead each
preset declares a **design row** (default `rowFraction = 0.68` — the classic
≈ two-thirds-back sweet spot) and the reference FOV and distance are *measured*
there. Overridable via `preset.scoring`.

```
reference.FOV      = 2 · atan( (W/2) / hypot(dz, cy − ey) )   at the design row
reference.distance = |screenCentre − eye_design|

fovScore(f)   = 100 · exp( −((f − refFOV) / σ)² )      σ = 13° if f > ref else 18°
neckScore(t)  = 100                        for −20° ≤ t ≤ 15°
                100 − 3(t − 15)            for t > 15°
                100 − 2.5(−t − 20)         for t < −20°
centerScore(o)= 100 − 3·o
distScore(d)  = 100 − 6·|d − refDistance|
obstructed    → 35
```

> The FOV curve is deliberately asymmetric: going wider than the design angle
> becomes head-turning quickly (tight σ), going narrower slowly loses immersion —
> which is why rear rows of an IMAX still score well.

### Composite

```
score = 0.34·fovScore + 0.24·neckScore + 0.16·centerScore
      + 0.13·distScore + 0.13·sightlineScore        → clamped 0…100
```

| Sub-score | Weight | Rationale |
| --------- | ------ | --------- |
| FOV | 34 % | Immersion is the primary job of seat geometry |
| Neck tilt | 24 % | Fatigue accumulates over a 2 h runtime |
| Centre alignment | 16 % | Off-axis seats distort and lose LFE imaging |
| Distance | 13 % | THX reference seat ≈ 1.8 × screen height |
| Sightline | 13 % (0 or 100 · 35 when blocked) | Hard penalty, but rare |

---

## Run it locally

```bash
npm install
npm run dev          # http://localhost:3000
```

| Script | What it does |
| ------ | ------------ |
| `npm run dev` | Next.js dev server |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (configure on first run) |

### Custom trailer

Drop an MP4 at `public/trailer.mp4`. It is mapped onto the screen mesh with
`THREE.VideoTexture`; if it is missing or blocked the screen falls back to an
animated canvas so the app always works offline. A public sample is attempted
before the canvas fallback. HUD Play/Pause/Mute control it.

## Deploy to Vercel

The app is a stock Next.js 14 App Router project — no environment variables.

```bash
npm i -g vercel
vercel              # preview deployment
vercel --prod       # production
```

Or import the GitHub repo at <https://vercel.com/new>: the framework preset is
detected automatically, `npm run build` is the build command and `.next` the
output. Note the `/api/seats` route keeps inventory **in memory per serverless
instance**, so on Vercel it behaves as a demo consistent within an instance and
across tabs (via `BroadcastChannel` + polling). Swap `src/app/api/seats/route.ts`
for Redis/Postgres if you need multi-instance persistence.

---

## Project layout

```
src/
  app/
    page.tsx                 entry
    api/seats/route.ts       per-screen in-memory inventory + locks
  config/theatreConfig.ts    presets, generator, derived helpers, pricing
  types/index.ts             Seat, SeatScore, ScreenPreset, Comparison…
  store/useTheatreStore.ts   Zustand: screen switching, selection, booking
  utils/
    seatScoring.ts           geometry scores + recommendation presets
    compareScreens.ts        cross-auditorium position mapping
    proceduralGeometry.ts    loft / bevel-slab / limb builders + geometry merge
  hooks/useSeatSync.ts       per-screen polling + BroadcastChannel
  lib/seatApi.ts             typed client for /api/seats
  components/
    CineViewApp.tsx          composition (2D panel + 3D + HUD)
    SeatMap2D.tsx            2D seat map, aspect-aware screen, switcher
    ScreenSwitcher.tsx       auditorium tabs (top bar + 2D panel)
    SceneCanvas.tsx          R3F <Canvas> (client-only)
    CinemaEnvironment.tsx    shell, carpet tiers, sconces, downlights, screen bounce
    Screen3D.tsx             trailer + glow, resizes with the preset
    Seats3D.tsx              sculpted chairs, seated audience, selection overlays
    CameraRig.tsx            preset-aware modes + clean reset on switch
    HUD.tsx                  switcher, quality card, recommender, compare
    BookingModal.tsx         lock → confirm → ticket
```

## Tech

Next.js 14 (App Router) · TypeScript · Tailwind CSS · Three.js ·
React Three Fiber / drei · Zustand
